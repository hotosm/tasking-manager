from unittest.mock import AsyncMock, MagicMock, patch
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from hotosm_auth.exceptions import TokenInvalidError
from httpx import ASGITransport, AsyncClient
from starlette.middleware.authentication import AuthenticationMiddleware

from backend.api.system import hanko
from backend.config import settings
from backend.db import db_connection
from backend.services.users import hanko_service, osm_connect_service
from backend.services.users.authentication_service import (
    AuthenticationService,
    TokenAuthBackend,
    authorization_header,
)
from tests.api.helpers.test_helpers import (
    create_canned_user,
    generate_encoded_token,
    return_canned_hanko_user,
)

HANKO_USER = return_canned_hanko_user()
OTHER_HANKO_USER = return_canned_hanko_user(
    id="other-hanko-user", email="other@test.com"
)
HANKO_JWTS = {"hanko-jwt": HANKO_USER, "other-hanko-jwt": OTHER_HANKO_USER}
HANKO_AUTH = {"Authorization": "Bearer hanko-jwt"}
OTHER_HANKO_AUTH = {"Authorization": "Bearer other-hanko-jwt"}
HANKO_COOKIE = {"Cookie": "hanko=hanko-jwt"}
URL = "/api/v2/system/authentication"


def with_osm_token(user_id, headers):
    """Adds the OSM token cookie TM keeps in the user's browser"""
    token_cookie = (
        f"tm_osm_token={osm_connect_service.dump_osm_token(user_id, 'osm-token')}"
    )
    cookie = "; ".join(filter(None, [headers.get("Cookie"), token_cookie]))
    return {**headers, "Cookie": cookie}


def cookie_in(response, name):
    # httpx keeps the quotes Starlette adds to values with "=", the browser and
    # request.cookies remove them
    cookie = response.cookies.get(name)
    return cookie and cookie.strip('"')


def osm_token_in(response, user_id):
    return osm_connect_service.load_osm_token(
        cookie_in(response, "tm_osm_token"), user_id
    )


async def fake_authenticate_token(token):
    if token not in HANKO_JWTS:
        raise TokenInvalidError("Invalid token")
    return HANKO_JWTS[token]


def create_hanko_app():
    """Hanko routes only exist with TM_AUTH_PROVIDER=hanko, so they get their own app"""
    _app = FastAPI()

    @_app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException):
        return JSONResponse(content=exc.detail, status_code=exc.status_code)

    _app.add_middleware(
        AuthenticationMiddleware, backend=TokenAuthBackend(), on_error=None
    )
    _app.include_router(hanko.router, prefix="/api/v2")
    return _app


@pytest.fixture
async def hanko_client(db_connection_fixture, monkeypatch):
    monkeypatch.setattr(settings, "AUTH_PROVIDER", "hanko")
    # Set on import from AUTH_PROVIDER: with Hanko the header is optional
    monkeypatch.setattr(authorization_header, "auto_error", False)
    monkeypatch.setattr(settings, "LOGIN_URL", "http://login.test")
    monkeypatch.setenv("HANKO_API_URL", "http://hanko.test")
    monkeypatch.setenv("COOKIE_SECRET", "test-cookie-secret-test-cookie-secret")
    monkeypatch.setattr(hanko_service, "authenticate_token", fake_authenticate_token)
    hanko_service.init_hanko_auth()

    db_connection.database = db_connection_fixture
    async with AsyncClient(
        transport=ASGITransport(app=create_hanko_app()), base_url="https://test"
    ) as ac:
        yield ac


@pytest.mark.anyio
class TestHankoAuthStatusAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.test_user = await create_canned_user(self.db)
        self.url = f"{URL}/status/"

    async def test_returns_not_authenticated_without_hanko_session(
        self, hanko_client: AsyncClient
    ):
        response = await hanko_client.get(self.url)
        assert response.status_code == 200
        assert response.json()["authenticated"] is False

    async def test_returns_user_if_hanko_user_is_linked(
        self, hanko_client: AsyncClient
    ):
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.get(self.url, headers=HANKO_AUTH)
        assert response.status_code == 200
        body = response.json()
        assert body["needs_onboarding"] is False
        assert body["user"] == {"username": self.test_user.username}

    async def test_returns_needs_onboarding_if_hanko_user_not_linked(
        self, hanko_client: AsyncClient
    ):
        response = await hanko_client.get(self.url, headers=HANKO_AUTH)
        assert response.status_code == 200
        body = response.json()
        assert body["authenticated"] is True
        assert body["needs_onboarding"] is True
        assert body["user"] is None


