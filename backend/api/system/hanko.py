from typing import Optional
from urllib.parse import quote

from databases import Database
from fastapi import APIRouter, Body, Depends, Query, Request, Response
from fastapi.logger import logger
from fastapi.responses import JSONResponse, RedirectResponse
from hotosm_auth import HankoUser
from hotosm_auth_fastapi import clear_osm_cookie, get_config
from oauthlib.oauth2.rfc6749.errors import OAuth2Error
from requests.exceptions import RequestException
from starlette.concurrency import run_in_threadpool

from backend.config import settings
from backend.db import get_db
from backend.exceptions import (
    BadGateway,
    Conflict,
    Forbidden,
    NotFound,
    Unauthorized,
)
from backend.models.dtos.user_dto import AuthUserDTO
from backend.models.postgis.user import User
from backend.services.users import hanko_service, osm_connect_service
from backend.services.users.authentication_service import (
    AuthenticationService,
    AuthServiceError,
    login_required,
)
from backend.services.users.osm_connect_service import OSMConnectError

# Only added when TM_AUTH_PROVIDER=hanko, see backend/routes.py
router = APIRouter(
    prefix="/system",
    tags=["system"],
    responses={404: {"description": "Not found"}},
)

# OSM connect cookies. The nonce is read in osm/callback/, the link in status/ and osm/link/
COOKIE_PATH = f"/api/{settings.API_VERSION}/system/authentication/"
NONCE_COOKIE = "tm_osm_connect"
# OSM account authorized in the onboarding, waiting for the user to confirm the link
LINK_COOKIE = "tm_osm_link"
# OSM token for the editors. OSM tokens don't expire.
TOKEN_COOKIE = "tm_osm_token"
TOKEN_COOKIE_MAX_AGE = 365 * 24 * 3600


def _legacy_session_only(request: Request):
    """Linking starts from a legacy `Token` session, which proves who the TM user is."""
    if not hanko_service.is_legacy_auth(request):
        raise Forbidden(sub_code="LEGACY_SESSION_REQUIRED")


def _tm_origin_only(request: Request):
    """Like the `hanko` cookie: other *.hotosm.org sites also send TM's cookies"""
    origin = request.headers.get("origin")
    if not origin or origin.rstrip("/") not in settings.AUTH_COOKIE_ORIGINS:
        raise Forbidden(sub_code="HANKO_COOKIE_REQUIRED")


async def _require_hanko_user(request: Request) -> HankoUser:
    hanko_user = await hanko_service.get_request_hanko_user(request)
    if not hanko_user:
        raise Unauthorized(sub_code="HANKO_SESSION_REQUIRED")
    return hanko_user


def _login_url(return_to: str) -> str:
    return_to = settings.APP_BASE_URL + osm_connect_service.safe_return_to(return_to)
    login_app = settings.LOGIN_URL.rstrip("/")
    return f"{login_app}/app?return_to={quote(return_to, safe='')}"


def _set_cookie(
    response, key: str, value: str, max_age: int = osm_connect_service.STATE_MAX_AGE
):
    response.set_cookie(
        key,
        value,
        max_age=max_age,
        path=COOKIE_PATH,
        httponly=True,
        secure=settings.APP_BASE_URL.startswith("https"),
        samesite="lax",
    )


def _delete_cookie(response, key: str):
    response.delete_cookie(key, path=COOKIE_PATH)


def _set_osm_token(response, user_id: int, access_token: str):
    _set_cookie(
        response,
        TOKEN_COOKIE,
        osm_connect_service.dump_osm_token(user_id, access_token),
        TOKEN_COOKIE_MAX_AGE,
    )


def _get_osm_token(request: Request, user_id: int) -> Optional[str]:
    return osm_connect_service.load_osm_token(
        request.cookies.get(TOKEN_COOKIE), user_id
    )


async def _link_conflict(
    hanko_user: HankoUser, user_id: int, linked_to: Optional[str]
) -> Optional[str]:
    """Conflict sub_code, or None. linked_to: Hanko user already mapped to user_id."""
    mapped_user_id = await hanko_service.get_mapped_user_id(hanko_user)
    if mapped_user_id not in (None, user_id):
        return "OSM_ACCOUNT_MISMATCH"
    if linked_to not in (None, hanko_user.id):
        return "OSM_ACCOUNT_ALREADY_LINKED"
    return None


async def _check_link(
    hanko_user: HankoUser, user_id: int, db: Database
) -> Optional[str]:
    """Raises Conflict if they can't be linked. Returns the Hanko user linked to user_id."""
    linked_to = await hanko_service.get_mapped_hanko_user_id(user_id, db)
    conflict = await _link_conflict(hanko_user, user_id, linked_to)
    if conflict:
        raise Conflict(sub_code=conflict)
    return linked_to


async def _get_linked_user(hanko_user: HankoUser, db: Database) -> Optional[User]:
    user_id = await hanko_service.get_mapped_user_id(hanko_user)
    return await User.get_by_id(user_id, db) if user_id is not None else None


