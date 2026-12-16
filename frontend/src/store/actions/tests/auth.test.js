import { store } from '../..';
import { logout, setSandboxToken } from '../auth';

describe('logout', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should remove the OSM and sandbox tokens kept by the editors', () => {
    const boxToken = { access_token: 'box-token', expires_at: Date.now() + 3600 * 1000 };
    localStorage.setItem('token', 'session-token');
    localStorage.setItem('osm_oauth_token', 'osm-token');
    localStorage.setItem('sandbox_token_box1', JSON.stringify(boxToken));
    localStorage.setItem('https://www.openstreetmap.orgoauth2_access_token', 'osm-token');
    localStorage.setItem('https://api.box1.boxes.osmsandbox.usoauth2_access_token', 'box-token');
    localStorage.setItem('background-last-used', 'Bing');
    store.dispatch(setSandboxToken('box1', boxToken));

    store.dispatch(logout());

    [
      'token',
      'osm_oauth_token',
      'sandbox_token_box1',
      'https://www.openstreetmap.orgoauth2_access_token',
      'https://api.box1.boxes.osmsandbox.usoauth2_access_token',
    ].forEach((key) => expect(localStorage.getItem(key)).toBeNull());
    expect(store.getState().auth.sandboxTokens).toBeUndefined();
    expect(localStorage.getItem('background-last-used')).toBe('Bing');
  });
});
