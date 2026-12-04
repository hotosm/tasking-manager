import { screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { IntlProviders, renderWithRouter } from '../../../utils/testWithIntl';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CampaignForm, CampaignsManagement, validateCampaignWikiUrl } from '../campaigns';

const dummyCampaigns = [
  {
    id: 1,
    name: 'Campaign 1',
  },
  {
    id: 2,
    name: 'Campaign 2',
  },
];

describe('CampaignsManagement component', () => {
  it('renders loading placeholder when API is being fetched', () => {
    const { container, getByRole } = renderWithRouter(
      <IntlProviders>
        <CampaignsManagement userDetails={{ role: 'ADMIN' }} isCampaignsFetched={false} />
      </IntlProviders>,
    );
    expect(
      screen.getByRole('heading', {
        name: /manage campaigns/i,
      }),
    ).toBeInTheDocument();
    expect(container.getElementsByClassName('show-loading-animation')).toHaveLength(4);
    expect(
      getByRole('button', {
        name: /new/i,
      }),
    ).toBeInTheDocument();
  });

  it('does not render loading placeholder after API is fetched', () => {
    const { container } = renderWithRouter(
      <IntlProviders>
        <CampaignsManagement userDetails={{ role: 'ADMIN' }} isCampaignsFetched={true} />
      </IntlProviders>,
    );
    expect(container.getElementsByClassName('show-loading-animation')).toHaveLength(0);
  });

  it('renders campaigns list card after API is fetched', async () => {
    const { container, getByText } = renderWithRouter(
      <IntlProviders>
        <CampaignsManagement
          campaigns={dummyCampaigns}
          userDetails={{ role: 'ADMIN' }}
          isCampaignsFetched={true}
        />
      </IntlProviders>,
    );
    expect(
      screen.getByRole('heading', {
        name: /manage campaigns/i,
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(getByText(/Campaign 1/i));
    });
    expect(getByText(/Campaign 2/i)).toBeInTheDocument();
    expect(container.querySelectorAll('svg').length).toBe(5);
  });

  it('filters campaigns list by the search query', async () => {
    const { user } = renderWithRouter(
      <IntlProviders>
        <CampaignsManagement
          campaigns={dummyCampaigns}
          userDetails={{ role: 'ADMIN' }}
          isCampaignsFetched={true}
        />
      </IntlProviders>,
    );
    const textField = screen.getByRole('textbox');
    await user.clear(textField);
    await user.type(textField, '2');
    expect(screen.getByRole('heading', { name: 'Campaign 2' })).toHaveTextContent('Campaign 2');
    await user.clear(textField);
    await user.type(textField, 'not 2');
    expect(screen.queryByRole('heading', { name: 'Campaign 2' })).not.toBeInTheDocument();
    expect(screen.queryByText('There are no campaigns yet.')).toBeInTheDocument();
  });
});

describe('validateCampaignWikiUrl', () => {
  it('accepts an empty value, an OSM wiki page, or the link the campaign already had', () => {
    expect(validateCampaignWikiUrl('')).toBeUndefined();
    expect(validateCampaignWikiUrl(undefined)).toBeUndefined();
    expect(
      validateCampaignWikiUrl('https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities/X'),
    ).toBeUndefined();
    expect(
      validateCampaignWikiUrl('https://osm.wiki/Organised_Editing/Activities/X'),
    ).toBeUndefined();
  });

  it('rejects links that are not OSM wiki pages', () => {
    expect(validateCampaignWikiUrl('https://www.hotosm.org/')).toBe('invalidWikiUrl');
    expect(
      validateCampaignWikiUrl(
        'https://www.hotosm.org/',
        {},
        { initial: 'https://www.hotosm.org/' },
      ),
    ).toBeUndefined();
  });
});

describe('CampaignForm wiki link', () => {
  const renderForm = (campaign) => {
    const updateCampaignAsync = { execute: jest.fn(), status: 'idle' };
    render(
      <IntlProviders>
        <CampaignForm
          campaign={campaign}
          updateCampaignAsync={updateCampaignAsync}
          disabled={false}
          disableErrorAlert={() => {}}
        />
      </IntlProviders>,
    );
    return { user: userEvent.setup(), updateCampaignAsync };
  };

  it('can still save a campaign that already had a non-wiki link, and explains it', async () => {
    const { user, updateCampaignAsync } = renderForm({
      id: 5,
      name: 'Old campaign',
      url: 'https://www.hotosm.org/',
    });
    expect(screen.getByText(/This link is not an OSM wiki page/)).toBeInTheDocument();
    const name = screen.getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Old campaign renamed');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(updateCampaignAsync.execute).toHaveBeenCalled());
    expect(updateCampaignAsync.execute.mock.calls[0][0].url).toBe('https://www.hotosm.org/');
  });

  it('refuses a newly typed link that is not an OSM wiki page', async () => {
    const { user, updateCampaignAsync } = renderForm({ id: 6, name: 'New campaign', url: '' });
    await user.type(
      screen.getByRole('textbox', { name: 'OSM wiki page (Organised Editing)' }),
      'https://example.com',
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Use a page on wiki.openstreetmap.org/)).toBeInTheDocument();
    expect(updateCampaignAsync.execute).not.toHaveBeenCalled();
  });
});