@pytest.mark.anyio
class TestOSMConnectCallbackAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.test_user = await create_canned_user(self.db)

    @patch.object(AuthenticationService, "login_user", new_callable=AsyncMock)
    @patch.object(osm_connect_service, "fetch_osm_user")
    async def test_callback_leaves_new_link_pending(
        self, mock_fetch_osm_user, mock_login_user, hanko_client: AsyncClient
    ):
        mock_fetch_osm_user.return_value = (
            "osm-token",
            {"user": {"id": self.test_user.id}},
        )
        connect = await hanko_client.get(
            f"{URL}/osm/connect/?return_to=/projects/1", headers=HANKO_AUTH
        )
        assert connect.status_code == 302
        state = parse_qs(urlparse(connect.headers["location"]).query)["state"][0]
        nonce = connect.cookies["tm_osm_connect"]

        response = await hanko_client.get(
            f"{URL}/osm/callback/?code=osm-code&state={state}",
            headers={**HANKO_AUTH, "Cookie": f"tm_osm_connect={nonce}"},
        )

        assert response.status_code == 302
        assert response.headers["location"] == f"{settings.APP_BASE_URL}/projects/1"
        # Not linked until the user confirms it in TM
        assert (
            await hanko_service.get_mapped_hanko_user_id(self.test_user.id, self.db)
            is None
        )
        assert osm_connect_service.load_pending_link(
            cookie_in(response, "tm_osm_link"), HANKO_USER
        ) == (self.test_user.id, "osm-token")

    @patch.object(AuthenticationService, "login_user", new_callable=AsyncMock)
    @patch.object(osm_connect_service, "fetch_osm_user")
    async def test_callback_keeps_osm_token_if_already_linked(
        self, mock_fetch_osm_user, mock_login_user, hanko_client: AsyncClient
    ):
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)
        mock_fetch_osm_user.return_value = (
            "osm-token",
            {"user": {"id": self.test_user.id}},
        )
        connect = await hanko_client.get(f"{URL}/osm/connect/", headers=HANKO_AUTH)
        state = parse_qs(urlparse(connect.headers["location"]).query)["state"][0]
        nonce = connect.cookies["tm_osm_connect"]

        response = await hanko_client.get(
            f"{URL}/osm/callback/?code=osm-code&state={state}",
            headers={**HANKO_AUTH, "Cookie": f"tm_osm_connect={nonce}"},
        )

        assert response.status_code == 302
        assert osm_token_in(response, self.test_user.id) == "osm-token"
        assert "tm_osm_link" not in response.cookies


