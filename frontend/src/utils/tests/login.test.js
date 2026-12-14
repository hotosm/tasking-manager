import { API_URL, HANKO_URL } from '../../config';
import { hotLoginUrl, hotOnboardingUrl, takeUrlParam } from '../login';

describe('HOT login URLs', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/projects/1?tab=tasks');
  });

  it('should return to the given page with the hot_login flag', () => {
    expect(hotLoginUrl('/projects/1?tab=tasks')).toBe(
      `${HANKO_URL}/app?return_to=http%3A%2F%2Flocalhost%2Fprojects%2F1%3Ftab%3Dtasks%26hot_login%3D1`,
    );
    expect(hotLoginUrl()).toBe(
      `${HANKO_URL}/app?return_to=http%3A%2F%2Flocalhost%2F%3Fhot_login%3D1`,
    );
  });

  it('should send the onboarding back to the current page through the OSM connect', () => {
    const params = new URL(hotOnboardingUrl()).searchParams;
    expect(params.get('onboarding')).toBe('tasking-manager');
    expect(params.get('return_to')).toBe('http://localhost/projects/1?tab=tasks');
    expect(params.get('callback')).toBe(
      `${API_URL}system/authentication/osm/connect/?return_to=%2Fprojects%2F1%3Ftab%3Dtasks`,
    );
  });
});

describe('takeUrlParam', () => {
  it('should return the param and remove it from the URL', () => {
    window.history.pushState({}, '', '/explore?osm_connect_error=OSM_ACCESS_DENIED&text=x');
    expect(takeUrlParam('osm_connect_error')).toBe('OSM_ACCESS_DENIED');
    expect(window.location.search).toBe('?text=x');
    expect(takeUrlParam('osm_connect_error')).toBeNull();
  });
});
