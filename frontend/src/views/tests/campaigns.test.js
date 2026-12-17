import { act, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import toast from 'react-hot-toast';
import { rest } from 'msw';

import { store } from '../../store';
import { API_URL } from '../../config';
import {
  createComponentWithMemoryRouter,
  IntlProviders,
  ReduxIntlProviders,
  renderWithRouter,
} from '../../utils/testWithIntl';
import { ListCampaigns, CampaignError, CreateCampaign, EditCampaign } from '../campaigns';
import { server, setupFaultyHandlers } from '../../network/tests/server';

jest.mock('react-hot-toast', () => ({
  success: jest.fn(),
}));
// The admin edit page lazy-loads the markdown editor for "Message contributors". These
// tests never use it, and compiling it on a cold Jest cache (as in CI) takes ~6 s.
jest.mock('../../components/comments/commentInput', () => ({
  __esModule: true,
  default: () => null,
}));

const nameExistsResponse = (req, res, ctx) =>
  res(ctx.status(409), ctx.json({ Error: 'Campaign name already exists', SubCode: 'NameExists' }));

describe('ListCampaigns', () => {
  it('should show loading placeholder when licenses are being fetched', () => {
    const { container } = renderWithRouter(
      <ReduxIntlProviders>
        <ListCampaigns />
      </ReduxIntlProviders>,
    );
    expect(container.getElementsByClassName('show-loading-animation').length).toBe(4);
  });

  it('should fetch and list campaigns', async () => {
    const { container } = renderWithRouter(
      <ReduxIntlProviders>
        <ListCampaigns />
      </ReduxIntlProviders>,
    );
    // wait for the fetch API to be complete
    await waitFor(() =>
      expect(container.getElementsByClassName('show-loading-animation').length).toBe(0),
    );
    expect(screen.getByText('Campaign Name 1')).toBeInTheDocument();
    expect(screen.getByText('Campaign Name Two')).toBeInTheDocument();
    expect(screen.getByText('Campaign Name Tres')).toBeInTheDocument();
  });
});

describe('CampaignError', () => {
  it('should display error message if saving campaign fails', () => {
    render(
      <IntlProviders>
        <CampaignError error />
      </IntlProviders>,
    );
    expect(screen.getByText('There was an error saving this campaign.')).toBeInTheDocument();
  });

  it('should display the duplicate name message if the campaign name already exists', () => {
    render(
      <IntlProviders>
        <CampaignError error="NameExists" />
      </IntlProviders>,
    );
    expect(screen.getByText('A campaign with the same name already exists')).toBeInTheDocument();
  });
});

describe('CreateCampaign', () => {
  const setup = () => {
    const { user, history } = renderWithRouter(
      <ReduxIntlProviders>
        <CreateCampaign />
      </ReduxIntlProviders>,
    );
    const createButton = screen.getByRole('button', {
      name: /create campaign/i,
    });
    const cancelButton = screen.getByRole('button', {
      name: /cancel/i,
    });
    return {
      user,
      createButton,
      cancelButton,
      history,
    };
  };

  it('should disable create campaign button by default', async () => {
    const { createButton } = setup();
    expect(createButton).toBeDisabled();
  });

  it('should enable create campaign button when the value is changed', async () => {
    const { user, createButton } = setup();
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'New Campaign Name');
    expect(createButton).toBeEnabled();
  });

  it('should navigate to the newly created campaign detail page on creation success', async () => {
    const { user, router } = createComponentWithMemoryRouter(
      <ReduxIntlProviders>
        <CreateCampaign />
      </ReduxIntlProviders>,
    );
    const createButton = screen.getByRole('button', {
      name: /create campaign/i,
    });
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'New Campaign Name');
    expect(inputText.value).toBe('New Campaign Name');
    expect(createButton).toBeEnabled();
    await user.click(createButton);
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
      expect(router.state.location.pathname).toBe('/manage/campaigns/123');
    });
  });

  it('should display toast with error has occured message', async () => {
    setupFaultyHandlers();
    const { user } = createComponentWithMemoryRouter(
      <ReduxIntlProviders>
        <CreateCampaign />
      </ReduxIntlProviders>,
    );
    const createButton = screen.getByRole('button', {
      name: /create campaign/i,
    });
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'New Campaign Name');
    expect(inputText.value).toBe('New Campaign Name');
    expect(createButton).toBeEnabled();
    await user.click(createButton);
    await waitFor(() =>
      expect(screen.getByText(/Failed to create campaign. Please try again./i)).toBeInTheDocument(),
    );
  });

  it('should display the duplicate name message if the campaign name already exists', async () => {
    server.use(rest.post(API_URL + 'campaigns', nameExistsResponse));
    const { user } = createComponentWithMemoryRouter(
      <ReduxIntlProviders>
        <CreateCampaign />
      </ReduxIntlProviders>,
    );
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.type(inputText, 'Existing Campaign Name');
    await user.click(screen.getByRole('button', { name: /create campaign/i }));
    expect(
      await screen.findByText('A campaign with the same name already exists'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Failed to create campaign/i)).not.toBeInTheDocument();
  });

  // TODO: When cancel button is clicked, the app should navigate to a previous relative path
});

