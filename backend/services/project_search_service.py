import math
from typing import List

import geojson
import pandas as pd
from aiocache import Cache, cached
from databases import Database
from geoalchemy2 import shape
from loguru import logger
from shapely.geometry import Polygon, box

from backend.api.utils import validate_date_input
from backend.exceptions import NotFound
from backend.models.dtos.project_dto import (
    ListSearchResultDTO,
    Pagination,
    ProjectSearchBBoxDTO,
    ProjectSearchDTO,
    ProjectSearchResultsDTO,
)
from backend.models.dtos.campaign_dto import ListCampaignDTO
from backend.models.postgis.project import Project, ProjectInfo
from backend.models.postgis.mapping_level import MappingLevel
from backend.models.postgis.statuses import (
    MappingTypes,
    ProjectDifficulty,
    ProjectPriority,
    ProjectStatus,
    TaskStatus,
    TeamRoles,
    UserRole,
)
from backend.models.postgis.utils import escape_like
from backend.services.users.user_service import UserService

# search_cache = TTLCache(maxsize=128, ttl=300)
# csv_download_cache = TTLCache(maxsize=16, ttl=600)

# max area allowed for passed in bbox, calculation shown to help future maintenance
# client resolution (mpp)* arbitrary large map size on a large screen in pixels * 50% buffer, all squared
MAX_AREA = math.pow(1250 * 4275 * 1.5, 2)


class ProjectSearchServiceError(Exception):
    """Custom Exception to notify callers an error occurred when handling mapping"""

    def __init__(self, message):
        logger.debug(message)


class BBoxTooBigError(Exception):
    """Custom Exception to notify callers an error occurred when handling mapping"""

    def __init__(self, message):
        logger.debug(message)


