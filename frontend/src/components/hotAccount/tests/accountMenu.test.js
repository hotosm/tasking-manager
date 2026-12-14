import '@testing-library/jest-dom';
import { act, screen } from '@testing-library/react';

import { useHankoLinkQuery } from '../../../api/hotAccount';
import { store } from '../../../store';
import { hotLoginUrl } from '../../../utils/login';
import { ReduxIntlProviders, renderWithRouter } from '../../../utils/testWithIntl';
import { HotAccountBar } from '../accountMenu';

jest.mock('../../../config', () => ({
  ...jest.requireActual('../../../config'),
  IS_HANKO_AUTH: true,
}));

jest.mock('../../../api/hotAccount', () => ({
  ...jest.requireActual('../../../api/hotAccount'),
  useHankoLinkQuery: jest.fn(),
}));

describe('HotAccountBar', () => {
  const setup = (token, { linked = false, conflict = null } = {}) => {
    act(() => {
      store.dispatch({ type: 'SET_TOKEN', token });
    });
    useHankoLinkQuery.mockReturnValue({
      data: { linked, hanko_user: { email: 'mapper@hotosm.org', conflict } },
    });
    return renderWithRouter(
      <ReduxIntlProviders>
        <HotAccountBar />
      </ReduxIntlProviders>,
      { route: '/settings' },
    );
  };

  it('should invite an OSM user to link the HOT account open on this browser', () => {
    setup('legacyToken');
    expect(screen.getByText('mapper@hotosm.org')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Link accounts' })).toHaveAttribute(
      'href',
      hotLoginUrl('/settings'),
    );
  });

  it('should say when the HOT account on this browser is linked to another OSM account', () => {
    setup('legacyToken', { conflict: 'OSM_ACCOUNT_MISMATCH' });
    expect(
      screen.getByText(/is linked to another OpenStreetMap account/, { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use another HOT account' })).toBeInTheDocument();
  });

  it('should say when the OSM account is linked to another HOT account', () => {
    setup('legacyToken', { linked: true, conflict: 'OSM_ACCOUNT_ALREADY_LINKED' });
    expect(
      screen.getByText(/is linked to another HOT account, not/, { exact: false }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/linked to another OpenStreetMap account/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use another HOT account' })).toBeInTheDocument();
  });

  it('should not show for a HOT account session', () => {
    const { container } = setup('hanko');
    expect(useHankoLinkQuery).toHaveBeenCalledWith(false);
    expect(container).toBeEmptyDOMElement();
  });
});