const setUserDetails = (userDetails) =>
  act(() => {
    store.dispatch({ type: 'SET_USER_DETAILS', userDetails });
  });

describe('EditCampaign', () => {
  beforeEach(() => setUserDetails({ role: 'ADMIN' }));

  const setup = () => {
    const { user, container, history } = renderWithRouter(
      <ReduxIntlProviders>
        <EditCampaign id={123} />
      </ReduxIntlProviders>,
    );


    return {
      user,
      container,
      history,
    };
  };

  it('should display the campaign name by default', async () => {
    setup();
    await waitFor(
      () => {
        expect(screen.getByRole('textbox', { name: /name/i }).value).toBe('Campaign Name 123');
      },
      { timeout: 5000 },
    );
  });

  it('should display save button when project name is changed', async () => {
    const { user } = setup();
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /name/i }).value).toBe('Campaign Name 123');
    });
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'Changed Campaign Name');
    const saveButton = screen.getByRole('button', {
      name: /save/i,
    });
    expect(saveButton).toBeInTheDocument();
  });

  it('should also display cancel button when project name is changed', async () => {
    const { user } = setup();
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /name/i }).value).toBe('Campaign Name 123');
    });
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'Changed Campaign Name');
    const cancelButton = screen.getByRole('button', {
      name: /cancel/i,
    });
    expect(cancelButton).toBeInTheDocument();
  });

  it('should return input text value to default when cancel button is clicked', async () => {
    const { user } = setup();
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /name/i }).value).toBe('Campaign Name 123');
    });
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'Changed Campaign Name');
    const cancelButton = screen.getByRole('button', {
      name: /cancel/i,
    });
    await user.click(cancelButton);
    expect(inputText.value).toBe('Campaign Name 123');
  });

  it('should display project cards under the campaign', async () => {
    setup();
    expect(await screen.findByText('NRCS_Duduwa Mapping')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'NRCS_Khajura Mapping',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'NRCS_Duduwa Mapping',
      }),
    ).toBeInTheDocument();
  });

  it('should hide the save button after campaign edit is successful', async () => {
    const { user } = setup();
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /name/i }).value).toBe('Campaign Name 123');
    });
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'Changed Campaign Name');
    const saveButton = screen.getByRole('button', { name: /save/i });
    const cancelButton = screen.getByRole('button', {
      name: /cancel/i,
    });
    await user.click(saveButton);
    const savingLoder = within(saveButton).getByRole('img', {
      hidden: true,
    });
    await waitFor(() => {
      expect(savingLoder).not.toBeInTheDocument();
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(saveButton).not.toBeInTheDocument();
    expect(cancelButton).not.toBeInTheDocument();
  });

  it('should display toast with error has occured message', async () => {
    setupFaultyHandlers();
    const { user } = setup();
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /name/i }).value).toBe('Campaign Name 123');
    });
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'Changed Campaign Name');
    const saveButton = screen.getByRole('button', { name: /save/i });
    await user.click(saveButton);
    await waitFor(() => {
      expect(screen.getByText(/There was an error saving this campaign./i)).toBeInTheDocument();
    });
  });

  it('should display the duplicate name message when renaming to an existing name', async () => {
    server.use(rest.patch(API_URL + 'campaigns/:id', nameExistsResponse));
    const { user } = setup();
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /name/i }).value).toBe('Campaign Name 123');
    });
    const inputText = screen.getByRole('textbox', { name: /name/i });
    await user.clear(inputText);
    await user.type(inputText, 'Existing Campaign Name');
    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(
      await screen.findByText('A campaign with the same name already exists'),
    ).toBeInTheDocument();
  });
});