class ProjectSearchService:
    @staticmethod
    async def create_search_query(db, user=None, as_csv: bool = False):
        # Base query for fetching project details
        if as_csv:
            query = """
                SELECT
                    p.id AS id,
                    p.priority,
                    p.difficulty,
                    p.default_locale,
                    p.status,
                    p.sandbox,
                    p.database,
                    p.last_updated,
                    p.due_date,
                    p.total_tasks,
                    p.tasks_mapped,
                    p.tasks_validated,
                    p.tasks_bad_imagery,
                    u.name AS author_name,
                    u.username AS author_username,
                    o.name AS organisation_name,
                    ROUND(
                        COALESCE(
                            (p.tasks_mapped + p.tasks_validated) * 100.0 /
                            NULLIF(p.total_tasks - p.tasks_bad_imagery, 0),
                            0
                        ),
                        2
                    ) AS percent_mapped,
                    ROUND(COALESCE(
                        p.tasks_validated * 100.0 / NULLIF(p.total_tasks - p.tasks_bad_imagery, 0), 0
                    ), 2) AS percent_validated,
                    ROUND(CAST(COALESCE(
                        ST_Area(p.geometry::geography) / 1000000, 0
                    ) AS numeric), 3) AS total_area,
                    p.country,
                    p.created AS creation_date
                FROM projects p
                LEFT JOIN organisations o ON o.id = p.organisation_id
                LEFT JOIN users u ON u.id = p.author_id
                WHERE p.geometry IS NOT NULL
            """

        else:
            query = """
            SELECT
                p.id AS id,
                p.difficulty,
                p.priority,
                p.default_locale,
                ST_AsGeoJSON(p.centroid) AS centroid,
                p.organisation_id,
                p.tasks_bad_imagery,
                p.tasks_mapped,
                p.tasks_validated,
                p.status,
                p.sandbox,
                p.database,
                p.total_tasks,
                p.last_updated,
                p.due_date,
                p.country,
                p.mapping_types,
                u.name AS author_name,
                u.username AS author_username,
                o.name AS organisation_name,
                o.logo AS organisation_logo
            FROM projects p
            LEFT JOIN organisations o ON o.id = p.organisation_id
            LEFT JOIN users u ON u.id = p.author_id
            WHERE p.geometry IS NOT NULL
            """

        count_base = """
            SELECT COUNT(*) FROM projects p
            LEFT JOIN organisations o ON o.id = p.organisation_id
            LEFT JOIN users u ON u.id = p.author_id
            WHERE p.geometry IS NOT NULL
        """
        # Lightweight query for map results: only the columns the map needs
        # (id, priority, centroid). Reduced coordinate precision (5 dp, ~1 m) keeps
        # the payload small. The org/user joins mirror the main query so org
        # filters resolve; the planner eliminates them when they are unused.
        map_base = """
            SELECT
                p.id AS id,
                p.priority,
                ST_AsGeoJSON(p.centroid, 5) AS centroid
            FROM projects p
            LEFT JOIN organisations o ON o.id = p.organisation_id
            LEFT JOIN users u ON u.id = p.author_id
            WHERE p.geometry IS NOT NULL
        """
        filters = []
        params = {}
        if user is None:
            filters.append("p.private = :private")
            params["private"] = False
        if user is not None:
            if user.role != UserRole.ADMIN.value:
                # Fetch project_ids for user's teams
                team_projects_query = """
                SELECT p.id
                FROM projects p
                JOIN project_teams pt ON pt.project_id = p.id
                JOIN teams t ON t.id = pt.team_id
                JOIN team_members tm ON tm.team_id = t.id
                WHERE tm.user_id = :user_id
                """
                team_projects = await db.fetch_all(
                    team_projects_query, {"user_id": user.id}
                )
                # Fetch project_ids for user's organisations
                org_projects_query = """
                SELECT p.id
                FROM projects p
                JOIN organisations o ON o.id = p.organisation_id
                JOIN organisation_managers om ON om.organisation_id = o.id
                WHERE om.user_id = :user_id
                """
                org_projects = await db.fetch_all(
                    org_projects_query, {"user_id": user.id}
                )

                # Combine and deduplicate project IDs
                project_ids = tuple(
                    set(
                        [row["id"] for row in team_projects]
                        + [row["id"] for row in org_projects]
                    )
                )
                if project_ids:
                    filters.append("p.private = :private OR p.id = ANY(:project_ids)")
                    params["private"] = False
                    params["project_ids"] = list(project_ids)
                else:
                    filters.append("p.private = :private")
                    params["private"] = False
        if filters:
            auth_clause = " AND (" + " AND ".join(filters) + ")"
            query += auth_clause
            count_base += auth_clause
            map_base += auth_clause

        return query, count_base, map_base, params

    @staticmethod
    async def create_result_dto(
        project, preferred_locale, total_contributors, db: Database
    ):
        project_info_dto = await ProjectInfo.get_dto_for_locale(
            db, project.id, preferred_locale, project.default_locale
        )

        list_dto = ListSearchResultDTO()
        list_dto.project_id = project.id
        list_dto.locale = project_info_dto.locale
        list_dto.name = project_info_dto.name
        list_dto.priority = ProjectPriority(project.priority).name
        list_dto.difficulty = ProjectDifficulty(project.difficulty).name
        list_dto.short_description = project_info_dto.short_description
        list_dto.last_updated = project.last_updated
        list_dto.due_date = project.due_date
        list_dto.percent_mapped = Project.calculate_tasks_percent(
            "mapped",
            project.tasks_mapped,
            project.tasks_validated,
            project.total_tasks,
            project.tasks_bad_imagery,
        )
        list_dto.percent_validated = Project.calculate_tasks_percent(
            "validated",
            project.tasks_mapped,
            project.tasks_validated,
            project.total_tasks,
            project.tasks_bad_imagery,
        )
        list_dto.status = ProjectStatus(project.status).name
        list_dto.active_mappers = await Project.get_active_mappers(project.id, db)
        list_dto.total_contributors = total_contributors
        list_dto.country = project.country
        list_dto.sandbox = project.sandbox
        list_dto.database = project.database
        list_dto.author = project.author_name or project.author_username
        list_dto.organisation_name = project.organisation_name
        list_dto.organisation_logo = project.organisation_logo
        list_dto.campaigns = await Project.get_project_campaigns(project.id, db)
        return list_dto

    @staticmethod
    async def _build_list_result_dtos(
        projects, preferred_locale: str, db: Database
    ) -> List[ListSearchResultDTO]:
        """Build list-view DTOs for a page of projects using batched queries.

        Replaces the previous per-project N+1 (localised info, active mappers,
        campaigns and total contributors were each fetched one project at a
        time) with a single query per concern across the whole page.
        """
        if not projects:
            return []

        project_ids = [p.id for p in projects]

        # 1) Localised name / short description. Mirrors
        # ProjectInfo.get_dto_for_locale: use the requested locale when present,
        # otherwise the project's default locale, with per-field fallback to the
        # default locale for partial translations. Fetch the requested locale and
        # every project's default locale, then resolve per project in Python.
        locales = {p.default_locale for p in projects}
        if preferred_locale:
            locales.add(preferred_locale)
        info_rows = await db.fetch_all(
            """
            SELECT project_id, locale, name, short_description
            FROM project_info
            WHERE project_id = ANY(:ids) AND locale = ANY(:locales)
            """,
            {"ids": project_ids, "locales": list(locales)},
        )
        info_by_pid = {}
        for row in info_rows:
            info_by_pid.setdefault(row["project_id"], {})[row["locale"]] = row

        # 2) Active mappers (locked tasks as a proxy) per project.
        mapper_rows = await db.fetch_all(
            """
            SELECT project_id, COUNT(DISTINCT locked_by) AS active_mappers
            FROM tasks
            WHERE project_id = ANY(:ids)
            AND task_status IN (:locked_for_mapping, :locked_for_validation)
            GROUP BY project_id
            """,
            {
                "ids": project_ids,
                "locked_for_mapping": TaskStatus.LOCKED_FOR_MAPPING.value,
                "locked_for_validation": TaskStatus.LOCKED_FOR_VALIDATION.value,
            },
        )
        mappers_by_pid = {r["project_id"]: r["active_mappers"] for r in mapper_rows}

        # 3) Campaigns per project.
        campaign_rows = await db.fetch_all(
            """
            SELECT cp.project_id, c.id, c.name
            FROM campaign_projects cp
            JOIN campaigns c ON c.id = cp.campaign_id
            WHERE cp.project_id = ANY(:ids)
            """,
            {"ids": project_ids},
        )
        campaigns_by_pid = {}
        for row in campaign_rows:
            campaigns_by_pid.setdefault(row["project_id"], []).append(
                ListCampaignDTO(id=row["id"], name=row["name"])
            )

        # 4) Total contributors per project.
        contrib_rows = await db.fetch_all(
            """
            SELECT p.id AS id, COUNT(DISTINCT th.user_id) AS total
            FROM projects p
            LEFT JOIN task_history th
                ON th.project_id = p.id AND th.action != 'COMMENT'
            WHERE p.id = ANY(:ids)
            GROUP BY p.id
            """,
            {"ids": project_ids},
        )
        contrib_by_pid = {r["id"]: r["total"] for r in contrib_rows}

        results = []
        for project in projects:
            locale_map = info_by_pid.get(project.id, {})
            default_locale = project.default_locale
            requested_row = (
                locale_map.get(preferred_locale) if preferred_locale else None
            )
            default_row = locale_map.get(default_locale)

            if requested_row is None:
                # No info for the requested locale: use the default locale's info.
                resolved_locale = default_locale
                name = default_row["name"] if default_row else ""
                short_description = (
                    default_row["short_description"] if default_row else ""
                )
            elif preferred_locale == default_locale:
                resolved_locale = requested_row["locale"]
                name = requested_row["name"]
                short_description = requested_row["short_description"]
            else:
                # Partial translation: prefer the requested locale, fall back to
                # the default locale on a per-field basis when a field is empty.
                resolved_locale = requested_row["locale"]
                name = requested_row["name"] or (
                    default_row["name"] if default_row else None
                )
                short_description = requested_row["short_description"] or (
                    default_row["short_description"] if default_row else None
                )

            list_dto = ListSearchResultDTO()
            list_dto.project_id = project.id
            list_dto.locale = resolved_locale
            list_dto.name = name
            list_dto.short_description = short_description
            list_dto.priority = ProjectPriority(project.priority).name
            list_dto.difficulty = ProjectDifficulty(project.difficulty).name
            list_dto.last_updated = project.last_updated
            list_dto.due_date = project.due_date
            list_dto.percent_mapped = Project.calculate_tasks_percent(
                "mapped",
                project.tasks_mapped,
                project.tasks_validated,
                project.total_tasks,
                project.tasks_bad_imagery,
            )
            list_dto.percent_validated = Project.calculate_tasks_percent(
                "validated",
                project.tasks_mapped,
                project.tasks_validated,
                project.total_tasks,
                project.tasks_bad_imagery,
            )
            list_dto.status = ProjectStatus(project.status).name
            list_dto.active_mappers = mappers_by_pid.get(project.id, 0)
            list_dto.total_contributors = contrib_by_pid.get(project.id, 0)
            list_dto.country = project.country
            list_dto.sandbox = project.sandbox
            list_dto.database = project.database
            list_dto.author = project.author_name or project.author_username
            list_dto.organisation_name = project.organisation_name
            list_dto.organisation_logo = project.organisation_logo
            list_dto.campaigns = campaigns_by_pid.get(project.id, [])
            results.append(list_dto)

        return results

    @staticmethod
    async def get_total_contributions(
        project_ids: List[int], db: Database
    ) -> List[int]:
        """Fetch total contributions for given project IDs."""
        if not project_ids:
            return []

        query = """
        SELECT
            p.id AS id,
            COUNT(DISTINCT th.user_id) AS total
        FROM projects p
        LEFT JOIN task_history th ON th.project_id = p.id
            AND th.action != 'COMMENT'
        WHERE p.id = ANY(:project_ids)
        GROUP BY p.id
        """

        params = {"project_ids": project_ids}

        result = await db.fetch_all(query, params)

        return [row["total"] for row in result]

    @staticmethod
    async def get_managed_projects(user_id, db):
        org_projects_query = """
        SELECT p.id AS id
        FROM projects p
        JOIN organisations o ON o.id = p.organisation_id
        JOIN organisation_managers om ON om.organisation_id = o.id
        WHERE om.user_id = :user_id
        """
        orgs_projects_ids = await db.fetch_all(org_projects_query, {"user_id": user_id})

        team_projects_query = """
        SELECT pt.project_id AS id
        FROM project_teams pt
        JOIN team_members tm ON tm.team_id = pt.team_id
        WHERE tm.user_id = :user_id
        AND pt.role = :project_manager_role
        AND tm.active = TRUE
        """
        team_project_ids = await db.fetch_all(
            team_projects_query,
            {
                "user_id": user_id,
                "project_manager_role": TeamRoles.PROJECT_MANAGER.value,
            },
        )
        author_projects_query = """
        SELECT p.id AS id
        FROM projects p
        WHERE p.author_id = :user_id
        """
        author_project_ids = await db.fetch_all(
            author_projects_query, {"user_id": user_id}
        )

        project_ids = tuple(
            set(
                [row["id"] for row in orgs_projects_ids]
                + [row["id"] for row in team_project_ids]
                + [row["id"] for row in author_project_ids]
            )
        )
        return project_ids

    def csv_cache_key_builder(func, *args, **kwargs):
        args_without_db = args[:-2]
        return f"{func.__name__}:{args_without_db}:{kwargs}"

    @staticmethod
    @cached(cache=Cache.MEMORY, key_builder=csv_cache_key_builder, ttl=3600)
    async def search_projects_as_csv(
        search_dto: ProjectSearchDTO, user, db: Database, as_csv: bool = False
    ) -> str:
        if user:
            user = await UserService.get_user_by_id(user, db)
        all_results = await ProjectSearchService._filter_projects(
            search_dto, user, db, as_csv
        )
        rows = [dict(row) for row in all_results]
        is_user_admin = user is not None and user.role == UserRole.ADMIN.value
        for row in rows:
            row["priority"] = ProjectPriority(row["priority"]).name
            row["difficulty"] = ProjectDifficulty(row["difficulty"]).name
            row["status"] = ProjectStatus(row["status"]).name
            row["total_area"] = round(row["total_area"], 3)
            row["total_contributors"] = await Project.get_project_total_contributions(
                row["id"], db
            )
            row["author"] = row["author_name"] or row["author_username"]

            project_name_query = """
                SELECT COALESCE(
                    (SELECT pi.name
                    FROM project_info pi
                    WHERE pi.project_id = :project_id
                    AND pi.locale = :locale
                    LIMIT 1),
                    (SELECT pi.name
                    FROM project_info pi
                    WHERE pi.project_id = :project_id
                    AND pi.locale = 'en'
                    LIMIT 1)
                ) AS name
            """

            result = await db.fetch_one(
                project_name_query,
                {
                    "project_id": row["id"],
                    "locale": search_dto.preferred_locale or "en",
                },
            )

            row["project_name"] = result["name"] if result else None

            if is_user_admin:
                query = """
                SELECT p.name
                FROM project_partnerships pp
                JOIN partners p ON pp.partner_id = p.id
                WHERE pp.project_id = :project_id
                GROUP BY pp.project_id, p.name
                """
                partners_names = await db.fetch_all(
                    query=query, values={"project_id": row["id"]}
                )
                row["partner_names"] = [record["name"] for record in partners_names]

        df = pd.json_normalize(rows)
        columns_to_drop = [
            "default_locale",
            "tasks_bad_imagery",
            "tasks_mapped",
            "tasks_validated",
            "total_tasks",
            "author_name",
            "author_username",
        ]

        colummns_to_rename = {
            "id": "projectId",
            "organisation_name": "organisationName",
            "last_updated": "lastUpdated",
            "due_date": "dueDate",
            "percent_mapped": "percentMapped",
            "percent_validated": "percentValidated",
            "total_area": "totalArea",
            "total_contributors": "totalContributors",
            "partner_names": "partnerNames",
            "author_name": "author",
            "project_name": "name",
        }

        df.drop(
            columns=columns_to_drop,
            inplace=True,
            axis=1,
        )
        df.rename(columns=colummns_to_rename, inplace=True)
        cols_order = ["projectId", "name"] + [
            col for col in df.columns if col not in ["projectId", "name"]
        ]
        df = df[cols_order]
        return df.to_csv(index=False)

    @staticmethod
    # @cached(cache=Cache.MEMORY, key_builder=cache_key_builder, ttl=300)
    async def search_projects(
        search_dto: ProjectSearchDTO, user, db
    ) -> ProjectSearchResultsDTO:
        """Searches all projects for matches to the criteria provided by the user"""
        (
            all_results,
            paginated_results,
            pagination_dto,
        ) = await ProjectSearchService._filter_projects(search_dto, user, db)
        if pagination_dto.total == 0:
            raise NotFound(sub_code="PROJECTS_NOT_FOUND")

        dto = ProjectSearchResultsDTO()
        dto.results = await ProjectSearchService._build_list_result_dtos(
            paginated_results, search_dto.preferred_locale, db
        )
        dto.pagination = pagination_dto
        if search_dto.omit_map_results:
            return dto

        features = []
        for project in all_results:
            # This loop creates a geojson feature collection so you can see all active projects on the map
            properties = {
                "projectId": project.id,
                "priority": ProjectPriority(project.priority).name,
            }
            # centroid = project.centroid
            feature = geojson.Feature(
                geometry=geojson.loads(project.centroid), properties=properties
            )
            features.append(feature)
        feature_collection = geojson.FeatureCollection(features)
        dto.map_results = feature_collection
        return dto

    async def _filter_projects(
        search_dto: ProjectSearchDTO, user, db: Database, as_csv: bool = False
    ):
        (
            base_query,
            count_base,
            map_base,
            params,
        ) = await ProjectSearchService.create_search_query(db, user, as_csv)
        # Initialize filter list and parameters dictionary
        filters = []
        if search_dto.preferred_locale or search_dto.text_search:
            subquery_filters = []
            if search_dto.preferred_locale:
                subquery_filters.append("locale IN (:preferred_locale, 'en')")
                params["preferred_locale"] = search_dto.preferred_locale

            if search_dto.text_search:
                search_text = "".join(
                    char
                    for char in search_dto.text_search
                    if char not in "@|&!><\\():'"
                )
                tsquery_search = " & ".join([x for x in search_text.split(" ") if x])
                ilike_search = f"%{escape_like(search_text)}%"

                subquery_filters.append(
                    """
                    (text_searchable @@ to_tsquery('english', :tsquery_search)
                    OR name ILIKE :text_search)
                    """
                )
                params["tsquery_search"] = tsquery_search
                params["text_search"] = ilike_search

            filters.append(
                """
                p.id = ANY(
                    SELECT project_id
                    FROM project_info
                    WHERE {}
                )
                """.format(
                    " AND ".join(subquery_filters)
                )
            )

        if search_dto.project_statuses:
            statuses = [
                ProjectStatus[status].value for status in search_dto.project_statuses
            ]
            if not user:
                # Remove DRAFT for non-logged-in users
                statuses_without_draft = [
                    s for s in statuses if s != ProjectStatus.DRAFT.value
                ]
                if statuses_without_draft:
                    filters.append("p.status = ANY(:statuses_without_draft)")
                    params["statuses_without_draft"] = tuple(statuses_without_draft)
                else:
                    # If only DRAFT was specified, show no projects
                    filters.append("FALSE")
            elif user.role == UserRole.ADMIN.value:
                # Admins see all projects with specified statuses
                filters.append("p.status = ANY(:statuses)")
                params["statuses"] = tuple(statuses)
            else:
                draft_status = ProjectStatus.DRAFT.value
                if draft_status in statuses:
                    managed_projects = await ProjectSearchService.get_managed_projects(
                        user.id, db
                    )
                    if managed_projects:
                        # Allow all statuses, but restrict DRAFT to managed projects only.
                        filters.append(
                            (
                                "p.status = ANY(:statuses) "
                                "AND (p.status != :draft_status "
                                "OR p.id = ANY(:managed_projects) "
                                "OR p.author_id = :author_id)"
                            )
                        )
                        params["statuses"] = tuple(statuses)
                        params["draft_status"] = draft_status
                        params["managed_projects"] = managed_projects
                        params["author_id"] = user.id
                    else:
                        # If no managed projects, exclude DRAFT
                        filters.append(
                            "p.status = ANY(:statuses) AND p.status != :draft_status"
                        )
                        params["statuses"] = tuple(statuses)
                        params["draft_status"] = draft_status
                else:
                    # If DRAFT not in statuses, apply filter normally
                    filters.append("p.status = ANY(:statuses)")
                    params["statuses"] = tuple(statuses)
        else:
            # Default to published if no statuses and no created_by
            if not search_dto.created_by:
                filters.append("p.status = :published_status")
                params["published_status"] = ProjectStatus.PUBLISHED.value

        if not search_dto.based_on_user_interests:
            if search_dto.interests:
                filters.append(
                    "p.id IN (SELECT project_id FROM project_interests WHERE interest_id = ANY(:interests))"
                )
                params["interests"] = tuple(search_dto.interests)
        else:
            user_interest_query = """
                    SELECT interest_id
                    FROM user_interests
                    WHERE user_id = :user_id
                """
            results = await db.fetch_all(
                query=user_interest_query, values={"user_id": user.id}
            )
            user_interests = (
                [record["interest_id"] for record in results] if results else []
            )
            filters.append(
                "p.id IN (SELECT project_id FROM project_interests WHERE interest_id = ANY(:user_interests))"
            )
            params["user_interests"] = tuple(user_interests)

        if search_dto.created_by:
            filters.append("p.author_id = :created_by")
            params["created_by"] = search_dto.created_by

        if search_dto.mapped_by:
            mapped_projects = await UserService.get_projects_mapped(
                search_dto.mapped_by, db
            )
            filters.append("p.id = ANY(:mapped_projects)")
            params["mapped_projects"] = tuple(mapped_projects)

        if search_dto.favorited_by:
            favorited_projects = []
            if user:
                query = """
                    SELECT project_id
                    FROM project_favorites
                    WHERE user_id = :user_id
                """
                results = await db.fetch_all(query=query, values={"user_id": user.id})
                favorited_projects = [record["project_id"] for record in results]
            filters.append("p.id  = ANY(:favorited_projects)")
            params["favorited_projects"] = tuple(favorited_projects)

        if search_dto.difficulty and search_dto.difficulty.upper() != "ALL":
            filters.append("p.difficulty = :difficulty")
            params["difficulty"] = ProjectDifficulty[search_dto.difficulty].value

        if search_dto.action and search_dto.action != "any":
            if search_dto.action == "map":
                mapping_project_ids = await ProjectSearchService.filter_projects_to_map(
                    user, db
                )
                filters.append("p.id = ANY(:mapping_project_ids)")
                params["mapping_project_ids"] = tuple(mapping_project_ids)

            elif search_dto.action == "validate":
                validation_project_ids = (
                    await ProjectSearchService.filter_projects_to_validate(user, db)
                )
                filters.append("p.id = ANY(:validation_project_ids)")
                params["validation_project_ids"] = tuple(validation_project_ids)

        if search_dto.imagery:
            if search_dto.imagery.lower() == "custom":
                filters.append("p.imagery LIKE :imagery")
                params["imagery"] = "https://%"
            else:
                filters.append("p.imagery = :imagery")
                params["imagery"] = search_dto.imagery

        if search_dto.organisation_name:
            filters.append("o.name = :organisation_name")
            params["organisation_name"] = search_dto.organisation_name

        if search_dto.organisation_id:
            filters.append("o.id = :organisation_id")
            params["organisation_id"] = int(search_dto.organisation_id)

        if search_dto.team_id:
            filters.append(
                "p.id IN (SELECT project_id FROM project_teams WHERE team_id = :team_id)"
            )
            params["team_id"] = int(search_dto.team_id)

        if search_dto.campaign:
            filters.append(
                "p.id IN (SELECT cp.project_id FROM campaign_projects cp "
                "JOIN campaigns c ON c.id = cp.campaign_id WHERE c.name = :campaign_name)"
            )
            params["campaign_name"] = search_dto.campaign

        if search_dto.mapping_types:
            if search_dto.mapping_types_exact:
                filters.append(
                    "p.mapping_types @> :mapping_types AND array_length(p.mapping_types, 1) = :mapping_length"
                )
                params["mapping_types"] = tuple(
                    MappingTypes[mapping_type].value
                    for mapping_type in search_dto.mapping_types
                )
                params["mapping_length"] = len(search_dto.mapping_types)
            else:
                filters.append("p.mapping_types && :mapping_types")
                params["mapping_types"] = tuple(
                    MappingTypes[mapping_type].value
                    for mapping_type in search_dto.mapping_types
                )

        if search_dto.country:
            filters.append(
                "LOWER(:country) = ANY(ARRAY(SELECT LOWER(c) FROM unnest(p.country) AS c))"
            )
            params["country"] = search_dto.country.lower()

        if search_dto.last_updated_gte:
            filters.append("p.last_updated >= :last_updated_gte")
            params["last_updated_gte"] = validate_date_input(
                search_dto.last_updated_gte
            )

        if search_dto.last_updated_lte:
            filters.append("p.last_updated <= :last_updated_lte")
            params["last_updated_lte"] = validate_date_input(
                search_dto.last_updated_lte
            )

        if search_dto.created_gte:
            filters.append("p.created >= :created_gte")
            params["created_gte"] = validate_date_input(search_dto.created_gte)

        if search_dto.created_lte:
            filters.append("p.created <= :created_lte")
            params["created_lte"] = validate_date_input(search_dto.created_lte)

        if search_dto.sandbox is not None:
            filters.append("p.sandbox = :sandbox")
            params["sandbox"] = search_dto.sandbox

            if search_dto.database:
                filters.append("p.database = :database")
                params["database"] = search_dto.database

        if search_dto.partner_id:
            partner_conditions = ["pp.partner_id = :partner_id"]
            params["partner_id"] = int(search_dto.partner_id)

            if search_dto.partnership_from:
                partnership_from = validate_date_input(search_dto.partnership_from)
                partner_conditions.append("pp.started_on <= :partnership_from")
                params["partnership_from"] = partnership_from

            if search_dto.partnership_to:
                partnership_to = validate_date_input(search_dto.partnership_to)
                partner_conditions.append(
                    "(pp.ended_on IS NULL OR pp.ended_on >= :partnership_to)"
                )
                params["partnership_to"] = partnership_to

            filters.append(
                """
                p.id = ANY(
                    SELECT pp.project_id
                    FROM project_partnerships pp
                    WHERE {}
                )
                """.format(
                    " AND ".join(partner_conditions)
                )
            )

        if search_dto.managed_by and user.role != UserRole.ADMIN.value:
            project_ids = await ProjectSearchService.get_managed_projects(user.id, db)
            if project_ids:
                filters.append("p.id = ANY(:managed_projects)")
                params["managed_projects"] = project_ids

        order_by_clause = ""

        if search_dto.order_by:
            order_by = search_dto.order_by

            if order_by == "percent_mapped":
                percent_mapped_sql = """
                    CASE
                        WHEN (p.total_tasks - p.tasks_bad_imagery) = 0 THEN 0
                        ELSE (p.tasks_mapped + p.tasks_validated) * 100
                        / (p.total_tasks - p.tasks_bad_imagery)
                    END
                """
                if search_dto.order_by_type == "DESC":
                    order_by_clause = f" ORDER BY {percent_mapped_sql} DESC"
                else:
                    order_by_clause = f" ORDER BY {percent_mapped_sql} ASC"

            elif order_by == "percent_validated":
                percent_validated_sql = """
                    CASE
                        WHEN (p.total_tasks - p.tasks_bad_imagery) = 0 THEN 0
                        ELSE p.tasks_validated * 100
                        / (p.total_tasks - p.tasks_bad_imagery)
                    END
                """
                if search_dto.order_by_type == "DESC":
                    order_by_clause = f" ORDER BY {percent_validated_sql} DESC"
                else:
                    order_by_clause = f" ORDER BY {percent_validated_sql} ASC"

            elif order_by == "due_date" and search_dto.order_by_type != "DESC":
                # Upcoming deadlines first (soonest first), then expired ones
                # (most recently expired first), then projects without a due
                # date. due_date is stored as naive UTC.
                order_by_clause = """
                    ORDER BY
                        CASE
                            WHEN p.due_date IS NULL THEN 2
                            WHEN p.due_date >= (now() AT TIME ZONE 'UTC') THEN 0
                            ELSE 1
                        END ASC,
                        CASE
                            WHEN p.due_date >= (now() AT TIME ZONE 'UTC')
                            THEN p.due_date
                        END ASC,
                        p.due_date DESC
                """

            else:
                order_by = Project.get_order_by_column(order_by)
                if search_dto.order_by_type == "DESC":
                    order_by += " DESC"
                order_by_clause = f" ORDER BY {order_by}"

            # For deterministic ordering and pagination consistency.
            if order_by not in ("id", "p.id"):
                order_by_clause += ", p.id DESC"

        filter_clause = " AND " + " AND ".join(filters) if filters else ""
        sql_query = base_query + filter_clause + order_by_clause
        count_query = count_base + filter_clause
        map_query = map_base + filter_clause

        page = search_dto.page
        per_page = 14
        offset = (page - 1) * per_page

        # CSV export needs every column for every matching row (no pagination).
        if as_csv:
            return await db.fetch_all(sql_query, values=params)

        all_results = []
        if not search_dto.omit_map_results:
            # Map results: fetch only id/priority/centroid for every matching
            # project via the lightweight query. Its length is the total count,
            # so no separate COUNT query is needed on this path.
            all_results = await db.fetch_all(map_query, values=params)
            total_count = len(all_results)
        else:
            total_count = await db.fetch_val(count_query, values=params)

        # The detailed list is always paginated in the database (LIMIT/OFFSET) so
        # only the current page of the heavy SELECT is materialised.
        paginated_query = f"{sql_query} LIMIT {per_page} OFFSET {offset}"
        paginated_results = await db.fetch_all(paginated_query, values=params)

        pagination_dto = Pagination.from_total_count(page, per_page, total_count)
        return all_results, paginated_results, pagination_dto

    @staticmethod
    async def filter_by_user_permission(user, permission: str, db: Database):
        # permission is used as a column name below, so only these two are accepted
        if permission not in ("mapping_permission", "validation_permission"):
            raise ValueError("Invalid permission")
        if not user or user.role == UserRole.ADMIN.value:
            return "TRUE", {}  # Admin can access all projects

        # Select permission class and team roles based on the permission type
        if permission == "validation_permission":
            team_roles = [TeamRoles.VALIDATOR.value, TeamRoles.PROJECT_MANAGER.value]
        else:
            team_roles = [
                TeamRoles.MAPPER.value,
                TeamRoles.VALIDATOR.value,
                TeamRoles.PROJECT_MANAGER.value,
            ]

        condition = f"""
            p.{permission} = 0 OR (
                p.{permission} = 2 AND
                p.id IN (
                    SELECT DISTINCT pt.project_id
                    FROM team_members tm
                    JOIN project_teams pt ON tm.team_id = pt.team_id
                    WHERE tm.user_id = :user_id
                    AND tm.active = True
                    AND pt.role = ANY(:team_roles)
                )
            )
        """

        params = {"user_id": user.id, "team_roles": team_roles}
        return condition, params

    @staticmethod
    async def filter_projects_to_map(user, db: Database):
        """Filter projects needing mapping with proper permission checks"""
        base_query = """
            SELECT p.id FROM projects p
            LEFT JOIN mapping_levels l ON l.id = p.mapping_permission_level_id
            WHERE (p.tasks_mapped + p.tasks_validated) < (p.total_tasks - p.tasks_bad_imagery)
            AND p.status = :published_status
        """

        params = {
            "published_status": ProjectStatus.PUBLISHED.value,
        }

        if user:
            user_level = await MappingLevel.get_by_id(user.mapping_level, db)
            base_query += " AND l.ordering <= :user_level_ordering"
            params["user_level_ordering"] = user_level.ordering

        if user and user.role != UserRole.ADMIN.value:
            (
                perm_condition,
                perm_params,
            ) = await ProjectSearchService.filter_by_user_permission(
                user,
                "mapping_permission",
                db,
            )
            base_query += f" AND ({perm_condition})"
            params.update(perm_params)

        records = await db.fetch_all(base_query, params)
        return [r["id"] for r in records] if records else []

    @staticmethod
    async def filter_projects_to_validate(user, db: Database):
        """Filter projects needing validation with proper permission checks"""
        base_query = """
            SELECT p.id FROM projects p
            LEFT JOIN mapping_levels l ON l.id = p.validation_permission_level_id
            WHERE p.tasks_validated < (p.total_tasks - p.tasks_bad_imagery)
            AND p.status = :published_status
        """

        params = {
            "published_status": ProjectStatus.PUBLISHED.value,
        }

        if user:
            user_level = await MappingLevel.get_by_id(user.mapping_level, db)
            base_query += " AND l.ordering <= :user_level_ordering"
            params["user_level_ordering"] = user_level.ordering

        if user and user.role != UserRole.ADMIN.value:
            (
                perm_condition,
                perm_params,
            ) = await ProjectSearchService.filter_by_user_permission(
                user,
                "validation_permission",
                db,
            )
            base_query += f" AND ({perm_condition})"
            params.update(perm_params)

        records = await db.fetch_all(base_query, params)
        return [r["id"] for r in records] if records else []

    @staticmethod
    async def get_projects_geojson(
        search_bbox_dto: ProjectSearchBBoxDTO, db: Database
    ) -> geojson.FeatureCollection:
        """Search for projects meeting the provided criteria. Returns a GeoJSON feature collection."""
        # make a polygon from provided bounding box
        polygon = await ProjectSearchService._make_4326_polygon_from_bbox(
            search_bbox_dto.bbox, search_bbox_dto.input_srid, db
        )
        # validate the bbox area is less than or equal to the max area allowed to prevent
        # abuse of the api or performance issues from large requests
        if not await ProjectSearchService.validate_bbox_area(polygon, db):
            raise BBoxTooBigError(
                "BBoxTooBigError- Requested bounding box is too large"
            )
        # get projects intersecting the polygon for created by the author_id
        intersecting_projects = await ProjectSearchService._get_intersecting_projects(
            polygon, search_bbox_dto.project_author, db
        )
        # allow an empty feature collection to be returned if no intersecting features found, since this is primarily
        # for returning data to show on a map
        features = []
        for project in intersecting_projects:
            try:
                localDTO = await ProjectInfo.get_dto_for_locale(
                    db,
                    project.id,
                    search_bbox_dto.preferred_locale,
                    project.default_locale,
                )
            except Exception:
                pass

            properties = {
                "projectId": project.id,
                "projectStatus": ProjectStatus(project.status).name,
                "projectName": localDTO.name,
            }
            feature = geojson.Feature(
                geometry=geojson.loads(project.geometry), properties=properties
            )
            features.append(feature)

        return geojson.FeatureCollection(features)

    @staticmethod
    async def _get_intersecting_projects(
        search_polygon: Polygon, author_id: int, db: Database
    ):
        """Executes a database query to get the intersecting projects created by the author if provided"""
        try:
            # Convert the search_polygon bounds to a bounding box (WKT)
            bounds = search_polygon.bounds
            envelope_wkt = f"ST_MakeEnvelope({bounds[0]}, {bounds[1]}, {bounds[2]}, {bounds[3]}, 4326)"

            # Base SQL query with parameter placeholders
            query_str = f"""
                SELECT
                    id,
                    status,
                    default_locale,
                    ST_AsGeoJSON(geometry) AS geometry
                FROM
                    projects
                WHERE
                    ST_Intersects(geometry, {envelope_wkt})
            """

            # If an author_id is provided, append the AND condition
            if author_id:
                query_str += " AND author_id = :author_id"

            # Execute the query asynchronously with the parameters
            values = {"author_id": author_id} if author_id else {}
            results = await db.fetch_all(query=query_str, values=values)

            return results

        except Exception as e:
            logger.error(f"Error fetching intersecting projects: {e}")
            raise ProjectSearchServiceError(
                f"Error fetching intersecting projects: {e}"
            )

    @staticmethod
    async def _make_4326_polygon_from_bbox(
        bbox: list, srid: int, db: Database
    ) -> Polygon:
        """Make a shapely Polygon in SRID 4326 from bbox and srid"""
        try:
            polygon = box(bbox[0], bbox[1], bbox[2], bbox[3])

            # If the SRID is not 4326, transform it to 4326
            if srid != 4326:
                geometry = shape.from_shape(polygon, srid)
                # Construct the raw SQL query to transform the geometry
                query = "SELECT ST_Transform(ST_GeomFromText(:wkt, :srid), 4326) AS geom_4326"
                values = {"wkt": geometry.wkt, "srid": srid}

                # Execute the SQL query using the encode databases instance
                result = await db.fetch_one(query=query, values=values)
                geom_4326 = result["geom_4326"]
                polygon = shape.to_shape(geom_4326)

        except Exception as e:
            logger.error(f"InvalidData- error making polygon: {e}")
            raise ProjectSearchServiceError(f"InvalidData- error making polygon: {e}")

        return polygon

    @staticmethod
    async def _get_area_sqm(polygon: Polygon, db: Database) -> float:
        """Get the area of the polygon in square meters."""
        try:
            geometry_wkt = polygon.wkt

            query = "SELECT ST_Area(ST_Transform(ST_GeomFromText(:wkt, 4326), 3857)) AS area"
            values = {"wkt": geometry_wkt}

            result = await db.fetch_one(query=query, values=values)
            return result["area"]

        except Exception as e:
            logger.error(f"Error calculating area: {e}")
            raise ProjectSearchServiceError(f"Error calculating area: {e}")

    @staticmethod
    async def validate_bbox_area(polygon: Polygon, db: Database) -> bool:
        """Check if the polygon does not exceed the maximum allowed area."""
        area = await ProjectSearchService._get_area_sqm(polygon, db)
        return area <= MAX_AREA