async def _pending_link_user(
    request: Request, hanko_user: HankoUser, db: Database
) -> Optional[dict]:
    pending = osm_connect_service.load_pending_link(
        request.cookies.get(LINK_COOKIE), hanko_user
    )
    user = pending and await User.get_by_id(pending[0], db)
    if not user:
        return None
    return {"username": user.username, "picture_url": user.picture_url}


@router.get("/authentication/status/")
async def auth_status(request: Request, db: Database = Depends(get_db)):
    """Hanko session state, used by the frontend on load"""
    status = {
        "authenticated": False,
        "needs_onboarding": False,
        "user": None,
        "hanko_user": None,
        "pending_link": None,
    }
    hanko_user = await hanko_service.get_request_hanko_user(request)
    if not hanko_user:
        return status

    status["authenticated"] = True
    status["hanko_user"] = {"email": hanko_user.email}
    user = await _get_linked_user(hanko_user, db)
    if user is None:
        # No mapping, or it points to a TM user that no longer exists
        status["needs_onboarding"] = True
        status["pending_link"] = await _pending_link_user(request, hanko_user, db)
        return status

    status["user"] = {"username": user.username}
    return status


@router.get("/authentication/osm/connect/")
@router.get("/authentication/osm/login")  # "Connect to OSM" in <hotosm-auth>
async def osm_connect(
    request: Request,
    return_to: str = Query("/", description="TM path to go back to, e.g. /projects/1"),
):
    """Send the Hanko user to OSM to connect their account"""
    hanko_user = await hanko_service.get_request_hanko_user(request)
    if not hanko_user:
        return RedirectResponse(_login_url(return_to), status_code=302)

    authorize_url, nonce = osm_connect_service.build_authorize_url(
        hanko_user, return_to
    )
    response = RedirectResponse(authorize_url, status_code=302)
    _set_cookie(response, NONCE_COOKIE, nonce)
    return response


@router.get("/authentication/osm/callback/")
async def osm_connect_callback(
    request: Request,
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    db: Database = Depends(get_db),
):
    """OSM sends the user back here after they authorize TM"""
    hanko_user = await hanko_service.get_request_hanko_user(request)
    if not hanko_user:
        return RedirectResponse(_login_url("/"), status_code=302)

    def back_to_tm(return_to: str = "/", sub_code: Optional[str] = None):
        if sub_code:
            logger.warning(f"OSM connect failed for {hanko_user.id}: {sub_code}")
        response = RedirectResponse(
            osm_connect_service.frontend_url(return_to, sub_code), status_code=302
        )
        _delete_cookie(response, NONCE_COOKIE)
        return response

    try:
        return_to = osm_connect_service.load_state(
            state or "", request.cookies.get(NONCE_COOKIE), hanko_user
        )
    except OSMConnectError as e:
        return back_to_tm(sub_code=e.sub_code)

    if error or not code:
        return back_to_tm(return_to, "OSM_ACCESS_DENIED")

    try:
        access_token, osm_details = await run_in_threadpool(
            osm_connect_service.fetch_osm_user, code
        )
    except OSMConnectError as e:
        return back_to_tm(return_to, e.sub_code)
    except (OAuth2Error, RequestException) as e:
        logger.error(f"OSM token exchange failed: {e}")
        return back_to_tm(return_to, "OSM_SERVICE_ERROR")

    user_id = int(osm_details["user"]["id"])
    try:
        linked_to = await _check_link(hanko_user, user_id, db)
    except Conflict as e:
        return back_to_tm(return_to, e.sub_code)

    try:
        await AuthenticationService.login_user(osm_details, hanko_user.email, db)
    except AuthServiceError:
        return back_to_tm(return_to, "AUTH_ERROR")

    response = back_to_tm(return_to)
    if linked_to is None:
        # A new link waits for the user to confirm it in TM (osm/link)
        _set_cookie(
            response,
            LINK_COOKIE,
            osm_connect_service.dump_pending_link(hanko_user, user_id, access_token),
        )
        return response
    _set_osm_token(response, user_id, access_token)
    return response


@router.post("/authentication/osm/link/")
async def confirm_osm_link(request: Request, db: Database = Depends(get_db)):
    """Link the OSM account from the onboarding, after the user confirms"""
    hanko_user = await _require_hanko_user(request)
    pending = osm_connect_service.load_pending_link(
        request.cookies.get(LINK_COOKIE), hanko_user
    )
    if not pending:
        raise NotFound(sub_code="NO_PENDING_LINK")
    user_id, access_token = pending
    linked_to = await _check_link(hanko_user, user_id, db)

    if linked_to is None:
        await osm_connect_service.link_accounts(hanko_user, user_id, db)
    response = JSONResponse({"linked": True})
    _delete_cookie(response, LINK_COOKIE)
    _set_osm_token(response, user_id, access_token)
    return response


@router.delete("/authentication/osm/link/", dependencies=[Depends(_tm_origin_only)])
async def cancel_osm_link():
    """Drop the OSM account from the onboarding without linking it"""
    response = JSONResponse({"linked": False})
    _delete_cookie(response, LINK_COOKIE)
    return response


# Same API as hotosm-auth's OSM routes, so <hotosm-auth> shows the OSM account linked in TM


