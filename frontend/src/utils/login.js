import { fetchLocalJSONAPI } from '../network/genericJSONRequest';
import { getItem, setItem } from './safe_storage';
import { API_URL, OSM_REDIRECT_URI, HANKO_URL } from '../config';

// With Hanko the browser authenticates with the `hanko` cookie (HttpOnly, so it can't be
// read here). `auth.token` then only holds this marker so the rest of the app knows there
// is a session.
export const HANKO_SESSION_TOKEN = 'hanko';
export const isHankoSession = (token) => token === HANKO_SESSION_TOKEN;

/** Returns a param of the page URL and removes it, so a reload doesn't use it again. */
export const takeUrlParam = (name) => {
  const url = new URL(window.location.href);
  const value = url.searchParams.get(name);
  if (value !== null) {
    url.searchParams.delete(name);
    window.history.replaceState(window.history.state, '', url);
  }
  return value;
};

const hankoAppUrl = (path, params) => `${HANKO_URL}/app${path}?${new URLSearchParams(params)}`;

// Added to the URL login.hotosm.org sends the user back to
const HOT_LOGIN_PARAM = 'hot_login';

/**
 * Log in (or sign up) in login.hotosm.org, then back to `redirectTo`, where the HOT account
 * is used (and linked to the OSM login, if there is one). A URL flag, so it works in a new tab.
 */
export const hotLoginUrl = (redirectTo) => {
  const returnTo = new URL(redirectTo || '/', window.location.origin);
  returnTo.searchParams.set(HOT_LOGIN_PARAM, '1');
  return hankoAppUrl('', { return_to: returnTo.href });
};

/** Goes to the HOT login. With `switchAccount`, logs out of the current HOT account first. */
export const goToHotLogin = async (redirectTo, switchAccount = false) => {
  if (switchAccount) {
    await fetch(`${HANKO_URL}/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
  }
  window.location.href = hotLoginUrl(redirectTo);
};

export const hotAccountUrl = () => hankoAppUrl('/profile', { return_to: window.location.origin });

const currentPath = () => window.location.pathname + window.location.search;

/** TM's OSM connect for the HOT account, then back to `returnTo` (default: this page). */
export const osmConnectUrl = (returnTo = currentPath()) =>
  `${API_URL}system/authentication/osm/connect/?${new URLSearchParams({ return_to: returnTo })}`;

// Onboarding screen in login.hotosm.org, like the other HOT apps. It explains why TM needs
// the OSM account and its button goes to TM's own OSM connect.
export const hotOnboardingUrl = () =>
  hankoAppUrl('', {
    onboarding: 'tasking-manager',
    return_to: window.location.origin + currentPath(),
    callback: osmConnectUrl(),
  });

// Read when the app loads: pages such as explore rewrite their query string before
// syncHankoSession runs
let hotLoginIntent = takeUrlParam(HOT_LOGIN_PARAM) !== null;

/** Error of the OSM connection the user just came back from, if it failed. */
export const osmConnectError = takeUrlParam('osm_connect_error');

/** Whether the user is coming back from hotLoginUrl. Read only once. */
export const takeHotLoginIntent = () => {
  const intent = hotLoginIntent;
  hotLoginIntent = false;
  return intent;
};

// Login method last used on this browser ('osm' or 'hot'); kept after logging out
const LAST_LOGIN_KEY = 'last_login';
export const rememberLogin = (method) => setItem(LAST_LOGIN_KEY, method);
export const lastLogin = () => getItem(LAST_LOGIN_KEY);

export const osmLoginRedirect = (redirectTo) => {
  let url = `system/authentication/login/?redirect_uri=${OSM_REDIRECT_URI}`;
  fetchLocalJSONAPI(url).then((resp) => {
    let location = resp.auth_url;
    setItem('osm_oauth_state', resp.state);
    setItem('osm_oauth_redirect_to', redirectTo);
    window.location.href = location;
  });
};
