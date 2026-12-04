import re
from datetime import date
from typing import Optional

from databases import Database
from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    false,
)

from backend.db import Base
from backend.models.dtos.project_oeg_dto import (
    ProjectOEGDTO,
    ProjectOEGMissingDTO,
    ProjectOEGMissingListDTO,
)
from backend.models.dtos.stats_dto import Pagination
from backend.models.postgis.statuses import OEGDeclaration, ProjectStatus
from backend.models.postgis.utils import timestamp

# OSM wiki pages, on the wiki itself or behind the official osm.wiki short domain
OSM_WIKI_URL_REGEX = re.compile(
    r"^https?://(wiki\.openstreetmap\.org|osm\.wiki)/\S+$", re.IGNORECASE
)
OSM_WIKI_URL_SQL_PATTERN = r"^https?://(wiki\.openstreetmap\.org|osm\.wiki)/\S+$"


class ProjectOEG(Base):
    """Organised Editing Guidelines details of a project: the activity's wiki page,
    the community notice, and how the project manager answered the publish check"""

    __tablename__ = "project_oeg"

    project_id = Column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True
    )
    wiki_url = Column(String)
    community_notice_url = Column(String)
    community_notified_on = Column(Date)
    is_emergency = Column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    declaration = Column(Integer)  # OEGDeclaration, null until answered
    declared_by = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"))
    declared_at = Column(DateTime)

    @staticmethod
    async def get_row(project_id: int, db: Database):
        query = "SELECT * FROM project_oeg WHERE project_id = :project_id"
        return await db.fetch_one(query, {"project_id": project_id})

    @staticmethod
    def row_as_dto(row) -> ProjectOEGDTO:
        if row is None:
            return ProjectOEGDTO()
        return ProjectOEGDTO(
            wiki_url=row["wiki_url"],
            community_notice_url=row["community_notice_url"],
            community_notified_on=row["community_notified_on"],
            is_emergency=row["is_emergency"],
            declaration=(
                OEGDeclaration(row["declaration"]).name
                if row["declaration"] is not None
                else None
            ),
            declared_at=row["declared_at"],
        )

    @staticmethod
    async def get_dto(project_id: int, db: Database) -> ProjectOEGDTO:
        """Public OEG details; an empty DTO when nothing has been saved yet"""
        return ProjectOEG.row_as_dto(await ProjectOEG.get_row(project_id, db))

    @staticmethod
    async def get_campaign_wiki_url(project_id: int, db: Database) -> Optional[str]:
        """The wiki URL of the project's campaigns, but only when they agree on one"""
        query = """
            SELECT MIN(c.url) AS url
            FROM campaigns c
            JOIN campaign_projects cp ON cp.campaign_id = c.id
            WHERE cp.project_id = :project_id
            AND c.url ~* :pattern
            HAVING COUNT(DISTINCT c.url) = 1
        """
        row = await db.fetch_one(
            query, {"project_id": project_id, "pattern": OSM_WIKI_URL_SQL_PATTERN}
        )
        return row["url"] if row else None

    @staticmethod
    async def get_effective_wiki_url(project_id: int, db: Database) -> Optional[str]:
        """The activity's wiki page: the project's own link, else its campaign's"""
        query = """
            SELECT COALESCE(
                (SELECT wiki_url FROM project_oeg WHERE project_id = :project_id),
                (
                    SELECT MIN(c.url)
                    FROM campaigns c
                    JOIN campaign_projects cp ON cp.campaign_id = c.id
                    WHERE cp.project_id = :project_id
                    AND c.url ~* :pattern
                    HAVING COUNT(DISTINCT c.url) = 1
                )
            ) AS wiki_url
        """
        row = await db.fetch_one(
            query, {"project_id": project_id, "pattern": OSM_WIKI_URL_SQL_PATTERN}
        )
        return row["wiki_url"] if row else None

    @staticmethod
    async def has_declaration(project_id: int, db: Database) -> bool:
        query = """
            SELECT 1 FROM project_oeg
            WHERE project_id = :project_id AND declaration IS NOT NULL
        """
        return await db.fetch_one(query, {"project_id": project_id}) is not None

    @staticmethod
    async def upsert(
        project_id: int,
        wiki_url: Optional[str],
        community_notice_url: Optional[str],
        community_notified_on: Optional[date],
        is_emergency: bool,
        declaration: Optional[OEGDeclaration],
        user_id: int,
        db: Database,
    ):
        """Saves the OEG details. A missing declaration keeps the stored answer, so
        editing the links later doesn't undo the publish check."""
        query = """
            INSERT INTO project_oeg (
                project_id, wiki_url, community_notice_url, community_notified_on,
                is_emergency, declaration, declared_by, declared_at
            )
            VALUES (
                :project_id, :wiki_url, :community_notice_url, :community_notified_on,
                :is_emergency, :declaration, :declared_by, :declared_at
            )
            ON CONFLICT (project_id) DO UPDATE SET
                wiki_url = EXCLUDED.wiki_url,
                community_notice_url = EXCLUDED.community_notice_url,
                community_notified_on = EXCLUDED.community_notified_on,
                is_emergency = EXCLUDED.is_emergency,
                declaration = COALESCE(EXCLUDED.declaration, project_oeg.declaration),
                declared_by = CASE WHEN EXCLUDED.declaration IS NULL
                    THEN project_oeg.declared_by ELSE EXCLUDED.declared_by END,
                declared_at = CASE WHEN EXCLUDED.declaration IS NULL
                    THEN project_oeg.declared_at ELSE EXCLUDED.declared_at END
        """
        await db.execute(
            query,
            {
                "project_id": project_id,
                "wiki_url": wiki_url,
                "community_notice_url": community_notice_url,
                "community_notified_on": community_notified_on,
                "is_emergency": is_emergency,
                "declaration": declaration.value if declaration else None,
                "declared_by": user_id if declaration else None,
                "declared_at": timestamp() if declaration else None,
            },
        )

    @staticmethod
    async def copy_wiki_url(from_project_id: int, to_project_id: int, db: Database):
        """Used when cloning: the clone usually belongs to the same activity, but its
        project manager still has to answer the publish check themselves"""
        query = """
            INSERT INTO project_oeg (project_id, wiki_url, is_emergency)
            SELECT :to_project_id, wiki_url, false
            FROM project_oeg
            WHERE project_id = :from_project_id AND wiki_url IS NOT NULL
        """
        await db.execute(
            query,
            {"from_project_id": from_project_id, "to_project_id": to_project_id},
        )

    @staticmethod
    async def get_published_projects_missing_declaration(
        db: Database,
        page: int = 1,
        per_page: int = 50,
        organisation_id: Optional[int] = None,
    ) -> ProjectOEGMissingListDTO:
        """Published, non-sandbox projects whose manager never answered the check"""
        filters = """
            p.status = :published
            AND p.sandbox = false
            AND po.declaration IS NULL
        """
        values = {"published": ProjectStatus.PUBLISHED.value}
        if organisation_id is not None:
            filters += " AND p.organisation_id = :organisation_id"
            values["organisation_id"] = organisation_id

        count_query = f"""
            SELECT COUNT(*) AS total
            FROM projects p
            LEFT JOIN project_oeg po ON po.project_id = p.id
            WHERE {filters}
        """
        total = (await db.fetch_one(count_query, values))["total"]

        list_query = f"""
            SELECT
                p.id AS project_id,
                pi.name,
                o.name AS organisation_name,
                u.username AS author,
                p.created,
                p.last_updated,
                po.wiki_url
            FROM projects p
            LEFT JOIN project_oeg po ON po.project_id = p.id
            LEFT JOIN project_info pi
                ON pi.project_id = p.id AND pi.locale = p.default_locale
            LEFT JOIN organisations o ON o.id = p.organisation_id
            LEFT JOIN users u ON u.id = p.author_id
            WHERE {filters}
            ORDER BY p.last_updated DESC NULLS LAST, p.id DESC
            LIMIT :limit OFFSET :offset
        """
        rows = await db.fetch_all(
            list_query,
            {**values, "limit": per_page, "offset": (page - 1) * per_page},
        )
        return ProjectOEGMissingListDTO(
            projects=[ProjectOEGMissingDTO(**dict(row)) for row in rows],
            pagination=Pagination.from_total_count(page, per_page, total),
        )
