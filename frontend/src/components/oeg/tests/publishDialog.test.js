import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { rest } from 'msw';

import { OEGPublishDialog } from '../publishDialog';
import { IntlProviders } from '../../../utils/testWithIntl';
import { server } from '../../../network/tests/server';
import { API_URL } from '../../../config';

const WIKI = 'https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities/Test';
const NOTICE = 'https://community.openstreetmap.org/t/test/1';

const baseProject = {
  projectId: 123,
  status: 'PUBLISHED',
  sandbox: false,
  countryTag: ['Canada'],
  campaigns: [],
  oeg: {},
};

const setup = (props = {}, project = baseProject) => {
  const onAnswered = jest.fn();
  const onClose = jest.fn();
  render(
    <IntlProviders>
      <OEGPublishDialog
        open
        projectInfo={project}
        isFirstPublish
        token="token"
        onAnswered={onAnswered}
        onClose={onClose}
        {...props}
      />
    </IntlProviders>,
  );
  return { user: userEvent.setup(), onAnswered, onClose };
};

const capturePut = () => {
  const calls = [];
  server.use(
    rest.put(API_URL + 'projects/123/oeg/', async (req, res, ctx) => {
      const body = await req.json();
      calls.push(body);
      return res(ctx.json({ ...body, declaredAt: '2026-12-03T00:00:00' }));
    }),
  );
  return calls;
};

describe('OEGPublishDialog', () => {
  it('explains the two steps and asks one question with three answers', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Before you publish' })).toBeInTheDocument();
    expect(screen.getByText('Document the activity on the OSM wiki')).toBeInTheDocument();
    expect(screen.getByText('Tell the local community')).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Have you done both?' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: /Yes, both are done/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Not yet/ })).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: /The guidelines don’t apply to this project/ }),
    ).toBeInTheDocument();
    // Nothing chosen yet: the action is disabled and no fields are shown
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(screen.queryByLabelText('Wiki page')).not.toBeInTheDocument();
  });

  it('shows the link fields only for "both are done", and needs all three to publish', async () => {
    const calls = capturePut();
    const { user, onAnswered } = setup();
    await user.click(screen.getByRole('radio', { name: /Yes, both are done/ }));
    expect(screen.getByRole('link', { name: 'Find the local community' })).toHaveAttribute(
      'href',
      'https://openstreetmap.community/',
    );
    const publish = screen.getByRole('button', { name: 'Publish' });
    expect(publish).toBeDisabled();

    await user.type(screen.getByLabelText('Wiki page'), WIKI);
    await user.type(screen.getByLabelText('Community notice'), NOTICE);
    expect(publish).toBeDisabled();
    await user.type(screen.getByLabelText('Posted on'), '2026-11-01');
    expect(publish).toBeEnabled();

    await user.click(publish);
    await waitFor(() => expect(onAnswered).toHaveBeenCalled());
    expect(calls[0]).toEqual({
      wikiUrl: WIKI,
      communityNoticeUrl: NOTICE,
      communityNotifiedOn: '2026-11-01',
      isEmergency: false,
      declaration: 'FOLLOWED',
    });
    expect(onAnswered.mock.calls[0][0]).toBe('followed');
    expect(onAnswered.mock.calls[0][1].declaration).toBe('FOLLOWED');
  });

  it('accepts the campaign wiki page instead of a project link', async () => {
    const { user } = setup(
      {},
      { ...baseProject, campaigns: [{ id: 1, name: 'Floods', url: WIKI }] },
    );
    await user.click(screen.getByRole('radio', { name: /Yes, both are done/ }));
    expect(screen.getByText(/this project’s campaign already links/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Community notice'), NOTICE);
    await user.type(screen.getByLabelText('Posted on'), '2026-11-01');
    expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled();
  });

  it('warns when the community was told less than 14 days ago, unless it is an emergency', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('radio', { name: /Yes, both are done/ }));
    const recent = new Date();
    recent.setDate(recent.getDate() - 3);
    const iso = `${recent.getFullYear()}-${String(recent.getMonth() + 1).padStart(2, '0')}-${String(
      recent.getDate(),
    ).padStart(2, '0')}`;
    await user.type(screen.getByLabelText('Posted on'), iso);
    expect(screen.getByText(/should get at least 14 days/)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/Emergency response/));
    expect(screen.queryByText(/should get at least 14 days/)).not.toBeInTheDocument();
  });

  it('flags a link that is not an OSM wiki page and blocks the action', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('radio', { name: /Yes, both are done/ }));
    await user.type(screen.getByLabelText('Wiki page'), 'https://example.com');
    expect(screen.getByText(/Use a page on wiki.openstreetmap.org/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('"not yet" keeps the project a draft without saving anything', async () => {
    const calls = capturePut();
    const { user, onAnswered } = setup();
    await user.click(screen.getByRole('radio', { name: /Not yet/ }));
    expect(screen.getByText(/The project stays a draft/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Keep as draft' }));
    expect(onAnswered).toHaveBeenCalledWith('notYet', {});
    expect(calls).toHaveLength(0);
  });

  it('"doesn\'t apply" records the answer and keeps any stored links', async () => {
    const calls = capturePut();
    const { user, onAnswered } = setup(
      {},
      { ...baseProject, oeg: { wikiUrl: WIKI, communityNoticeUrl: null } },
    );
    await user.click(screen.getByRole('radio', { name: /guidelines don’t apply/ }));
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(onAnswered).toHaveBeenCalled());
    expect(calls[0].declaration).toBe('NOT_APPLICABLE');
    expect(calls[0].wikiUrl).toBe(WIKI);
  });

  it('uses the live-project wording when the project is already published', async () => {
    const { user } = setup({ isFirstPublish: false });
    expect(screen.getByRole('heading', { name: 'Organised editing check' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Not yet/ }));
    expect(screen.getByText(/The project stays live/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save and remind me later' })).toBeEnabled();
  });

  it('shows the API error and keeps the dialog open', async () => {
    server.use(
      rest.put(API_URL + 'projects/123/oeg/', (req, res, ctx) =>
        res(ctx.status(400), ctx.json({ SubCode: 'InvalidCommunityNotifiedOn', Error: 'x' })),
      ),
    );
    const { user, onAnswered } = setup();
    await user.click(screen.getByRole('radio', { name: /guidelines don’t apply/ }));
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(
      await screen.findByText('The community notice date cannot be in the future.'),
    ).toBeInTheDocument();
    expect(onAnswered).not.toHaveBeenCalled();
  });

  it('closes from the close button and from Cancel', async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
