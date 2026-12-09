import '@testing-library/jest-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { fetchLocalJSONAPI, pushToLocalJSONAPI } from '../../../network/genericJSONRequest';
import { useAuthStatusQuery } from '../../../api/hotAccount';
import { store } from '../../../store';
import { ReduxIntlProviders } from '../../../utils/testWithIntl';
import { HankoSession, OsmUnlink } from '../linkModal';

jest.mock('../../../network/genericJSONRequest', () => ({
  fetchLocalJSONAPI: jest.fn(),
  pushToLocalJSONAPI: jest.fn(),
}));

jest.mock('../../../api/hotAccount', () => ({
  ...jest.requireActual('../../../api/hotAccount'),
  useAuthStatusQuery: jest.fn(),
}));

const OSM_LINK_ENDPOINT = 'system/authentication/osm/link/';
const hotUser = { email: 'mapper@hotosm.org' };

describe('HankoSession link modal', () => {
  let status;
  beforeEach(() => {
    act(() => {
      store.dispatch({ type: 'CLEAR_SESSION' });
    });
    status = {
      authenticated: true,
      needs_onboarding: true,
      hanko_user: hotUser,
      pending_link: { username: 'osm_mapper', picture_url: null },
    };
    fetchLocalJSONAPI.mockImplementation(async (endpoint) =>
      endpoint === 'system/authentication/status/' ? status : {},
    );
    pushToLocalJSONAPI.mockResolvedValue({});
  });

  const setup = async () => {
    const user = userEvent.setup();
    render(
      <ReduxIntlProviders>
        <HankoSession />
      </ReduxIntlProviders>,
    );
    expect(await screen.findByRole('heading', { name: 'Link your accounts' })).toBeInTheDocument();
    return user;
  };

  it('should link the account from the onboarding after the user confirms', async () => {
    const user = await setup();
    pushToLocalJSONAPI.mockImplementation(async () => {
      status = { authenticated: true, user: { username: 'osm_mapper' }, hanko_user: hotUser };
      return { linked: true };
    });
    await user.click(screen.getByRole('button', { name: 'Link accounts' }));
    expect(pushToLocalJSONAPI).toHaveBeenCalledWith(OSM_LINK_ENDPOINT, null, 'hanko');
    expect(await screen.findByRole('heading', { name: "You're all set!" })).toBeInTheDocument();
    expect(store.getState().auth.token).toBe('hanko');
  });

  it('should drop the pending link on cancel', async () => {
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(pushToLocalJSONAPI).toHaveBeenCalledWith(OSM_LINK_ENDPOINT, null, 'hanko', 'DELETE');
    expect(screen.queryByRole('heading', { name: 'Link your accounts' })).not.toBeInTheDocument();
    expect(store.getState().auth.token).toBe('');
  });
});

describe('OsmUnlink', () => {
  it('should unlink the OSM account and log out', async () => {
    act(() => {
      store.dispatch({ type: 'SET_TOKEN', token: 'hanko' });
      store.dispatch({ type: 'SET_USER_DETAILS', userDetails: { username: 'osm_mapper' } });
    });
    useAuthStatusQuery.mockReturnValue({ data: { hanko_user: hotUser } });
    pushToLocalJSONAPI.mockResolvedValue({ unlinked: true });
    const user = userEvent.setup();
    render(
      <ReduxIntlProviders>
        <OsmUnlink />
      </ReduxIntlProviders>,
    );
    await user.click(screen.getByRole('button', { name: 'Disconnect this OSM account' }));
    await user.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(pushToLocalJSONAPI).toHaveBeenCalledWith(
      'system/authentication/osm/unlink/',
      null,
      'hanko',
    );
    await waitFor(() => expect(store.getState().auth.token).toBe(''));
  });
});
