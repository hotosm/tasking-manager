import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { setItem, removeItem, getItem } from '../../utils/safe_storage';
import { pushToLocalJSONAPI, fetchLocalJSONAPI } from '../../network/genericJSONRequest';
import { AUTH_STATUS_ENDPOINT, HANKO_LINK_ENDPOINT } from '../../api/hotAccount';
import {
  HANKO_SESSION_TOKEN,
  hotOnboardingUrl,
  isHankoSession,
  osmConnectError,
  osmConnectUrl,
  rememberLogin,
  takeHotLoginIntent,
} from '../../utils/login';
import { showOsmAccessLost } from '../../components/hotAccount/osmAccessLost';
import { setLoader } from './loader';
import {
  getUserDetails,
  logout,
  removeEditorTokens,
  setUserDetails,
  updateSession,
  updateToken,
} from './auth';

const goTo = (url) => (dispatch) => {
  dispatch(setLoader(true));
  window.location.href = url;
};

const fetchAuthStatus = () => fetchLocalJSONAPI(AUTH_STATUS_ENDPOINT).catch(() => null);

const isUsableHankoStatus = (status) => !!status?.authenticated && !!status.user;

// Returns the error sub code, or null if it worked
const pushLink = (endpoint, payload, token) =>
  pushToLocalJSONAPI(endpoint, payload, token)
    .then(() => null)
    .catch((e) => e.message);

// Links the OSM account of the legacy session to the HOT account logged in on this browser
const linkHotAccount = async (legacyToken, osmToken) => {
  if (!osmToken) return 'INVALID_OSM_TOKEN';
  const payload = JSON.stringify({ osm_token: osmToken });
  return pushLink(HANKO_LINK_ENDPOINT, payload, legacyToken);
};

// Returns { confirmLink } for the user to confirm (see confirmHotAccountLink), or { linkError }
const prepareHotAccountLink = async (legacyToken, osmToken, userDetails) => {
  let linkStatus;
  try {
    linkStatus = await fetchLocalJSONAPI(HANKO_LINK_ENDPOINT, legacyToken);
  } catch (e) {
    return { linkError: e.message };
  }
  const hotUser = linkStatus.hanko_user;
  if (!hotUser) return {};
  if (hotUser.conflict) return { linkError: hotUser.conflict };
  // Already linked to this HOT account, it only keeps the OSM token: nothing to confirm
  if (linkStatus.linked) return { linkError: await linkHotAccount(legacyToken, osmToken) };
  return {
    confirmLink: {
      osmUsername: userDetails.username,
      osmPicture: userDetails.pictureUrl,
      email: hotUser.email,
    },
  };
};

// A legacy (OSM) session goes on until the user has a usable HOT account, which then
// replaces it. A HOT account that isn't usable yet is only linked or onboarded when the user
// went for it from TM (hotLoginUrl), not when logged in from another HOT app. A new link is
// never made here: it returns { confirmLink } for the user to confirm, or { linkError }.
export const syncHankoSession = (connectError) => async (dispatch, getState) => {
  const { token, session, userDetails } = getState().auth;
  const legacyToken = token && !isHankoSession(token) ? token : null;
  const wantsHanko = takeHotLoginIntent() || isHankoSession(token);

  let status = await fetchAuthStatus();
  let result = {};
  if (legacyToken && wantsHanko && status?.authenticated && !isUsableHankoStatus(status)) {
    result = await prepareHotAccountLink(legacyToken, session.osm_oauth_token, userDetails);
    if (!result.linkError && !result.confirmLink) status = await fetchAuthStatus();
  }

  if (legacyToken && !isUsableHankoStatus(status)) {
    dispatch(getUserDetails(getState()));
    return result;
  }
  if (!status) return {};

  if (!isUsableHankoStatus(status)) {
    // Logged out, or the OSM account isn't linked yet
    if (getState().auth.token || getItem('token')) dispatch(logout());
    if (status.pending_link) {
      // Back from the onboarding with the OSM account authorized: the user confirms the link
      return {
        confirmLink: {
          osmUsername: status.pending_link.username,
          osmPicture: status.pending_link.picture_url,
          email: status.hanko_user.email,
          pending: true,
        },
      };
    }
    // Not right after a failed OSM connection, its error is shown instead
    if (status.authenticated && wantsHanko && !connectError) {
      dispatch(goTo(hotOnboardingUrl()));
    }
    return {};
  }

  if (legacyToken && userDetails.username === status.user.username) {
    // Same OSM user: its token is kept in this browser for the editors
    await linkHotAccount(legacyToken, session.osm_oauth_token);
  }
  if (userDetails.username && userDetails.username !== status.user.username) {
    // The HOT account is another OSM user: drop the tokens of the previous login. For the
    // same user they stay, an editor open in another tab may still be using them.
    removeItem('osm_oauth_token');
    removeEditorTokens();
    dispatch(updateSession({}));
  }
  const { username } = status.user;
  setItem('token', HANKO_SESSION_TOKEN);
  rememberLogin('hot');
  setItem('username', username);
  dispatch(updateToken(HANKO_SESSION_TOKEN));
  dispatch(setUserDetails(username, HANKO_SESSION_TOKEN));
  return {};
};

// OSM token for iD and Rapid in HOT account sessions. TM keeps it in a cookie of this
// browser; without it the user connects the OSM account and comes back here.
export const useHankoOsmToken = () => {
  const dispatch = useDispatch();
  const token = useSelector((state) => state.auth.token);
  const osmToken = useSelector((state) => state.auth.session?.osm_oauth_token);

  useEffect(() => {
    if (!isHankoSession(token) || osmToken) return;
    fetchLocalJSONAPI('system/authentication/osm-token/')
      .then(({ access_token }) => dispatch(updateSession({ osm_oauth_token: access_token })))
      .catch((e) => {
        // Not again right after a failed connection, it would loop. Its error is shown.
        if (e.message === 'OSM_RECONNECT_REQUIRED' && !osmConnectError) {
          dispatch(goTo(osmConnectUrl()));
        }
      });
  }, [token, osmToken, dispatch]);
};

const OSM_LINK_ENDPOINT = 'system/authentication/osm/link/';

export const confirmHotAccountLink = (link) => async (dispatch, getState) => {
  const { token, session } = getState().auth;
  const error = link.pending
    ? await pushLink(OSM_LINK_ENDPOINT, null, HANKO_SESSION_TOKEN)
    : await linkHotAccount(token, session.osm_oauth_token);
  if (!error) await dispatch(syncHankoSession());
  return error;
};

// Drops the OSM account authorized in the onboarding
export const cancelHotAccountLink = (link) => {
  if (link.pending)
    pushToLocalJSONAPI(OSM_LINK_ENDPOINT, null, HANKO_SESSION_TOKEN, 'DELETE').catch(() => {});
};

// After a failed save in iD or Rapid. If the user revoked TM's access in OSM, the backend
// deletes the token and the user is asked to connect the OSM account again.
export const checkRevokedOsmToken = () => async (dispatch, getState) => {
  // A legacy session's token is not stored in TM's backend
  if (!isHankoSession(getState().auth.token)) return;
  const result = await pushToLocalJSONAPI(
    'system/authentication/osm-token/invalidate/',
    null,
    HANKO_SESSION_TOKEN,
  ).catch(() => null);
  if (!result?.invalidated) return;
  removeEditorTokens();
  showOsmAccessLost(() => dispatch(goTo(osmConnectUrl())));
};
