from datetime import datetime

import pytest
from httpx import AsyncClient

from backend.models.dtos.project_partner_dto import ProjectPartnerAction
from backend.models.postgis.statuses import UserRole
from tests.api.helpers.test_helpers import (
    create_canned_project,
    create_canned_user,
    generate_encoded_token,
    return_canned_user,
)

PARTNERSHIPS_URL = "/api/v2/projects/partnerships/"


async def create_partner(db, name="Test Partner", permalink="test-partner") -> int:
    return await db.execute(
        """
        INSERT INTO partners (name, primary_hashtag, permalink, website_links)
        VALUES (:name, :primary_hashtag, :permalink, '[]')
        RETURNING id
        """,
        {"name": name, "primary_hashtag": f"#{permalink}", "permalink": permalink},
    )


async def create_partnership(db, project_id, partner_id, started_on, ended_on=None):
    """Inserts a partnership row directly, without writing a history record."""
    return await db.execute(
        """
        INSERT INTO project_partnerships (project_id, partner_id, started_on, ended_on)
        VALUES (:project_id, :partner_id, :started_on, :ended_on)
        RETURNING id
        """,
        {
            "project_id": project_id,
            "partner_id": partner_id,
            "started_on": started_on,
            "ended_on": ended_on,
        },
    )


async def get_partnership(db, partnership_id):
    return await db.fetch_one(
        "SELECT * FROM project_partnerships WHERE id = :id", {"id": partnership_id}
    )


async def get_project_partnerships(db, project_id):
    return await db.fetch_all(
        "SELECT * FROM project_partnerships WHERE project_id = :id ORDER BY id",
        {"id": project_id},
    )


async def get_project_history(db, project_id):
    return await db.fetch_all(
        "SELECT * FROM project_partnerships_history WHERE project_id = :id ORDER BY id",
        {"id": project_id},
    )


class PartnershipTestBase:
    """Creates a project, a partner, an admin and a user with no role on the project."""

    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture

        _, _, self.project_id = await create_canned_project(self.db)
        self.partner_id = await create_partner(self.db)

        admin = await return_canned_user(self.db, "partnership admin", 515151)
        self.admin = await create_canned_user(self.db, admin)
        await self.db.execute(
            "UPDATE users SET role = :role WHERE id = :id",
            {"role": UserRole.ADMIN.value, "id": self.admin.id},
        )
        self.admin_token = f"Token {generate_encoded_token(self.admin.id)}"

        user = await return_canned_user(self.db, "partnership user", 616161)
        self.user = await create_canned_user(self.db, user)
        self.user_token = f"Token {generate_encoded_token(self.user.id)}"


# The read routes take no Authorization header today. The tests below send an
# admin token anyway, so that they do not depend on that.


