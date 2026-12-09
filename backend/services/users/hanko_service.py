"""Hanko (login.hotosm.org) auth: Bearer JWT, login API token or the `hanko` cookie."""

from typing import Optional

from databases import Database
from hotosm_auth import AuthConfig, HankoUser, remote_pat_resolver
from hotosm_auth.exceptions import AuthenticationError
from hotosm_auth_fastapi import (
    authenticate_token,
    create_user_mapping,
    delete_user_mapping,
    get_app_user_id,
    get_cookie_token,
    get_hanko_user_id,
    init_auth,
)
from loguru import logger

from backend.config import settings
from backend.db import db_connection

APP_NAME = "tasking-manager"
PAT_CACHE_TTL = 60  # seconds; also how long a revoked API token keeps working


class HankoTokenInvalid(Exception):
    """Hanko JWT or login API token that doesn't validate."""


class OnboardingRequired(Exception):
    """Valid Hanko user without a TM user mapped yet."""


def init_hanko_auth() -> None:
    if not settings.LOGIN_URL:
        raise ValueError("LOGIN_URL is required when TM_AUTH_PROVIDER=hanko")

    pat_resolver = None
    if settings.LOGIN_BACKEND_URL and settings.LOGIN_INTERNAL_API_KEY:
        pat_resolver = remote_pat_resolver(
            login_url=settings.LOGIN_BACKEND_URL,
            internal_key=settings.LOGIN_INTERNAL_API_KEY,
        )
    init_auth(
        AuthConfig.from_env(),
        app_name=APP_NAME,
        pat_resolver=pat_resolver,
        cookie_origins=settings.AUTH_COOKIE_ORIGINS,
        pat_cache_ttl=PAT_CACHE_TTL,
    )


def get_authorization(conn) -> Optional[str]:
    """Authorization header, or None for `Token hanko`.

    The frontend sends `Token hanko` for Hanko sessions, the credentials are in the
    `hanko` cookie.
    """
    authorization = conn.headers.get("authorization")
    return None if authorization == "Token hanko" else authorization


def is_legacy_auth(conn) -> bool:
    """`Authorization: Token ...`, TM's own OSM login sessions."""
    authorization = get_authorization(conn)
    return bool(authorization) and authorization.split(" ")[0].lower() == "token"


def is_hanko_request(conn) -> bool:
    return settings.AUTH_PROVIDER == "hanko" and not is_legacy_auth(conn)


def get_hanko_token(conn) -> Optional[str]:
    scheme, _, credentials = (get_authorization(conn) or "").partition(" ")
    if scheme.lower() == "bearer":
        return credentials.strip() or None
    if not scheme:
        return get_cookie_token(conn)
    return None


async def _hanko_user_or_none(token: Optional[str]) -> Optional[HankoUser]:
    if not token:
        return None
    try:
        return await authenticate_token(token)
    except AuthenticationError as e:
        logger.debug(f"Invalid Hanko token: {e}")
        return None


async def get_request_hanko_user(conn) -> Optional[HankoUser]:
    # Kept in the request, the auth middleware and the route both need it
    if "hanko_user" not in conn.scope:
        conn.scope["hanko_user"] = await _hanko_user_or_none(get_hanko_token(conn))
    return conn.scope["hanko_user"]


async def get_cookie_hanko_user(conn) -> Optional[HankoUser]:
    """Ignores the Authorization header, which has the legacy `Token` session to link."""
    return await _hanko_user_or_none(get_cookie_token(conn))


async def get_mapped_user_id(hanko_user: HankoUser) -> Optional[int]:
    # Uses the global connection, the auth middleware has no request db
    app_user_id = await get_app_user_id(db_connection.database, hanko_user.id, APP_NAME)
    return int(app_user_id) if app_user_id is not None else None


async def get_mapped_hanko_user_id(user_id: int, db: Database) -> Optional[str]:
    return await get_hanko_user_id(db, str(user_id), APP_NAME)


async def create_mapping(hanko_user: HankoUser, user_id: int, db: Database) -> None:
    await create_user_mapping(
        hanko_user.id, str(user_id), db, APP_NAME, email=hanko_user.email
    )


async def delete_mapping(hanko_user: HankoUser, user_id: int, db: Database) -> None:
    await delete_user_mapping(
        db, hanko_user.id, APP_NAME, app_user_id=str(user_id), email=hanko_user.email
    )


async def resolve_user_id(conn) -> Optional[int]:
    """None if the request has no Hanko credentials."""
    if not get_hanko_token(conn):
        return None

    hanko_user = await get_request_hanko_user(conn)
    if hanko_user is None:
        raise HankoTokenInvalid()
    user_id = await get_mapped_user_id(hanko_user)
    if user_id is None:
        raise OnboardingRequired()
    return user_id
