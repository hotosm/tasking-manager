import asyncio
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import AsyncMock, patch

import pytest
from httpx import AsyncClient, Response

from backend.config import settings
from tests.api.helpers.test_helpers import (
    create_canned_user,
    generate_encoded_token,
    return_canned_user,
)

# Only used where the HTTP client is mocked; ".invalid" can never resolve.
IMAGE_UPLOAD_API_URL = "https://image-upload.invalid/upload"
IMAGE_UPLOAD_API_KEY = "test"
# Upper bound for each wait in the event loop test. Only a failing run (an
# upload that blocks the loop) gets near it.
UPLOAD_SERVICE_HOLD_SECONDS = 30


@pytest.mark.anyio
class TestSystemImageUploadAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        test_user = await return_canned_user(db_connection_fixture)
        await create_canned_user(db_connection_fixture, test_user)
        self.user_token = f"Token {generate_encoded_token(test_user.id)}"
        self.url = "/api/v2/system/image-upload/"
        # Same shape as the payload sent by frontend/src/hooks/UseUploadImage.js
        self.payload = {"mime": "image/png", "data": "dGVzdA==", "filename": "test.png"}
        with (
            patch.object(settings, "IMAGE_UPLOAD_API_URL", IMAGE_UPLOAD_API_URL),
            patch.object(settings, "IMAGE_UPLOAD_API_KEY", IMAGE_UPLOAD_API_KEY),
            patch("backend.api.system.image_upload.AsyncClient") as self.mock_client,
        ):
            # The route awaits client.post() inside `async with AsyncClient(...)`.
            self.mock_post = AsyncMock()
            self.mock_client.return_value.__aenter__.return_value.post = self.mock_post
            yield

    async def _post_image(self, client: AsyncClient):
        return await client.post(
            self.url, headers={"Authorization": self.user_token}, json=self.payload
        )

    async def test_returns_401_if_token_invalid(self, client: AsyncClient):
        response = await client.post(
            self.url, headers={"Authorization": "Token aW52YWxpZA=="}, json=self.payload
        )
        assert response.status_code == 401
        assert response.json()["Error"] == "Token is expired or invalid"
        assert response.json()["SubCode"] == "InvalidToken"
        self.mock_post.assert_not_called()

    async def test_returns_501_if_upload_api_url_not_set(self, client: AsyncClient):
        with patch.object(settings, "IMAGE_UPLOAD_API_URL", None):
            response = await self._post_image(client)
        assert response.status_code == 501
        assert response.json()["Error"] == "Image upload service not defined"
        assert response.json()["SubCode"] == "UndefinedImageService"
        self.mock_post.assert_not_called()

    async def test_returns_501_if_upload_api_key_not_set(self, client: AsyncClient):
        with patch.object(settings, "IMAGE_UPLOAD_API_KEY", None):
            response = await self._post_image(client)
        assert response.status_code == 501
        assert response.json()["Error"] == "Image upload service not defined"
        assert response.json()["SubCode"] == "UndefinedImageService"
        self.mock_post.assert_not_called()

    async def test_returns_400_if_filename_not_set(self, client: AsyncClient):
        self.payload["filename"] = None
        response = await self._post_image(client)
        assert response.status_code == 400
        assert response.json()["Error"] == "Missing filename parameter"
        assert response.json()["SubCode"] == "MissingFilename"
        self.mock_post.assert_not_called()

    async def test_returns_400_if_mime_not_set(self, client: AsyncClient):
        self.payload["mime"] = None
        response = await self._post_image(client)
        assert response.status_code == 400
        assert response.json()["Error"] == "Missing mime parameter"
        assert response.json()["SubCode"] == "MissingMime"
        self.mock_post.assert_not_called()

    async def test_returns_400_if_mime_not_valid(self, client: AsyncClient):
        self.payload["mime"] = "image/svg+xml"
        response = await self._post_image(client)
        assert response.status_code == 400
        assert response.json()["Error"] == (
            "Mimetype is not allowed. The supported formats are: png, jpeg, webp and gif."
        )
        assert response.json()["SubCode"] == "UnsupportedFile"
        self.mock_post.assert_not_called()

    @pytest.mark.parametrize(
        "mime", ["image/png", "image/jpeg", "image/webp", "image/gif"]
    )
    async def test_returns_201_if_upload_successful(self, client: AsyncClient, mime):
        self.payload["mime"] = mime
        upstream_body = {"url": "https://cdn.hotosm.org/tasking-manager/test.png"}
        self.mock_post.return_value = Response(200, json=upstream_body)

        response = await self._post_image(client)

        assert response.status_code == 201
        assert response.json() == upstream_body
        self.mock_client.assert_called_once_with(timeout=60)
        self.mock_post.assert_awaited_once()
        args, kwargs = self.mock_post.call_args
        assert args == (f"{IMAGE_UPLOAD_API_URL}?filename=test.png",)
        assert kwargs["headers"] == {
            "x-api-key": IMAGE_UPLOAD_API_KEY,
            "Content-Type": "application/json",
        }
        assert json.loads(kwargs["content"]) == {"image": self.payload}

    async def test_returns_400_if_upload_service_fails(self, client: AsyncClient):
        upstream_body = {"message": "Forbidden"}
        self.mock_post.return_value = Response(403, json=upstream_body)

        response = await self._post_image(client)

        assert response.status_code == 400
        assert response.json() == upstream_body
        self.mock_post.assert_awaited_once()