@router.get("/authentication/osm/status")
async def osm_status(request: Request, db: Database = Depends(get_db)):
    """OSM account linked to the HOT account, for <hotosm-auth>"""
    hanko_user = await hanko_service.get_request_hanko_user(request)
    if not hanko_user:
        return {"connected": False}
    user = await _get_linked_user(hanko_user, db)
    if user is None:
        return {"connected": False}
    return {
        "connected": True,
        "osm_user_id": user.id,
        "osm_username": user.username,
        "osm_avatar_url": user.picture_url or None,
    }


@router.post("/authentication/osm/disconnect", dependencies=[Depends(_tm_origin_only)])
async def osm_disconnect():
    """Called on logout. Drops the OSM token of this browser, it's not an unlink"""
    response = JSONResponse({"status": "disconnected"})
    clear_osm_cookie(response, get_config())
    _delete_cookie(response, TOKEN_COOKIE)
    return response


@router.post("/authentication/osm/unlink/")
async def osm_unlink(
    request: Request, response: Response, db: Database = Depends(get_db)
):
    """Unlink the OSM account from the HOT account and revoke its token"""
    hanko_user = await _require_hanko_user(request)
    user_id = await hanko_service.get_mapped_user_id(hanko_user)
    if user_id is None:
        raise NotFound(sub_code="NOT_LINKED")

    # OSM gives the same token to all the browsers, so this revokes it everywhere. A
    # browser without it can't, the user has to do it in OSM's settings.
    access_token = _get_osm_token(request, user_id)
    if access_token:
        await run_in_threadpool(osm_connect_service.revoke_osm_token, access_token)
    await hanko_service.delete_mapping(hanko_user, user_id, db)
    _delete_cookie(response, TOKEN_COOKIE)
    return {"unlinked": True, "revoked": access_token is not None}


@router.get("/authentication/osm-token/")
async def get_osm_token(request: Request, user: AuthUserDTO = Depends(login_required)):
    """OSM token of the user in this browser, for iD and Rapid"""
    # Only for TM's frontend: Bearer and API tokens can be used by other apps
    if hanko_service.is_hanko_request(request) and hanko_service.get_authorization(
        request
    ):
        raise Forbidden(sub_code="HANKO_COOKIE_REQUIRED")
    access_token = _get_osm_token(request, user.id)
    if access_token is None:
        raise Forbidden(sub_code="OSM_RECONNECT_REQUIRED")
    return {"access_token": access_token}


@router.post("/authentication/osm-token/invalidate/")
async def invalidate_osm_token(
    request: Request, response: Response, user: AuthUserDTO = Depends(login_required)
):
    """Drop the OSM token of this browser if OSM rejects it"""
    access_token = _get_osm_token(request, user.id)
    if access_token is None:
        return {"invalidated": True}
    # Only drop it if OSM really rejects it, so a frontend bug can't wipe good tokens
    try:
        revoked = await run_in_threadpool(
            osm_connect_service.is_osm_token_revoked, access_token
        )
    except RequestException as e:
        logger.error(f"OSM token check failed: {e}")
        revoked = False
    if not revoked:
        return {"invalidated": False}
    _delete_cookie(response, TOKEN_COOKIE)
    return {"invalidated": True}


@router.get("/authentication/hanko/link/")
async def hanko_link_status(
    request: Request,
    user: AuthUserDTO = Depends(login_required),
    db: Database = Depends(get_db),
):
    """For an OSM session: is it linked, and which HOT account is logged in here"""
    _legacy_session_only(request)
    linked_to = await hanko_service.get_mapped_hanko_user_id(user.id, db)
    status = {"linked": linked_to is not None, "hanko_user": None}
    hanko_user = await hanko_service.get_cookie_hanko_user(request)
    if hanko_user:
        status["hanko_user"] = {
            "email": hanko_user.email,
            "conflict": await _link_conflict(hanko_user, user.id, linked_to),
        }
    return status


@router.post("/authentication/hanko/link/")
async def hanko_link(
    request: Request,
    response: Response,
    osm_token: str = Body(..., embed=True),
    user: AuthUserDTO = Depends(login_required),
    db: Database = Depends(get_db),
):
    """Link the OSM session to the HOT account logged in on this browser"""
    _legacy_session_only(request)
    hanko_user = await hanko_service.get_cookie_hanko_user(request)
    if not hanko_user:
        raise Unauthorized(sub_code="HANKO_SESSION_REQUIRED")
    linked_to = await _check_link(hanko_user, user.id, db)

    # The token is kept for the editors, so it must belong to this user
    try:
        token_user_id = await run_in_threadpool(
            osm_connect_service.get_osm_token_user_id, osm_token
        )
    except (OSMConnectError, RequestException) as e:
        logger.error(f"OSM token check failed: {e}")
        raise BadGateway(sub_code="OSM_SERVICE_ERROR")
    if token_user_id != user.id:
        raise Forbidden(sub_code="INVALID_OSM_TOKEN")

    if linked_to is None:
        await osm_connect_service.link_accounts(hanko_user, user.id, db)
    _set_osm_token(response, user.id, osm_token)
    return {"linked": True}
