from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

from backend.models.dtos.stats_dto import Pagination


class ProjectOEGDTO(BaseModel):
    """Organised Editing Guidelines details of a project, as shown to everyone"""

    wiki_url: Optional[str] = Field(None, alias="wikiUrl")
    community_notice_url: Optional[str] = Field(None, alias="communityNoticeUrl")
    community_notified_on: Optional[date] = Field(None, alias="communityNotifiedOn")
    is_emergency: bool = Field(False, alias="isEmergency")
    declaration: Optional[str] = None
    declared_at: Optional[datetime] = Field(None, alias="declaredAt")

    class Config:
        populate_by_name = True


class UpdateProjectOEGDTO(BaseModel):
    """Request body for saving a project's Organised Editing Guidelines details"""

    wiki_url: Optional[str] = Field(None, alias="wikiUrl")
    community_notice_url: Optional[str] = Field(None, alias="communityNoticeUrl")
    community_notified_on: Optional[date] = Field(None, alias="communityNotifiedOn")
    is_emergency: bool = Field(False, alias="isEmergency")
    declaration: Optional[str] = None

    class Config:
        populate_by_name = True

    @field_validator("wiki_url", "community_notice_url", "declaration", mode="before")
    @classmethod
    def blank_to_none(cls, value):
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value


class ProjectOEGMissingDTO(BaseModel):
    """A published project with no Organised Editing Guidelines answer"""

    project_id: int = Field(alias="projectId")
    name: Optional[str] = None
    organisation_name: Optional[str] = Field(None, alias="organisationName")
    author: Optional[str] = None
    created: Optional[datetime] = None
    last_updated: Optional[datetime] = Field(None, alias="lastUpdated")
    wiki_url: Optional[str] = Field(None, alias="wikiUrl")

    class Config:
        populate_by_name = True


class ProjectOEGMissingListDTO(BaseModel):
    """Paginated list of published projects with no Organised Editing Guidelines answer"""

    projects: List[ProjectOEGMissingDTO] = Field(default_factory=list)
    pagination: Optional[Pagination] = None

    class Config:
        populate_by_name = True
