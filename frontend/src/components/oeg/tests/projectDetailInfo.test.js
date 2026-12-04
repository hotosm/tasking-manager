import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';

import { OEGProjectSection } from '../projectDetailInfo';
import { IntlProviders } from '../../../utils/testWithIntl';

const WIKI = 'https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities/Test';
const NOTICE = 'https://community.openstreetmap.org/t/test/1';
const HEADING = 'pl4 f3 f2-ns fw5 mt2 mb3 mb4-ns ttu barlow-condensed blue-dark';

const renderSection = (project) =>
  render(
    <IntlProviders>
      <OEGProjectSection project={project} headingClassName={HEADING} />
    </IntlProviders>,
  );

describe('OEGProjectSection', () => {
  it('is a page section like Coordination, with the wiki page and the community notice', () => {
    renderSection({
      sandbox: false,
      oegWikiUrl: WIKI,
      oeg: { communityNoticeUrl: NOTICE, communityNotifiedOn: '2026-11-01', isEmergency: true },
    });
    const heading = screen.getByRole('heading', { name: 'Organised editing' });
    expect(heading).toHaveClass('ttu', 'barlow-condensed');
    expect(
      screen.getByRole('link', { name: 'osm.wiki/Organised_Editing/Activities/Test' }),
    ).toHaveAttribute('href', WIKI);
    expect(
      screen.getByText(/The local community was told on November 1, 2026/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: NOTICE })).toBeInTheDocument();
    expect(screen.getByText('This is an emergency response.')).toBeInTheDocument();
  });

  it('shows a campaign wiki link resolved by the API on its own', () => {
    renderSection({ sandbox: false, oegWikiUrl: WIKI, oeg: {} });
    expect(screen.getByText(/documented on the OSM wiki/)).toBeInTheDocument();
    expect(screen.queryByText(/local community was told/)).not.toBeInTheDocument();
  });

  it('shows a notice without a date', () => {
    renderSection({ sandbox: false, oeg: { communityNoticeUrl: NOTICE } });
    expect(screen.getByText(/The local community was told here/)).toBeInTheDocument();
  });

  it('is not shown when nothing is linked, whatever the answer', () => {
    renderSection({ sandbox: false, oeg: { declaration: 'NOT_APPLICABLE' } });
    expect(screen.queryByRole('heading', { name: 'Organised editing' })).not.toBeInTheDocument();
    renderSection({ sandbox: false, oeg: {} });
    expect(screen.queryByTestId('oeg-project-section')).not.toBeInTheDocument();
  });

  it('is not shown for sandbox projects', () => {
    renderSection({ sandbox: true, oegWikiUrl: WIKI, oeg: {} });
    expect(screen.queryByTestId('oeg-project-section')).not.toBeInTheDocument();
  });
});