@pytest.mark.anyio
class TestConfirmOSMLinkAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.test_user = await create_canned_user(self.db)
        self.url = f"{URL}/osm/link/"

    def pending_link_cookie(self):
        pending_link = osm_connect_service.dump_pending_link(
            HANKO_USER, self.test_user.id, "osm-token"
        )
        return {"Cookie": f"tm_osm_link={pending_link}"}

    async def test_links_accounts_from_pending_link(self, hanko_client: AsyncClient):
        response = await hanko_client.post(
            self.url, headers={**HANKO_AUTH, **self.pending_link_cookie()}
        )

        assert response.status_code == 200
        assert response.json() == {"linked": True}
        assert (
            await hanko_service.get_mapped_hanko_user_id(self.test_user.id, self.db)
            == HANKO_USER.id
        )
        assert osm_token_in(response, self.test_user.id) == "osm-token"
        user = await self.db.fetch_one(
            "SELECT email_address, is_email_verified FROM users WHERE id = :id",
            values={"id": self.test_user.id},
        )
        assert user["email_address"] == HANKO_USER.email
        assert user["is_email_verified"] is True

    async def test_returns_404_without_pending_link(self, hanko_client: AsyncClient):
        response = await hanko_client.post(self.url, headers=HANKO_AUTH)
        assert response.status_code == 404
        assert response.json()["error"]["sub_code"] == "NO_PENDING_LINK"

    async def test_returns_409_if_osm_account_linked_to_other_hanko_user(
        self, hanko_client: AsyncClient
    ):
        await hanko_service.create_mapping(OTHER_HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.post(
            self.url, headers={**HANKO_AUTH, **self.pending_link_cookie()}
        )
        assert response.status_code == 409
        assert response.json()["error"]["sub_code"] == "OSM_ACCOUNT_ALREADY_LINKED"

    async def test_returns_409_if_linked_by_another_request(
        self, hanko_client: AsyncClient
    ):
        # The other request links it after this one checked, like on a double click
        with patch.object(
            hanko_service, "get_mapped_hanko_user_id", new_callable=AsyncMock
        ) as mock_linked_to:
            mock_linked_to.return_value = None
            await hanko_service.create_mapping(
                OTHER_HANKO_USER, self.test_user.id, self.db
            )

            response = await hanko_client.post(
                self.url, headers={**HANKO_AUTH, **self.pending_link_cookie()}
            )
        assert response.status_code == 409
        assert response.json()["error"]["sub_code"] == "OSM_ACCOUNT_ALREADY_LINKED"


@pytest.mark.anyio
class TestOSMUnlinkAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.test_user = await create_canned_user(self.db)
        self.url = f"{URL}/osm/unlink/"

    @patch.object(osm_connect_service, "revoke_osm_token")
    async def test_unlinks_accounts_and_revokes_osm_token(
        self, mock_revoke: MagicMock, hanko_client: AsyncClient
    ):
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.post(
            self.url, headers=with_osm_token(self.test_user.id, HANKO_AUTH)
        )

        assert response.status_code == 200
        assert response.json() == {"unlinked": True, "revoked": True}
        mock_revoke.assert_called_once_with("osm-token")
        assert (
            await hanko_service.get_mapped_hanko_user_id(self.test_user.id, self.db)
            is None
        )
        assert osm_token_in(response, self.test_user.id) is None

    @patch.object(osm_connect_service, "revoke_osm_token")
    async def test_unlinks_without_osm_token_in_this_browser(
        self, mock_revoke: MagicMock, hanko_client: AsyncClient
    ):
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.post(self.url, headers=HANKO_AUTH)

        assert response.status_code == 200
        assert response.json() == {"unlinked": True, "revoked": False}
        mock_revoke.assert_not_called()

    async def test_returns_404_if_not_linked(self, hanko_client: AsyncClient):
        response = await hanko_client.post(self.url, headers=HANKO_AUTH)
        assert response.status_code == 404
        assert response.json()["error"]["sub_code"] == "NOT_LINKED"


@pytest.mark.anyio
class TestOSMTokenAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.test_user = await create_canned_user(self.db)
        self.url = f"{URL}/osm-token/"

    async def test_returns_osm_token(self, hanko_client: AsyncClient):
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.get(
            self.url, headers=with_osm_token(self.test_user.id, HANKO_COOKIE)
        )
        assert response.status_code == 200
        assert response.json() == {"access_token": "osm-token"}

    async def test_returns_403_with_bearer_token(self, hanko_client: AsyncClient):
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.get(
            self.url, headers=with_osm_token(self.test_user.id, HANKO_AUTH)
        )
        assert response.status_code == 403
        assert response.json()["error"]["sub_code"] == "HANKO_COOKIE_REQUIRED"

    async def test_returns_403_if_osm_token_missing(self, hanko_client: AsyncClient):
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.get(self.url, headers=HANKO_COOKIE)
        assert response.status_code == 403
        assert response.json()["error"]["sub_code"] == "OSM_RECONNECT_REQUIRED"

    async def test_returns_403_if_osm_token_is_from_other_user(
        self, hanko_client: AsyncClient
    ):
        # Someone else used this browser before
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.get(
            self.url, headers=with_osm_token(123456, HANKO_COOKIE)
        )
        assert response.status_code == 403
        assert response.json()["error"]["sub_code"] == "OSM_RECONNECT_REQUIRED"

    async def test_returns_403_if_hanko_user_not_linked(
        self, hanko_client: AsyncClient
    ):
        response = await hanko_client.get(
            self.url, headers={"Cookie": "hanko=other-hanko-jwt"}
        )
        assert response.status_code == 403
        assert response.json()["error"]["sub_code"] == "ONBOARDING_REQUIRED"


@pytest.mark.anyio
class TestHankoLinkAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.test_user = await create_canned_user(self.db)
        self.url = f"{URL}/hanko/link/"
        # OSM session plus the `hanko` cookie of the HOT account logged in
        self.headers = {
            "Authorization": f"Token {generate_encoded_token(self.test_user.id)}",
            "Cookie": "hanko=hanko-jwt",
            "Origin": settings.APP_BASE_URL,
        }

    async def test_returns_403_without_legacy_session(self, hanko_client: AsyncClient):
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)

        response = await hanko_client.post(
            self.url, headers=HANKO_AUTH, json={"osm_token": "osm-token"}
        )
        assert response.status_code == 403
        assert response.json()["error"]["sub_code"] == "LEGACY_SESSION_REQUIRED"

    @patch.object(osm_connect_service, "get_osm_token_user_id")
    async def test_links_legacy_session_to_hanko_user(
        self, mock_token_user_id: MagicMock, hanko_client: AsyncClient
    ):
        mock_token_user_id.return_value = self.test_user.id

        response = await hanko_client.post(
            self.url, headers=self.headers, json={"osm_token": "osm-token"}
        )

        assert response.status_code == 200
        assert response.json() == {"linked": True}
        assert (
            await hanko_service.get_mapped_hanko_user_id(self.test_user.id, self.db)
            == HANKO_USER.id
        )
        assert osm_token_in(response, self.test_user.id) == "osm-token"

    @patch.object(osm_connect_service, "get_osm_token_user_id")
    async def test_returns_403_if_osm_token_is_from_other_user(
        self, mock_token_user_id: MagicMock, hanko_client: AsyncClient
    ):
        mock_token_user_id.return_value = 123456

        response = await hanko_client.post(
            self.url, headers=self.headers, json={"osm_token": "osm-token"}
        )
        assert response.status_code == 403
        assert response.json()["error"]["sub_code"] == "INVALID_OSM_TOKEN"
        assert (
            await hanko_service.get_mapped_hanko_user_id(self.test_user.id, self.db)
            is None
        )


