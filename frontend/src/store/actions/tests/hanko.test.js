import { act, renderHook, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';

import { API_URL, HANKO_URL } from '../../../config';
import { fetchLocalJSONAPI, pushToLocalJSONAPI } from '../../../network/genericJSONRequest';
import { takeHotLoginIntent } from '../../../utils/login';
import { store } from '../..';
import { showOsmAccessLost } from '../../../components/hotAccount/osmAccessLost';
import {
  checkRevokedOsmToken,
  confirmHotAccountLink,
  syncHankoSession,
  useHankoOsmToken,
} from '../hanko';

jest.mock('../../../network/genericJSONRequest', () => ({
  fetchLocalJSONAPI: jest.fn(),
  pushToLocalJSONAPI: jest.fn(),
}));

jest.mock('../../../components/hotAccount/osmAccessLost', () => ({
  showOsmAccessLost: jest.fn(),
}));

// The hot_login flag is read when login.js loads, so it's mocked here
jest.mock('../../../utils/login', () => ({
  ...jest.requireActual('../../../utils/login'),
  takeHotLoginIntent: jest.fn(),
}));

const STATUS_ENDPOINT = 'system/authentication/status/';
const LINK_ENDPOINT = 'system/authentication/hanko/link/';
const hotUser = { email: 'mapper@hotosm.org' };
const usableStatus = { authenticated: true, user: { username: 'hot_mapper' }, hanko_user: hotUser };
const notConnectedStatus = { authenticated: true, needs_onboarding: true, hanko_user: hotUser };

const mockApi = (responses) =>
  fetchLocalJSONAPI.mockImplementation(async (endpoint) => responses[endpoint] ?? {});

const setSession = (token, username) => {
  act(() => {
    store.dispatch({ type: 'CLEAR_SESSION' });
    store.dispatch({ type: 'SET_TOKEN', token });
    store.dispatch({ type: 'SET_USER_DETAILS', userDetails: { username } });
    store.dispatch({ type: 'SET_SESSION', session: { osm_oauth_token: 'legacy-osm-token' } });
  });
};

describe('syncHankoSession', () => {
  const { location } = window;
  beforeEach(() => {
    localStorage.clear();
    delete window.location;
    window.location = new URL('http://localhost/projects/1');
  });
  afterEach(() => {
    window.location = location;
  });

  it('should keep the OSM session while the HOT account is not usable', async () => {
    setSession('legacyToken', 'osm_mapper');
    mockApi({ [STATUS_ENDPOINT]: notConnectedStatus });
    expect(await store.dispatch(syncHankoSession())).toEqual({});
    expect(store.getState().auth.token).toBe('legacyToken');
    expect(fetchLocalJSONAPI).not.toHaveBeenCalledWith(LINK_ENDPOINT, 'legacyToken');
    expect(window.location.href).toBe('http://localhost/projects/1');
  });

  it('should replace the OSM session with a usable HOT account', async () => {
    setSession('legacyToken', 'osm_mapper');
    localStorage.setItem('osm_oauth_token', 'legacy-osm-token');
    mockApi({ [STATUS_ENDPOINT]: usableStatus });
    await store.dispatch(syncHankoSession());
    expect(store.getState().auth.token).toBe('hanko');
    expect(localStorage.getItem('token')).toBe('hanko');
    expect(localStorage.getItem('username')).toBe('hot_mapper');
    // Another OSM user, so the token of the old login must go
    expect(localStorage.getItem('osm_oauth_token')).toBeNull();
    expect(store.getState().auth.session).toEqual({});
    expect(pushToLocalJSONAPI).not.toHaveBeenCalled();
  });

  it('should keep the OSM token in this browser when the HOT account is the same user', async () => {
    setSession('legacyToken', 'hot_mapper');
    mockApi({ [STATUS_ENDPOINT]: usableStatus });
    pushToLocalJSONAPI.mockResolvedValue({ linked: true });
    await store.dispatch(syncHankoSession());
    expect(pushToLocalJSONAPI).toHaveBeenCalledWith(
      LINK_ENDPOINT,
      JSON.stringify({ osm_token: 'legacy-osm-token' }),
      'legacyToken',
    );
    expect(store.getState().auth.token).toBe('hanko');
  });

  it('should drop the editor tokens when another HOT account logs in', async () => {
    setSession('hanko', 'other_mapper');
    localStorage.setItem('sandbox_token_box1', 'other-sandbox-token');
    mockApi({ [STATUS_ENDPOINT]: usableStatus });
    await store.dispatch(syncHankoSession());
    expect(localStorage.getItem('username')).toBe('hot_mapper');
    expect(store.getState().auth.session).toEqual({});
    expect(localStorage.getItem('sandbox_token_box1')).toBeNull();
  });

  it('should ask to confirm the link when an OSM user goes for an unlinked HOT account', async () => {
    takeHotLoginIntent.mockReturnValue(true);
    setSession('legacyToken', 'osm_mapper');
    mockApi({
      [STATUS_ENDPOINT]: notConnectedStatus,
      [LINK_ENDPOINT]: { linked: false, hanko_user: { ...hotUser, conflict: null } },
    });
    expect(await store.dispatch(syncHankoSession())).toEqual({
      confirmLink: { osmUsername: 'osm_mapper', osmPicture: undefined, email: hotUser.email },
    });
    expect(pushToLocalJSONAPI).not.toHaveBeenCalled();
    expect(store.getState().auth.token).toBe('legacyToken');
  });

  it('should return the link from the onboarding to be confirmed', async () => {
    setSession('', undefined);
    mockApi({
      [STATUS_ENDPOINT]: {
        ...notConnectedStatus,
        pending_link: { username: 'osm_mapper', picture_url: 'pic.png' },
      },
    });
    expect(await store.dispatch(syncHankoSession())).toEqual({
      confirmLink: {
        osmUsername: 'osm_mapper',
        osmPicture: 'pic.png',
        email: hotUser.email,
        pending: true,
      },
    });
  });

  it('should go to the onboarding only when the user went for the HOT login', async () => {
    setSession('', undefined);
    mockApi({ [STATUS_ENDPOINT]: notConnectedStatus });
    // Logged in from another HOT app
    await store.dispatch(syncHankoSession());
    expect(window.location.href).toBe('http://localhost/projects/1');

    takeHotLoginIntent.mockReturnValue(true);
    await store.dispatch(syncHankoSession('OSM_ACCESS_DENIED'));
    expect(window.location.href).toBe('http://localhost/projects/1');

    await store.dispatch(syncHankoSession());
    const onboarding = new URL(window.location.href);
    expect(onboarding.origin + onboarding.pathname).toBe(`${HANKO_URL}/app`);
    expect(onboarding.searchParams.get('onboarding')).toBe('tasking-manager');
  });
});

describe('confirmHotAccountLink', () => {
  it('should link the OSM session with its OSM token and then use the HOT account', async () => {
    setSession('legacyToken', 'osm_mapper');
    mockApi({ [STATUS_ENDPOINT]: usableStatus });
    pushToLocalJSONAPI.mockResolvedValue({ linked: true });
    const link = { osmUsername: 'osm_mapper', email: hotUser.email };
    expect(await store.dispatch(confirmHotAccountLink(link))).toBeNull();
    expect(pushToLocalJSONAPI).toHaveBeenCalledWith(
      LINK_ENDPOINT,
      JSON.stringify({ osm_token: 'legacy-osm-token' }),
      'legacyToken',
    );
    expect(store.getState().auth.token).toBe('hanko');
  });
});

describe('checkRevokedOsmToken', () => {
  const { location } = window;
  beforeEach(() => {
    delete window.location;
    window.location = new URL('http://localhost/projects/1/map');
  });
  afterEach(() => {
    window.location = location;
  });

  it('should only check HOT sessions', async () => {
    setSession('legacyToken', 'osm_mapper');
    await store.dispatch(checkRevokedOsmToken());
    expect(pushToLocalJSONAPI).not.toHaveBeenCalled();
  });

  it('should send the user to connect the OSM account again when TM lost access', async () => {
    setSession('hanko', 'hot_mapper');
    localStorage.setItem('https://www.openstreetmap.orgoauth2_access_token', 'revoked');
    pushToLocalJSONAPI.mockResolvedValue({ invalidated: true });
    await store.dispatch(checkRevokedOsmToken());
    expect(pushToLocalJSONAPI).toHaveBeenCalledWith(
      'system/authentication/osm-token/invalidate/',
      null,
      'hanko',
    );
    expect(localStorage.getItem('https://www.openstreetmap.orgoauth2_access_token')).toBeNull();
    // Only after the user clicks the button of the message
    expect(window.location.href).toBe('http://localhost/projects/1/map');
    showOsmAccessLost.mock.calls[0][0]();
    expect(window.location.href).toBe(
      `${API_URL}system/authentication/osm/connect/?return_to=%2Fprojects%2F1%2Fmap`,
    );
  });
});

describe('useHankoOsmToken', () => {
  const { location } = window;
  const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
  beforeEach(() => {
    delete window.location;
    window.location = new URL('http://localhost/projects/1/tasks');
  });
  afterEach(() => {
    window.location = location;
  });

  it('should load the OSM token of a HOT session', async () => {
    setSession('hanko', 'hot_mapper');
    act(() => store.dispatch({ type: 'SET_SESSION', session: {} }));
    fetchLocalJSONAPI.mockResolvedValue({ access_token: 'hot-osm-token' });
    renderHook(() => useHankoOsmToken(), { wrapper });
    await waitFor(() =>
      expect(store.getState().auth.session.osm_oauth_token).toBe('hot-osm-token'),
    );
  });

  it('should connect the OSM account when this browser has no token', async () => {
    setSession('hanko', 'hot_mapper');
    act(() => store.dispatch({ type: 'SET_SESSION', session: {} }));
    fetchLocalJSONAPI.mockRejectedValue(new Error('OSM_RECONNECT_REQUIRED'));
    renderHook(() => useHankoOsmToken(), { wrapper });
    await waitFor(() =>
      expect(window.location.href).toBe(
        `${API_URL}system/authentication/osm/connect/?return_to=%2Fprojects%2F1%2Ftasks`,
      ),
    );
  });

  it('should not touch legacy sessions', () => {
    setSession('legacyToken', 'osm_mapper');
    renderHook(() => useHankoOsmToken(), { wrapper });
    expect(fetchLocalJSONAPI).not.toHaveBeenCalled();
  });
});
