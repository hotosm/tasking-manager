"""Connect an OSM account to a Hanko user. The OSM token for the editors is kept in a
cookie of the user's browser, TM doesn't store it."""

import base64
import json
import secrets
from typing import Optional
from urllib.parse import urlencode

from asyncpg.exceptions import UniqueViolationError
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from databases import Database
from hotosm_auth import HankoUser
from itsdangerous import BadSignature, URLSafeTimedSerializer
from loguru import logger
from requests import RequestException
from requests_oauthlib import OAuth2Session

from backend.config import settings
from backend.exceptions import Conflict
from backend.services.users import hanko_service

STATE_MAX_AGE = 600  # seconds the user has to authorize on OSM
OSM_TIMEOUT = 15  # seconds
USER_DETAILS_URL = f"{settings.OAUTH_API_URL.rstrip('/')}/user/details.json"


class OSMConnectError(Exception):
    def __init__(self, sub_code: str):
        self.sub_code = sub_code


def _fernet() -> Fernet:
    # Derived from TM_SECRET, so there is no other key to configure
    key = HKDF(
        algorithm=hashes.SHA256(), length=32, salt=None, info=b"tm-osm-connect"
    ).derive(settings.SECRET_KEY.encode())
    return Fernet(base64.urlsafe_b64encode(key))


def _encrypt(data: dict) -> str:
    return _fernet().encrypt(json.dumps(data).encode()).decode()


def _decrypt(value: Optional[str], max_age: Optional[int] = None) -> Optional[dict]:
    if not value:
        return None
    try:
        return json.loads(_fernet().decrypt(value.encode(), ttl=max_age))
    except InvalidToken:
        return None


def _state_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(settings.SECRET_KEY, salt="osm-connect")


def safe_return_to(return_to: Optional[str]) -> str:
    """Only paths inside TM, so it can't be used as an open redirect."""
    if (
        not return_to
        or not return_to.startswith("/")
        or return_to.startswith("//")
        or any(char in return_to for char in "\\\r\n")
    ):
        return "/"
    return return_to


def frontend_url(return_to: str, error: Optional[str] = None) -> str:
    url = f"{settings.APP_BASE_URL}{return_to}"
    if error:
        url += ("&" if "?" in url else "?") + urlencode({"osm_connect_error": error})
    return url


def new_oauth_session(
    state: Optional[str] = None, access_token: Optional[str] = None
) -> OAuth2Session:
    # Not the shared `backend.osm` session, which keeps the OAuth state globally
    session = OAuth2Session(
        client_id=settings.OAUTH_CLIENT_ID,
        scope=settings.OAUTH_SCOPE,
        redirect_uri=settings.OSM_CONNECT_REDIRECT_URI,
        state=state,
    )
    if access_token:
        session.token = {"access_token": access_token, "token_type": "Bearer"}
    session.headers["User-Agent"] = settings.OSM_USER_AGENT
    return session


def build_authorize_url(hanko_user: HankoUser, return_to: str) -> tuple[str, str]:
    """Returns the OSM authorize URL and the nonce to set as a cookie."""
    nonce = secrets.token_urlsafe(16)
    state = _state_serializer().dumps(
        {"h": hanko_user.id, "r": safe_return_to(return_to), "n": nonce}
    )
    url, _ = new_oauth_session(state).authorization_url(
        f"{settings.OSM_SERVER_URL}/oauth2/authorize"
    )
    return url, nonce


def load_state(state: str, nonce: Optional[str], hanko_user: HankoUser) -> str:
    """Checks the state was issued to this browser and Hanko user. Returns return_to."""
    try:
        data = _state_serializer().loads(state, max_age=STATE_MAX_AGE)
    except BadSignature:
        raise OSMConnectError("INVALID_STATE")
    if (
        not nonce
        or not secrets.compare_digest(data["n"], nonce)
        or data["h"] != hanko_user.id
    ):
        raise OSMConnectError("INVALID_STATE")
    return data["r"]


def fetch_osm_user(code: str) -> tuple[str, dict]:
    """Returns the OSM access token and user details. Blocking; run in a threadpool."""
    session = new_oauth_session()
    token = session.fetch_token(
        token_url=f"{settings.OSM_SERVER_URL}/oauth2/token",
        client_secret=settings.OAUTH_CLIENT_SECRET,
        code=code,
        timeout=OSM_TIMEOUT,
    )
    response = session.get(USER_DETAILS_URL, timeout=OSM_TIMEOUT)
    if response.status_code != 200:
        raise OSMConnectError("OSM_SERVICE_ERROR")
    return token["access_token"], response.json()


def dump_pending_link(hanko_user: HankoUser, user_id: int, access_token: str) -> str:
    """Encrypted, as it carries the OSM token."""
    return _encrypt({"h": hanko_user.id, "u": user_id, "t": access_token})


def load_pending_link(
    value: Optional[str], hanko_user: HankoUser
) -> Optional[tuple[int, str]]:
    """TM user id and OSM token of the link to confirm, if it was made for this Hanko user."""
    data = _decrypt(value, STATE_MAX_AGE)
    if not data or data["h"] != hanko_user.id:
        return None
    return data["u"], data["t"]


def dump_osm_token(user_id: int, access_token: str) -> str:
    return _encrypt({"u": user_id, "t": access_token})


def load_osm_token(value: Optional[str], user_id: int) -> Optional[str]:
    """None if there is no token, or it's from another user that used this browser."""
    data = _decrypt(value)
    if not data or data["u"] != user_id:
        return None
    return data["t"]


async def set_verified_email(user_id: int, email: str, db: Database) -> None:
    """Hanko emails are verified by login; a verified TM email is kept."""
    if not email:
        return
    await db.execute(
        """
        UPDATE users SET email_address = :email, is_email_verified = true
        WHERE id = :user_id AND (email_address IS NULL OR is_email_verified IS NOT true)
        """,
        values={"user_id": user_id, "email": email},
    )


async def link_accounts(hanko_user: HankoUser, user_id: int, db: Database) -> None:
    try:
        async with db.transaction():
            await hanko_service.create_mapping(hanko_user, user_id, db)
            await set_verified_email(user_id, hanko_user.email, db)
    except UniqueViolationError:
        # Linked by another request in the meantime, like a double click
        raise Conflict(sub_code="OSM_ACCOUNT_ALREADY_LINKED")


def revoke_osm_token(access_token: str) -> None:
    """Blocking; run in a threadpool."""
    try:
        new_oauth_session().post(
            f"{settings.OSM_SERVER_URL}/oauth2/revoke",
            data={
                "token": access_token,
                "client_id": settings.OAUTH_CLIENT_ID,
                "client_secret": settings.OAUTH_CLIENT_SECRET,
            },
            timeout=OSM_TIMEOUT,
        ).raise_for_status()
    except RequestException as e:
        # The user can still revoke it in OSM's settings
        logger.error(f"OSM token revoke failed: {e}")


def _get_user_details(access_token: str):
    return new_oauth_session(access_token=access_token).get(
        USER_DETAILS_URL, timeout=OSM_TIMEOUT
    )


def is_osm_token_revoked(access_token: str) -> bool:
    """Blocking; run in a threadpool."""
    return _get_user_details(access_token).status_code == 401


def get_osm_token_user_id(access_token: str) -> Optional[int]:
    """None if OSM rejects the token. Blocking; run in a threadpool."""
    response = _get_user_details(access_token)
    if response.status_code == 401:
        return None
    if response.status_code != 200:
        raise OSMConnectError("OSM_SERVICE_ERROR")
    return int(response.json()["user"]["id"])