@pytest.mark.anyio
class TestHankoCookieOrigin:
    """The `hanko` cookie only authenticates requests from TM: CORS allows any origin
    with credentials, so this is what stops other sites from using the session."""

    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        self.db = db_connection_fixture
        self.test_user = await create_canned_user(self.db)
        await hanko_service.create_mapping(HANKO_USER, self.test_user.id, self.db)
        # Any route with login_required, like the rest of the API
        self.write_url = f"{URL}/osm-token/invalidate/"
        self.read_url = f"{URL}/osm/status"

    async def test_accepts_writes_from_tm(self, hanko_client: AsyncClient):
        response = await hanko_client.post(
            self.write_url, headers={**HANKO_COOKIE, "Origin": settings.APP_BASE_URL}
        )
        assert response.status_code == 200

    @pytest.mark.parametrize(
        "origin", ["https://evil.example", "https://umap.hotosm.org", None]
    )
    async def test_rejects_writes_from_other_origins(
        self, hanko_client: AsyncClient, origin
    ):
        headers = {**HANKO_COOKIE, **({"Origin": origin} if origin else {})}
        response = await hanko_client.post(self.write_url, headers=headers)
        assert response.status_code == 403

    async def test_ignores_cookie_on_reads_from_other_origins(
        self, hanko_client: AsyncClient
    ):
        same_origin = await hanko_client.get(self.read_url, headers=HANKO_COOKIE)
        other_origin = await hanko_client.get(
            self.read_url, headers={**HANKO_COOKIE, "Origin": "https://evil.example"}
        )
        assert same_origin.json()["connected"] is True
        assert other_origin.json()["connected"] is False

    @pytest.mark.parametrize(
        "method,path", [("POST", "/osm/disconnect"), ("DELETE", "/osm/link/")]
    )
    async def test_cookie_clearing_routes_only_from_tm(
        self, hanko_client: AsyncClient, method, path
    ):
        from_tm = await hanko_client.request(
            method, f"{URL}{path}", headers={"Origin": settings.APP_BASE_URL}
        )
        assert from_tm.status_code == 200
        for headers in ({"Origin": "https://umap.hotosm.org"}, {}):
            response = await hanko_client.request(
                method, f"{URL}{path}", headers=headers
            )
            assert response.status_code == 403