describe('EditCampaign for non-admin organisation managers', () => {
  beforeEach(() => setUserDetails({ role: 'MAPPER' }));

  it('should display the campaign and its projects as read-only', async () => {
    renderWithRouter(
      <ReduxIntlProviders>
        <EditCampaign id={123} />
      </ReduxIntlProviders>,
    );
    expect(await screen.findByText('NRCS_Duduwa Mapping')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /name/i }).value).toBe('Campaign Name 123');
    });
    expect(screen.getByRole('textbox', { name: /name/i })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Message contributors')).not.toBeInTheDocument();
  });
});

describe('Delete Campaign', () => {
  beforeEach(() => setUserDetails({ role: 'ADMIN' }));

  const setup = () => {
    const { user } = renderWithRouter(
      <ReduxIntlProviders>
        <EditCampaign id={123} />
      </ReduxIntlProviders>,
    );


    return {
      user,
    };
  };

  it('should ask for confirmation when user tries to delete a campaign', async () => {
    const { user } = setup();
    expect(await screen.findByText('NRCS_Duduwa Mapping')).toBeInTheDocument();
    const deleteButton = screen.getByRole('button', {
      name: /delete/i,
    });
    await user.click(deleteButton);
    expect(screen.getByText('Are you sure you want to delete this campaign?')).toBeInTheDocument();
  });

  it('should close the confirmation popup when cancel is clicked', async () => {
    const { user } = setup();
    expect(await screen.findByText('NRCS_Duduwa Mapping')).toBeInTheDocument();
    const deleteButton = screen.getByRole('button', {
      name: /delete/i,
    });
    await user.click(deleteButton);
    const cancelButton = screen.getByRole('button', {
      name: /cancel/i,
    });
    await user.click(cancelButton);
    expect(
      screen.queryByText('Are you sure you want to delete this campaign?'),
    ).not.toBeInTheDocument();
  });

  it('should direct to campaigns list page on successful deletion of a campaign', async () => {
    const { user, router } = createComponentWithMemoryRouter(
      <ReduxIntlProviders>
        <EditCampaign id={123} />
      </ReduxIntlProviders>,
    );
    expect(await screen.findByText('NRCS_Duduwa Mapping')).toBeInTheDocument();
    const deleteButton = screen.getByRole('button', {
      name: /delete/i,
    });
    await user.click(deleteButton);
    const dialog = screen.getByRole('dialog');
    const deleteConfirmationButton = within(dialog).getByRole('button', {
      name: /delete/i,
    });
    await user.click(deleteConfirmationButton);
    expect(await screen.findByText('Campaign deleted successfully.')).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/manage/campaigns');
    });
  });

  it('should direct to campaigns list page on successful deletion of a campaign', async () => {
    setupFaultyHandlers();
    const { user } = createComponentWithMemoryRouter(
      <ReduxIntlProviders>
        <EditCampaign id={123} />
      </ReduxIntlProviders>,
    );
    expect(await screen.findByText('NRCS_Duduwa Mapping')).toBeInTheDocument();
    const deleteButton = screen.getByRole('button', {
      name: /delete/i,
    });
    await user.click(deleteButton);
    const dialog = screen.getByRole('dialog');
    const deleteConfirmationButton = within(dialog).getByRole('button', {
      name: /delete/i,
    });
    await user.click(deleteConfirmationButton);
    await waitFor(() => {
      expect(
        screen.getByText(/An error occurred when trying to delete this campaign/i),
      ).toBeInTheDocument();
    });
  });
});
