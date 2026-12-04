import '@testing-library/jest-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { rest } from 'msw';

import { ProjectEdit } from '../projectEdit';
import { store } from '../../store';
import { QueryClientProviders, ReduxIntlProviders } from '../../utils/testWithIntl';
import { server } from '../../network/tests/server';
import { projectDetail } from '../../network/tests/mockData/projects';
import { API_URL } from '../../config';

const PROJECT_ID = 123;

const setup = (project) => {
  const patches = [];
  server.use(
    rest.get(API_URL + `projects/${PROJECT_ID}/`, (req, res, ctx) =>
      res(ctx.json({ ...projectDetail, projectId: PROJECT_ID, ...project })),
    ),
    rest.patch(API_URL + `projects/${PROJECT_ID}/`, async (req, res, ctx) => {
      patches.push(await req.json());
      return res(ctx.json({ Status: 'Updated' }));
    }),
  );
  act(() => {
    store.dispatch({ type: 'SET_TOKEN', token: 'validToken' });
    store.dispatch({ type: 'SET_USER_DETAILS', userDetails: { role: 'ADMIN', username: 'admin' } });
  });
  render(
    <MemoryRouter initialEntries={[`/manage/projects/${PROJECT_ID}`]}>
      <Routes>
        <Route
          path="manage/projects/:id"
          element={
            <QueryClientProviders>
              <ReduxIntlProviders>
                <ProjectEdit />
              </ReduxIntlProviders>
            </QueryClientProviders>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  return { user: userEvent.setup(), patches };
};

const publishAndSave = async (user) => {
  await user.click(await screen.findByRole('radio', { name: 'Published' }));
  await user.click(screen.getByRole('button', { name: 'Save' }));
};

describe('Publishing a project asks for the Organised Editing Guidelines answer', () => {
  it('opens the dialog when a draft is published, and "not yet" keeps it a draft', async () => {
    const { user, patches } = setup({ status: 'DRAFT', sandbox: false, oeg: {} });
    await publishAndSave(user);

    expect(await screen.findByRole('heading', { name: 'Before you publish' })).toBeInTheDocument();
    expect(patches).toHaveLength(0);

    await user.click(screen.getByRole('radio', { name: /Not yet/ }));
    await user.click(screen.getByRole('button', { name: 'Keep as draft' }));
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0].status).toBe('DRAFT');
    expect(await screen.findByText(/Saved as a draft/)).toBeInTheDocument();
  });

  it('publishes straight away when the project was already answered', async () => {
    const { user, patches } = setup({
      status: 'DRAFT',
      sandbox: false,
      oeg: { declaration: 'FOLLOWED', declaredAt: '2026-12-01T10:00:00' },
    });
    await publishAndSave(user);
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0].status).toBe('PUBLISHED');
    expect(screen.queryByRole('heading', { name: 'Before you publish' })).not.toBeInTheDocument();
  });

  it('never asks for sandbox projects', async () => {
    const { user, patches } = setup({ status: 'DRAFT', sandbox: true, oeg: {} });
    await publishAndSave(user);
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0].status).toBe('PUBLISHED');
  });

  it('asks on save for a live project that was never answered, and "not yet" keeps it live', async () => {
    const { user, patches } = setup({ status: 'PUBLISHED', sandbox: false, oeg: {} });
    await user.click(await screen.findByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', { name: 'Organised editing check' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Not yet/ }));
    await user.click(screen.getByRole('button', { name: 'Save and remind me later' }));
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0].status).toBe('PUBLISHED');
  });

  it('shows a clear message if the API still refuses to publish', async () => {
    const { user } = setup({
      status: 'DRAFT',
      sandbox: false,
      oeg: { declaration: 'FOLLOWED' },
    });
    server.use(
      rest.patch(API_URL + `projects/${PROJECT_ID}/`, (req, res, ctx) =>
        res(ctx.status(403), ctx.json({ SubCode: 'OEGDeclarationRequired', Error: 'x' })),
      ),
    );
    await publishAndSave(user);
    expect(
      await screen.findByText(
        'Answer the Organised Editing Guidelines check before publishing this project.',
      ),
    ).toBeInTheDocument();
  });

  it('saves a newly added campaign first, so its wiki page counts for the check', async () => {
    const CAMPAIGN_WIKI = 'https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities/Floods';
    let saved = { ...projectDetail, projectId: PROJECT_ID, status: 'DRAFT', sandbox: false };
    saved = { ...saved, campaigns: [], oeg: {} };
    const patches = [];
    server.use(
      rest.get(API_URL + 'campaigns/', (req, res, ctx) =>
        res(ctx.json({ campaigns: [{ id: 7, name: 'Floods 2026' }] })),
      ),
      rest.get(API_URL + `projects/${PROJECT_ID}/`, (req, res, ctx) => res(ctx.json(saved))),
      rest.patch(API_URL + `projects/${PROJECT_ID}/`, async (req, res, ctx) => {
        const body = await req.json();
        patches.push(body);
        // the API returns campaigns with their wiki link once they are saved
        saved = {
          ...saved,
          campaigns: body.campaigns.map((c) => ({ ...c, url: CAMPAIGN_WIKI })),
          oegWikiUrl: CAMPAIGN_WIKI,
        };
        return res(ctx.json({ Status: 'Updated' }));
      }),
    );
    act(() => {
      store.dispatch({ type: 'SET_TOKEN', token: 'validToken' });
      store.dispatch({
        type: 'SET_USER_DETAILS',
        userDetails: { role: 'ADMIN', username: 'admin' },
      });
    });
    render(
      <MemoryRouter initialEntries={[`/manage/projects/${PROJECT_ID}`]}>
        <Routes>
          <Route
            path="manage/projects/:id"
            element={
              <QueryClientProviders>
                <ReduxIntlProviders>
                  <ProjectEdit />
                </ReduxIntlProviders>
              </QueryClientProviders>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    const user = userEvent.setup();

    await user.click(await screen.findByText(/^Metadata/));
    await user.click(await screen.findByText('Select campaigns'));
    await user.click(await screen.findByText('Floods 2026'));
    await user.click(screen.getByText(/^Description/));
    await publishAndSave(user);

    // the edits (with the new campaign) are saved first, keeping the draft status
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0].status).toBe('DRAFT');
    expect(patches[0].campaigns.map((c) => c.id)).toEqual([7]);

    expect(await screen.findByRole('heading', { name: 'Before you publish' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Yes, both are done/ }));
    expect(screen.getByText(/this project’s campaign already links/)).toBeInTheDocument();
  });
});
