from datetime import date
from typing import Optional
from urllib.parse import urlparse

from databases import Database
from loguru import logger

from backend.models.dtos.project_oeg_dto import (
    ProjectOEGDTO,
    ProjectOEGMissingListDTO,
    UpdateProjectOEGDTO,
)
from backend.models.postgis.project_oeg import OSM_WIKI_URL_REGEX, ProjectOEG
from backend.models.postgis.statuses import OEGDeclaration, ProjectStatus


class ProjectOEGServiceError(Exception):
    """Raised when Organised Editing Guidelines details fail validation.
    Messages use the "SubCode- message" convention of the other services."""

    def __init__(self, message):
        logger.debug(message)


class ProjectOEGService:
    """Organised Editing Guidelines (OEG) support for projects.

    The OSMF guidelines ask every organised editing activity for a wiki page under
    Organised_Editing/Activities, a notice to the affected community at least two
    weeks before mapping starts (as soon as practical in an emergency), and a link to
    the wiki page in each changeset comment.
    """

    @staticmethod
    def is_osm_wiki_url(url: Optional[str]) -> bool:
        return bool(url) and OSM_WIKI_URL_REGEX.match(url) is not None

    @staticmethod
    def is_http_url(url: Optional[str]) -> bool:
        if not url or any(c.isspace() for c in url):
            return False
        parsed = urlparse(url)
        return parsed.scheme in ("http", "https") and bool(parsed.netloc)

    @staticmethod
    async def get_oeg(project_id: int, db: Database) -> ProjectOEGDTO:
        return await ProjectOEG.get_dto(project_id, db)

    @staticmethod
    async def save_oeg(
        project_id: int, oeg_dto: UpdateProjectOEGDTO, user_id: int, db: Database
    ) -> ProjectOEGDTO:
        """Validates and stores a project's OEG details, and the publish check answer
        when one is given"""
        if oeg_dto.wiki_url and not ProjectOEGService.is_osm_wiki_url(oeg_dto.wiki_url):
            raise ProjectOEGServiceError(
                "InvalidWikiUrl- The documentation link must be a page on wiki.openstreetmap.org"
            )
        if oeg_dto.community_notice_url and not ProjectOEGService.is_http_url(
            oeg_dto.community_notice_url
        ):
            raise ProjectOEGServiceError(
                "InvalidCommunityNoticeUrl- The community notice link must be a web address"
            )
        if (
            oeg_dto.community_notified_on
            and oeg_dto.community_notified_on > date.today()
        ):
            raise ProjectOEGServiceError(
                "InvalidCommunityNotifiedOn- The community notice date cannot be in the future"
            )

        declaration = None
        if oeg_dto.declaration:
            try:
                declaration = OEGDeclaration[oeg_dto.declaration.upper()]
            except KeyError:
                raise ProjectOEGServiceError(
                    f"InvalidDeclaration- Unknown answer {oeg_dto.declaration}"
                )

        existing = await ProjectOEG.get_row(project_id, db)
        resulting_declaration = declaration or (
            OEGDeclaration(existing["declaration"])
            if existing and existing["declaration"] is not None
            else None
        )
        if resulting_declaration == OEGDeclaration.FOLLOWED:
            await ProjectOEGService._check_followed(project_id, oeg_dto, db)

        await ProjectOEG.upsert(
            project_id,
            wiki_url=oeg_dto.wiki_url,
            community_notice_url=oeg_dto.community_notice_url,
            community_notified_on=oeg_dto.community_notified_on,
            is_emergency=oeg_dto.is_emergency,
            declaration=declaration,
            user_id=user_id,
            db=db,
        )
        return await ProjectOEG.get_dto(project_id, db)

    @staticmethod
    async def _check_followed(project_id: int, oeg_dto: UpdateProjectOEGDTO, db):
        """Saying the guidelines were followed means both artefacts exist"""
        wiki_url = oeg_dto.wiki_url or await ProjectOEG.get_campaign_wiki_url(
            project_id, db
        )
        if not wiki_url:
            raise ProjectOEGServiceError(
                "WikiUrlRequired- Add the link to the activity's OSM wiki page"
            )
        if not oeg_dto.community_notice_url:
            raise ProjectOEGServiceError(
                "CommunityNoticeRequired- Add the link to the post that told the local community"
            )
        if not oeg_dto.community_notified_on:
            raise ProjectOEGServiceError(
                "CommunityNotifiedOnRequired- Add the date the local community was told"
            )

    @staticmethod
    async def is_publish_allowed(project, new_status: str, db: Database) -> bool:
        """A project going live for the first time needs an OEG answer.
        Sandbox projects never edit OSM, and projects that are already published
        are not blocked here (their managers are prompted in the UI instead)."""
        if new_status != ProjectStatus.PUBLISHED.name:
            return True
        if project.status == ProjectStatus.PUBLISHED.value or project.sandbox:
            return True
        return await ProjectOEG.has_declaration(project.id, db)

    @staticmethod
    async def get_projects_missing_declaration(
        db: Database, page: int = 1, organisation_id: Optional[int] = None
    ) -> ProjectOEGMissingListDTO:
        return await ProjectOEG.get_published_projects_missing_declaration(
            db, page=max(page, 1), organisation_id=organisation_id
        )