class HeldUploadServiceHandler(BaseHTTPRequestHandler):
    """Fake upload service that holds each upload until the test releases it."""

    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        self.server.received.set()
        self.server.release.wait(UPLOAD_SERVICE_HOLD_SECONDS)
        self.server.responded.set()
        body = b'{"url": "https://cdn.hotosm.org/tasking-manager/test.png"}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        pass  # keep test output quiet


@pytest.mark.anyio
class TestSystemImageUploadEventLoopAPI:
    @pytest.fixture(autouse=True)
    async def _setup(self, db_connection_fixture):
        test_user = await return_canned_user(db_connection_fixture)
        await create_canned_user(db_connection_fixture, test_user)
        self.user_token = f"Token {generate_encoded_token(test_user.id)}"
        self.url = "/api/v2/system/image-upload/"
        self.payload = {"mime": "image/png", "data": "dGVzdA==", "filename": "test.png"}

        # A real HTTP server on the loopback interface rather than a mock, so
        # the test holds for whichever HTTP client the route uses.
        self.upload_service = ThreadingHTTPServer(
            ("127.0.0.1", 0), HeldUploadServiceHandler
        )
        self.upload_service.received = threading.Event()
        self.upload_service.release = threading.Event()
        self.upload_service.responded = threading.Event()
        threading.Thread(target=self.upload_service.serve_forever, daemon=True).start()
        host, port = self.upload_service.server_address
        with (
            patch.object(settings, "IMAGE_UPLOAD_API_URL", f"http://{host}:{port}/"),
            patch.object(settings, "IMAGE_UPLOAD_API_KEY", IMAGE_UPLOAD_API_KEY),
        ):
            yield
        self.upload_service.release.set()
        self.upload_service.shutdown()
        self.upload_service.server_close()

    async def test_upload_does_not_block_the_event_loop(self, client: AsyncClient):
        upload = asyncio.create_task(
            client.post(
                self.url, headers={"Authorization": self.user_token}, json=self.payload
            )
        )
        # Wait, in a worker thread, until the fake service is holding the upload.
        received = await asyncio.to_thread(
            self.upload_service.received.wait, UPLOAD_SERVICE_HOLD_SECONDS
        )
        # This coroutine shares the event loop with the upload. If the upload
        # blocked the loop, it could only resume after the service answered.
        loop_was_free = not self.upload_service.responded.is_set()
        self.upload_service.release.set()
        response = await upload

        assert received
        assert loop_was_free, "the event loop was blocked during the upload"
        assert response.status_code == 201
