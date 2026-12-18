from datetime import date, timedelta

import pytest
from httpx import AsyncClient

from backend.models.postgis.project import Project
from backend.models.postgis.project_oeg import ProjectOEG
from backend.models.postgis.statuses import OEGDeclaration, ProjectStatus, UserRole
from tests.api.helpers.test_helpers import (
    create_canned_campaign,
    create_canned_oeg_answer,
    create_canned_project,
    create_canned_user,
    generate_encoded_token,
    get_canned_json,
    return_canned_user,
)

WIKI_URL = "https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities/Test"
CAMPAIGN_WIKI_URL = "https://osm.wiki/Organised_Editing/Activities/Campaign"
NOTICE_URL = "https://community.openstreetmap.org/t/test-activity/1"


def followed_body(**overrides):
    body = {
        "wikiUrl": WIKI_URL,
        "communityNoticeUrl": NOTICE_URL,
        "communityNotifiedOn": (date.today() - timedelta(days=15)).isoformat(),
        "isEmergency": False,
        "declaration": "FOLLOWED",
    }
    body.update(overrides)
    return body


@pytest.mark.anyio
class TestProjectOEGAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.project, self.author, self.project_id = await create_canned_project(
            self.db
        )
        self.author_token = generate_encoded_token(self.author.id)
        other = await return_canned_user(self.db, "oeg_other_user", 5550001)
        self.other_user = await create_canned_user(self.db, other)
        self.other_token = generate_encoded_token(self.other_user.id)
        self.url = f"/api/v2/projects/{self.project_id}/oeg/"

    async def put(self, client, body, token=None):
        return await client.put(
            self.url,
            json=body,
            headers={"Authorization": f"Token {token or self.author_token}"},
        )

    async def get_project(self, client):
        # Drafts are only visible to their managers
        resp = await client.get(
            f"/api/v2/projects/{self.project_id}/",
            headers={"Authorization": f"Token {self.author_token}"},
        )
        assert resp.status_code == 200
        return resp.json()

    async def link_campaign(self, url):
        campaign = await create_canned_campaign(self.db)
        await self.db.execute(
            "UPDATE campaigns SET url = :url WHERE id = :id",
            {"url": url, "id": campaign.id},
        )
        await self.db.execute(
            "INSERT INTO campaign_projects (campaign_id, project_id) VALUES (:c, :p)",
            {"c": campaign.id, "p": self.project_id},
        )

    # GET

    async def test_get_returns_empty_details_for_new_project(self, client: AsyncClient):
        resp = await client.get(
            self.url, headers={"Authorization": f"Token {self.author_token}"}
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["wikiUrl"] is None
        assert body["declaration"] is None
        assert body["isEmergency"] is False

    async def test_get_returns_404_for_missing_project(self, client: AsyncClient):
        resp = await client.get("/api/v2/projects/999999/oeg/")
        assert resp.status_code == 404

    # GET follows the project's visibility

    async def test_draft_details_are_hidden_from_anonymous_visitors(
        self, client: AsyncClient
    ):
        resp = await client.get(self.url)
        assert resp.status_code == 403
        assert resp.json()["SubCode"] == "PrivateProject"

    async def test_draft_details_are_hidden_from_other_users(self, client: AsyncClient):
        resp = await client.get(
            self.url, headers={"Authorization": f"Token {self.other_token}"}
        )
        assert resp.status_code == 403

    async def test_published_public_details_are_visible_to_everyone(
        self, client: AsyncClient
    ):
        await self.db.execute(
            "UPDATE projects SET status = :s WHERE id = :id",
            {"s": ProjectStatus.PUBLISHED.value, "id": self.project_id},
        )
        resp = await client.get(self.url)
        assert resp.status_code == 200

    async def test_private_details_are_hidden_from_anonymous_visitors(
        self, client: AsyncClient
    ):
        await self.db.execute(
            "UPDATE projects SET status = :s, private = true WHERE id = :id",
            {"s": ProjectStatus.PUBLISHED.value, "id": self.project_id},
        )
        anonymous = await client.get(self.url)
        assert anonymous.status_code == 403
        manager = await client.get(
            self.url, headers={"Authorization": f"Token {self.author_token}"}
        )
        assert manager.status_code == 200

    # PUT permissions and validation

    async def test_put_requires_authentication(self, client: AsyncClient):
        resp = await client.put(self.url, json=followed_body())
        assert resp.status_code in (401, 403)

    async def test_put_refuses_users_who_cannot_manage_the_project(
        self, client: AsyncClient
    ):
        resp = await self.put(client, followed_body(), token=self.other_token)
        assert resp.status_code == 403
        assert resp.json()["SubCode"] == "UserPermissionError"

    @pytest.mark.parametrize(
        "overrides, sub_code",
        [
            ({"wikiUrl": "https://example.com/my-page"}, "InvalidWikiUrl"),
            ({"communityNoticeUrl": "not a link"}, "InvalidCommunityNoticeUrl"),
            (
                {"communityNotifiedOn": (date.today() + timedelta(days=1)).isoformat()},
                "InvalidCommunityNotifiedOn",
            ),
            ({"declaration": "MAYBE"}, "InvalidDeclaration"),
            ({"wikiUrl": None}, "WikiUrlRequired"),
            ({"communityNoticeUrl": ""}, "CommunityNoticeRequired"),
            ({"communityNotifiedOn": None}, "CommunityNotifiedOnRequired"),
        ],
    )
    async def test_put_rejects_invalid_or_incomplete_details(
        self, client: AsyncClient, overrides, sub_code
    ):
        resp = await self.put(client, followed_body(**overrides))
        assert resp.status_code == 400
        assert resp.json()["SubCode"] == sub_code
        assert not await ProjectOEG.has_declaration(self.project_id, self.db)

    # PUT happy paths

    async def test_followed_answer_is_stored_with_who_and_when(
        self, client: AsyncClient
    ):
        resp = await self.put(client, followed_body())
        assert resp.status_code == 200
        assert resp.json()["declaration"] == "FOLLOWED"
        assert resp.json()["declaredAt"] is not None

        row = await ProjectOEG.get_row(self.project_id, self.db)
        assert row["declared_by"] == self.author.id
        assert row["wiki_url"] == WIKI_URL

        # declared_by is not part of the public details of a published project
        await self.db.execute(
            "UPDATE projects SET status = :s WHERE id = :id",
            {"s": ProjectStatus.PUBLISHED.value, "id": self.project_id},
        )
        public = (await client.get(self.url)).json()
        assert "declaredBy" not in public
        assert public["communityNoticeUrl"] == NOTICE_URL

    async def test_osm_wiki_short_links_are_accepted(self, client: AsyncClient):
        resp = await self.put(client, followed_body(wikiUrl=CAMPAIGN_WIKI_URL))
        assert resp.status_code == 200

    async def test_not_applicable_needs_no_links(self, client: AsyncClient):
        resp = await self.put(client, {"declaration": "NOT_APPLICABLE"})
        assert resp.status_code == 200
        assert resp.json()["declaration"] == "NOT_APPLICABLE"

    async def test_saving_without_a_declaration_keeps_the_stored_answer(
        self, client: AsyncClient
    ):
        await self.put(client, followed_body())
        resp = await self.put(client, followed_body(declaration=None, isEmergency=True))
        assert resp.status_code == 200
        assert resp.json()["declaration"] == "FOLLOWED"
        assert resp.json()["isEmergency"] is True

    async def test_followed_project_cannot_drop_its_wiki_link(
        self, client: AsyncClient
    ):
        await self.put(client, followed_body())
        resp = await self.put(client, followed_body(declaration=None, wikiUrl=None))
        assert resp.status_code == 400
        assert resp.json()["SubCode"] == "WikiUrlRequired"

    async def test_campaign_wiki_link_satisfies_followed(self, client: AsyncClient):
        await self.link_campaign(CAMPAIGN_WIKI_URL)
        resp = await self.put(client, followed_body(wikiUrl=None))
        assert resp.status_code == 200

    async def test_saving_details_without_answer_does_not_record_one(
        self, client: AsyncClient
    ):
        resp = await self.put(client, followed_body(declaration=None))
        assert resp.status_code == 200
        assert resp.json()["declaration"] is None
        assert resp.json()["declaredAt"] is None

    # Effective wiki link in the project payloads

    async def test_project_payloads_carry_the_project_wiki_link(
        self, client: AsyncClient
    ):
        await self.link_campaign(CAMPAIGN_WIKI_URL)
        await self.put(client, followed_body())

        project = await self.get_project(client)
        assert project["oegWikiUrl"] == WIKI_URL
        assert project["oeg"]["declaration"] == "FOLLOWED"
        assert project["campaigns"][0]["url"] == CAMPAIGN_WIKI_URL

    async def test_campaign_wiki_link_is_the_fallback(self, client: AsyncClient):
        await self.link_campaign(CAMPAIGN_WIKI_URL)
        project = await self.get_project(client)
        assert project["oegWikiUrl"] == CAMPAIGN_WIKI_URL

    async def test_campaign_links_that_are_not_wiki_pages_are_ignored(
        self, client: AsyncClient
    ):
        await self.link_campaign("https://www.hotosm.org/")
        project = await self.get_project(client)
        assert project["oegWikiUrl"] is None

    async def test_project_payload_can_be_saved_back_unchanged(
        self, client: AsyncClient
    ):
        # The edit page PATCHes back what it GETs, campaigns and OEG details included
        await self.link_campaign(CAMPAIGN_WIKI_URL)
        await self.put(client, followed_body())
        project = await self.get_project(client)
        resp = await client.patch(
            f"/api/v2/projects/{self.project_id}/",
            json=project,
            headers={"Authorization": f"Token {self.author_token}"},
        )
        assert resp.status_code == 200, resp.text


@pytest.mark.anyio
class TestPublishNeedsOEGAnswer:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.project, self.author, self.project_id = await create_canned_project(
            self.db
        )
        self.author_token = generate_encoded_token(self.author.id)
        self.url = f"/api/v2/projects/{self.project_id}/"
        self.body = get_canned_json("canned_project_detail.json")
        self.body["projectId"] = int(self.project_id)
        self.body["status"] = ProjectStatus.PUBLISHED.name

    async def patch(self, client):
        return await client.patch(
            self.url,
            json=self.body,
            headers={"Authorization": f"Token {self.author_token}"},
        )

    async def status(self):
        row = await self.db.fetch_one(
            "SELECT status FROM projects WHERE id = :id", {"id": self.project_id}
        )
        return row["status"]

    async def test_draft_cannot_be_published_without_an_answer(
        self, client: AsyncClient
    ):
        resp = await self.patch(client)
        assert resp.status_code == 403
        assert resp.json()["SubCode"] == "OEGDeclarationRequired"
        assert await self.status() == ProjectStatus.DRAFT.value

    @pytest.mark.parametrize(
        "declaration", [OEGDeclaration.FOLLOWED, OEGDeclaration.NOT_APPLICABLE]
    )
    async def test_draft_can_be_published_after_an_answer(
        self, client: AsyncClient, declaration
    ):
        await create_canned_oeg_answer(
            self.db, self.project_id, self.author.id, declaration
        )
        resp = await self.patch(client)
        assert resp.status_code == 200
        assert await self.status() == ProjectStatus.PUBLISHED.value

    async def test_sandbox_projects_are_exempt(self, client: AsyncClient):
        await self.db.execute(
            "UPDATE projects SET sandbox = true WHERE id = :id", {"id": self.project_id}
        )
        resp = await self.patch(client)
        assert resp.status_code == 200

    async def test_already_published_projects_are_not_blocked(
        self, client: AsyncClient
    ):
        await self.db.execute(
            "UPDATE projects SET status = :s WHERE id = :id",
            {"s": ProjectStatus.PUBLISHED.value, "id": self.project_id},
        )
        resp = await self.patch(client)
        assert resp.status_code == 200

    async def test_saving_a_draft_needs_no_answer(self, client: AsyncClient):
        self.body["status"] = ProjectStatus.DRAFT.name
        resp = await self.patch(client)
        assert resp.status_code == 200

    async def test_republishing_an_archived_project_uses_the_stored_answer(
        self, client: AsyncClient
    ):
        await create_canned_oeg_answer(self.db, self.project_id, self.author.id)
        await self.db.execute(
            "UPDATE projects SET status = :s WHERE id = :id",
            {"s": ProjectStatus.ARCHIVED.value, "id": self.project_id},
        )
        resp = await self.patch(client)
        assert resp.status_code == 200


@pytest.mark.anyio
class TestProjectsMissingOEGAnswer:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.project, self.author, self.project_id = await create_canned_project(
            self.db
        )
        await self.db.execute(
            "UPDATE projects SET status = :s WHERE id = :id",
            {"s": ProjectStatus.PUBLISHED.value, "id": self.project_id},
        )
        admin = await return_canned_user(self.db, "oeg_admin", 5550002)
        self.admin = await create_canned_user(self.db, admin)
        await self.db.execute(
            "UPDATE users SET role = :role WHERE id = :id",
            {"role": UserRole.ADMIN.value, "id": self.admin.id},
        )
        self.admin_token = generate_encoded_token(self.admin.id)
        self.author_token = generate_encoded_token(self.author.id)
        self.url = "/api/v2/projects/queries/oeg-missing/"

    async def listed_ids(self, client, params=None):
        resp = await client.get(
            self.url,
            params=params or {},
            headers={"Authorization": f"Token {self.admin_token}"},
        )
        assert resp.status_code == 200
        return [p["projectId"] for p in resp.json()["projects"]], resp.json()

    async def test_admins_only(self, client: AsyncClient):
        resp = await client.get(
            self.url, headers={"Authorization": f"Token {self.author_token}"}
        )
        assert resp.status_code == 403

    async def test_lists_published_project_without_answer(self, client: AsyncClient):
        ids, body = await self.listed_ids(client)
        assert self.project_id in ids
        assert body["pagination"]["total"] >= 1
        entry = next(p for p in body["projects"] if p["projectId"] == self.project_id)
        assert entry["author"] == self.author.username

    async def test_answered_projects_are_not_listed(self, client: AsyncClient):
        await create_canned_oeg_answer(self.db, self.project_id, self.author.id)
        ids, _ = await self.listed_ids(client)
        assert self.project_id not in ids

    async def test_sandbox_and_draft_projects_are_not_listed(self, client: AsyncClient):
        await self.db.execute(
            "UPDATE projects SET sandbox = true WHERE id = :id", {"id": self.project_id}
        )
        ids, _ = await self.listed_ids(client)
        assert self.project_id not in ids

        await self.db.execute(
            "UPDATE projects SET sandbox = false, status = :s WHERE id = :id",
            {"s": ProjectStatus.DRAFT.value, "id": self.project_id},
        )
        ids, _ = await self.listed_ids(client)
        assert self.project_id not in ids

    async def test_filters_by_organisation(self, client: AsyncClient):
        row = await self.db.fetch_one(
            "SELECT organisation_id FROM projects WHERE id = :id",
            {"id": self.project_id},
        )
        ids, _ = await self.listed_ids(
            client, {"organisationId": row["organisation_id"]}
        )
        assert self.project_id in ids
        ids, _ = await self.listed_ids(client, {"organisationId": 987654})
        assert self.project_id not in ids


@pytest.mark.anyio
class TestOEGOnCloneAndDelete:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.project, self.author, self.project_id = await create_canned_project(
            self.db
        )

    async def test_clone_copies_wiki_link_but_not_the_answer(self):
        await ProjectOEG.upsert(
            self.project_id,
            wiki_url=WIKI_URL,
            community_notice_url=NOTICE_URL,
            community_notified_on=date.today(),
            is_emergency=True,
            declaration=OEGDeclaration.FOLLOWED,
            user_id=self.author.id,
            db=self.db,
        )
        clone = await Project.clone(
            self.project_id, self.author.id, self.db, sandbox=False, database="OSM"
        )
        row = await ProjectOEG.get_row(clone.id, self.db)
        assert row["wiki_url"] == WIKI_URL
        assert row["declaration"] is None
        assert row["community_notice_url"] is None
        assert row["is_emergency"] is False

    async def test_clone_of_project_without_details_has_none(self):
        clone = await Project.clone(
            self.project_id, self.author.id, self.db, sandbox=False, database="OSM"
        )
        assert await ProjectOEG.get_row(clone.id, self.db) is None

    async def test_deleting_a_project_deletes_its_details(self):
        await create_canned_oeg_answer(self.db, self.project_id, self.author.id)
        project = await Project.get(self.project_id, self.db)
        await project.delete(self.db)
        assert await ProjectOEG.get_row(self.project_id, self.db) is None