@pytest.mark.anyio
class TestRetrievePartnershipAPI(PartnershipTestBase):
    async def test_returns_partnership(self, client: AsyncClient):
        partnership_id = await create_partnership(
            self.db,
            self.project_id,
            self.partner_id,
            datetime(2024, 1, 1),
            datetime(2024, 6, 30),
        )

        resp = await client.get(
            f"{PARTNERSHIPS_URL}{partnership_id}/",
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 200
        assert resp.json() == {
            "id": partnership_id,
            "projectId": self.project_id,
            "partnerId": self.partner_id,
            "startedOn": "2024-01-01T00:00:00Z",
            "endedOn": "2024-06-30T00:00:00Z",
        }

    async def test_returns_404_if_partnership_not_found(self, client: AsyncClient):
        resp = await client.get(
            f"{PARTNERSHIPS_URL}999999/", headers={"Authorization": self.admin_token}
        )

        assert resp.status_code == 404
        assert resp.json()["error"]["sub_code"] == "PARTNERSHIP_NOT_FOUND"


@pytest.mark.anyio
class TestGetProjectPartnersAPI(PartnershipTestBase):
    async def test_returns_only_the_partnerships_of_the_project(
        self, client: AsyncClient
    ):
        other_partner_id = await create_partner(self.db, "Other Partner", "other")
        _, _, other_project_id = await create_canned_project(self.db)
        first_id = await create_partnership(
            self.db,
            self.project_id,
            self.partner_id,
            datetime(2024, 1, 1),
            datetime(2024, 6, 30),
        )
        second_id = await create_partnership(
            self.db, self.project_id, other_partner_id, datetime(2024, 3, 1)
        )
        await create_partnership(
            self.db, other_project_id, self.partner_id, datetime(2024, 1, 1)
        )

        resp = await client.get(
            f"/api/v2/projects/{self.project_id}/partners/",
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 200
        partnerships = sorted(resp.json()["partnerships"], key=lambda p: p["id"])
        assert partnerships == [
            {
                "id": first_id,
                "projectId": self.project_id,
                "partnerId": self.partner_id,
                "startedOn": "2024-01-01T00:00:00Z",
                "endedOn": "2024-06-30T00:00:00Z",
            },
            {
                "id": second_id,
                "projectId": self.project_id,
                "partnerId": other_partner_id,
                "startedOn": "2024-03-01T00:00:00Z",
                "endedOn": None,
            },
        ]

    async def test_returns_empty_list_if_project_has_no_partnerships(
        self, client: AsyncClient
    ):
        resp = await client.get(
            f"/api/v2/projects/{self.project_id}/partners/",
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 200
        assert resp.json() == {"partnerships": []}


@pytest.mark.anyio
class TestCreatePartnershipAPI(PartnershipTestBase):
    def payload(self, **overrides):
        # Same shape and date format as the project edit form sends
        return {
            "projectId": self.project_id,
            "partnerId": self.partner_id,
            "startedOn": "2024-01-01T00:00:00.000Z",
            "endedOn": "2024-06-30T00:00:00.000Z",
            **overrides,
        }

    async def test_returns_403_if_not_authenticated(self, client: AsyncClient):
        resp = await client.post(PARTNERSHIPS_URL, json=self.payload())

        assert resp.status_code == 403
        assert await get_project_partnerships(self.db, self.project_id) == []

    async def test_returns_401_if_user_is_not_permitted_on_project(
        self, client: AsyncClient
    ):
        resp = await client.post(
            PARTNERSHIPS_URL,
            json=self.payload(),
            headers={"Authorization": self.user_token},
        )

        assert resp.status_code == 401
        assert resp.json()["SubCode"] == "UserPermissionError"
        assert await get_project_partnerships(self.db, self.project_id) == []
        assert await get_project_history(self.db, self.project_id) == []

    async def test_returns_404_if_project_not_found(self, client: AsyncClient):
        resp = await client.post(
            PARTNERSHIPS_URL,
            json=self.payload(projectId=999999),
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 404
        assert resp.json()["error"]["sub_code"] == "PROJECT_NOT_FOUND"

    async def test_returns_404_if_partner_not_found(self, client: AsyncClient):
        resp = await client.post(
            PARTNERSHIPS_URL,
            json=self.payload(partnerId=999999),
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 404
        assert resp.json()["error"]["sub_code"] == "PARTNER_NOT_FOUND"
        assert await get_project_partnerships(self.db, self.project_id) == []

    async def test_returns_400_if_started_on_is_missing(self, client: AsyncClient):
        payload = self.payload()
        del payload["startedOn"]

        resp = await client.post(
            PARTNERSHIPS_URL, json=payload, headers={"Authorization": self.admin_token}
        )

        assert resp.status_code == 400
        assert resp.json()["SubCode"] == "InvalidData"
        assert await get_project_partnerships(self.db, self.project_id) == []

    async def test_returns_400_if_a_date_cannot_be_parsed(self, client: AsyncClient):
        resp = await client.post(
            PARTNERSHIPS_URL,
            json=self.payload(endedOn="30/06/2024"),
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 400
        assert resp.json()["SubCode"] == "InvalidData"
        assert await get_project_partnerships(self.db, self.project_id) == []

    async def test_returns_400_if_partnership_ends_before_it_starts(
        self, client: AsyncClient
    ):
        resp = await client.post(
            PARTNERSHIPS_URL,
            json=self.payload(endedOn="2023-12-31T00:00:00.000Z"),
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 400
        assert resp.json() == {
            "error": {
                "code": 400,
                "sub_code": "INVALID_TIME_RANGE",
                "message": "Partnership cannot end before it started.",
                "details": {
                    "started_on": "2024-01-01T00:00:00",
                    "ended_on": "2023-12-31T00:00:00",
                },
            }
        }
        assert await get_project_partnerships(self.db, self.project_id) == []
        assert await get_project_history(self.db, self.project_id) == []

    async def test_creates_partnership_and_history_record(self, client: AsyncClient):
        resp = await client.post(
            PARTNERSHIPS_URL,
            json=self.payload(),
            headers={"Authorization": self.admin_token},
        )

        [partnership] = await get_project_partnerships(self.db, self.project_id)
        assert resp.status_code == 201
        assert resp.json() == {
            "Success": f"Partner {self.partner_id} assigned to project {self.project_id}",
            "partnershipId": partnership["id"],
        }
        assert partnership["partner_id"] == self.partner_id
        assert partnership["started_on"] == datetime(2024, 1, 1)
        assert partnership["ended_on"] == datetime(2024, 6, 30)

        [history] = await get_project_history(self.db, self.project_id)
        assert history["partnership_id"] == partnership["id"]
        assert history["partner_id"] == self.partner_id
        assert history["action"] == ProjectPartnerAction.CREATE.value
        assert history["started_on_old"] is None
        assert history["ended_on_old"] is None
        assert history["started_on_new"] == datetime(2024, 1, 1)
        assert history["ended_on_new"] == datetime(2024, 6, 30)

    async def test_creates_open_ended_partnership_if_ended_on_is_omitted(
        self, client: AsyncClient
    ):
        payload = self.payload()
        del payload["endedOn"]

        resp = await client.post(
            PARTNERSHIPS_URL, json=payload, headers={"Authorization": self.admin_token}
        )

        assert resp.status_code == 201
        [partnership] = await get_project_partnerships(self.db, self.project_id)
        assert partnership["started_on"] == datetime(2024, 1, 1)
        assert partnership["ended_on"] is None
        [history] = await get_project_history(self.db, self.project_id)
        assert history["ended_on_new"] is None

    async def test_stores_dates_converted_to_utc(self, client: AsyncClient):
        resp = await client.post(
            PARTNERSHIPS_URL,
            json=self.payload(
                startedOn="2024-01-01T02:00:00+02:00",
                endedOn="2024-06-30T02:00:00+02:00",
            ),
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 201
        [partnership] = await get_project_partnerships(self.db, self.project_id)
        assert partnership["started_on"] == datetime(2024, 1, 1)
        assert partnership["ended_on"] == datetime(2024, 6, 30)

    async def test_accepts_dates_with_and_without_utc_offset(self, client: AsyncClient):
        resp = await client.post(
            PARTNERSHIPS_URL,
            json=self.payload(
                startedOn="2024-01-01T00:00:00", endedOn="2024-06-30T00:00:00Z"
            ),
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 201
        [partnership] = await get_project_partnerships(self.db, self.project_id)
        assert partnership["started_on"] == datetime(2024, 1, 1)
        assert partnership["ended_on"] == datetime(2024, 6, 30)


@pytest.mark.anyio
class TestPatchPartnershipAPI(PartnershipTestBase):
    @pytest.fixture(autouse=True)
    async def _create_partnership(self, _setup):
        self.partnership_id = await create_partnership(
            self.db,
            self.project_id,
            self.partner_id,
            datetime(2024, 1, 1),
            datetime(2024, 6, 30),
        )
        self.url = f"{PARTNERSHIPS_URL}{self.partnership_id}/"

    async def assert_partnership_unchanged(self):
        partnership = await get_partnership(self.db, self.partnership_id)
        assert partnership["started_on"] == datetime(2024, 1, 1)
        assert partnership["ended_on"] == datetime(2024, 6, 30)
        assert await get_project_history(self.db, self.project_id) == []

    async def test_returns_403_if_not_authenticated(self, client: AsyncClient):
        resp = await client.patch(self.url, json={"endedOn": "2024-09-30T00:00:00"})

        assert resp.status_code == 403
        await self.assert_partnership_unchanged()

    async def test_returns_401_if_user_is_not_permitted_on_project(
        self, client: AsyncClient
    ):
        resp = await client.patch(
            self.url,
            json={"endedOn": "2024-09-30T00:00:00"},
            headers={"Authorization": self.user_token},
        )

        assert resp.status_code == 401
        assert resp.json()["SubCode"] == "UserPermissionError"
        await self.assert_partnership_unchanged()

    async def test_permission_is_checked_against_the_partnerships_project(
        self, client: AsyncClient
    ):
        # The user is the author of another project and names it in the body
        _, _, own_project_id = await create_canned_project(self.db)
        await self.db.execute(
            "UPDATE projects SET author_id = :user_id WHERE id = :project_id",
            {"user_id": self.user.id, "project_id": own_project_id},
        )

        resp = await client.patch(
            self.url,
            json={"projectId": own_project_id, "endedOn": "2024-09-30T00:00:00"},
            headers={"Authorization": self.user_token},
        )

        assert resp.status_code == 401
        await self.assert_partnership_unchanged()

    async def test_returns_404_if_partnership_not_found(self, client: AsyncClient):
        resp = await client.patch(
            f"{PARTNERSHIPS_URL}999999/",
            json={"endedOn": "2024-09-30T00:00:00"},
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 404
        assert resp.json()["error"]["sub_code"] == "PARTNERSHIP_NOT_FOUND"

    async def test_returns_400_if_partnership_would_end_before_it_starts(
        self, client: AsyncClient
    ):
        resp = await client.patch(
            self.url,
            json={"startedOn": "2024-07-01T00:00:00.000Z"},
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 400
        assert resp.json()["error"]["sub_code"] == "INVALID_TIME_RANGE"
        assert resp.json()["error"]["details"] == {
            "started_on": "2024-07-01T00:00:00",
            "ended_on": "2024-06-30T00:00:00",
        }
        await self.assert_partnership_unchanged()

    async def test_returns_400_if_a_date_cannot_be_parsed(self, client: AsyncClient):
        resp = await client.patch(
            self.url,
            json={"endedOn": "30/09/2024"},
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 400
        assert resp.json()["SubCode"] == "InvalidData"
        await self.assert_partnership_unchanged()

    async def test_returns_400_if_body_is_not_json(self, client: AsyncClient):
        resp = await client.patch(
            self.url,
            content="endedOn=2024-09-30",
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 400
        assert resp.json()["SubCode"] == "InvalidData"
        await self.assert_partnership_unchanged()

    async def test_updates_time_range_and_records_history(self, client: AsyncClient):
        # Same shape and date format as the project edit form sends
        resp = await client.patch(
            self.url,
            json={
                "startedOn": "2024-02-01T00:00:00.000Z",
                "endedOn": "2024-09-30T00:00:00.000Z",
            },
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 200
        assert resp.json() == {
            "Success": "Updated time range. startedOn: 2024-02-01 00:00:00, "
            "endedOn: 2024-09-30 00:00:00",
            "startedOn": "2024-02-01 00:00:00",
            "endedOn": "2024-09-30 00:00:00",
        }
        partnership = await get_partnership(self.db, self.partnership_id)
        assert partnership["started_on"] == datetime(2024, 2, 1)
        assert partnership["ended_on"] == datetime(2024, 9, 30)

        [history] = await get_project_history(self.db, self.project_id)
        assert history["partnership_id"] == self.partnership_id
        assert history["action"] == ProjectPartnerAction.UPDATE.value
        assert history["started_on_old"] == datetime(2024, 1, 1)
        assert history["started_on_new"] == datetime(2024, 2, 1)
        assert history["ended_on_old"] == datetime(2024, 6, 30)
        assert history["ended_on_new"] == datetime(2024, 9, 30)

    async def test_updates_only_the_dates_provided(self, client: AsyncClient):
        resp = await client.patch(
            self.url,
            json={"endedOn": "2024-09-30T00:00:00"},
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 200
        assert resp.json()["startedOn"] == "2024-01-01 00:00:00"
        assert resp.json()["endedOn"] == "2024-09-30 00:00:00"
        partnership = await get_partnership(self.db, self.partnership_id)
        assert partnership["started_on"] == datetime(2024, 1, 1)
        assert partnership["ended_on"] == datetime(2024, 9, 30)

        [history] = await get_project_history(self.db, self.project_id)
        assert history["started_on_old"] is None
        assert history["started_on_new"] is None
        assert history["ended_on_old"] == datetime(2024, 6, 30)
        assert history["ended_on_new"] == datetime(2024, 9, 30)

    async def test_converts_a_date_with_utc_offset_to_utc(self, client: AsyncClient):
        resp = await client.patch(
            self.url,
            json={"endedOn": "2024-09-30T02:00:00+02:00"},
            headers={"Authorization": self.admin_token},
        )

        assert resp.status_code == 200
        partnership = await get_partnership(self.db, self.partnership_id)
        assert partnership["started_on"] == datetime(2024, 1, 1)
        assert partnership["ended_on"] == datetime(2024, 9, 30)

        [history] = await get_project_history(self.db, self.project_id)
        assert history["started_on_new"] is None
        assert history["ended_on_old"] == datetime(2024, 6, 30)
        assert history["ended_on_new"] == datetime(2024, 9, 30)

    @pytest.mark.parametrize(
        "payload",
        [
            {"startedOn": "2024-01-01T00:00:00", "endedOn": "2024-06-30T00:00:00"},
            # Same shape and date format as the project edit form sends
            {
                "startedOn": "2024-01-01T00:00:00.000Z",
                "endedOn": "2024-06-30T00:00:00.000Z",
            },
            {"endedOn": "2024-06-30T00:00:00"},
        ],
        ids=["without-offset", "edit-form", "end-date-only"],
    )
    async def test_unchanged_time_range_records_no_history(
        self, client: AsyncClient, payload
    ):
        resp = await client.patch(
            self.url, json=payload, headers={"Authorization": self.admin_token}
        )

        assert resp.status_code == 200
        await self.assert_partnership_unchanged()


@pytest.mark.anyio
class TestDeletePartnershipAPI(PartnershipTestBase):
    @pytest.fixture(autouse=True)
    async def _create_partnership(self, _setup):
        self.partnership_id = await create_partnership(
            self.db,
            self.project_id,
            self.partner_id,
            datetime(2024, 1, 1),
            datetime(2024, 6, 30),
        )
        self.url = f"{PARTNERSHIPS_URL}{self.partnership_id}/"

    async def test_returns_403_if_not_authenticated(self, client: AsyncClient):
        resp = await client.delete(self.url)

        assert resp.status_code == 403
        assert await get_partnership(self.db, self.partnership_id) is not None

    async def test_returns_401_if_user_is_not_permitted_on_project(
        self, client: AsyncClient
    ):
        resp = await client.delete(self.url, headers={"Authorization": self.user_token})

        assert resp.status_code == 401
        assert resp.json()["SubCode"] == "UserPermissionError"
        assert await get_partnership(self.db, self.partnership_id) is not None
        assert await get_project_history(self.db, self.project_id) == []

    async def test_returns_404_if_partnership_not_found(self, client: AsyncClient):
        resp = await client.delete(
            f"{PARTNERSHIPS_URL}999999/", headers={"Authorization": self.admin_token}
        )

        assert resp.status_code == 404
        assert resp.json()["error"]["sub_code"] == "PARTNERSHIP_NOT_FOUND"
        assert await get_partnership(self.db, self.partnership_id) is not None

    async def test_deletes_partnership_and_records_history(self, client: AsyncClient):
        resp = await client.delete(
            self.url, headers={"Authorization": self.admin_token}
        )

        assert resp.status_code == 200
        assert resp.json() == {
            "Success": f"Partnership ID {self.partnership_id} deleted"
        }
        assert await get_partnership(self.db, self.partnership_id) is None

        [history] = await get_project_history(self.db, self.project_id)
        assert history["partner_id"] == self.partner_id
        assert history["action"] == ProjectPartnerAction.DELETE.value
        assert history["started_on_old"] == datetime(2024, 1, 1)
        assert history["ended_on_old"] == datetime(2024, 6, 30)
        assert history["started_on_new"] is None
        assert history["ended_on_new"] is None
