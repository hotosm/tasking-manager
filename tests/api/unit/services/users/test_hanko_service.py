from unittest.mock import AsyncMock, patch

import pytest
from hotosm_auth.exceptions import TokenInvalidError
from starlette.requests import Request

from backend.config import settings
from backend.services.users import hanko_service
from backend.services.users.hanko_service import HankoTokenInvalid, OnboardingRequired
from tests.api.helpers.test_helpers import return_canned_hanko_user


def make_request(method="GET", headers=None):
    headers = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    return Request({"type": "http", "method": method, "headers": headers})


@pytest.mark.anyio
class TestHankoService:
    @pytest.fixture(autouse=True)
    def _setup(self, monkeypatch):
        monkeypatch.setattr(settings, "AUTH_PROVIDER", "hanko")
        monkeypatch.setattr(settings, "LOGIN_URL", "http://login.test")
        monkeypatch.setenv("HANKO_API_URL", "http://hanko.test")
        monkeypatch.setenv("COOKIE_SECRET", "test-cookie-secret-test-cookie-secret")
        hanko_service.init_hanko_auth()
        self.hanko_user = return_canned_hanko_user()

    def test_token_hanko_header_uses_the_cookie(self):
        # Arrange
        request = make_request(
            headers={"Authorization": "Token hanko", "Cookie": "hanko=cookie-jwt"}
        )

        # Assert
        assert hanko_service.is_hanko_request(request) is True
        assert hanko_service.get_hanko_token(request) == "cookie-jwt"

    def test_legacy_token_is_not_a_hanko_request(self):
        # Arrange
        legacy_request = make_request(headers={"Authorization": "Token abc"})
        bearer_request = make_request(headers={"Authorization": "Bearer api-jwt"})

        # Assert
        assert hanko_service.is_hanko_request(legacy_request) is False
        assert hanko_service.is_hanko_request(bearer_request) is True
        assert hanko_service.get_hanko_token(bearer_request) == "api-jwt"

    def test_cookie_is_used_from_allowed_origin(self):
        # Arrange
        origin = settings.AUTH_COOKIE_ORIGINS[0]
        cookie = {"Cookie": "hanko=cookie-jwt"}
        get_request = make_request("GET", cookie)
        post_request = make_request("POST", {**cookie, "Origin": origin})

        # Assert
        assert hanko_service.get_hanko_token(get_request) == "cookie-jwt"
        assert hanko_service.get_hanko_token(post_request) == "cookie-jwt"

    def test_cookie_is_ignored_from_other_origin(self):
        # Arrange
        cookie = {"Cookie": "hanko=cookie-jwt"}
        other_origin = make_request("GET", {**cookie, "Origin": "https://evil.org"})
        # Browsers always send Origin on writes, so a POST without it is not trusted
        no_origin_post = make_request("POST", cookie)

        # Assert
        assert hanko_service.get_hanko_token(other_origin) is None
        assert hanko_service.get_hanko_token(no_origin_post) is None

    @patch.object(hanko_service, "get_mapped_user_id", new_callable=AsyncMock)
    @patch.object(hanko_service, "authenticate_token", new_callable=AsyncMock)
    async def test_resolve_user_id_returns_mapped_user_id(
        self, mock_authenticate, mock_mapped_user_id
    ):
        # Arrange
        mock_authenticate.return_value = self.hanko_user
        mock_mapped_user_id.return_value = 777777

        # Act
        user_id = await hanko_service.resolve_user_id(
            make_request(headers={"Authorization": "Bearer api-jwt"})
        )

        # Assert
        assert user_id == 777777
        mock_authenticate.assert_awaited_once_with("api-jwt")

    @patch.object(hanko_service, "get_mapped_user_id", new_callable=AsyncMock)
    @patch.object(hanko_service, "authenticate_token", new_callable=AsyncMock)
    async def test_resolve_user_id_raises_error_if_user_not_mapped(
        self, mock_authenticate, mock_mapped_user_id
    ):
        # Arrange
        mock_authenticate.return_value = self.hanko_user
        mock_mapped_user_id.return_value = None

        # Act / Assert
        with pytest.raises(OnboardingRequired):
            await hanko_service.resolve_user_id(
                make_request(headers={"Authorization": "Bearer api-jwt"})
            )

    @patch.object(hanko_service, "authenticate_token", new_callable=AsyncMock)
    async def test_resolve_user_id_raises_error_if_token_invalid(
        self, mock_authenticate
    ):
        # Arrange
        mock_authenticate.side_effect = TokenInvalidError("bad token")

        # Act / Assert
        with pytest.raises(HankoTokenInvalid):
            await hanko_service.resolve_user_id(
                make_request(headers={"Authorization": "Bearer api-jwt"})
            )
