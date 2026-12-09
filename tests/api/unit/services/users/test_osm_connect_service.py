import time
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

import pytest

from backend.services.users import osm_connect_service
from backend.services.users.osm_connect_service import OSMConnectError
from tests.api.helpers.test_helpers import return_canned_hanko_user


class TestOSMConnectService:
    @pytest.fixture(autouse=True)
    def _setup(self, monkeypatch):
        self.hanko_user = return_canned_hanko_user()
        self.other_hanko_user = return_canned_hanko_user(
            id="other-hanko-user", email="other@test.com"
        )

    def test_safe_return_to_only_allows_tm_paths(self):
        assert (
            osm_connect_service.safe_return_to("/projects/1?x=1") == "/projects/1?x=1"
        )
        for return_to in [
            None,
            "https://evil.org",
            "//evil.org",
            "/\\evil.org",
            "/a\r\nSet-Cookie: x=1",
        ]:
            assert osm_connect_service.safe_return_to(return_to) == "/"

    def test_load_state_returns_return_to(self):
        # Arrange
        url, nonce = osm_connect_service.build_authorize_url(
            self.hanko_user, "/projects/1"
        )
        state = parse_qs(urlparse(url).query)["state"][0]

        # Act
        return_to = osm_connect_service.load_state(state, nonce, self.hanko_user)

        # Assert
        assert return_to == "/projects/1"

    def test_load_state_raises_error_for_other_browser_or_hanko_user(self):
        # Arrange
        url, nonce = osm_connect_service.build_authorize_url(self.hanko_user, "/")
        state = parse_qs(urlparse(url).query)["state"][0]

        # Act / Assert
        for state_nonce, hanko_user in [
            (None, self.hanko_user),
            ("other-nonce", self.hanko_user),
            (nonce, self.other_hanko_user),
        ]:
            with pytest.raises(OSMConnectError) as e:
                osm_connect_service.load_state(state, state_nonce, hanko_user)
            assert e.value.sub_code == "INVALID_STATE"

    def test_load_pending_link_returns_user_and_token(self):
        # Arrange
        pending_link = osm_connect_service.dump_pending_link(
            self.hanko_user, 777777, "osm-token"
        )

        # Act
        pending = osm_connect_service.load_pending_link(pending_link, self.hanko_user)

        # Assert
        assert pending == (777777, "osm-token")

    def test_load_pending_link_rejects_other_hanko_user_or_expired_link(self):
        # Arrange
        pending_link = osm_connect_service.dump_pending_link(
            self.hanko_user, 777777, "osm-token"
        )
        created_at = int(time.time()) - osm_connect_service.STATE_MAX_AGE - 1
        with patch.object(
            osm_connect_service.Fernet,
            "encrypt",
            lambda fernet, data: fernet.encrypt_at_time(data, created_at),
        ):
            expired_link = osm_connect_service.dump_pending_link(
                self.hanko_user, 777777, "osm-token"
            )

        # Act
        other_user = osm_connect_service.load_pending_link(
            pending_link, self.other_hanko_user
        )
        expired = osm_connect_service.load_pending_link(expired_link, self.hanko_user)

        # Assert
        assert other_user is None
        assert expired is None

    def test_load_osm_token_rejects_other_user(self):
        # Arrange
        cookie = osm_connect_service.dump_osm_token(777777, "osm-token")

        # Act / Assert
        assert osm_connect_service.load_osm_token(cookie, 777777) == "osm-token"
        assert osm_connect_service.load_osm_token(cookie, 123456) is None
        assert osm_connect_service.load_osm_token("not-a-token", 777777) is None
