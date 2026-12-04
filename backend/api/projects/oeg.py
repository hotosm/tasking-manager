from typing import Optional

from databases import Database
from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from backend.db import get_db
from backend.models.dtos.project_oeg_dto import UpdateProjectOEGDTO
from backend.models.dtos.user_dto import AuthUserDTO
from backend.models.postgis.project import Project
from backend.services.project_admin_service import ProjectAdminService
from backend.services.project_service import ProjectService
from backend.services.project_oeg_service import (
    ProjectOEGService,
    ProjectOEGServiceError,
)
from backend.services.users.authentication_service import (
    admin_only,
    login_required,
    login_required_optional,
)

router = APIRouter(
    prefix="/projects",
    tags=["projects"],
    responses={404: {"description": "Not found"}},
)


@router.get("/queries/oeg-missing/")
async def get_projects_missing_oeg(
    page: int = Query(1, ge=1),
    organisation_id: Optional[int] = Query(None, alias="organisationId"),
    user: AuthUserDTO = Depends(admin_only),
    db: Database = Depends(get_db),
):
    """
    Lists published projects whose managers never answered the Organised Editing
    Guidelines check (sandbox projects excluded), most recently updated first
    ---
    tags:
        - projects
    produces:
        - application/json
    parameters:
        - in: header
          name: Authorization
          description: Base64 encoded session token
          required: true
          type: string
          default: Token sessionTokenHere==
        - in: query
          name: page
          type: integer
          default: 1
        - in: query
          name: organisationId
          type: integer
    responses:
        200:
            description: Projects with no OEG answer
        401:
            description: Unauthorized - Invalid credentials
        403:
            description: Forbidden - admins only
    """
    return await ProjectOEGService.get_projects_missing_declaration(
        db, page=page, organisation_id=organisation_id
    )


@router.get("/{project_id}/oeg/")
async def get_project_oeg(
    project_id: int,
    user: Optional[AuthUserDTO] = Depends(login_required_optional),
    db: Database = Depends(get_db),
):
    """
    Gets a project's Organised Editing Guidelines details: the activity's OSM wiki
    page, the community notice, and whether the publish check was answered
    ---
    tags:
        - projects
    produces:
        - application/json
    parameters:
        - name: project_id
          in: path
          description: Unique project ID
          required: true
          type: integer
          default: 1
    responses:
        200:
            description: OEG details (empty fields when nothing was saved)
        403:
            description: Private or draft project the user may not see
        404:
            description: Project not found
    """
    # Same visibility as the project itself: drafts and private projects stay hidden
    if not await ProjectService.is_project_visible_to_user(
        project_id, user.id if user else None, db
    ):
        return JSONResponse(
            content={
                "Error": "User not permitted: Private Project",
                "SubCode": "PrivateProject",
            },
            status_code=403,
        )
    return await ProjectOEGService.get_oeg(project_id, db)


@router.put("/{project_id}/oeg/")
async def put_project_oeg(
    project_id: int,
    oeg_dto: UpdateProjectOEGDTO,
    user: AuthUserDTO = Depends(login_required),
    db: Database = Depends(get_db),
):
    """
    Saves a project's Organised Editing Guidelines details. Sending a declaration
    records the project manager's answer to the publish check.
    ---
    tags:
        - projects
    produces:
        - application/json
    parameters:
        - in: header
          name: Authorization
          description: Base64 encoded session token
          required: true
          type: string
          default: Token sessionTokenHere==
        - name: project_id
          in: path
          description: Unique project ID
          required: true
          type: integer
          default: 1
        - in: body
          name: body
          required: true
          schema:
            properties:
                wikiUrl:
                    type: string
                    description: Page on wiki.openstreetmap.org (or osm.wiki)
                communityNoticeUrl:
                    type: string
                    description: Forum or mailing list post telling the community
                communityNotifiedOn:
                    type: string
                    format: date
                isEmergency:
                    type: boolean
                declaration:
                    type: string
                    enum: [FOLLOWED, NOT_APPLICABLE]
                    description: Leave out to keep the stored answer
    responses:
        200:
            description: Saved OEG details
        400:
            description: Invalid details
        401:
            description: Unauthorized - Invalid credentials
        403:
            description: Forbidden - not a manager of the project
        404:
            description: Project not found
    """
    await Project.exists(project_id, db)
    if not await ProjectAdminService.is_user_action_permitted_on_project(
        user.id, project_id, db
    ):
        return JSONResponse(
            content={
                "Error": "User is not a manager of the project",
                "SubCode": "UserPermissionError",
            },
            status_code=403,
        )
    try:
        async with db.transaction():
            return await ProjectOEGService.save_oeg(project_id, oeg_dto, user.id, db)
    except ProjectOEGServiceError as e:
        sub_code, _, message = str(e).partition("-")
        return JSONResponse(
            content={"Error": message.strip(), "SubCode": sub_code},
            status_code=400,
        )
