import {
  buildWikiPageDraft,
  daysSince,
  descriptionToWikitext,
  htmlToWikitext,
  suggestedWikiPageName,
  wikiPageEditUrl,
  extractHashtags,
  getCampaignWikiUrl,
  invalidOegFields,
  isHttpUrl,
  isNoticeTooRecent,
  isOsmWikiUrl,
  missingForFollowed,
  needsOegAnswer,
  oegPayload,
  shortWikiLabel,
} from '../oeg';

const WIKI = 'https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities/Test';
const SHORT = 'https://osm.wiki/Organised_Editing/Activities/Test';

describe('OSM wiki links', () => {
  it('accepts wiki.openstreetmap.org and osm.wiki pages only', () => {
    expect(isOsmWikiUrl(WIKI)).toBe(true);
    expect(isOsmWikiUrl(SHORT)).toBe(true);
    expect(isOsmWikiUrl('https://example.com/wiki/Test')).toBe(false);
    expect(isOsmWikiUrl('https://wiki.openstreetmap.org/')).toBe(false);
    expect(isOsmWikiUrl('')).toBe(false);
  });

  it('shows wiki links in a short readable form', () => {
    expect(shortWikiLabel(WIKI)).toBe('osm.wiki/Organised_Editing/Activities/Test');
    expect(shortWikiLabel(SHORT)).toBe('osm.wiki/Organised_Editing/Activities/Test');
    expect(shortWikiLabel(null)).toBe(null);
  });

  it('accepts only http(s) links for the community notice', () => {
    expect(isHttpUrl('https://community.openstreetmap.org/t/x/1')).toBe(true);
    expect(isHttpUrl('ftp://example.com')).toBe(false);
    expect(isHttpUrl('not a link')).toBe(false);
  });
});

describe('campaign wiki link', () => {
  const campaign = (url) => ({ id: 1, name: 'c', url });

  it('is used when the campaigns agree on one wiki page', () => {
    expect(getCampaignWikiUrl({ campaigns: [campaign(SHORT)] })).toBe(SHORT);
    expect(getCampaignWikiUrl({ campaigns: [campaign(SHORT), campaign(SHORT)] })).toBe(SHORT);
  });

  it('is ignored when ambiguous or not a wiki page', () => {
    expect(getCampaignWikiUrl({ campaigns: [campaign(SHORT), campaign(WIKI)] })).toBe(null);
    expect(getCampaignWikiUrl({ campaigns: [campaign('https://hotosm.org')] })).toBe(null);
    expect(getCampaignWikiUrl({})).toBe(null);
  });
});

describe('needsOegAnswer', () => {
  it('asks when a non-sandbox project is published without an answer', () => {
    expect(needsOegAnswer({ status: 'PUBLISHED', sandbox: false, oeg: {} })).toBe(true);
    expect(needsOegAnswer({ status: 'PUBLISHED', sandbox: false })).toBe(true);
  });

  it('does not ask for drafts, sandbox projects, or answered projects', () => {
    expect(needsOegAnswer({ status: 'DRAFT', sandbox: false })).toBe(false);
    expect(needsOegAnswer({ status: 'PUBLISHED', sandbox: true })).toBe(false);
    expect(
      needsOegAnswer({ status: 'PUBLISHED', sandbox: false, oeg: { declaration: 'FOLLOWED' } }),
    ).toBe(false);
    expect(
      needsOegAnswer({
        status: 'PUBLISHED',
        sandbox: false,
        oeg: { declaration: 'NOT_APPLICABLE' },
      }),
    ).toBe(false);
  });
});

describe('community notice timing', () => {
  const today = new Date(2026, 11, 3);

  it('counts days since the notice', () => {
    expect(daysSince('2026-12-03', today)).toBe(0);
    expect(daysSince('2026-11-19', today)).toBe(14);
    expect(daysSince(null, today)).toBe(null);
  });

  it('flags notices under 14 days old unless it is an emergency', () => {
    expect(isNoticeTooRecent({ communityNotifiedOn: '2026-11-25' }, today)).toBe(true);
    expect(isNoticeTooRecent({ communityNotifiedOn: '2026-11-19' }, today)).toBe(false);
    expect(isNoticeTooRecent({ communityNotifiedOn: '2026-11-25', isEmergency: true }, today)).toBe(
      false,
    );
    expect(isNoticeTooRecent({}, today)).toBe(false);
  });
});

describe('dialog validation', () => {
  const full = {
    wikiUrl: WIKI,
    communityNoticeUrl: 'https://community.openstreetmap.org/t/x/1',
    communityNotifiedOn: '2026-11-01',
  };

  it('lists what "both are done" still needs', () => {
    expect(missingForFollowed(full)).toEqual([]);
    expect(missingForFollowed({ ...full, wikiUrl: '' })).toEqual(['wikiUrl']);
    expect(missingForFollowed({ ...full, wikiUrl: '' }, SHORT)).toEqual([]);
    expect(missingForFollowed({})).toEqual([
      'wikiUrl',
      'communityNoticeUrl',
      'communityNotifiedOn',
    ]);
  });

  it('flags invalid links', () => {
    expect(invalidOegFields(full)).toEqual([]);
    expect(invalidOegFields({ wikiUrl: 'https://example.com', communityNoticeUrl: 'x' })).toEqual([
      'wikiUrl',
      'communityNoticeUrl',
    ]);
  });

  it('builds the API body', () => {
    expect(oegPayload({ ...full, isEmergency: true }, 'FOLLOWED')).toEqual({
      ...full,
      isEmergency: true,
      declaration: 'FOLLOWED',
    });
    expect(oegPayload({ wikiUrl: ' ', communityNoticeUrl: '', communityNotifiedOn: '' })).toEqual({
      wikiUrl: null,
      communityNoticeUrl: null,
      communityNotifiedOn: null,
      isEmergency: false,
    });
  });
});

describe('description to wikitext', () => {
  it('converts the HTML a description is often stored as', () => {
    expect(
      htmlToWikitext(
        '<p>Map <strong>buildings</strong> and <em>roads</em> in <a href="https://example.org/area">the area</a>.</p><p>Second paragraph</p>',
      ),
    ).toBe(
      "Map '''buildings''' and ''roads'' in [https://example.org/area the area].\n\nSecond paragraph",
    );
  });

  it('converts lists, drops images and keeps plain text of relative links', () => {
    expect(
      htmlToWikitext(
        '<ul><li>one<ul><li>nested</li></ul></li><li>two</li></ul><img src="x.png"><p><a href="/projects/1">here</a></p>',
      ),
    ).toBe('* one\n** nested\n* two\n\nhere');
  });

  it('converts markdown descriptions too', () => {
    expect(
      descriptionToWikitext('Map **buildings** in [Kathmandu](https://example.org/ktm).'),
    ).toBe("Map '''buildings''' in [https://example.org/ktm Kathmandu].");
    expect(descriptionToWikitext('')).toBe('');
  });
});

describe('wiki page draft', () => {
  const project = {
    projectId: 42,
    defaultLocale: 'en',
    projectInfoLocales: [
      {
        locale: 'en',
        name: 'Flood mapping',
        shortDescription: '<p>Map <strong>buildings</strong> before the monsoon.</p>',
      },
    ],
    organisationName: 'HOT',
    organisationSlug: 'hot',
    author: 'mapper1',
    changesetComment: '#hotosm-project-42 #mapathon',
    countryTag: ['Nepal'],
    mappingEditors: ['ID', 'JOSM', 'RAPID'],
    validationPermission: 'LEVEL',
    imagery: 'tms[1,22]:https://tiles.example.org/{z}/{x}/{y}.png?access_token=secret',
    dueDate: '2027-01-31T00:00:00',
    campaigns: [{ id: 2, name: 'Nepal Floods 2026' }],
    oeg: {
      communityNoticeUrl: 'https://community.openstreetmap.org/t/nepal/1',
      communityNotifiedOn: '2026-11-15',
    },
  };
  const draft = buildWikiPageDraft(project, 'https://tasks.example.org');

  it('follows the sections of the wiki template for activity pages', () => {
    const sections = draft.match(/^== .+ ==$/gm);
    expect(sections).toEqual([
      '== Rationale ==',
      '== Contact ==',
      '== Community consultation ==',
      '== Hashtag ==',
      '== Timeframe ==',
      '== Tools and data sources ==',
      '== Participants ==',
      '== Measuring our success ==',
      '== Training/instructions ==',
      '== Post-event clean-up ==',
      '== Results ==',
    ]);
    expect(draft).toContain('[[Category:Organised editing activities|{{SUBPAGENAME}}]]');
  });

  it('fills what the Tasking Manager knows, as wikitext', () => {
    expect(draft).toContain("Map '''buildings''' before the monsoon.");
    expect(draft).not.toContain('<p>');
    expect(draft).toContain('[https://tasks.example.org/projects/42 Flood mapping]');
    expect(draft).toContain('* {{User|mapper1}}');
    expect(draft).toContain('* [https://tasks.example.org/organisations/hot HOT]');
    expect(draft).toContain(
      'The local community was informed on 2026-11-15: https://community.openstreetmap.org/t/nepal/1',
    );
    expect(draft).toContain('* <code>#hotosm-project-42</code>\n* <code>#mapathon</code>');
    expect(draft).toContain('* End: 2027-01-31');
    expect(draft).toContain('* Editors: iD, JOSM, Rapid');
    expect(draft).toContain('Validation is open to experienced mappers.');
    expect(draft).toContain('https://tasks.example.org/projects/42/instructions');
    expect(draft).toContain('https://tasks.example.org/projects/42/stats');
  });

  it('does not copy custom imagery URLs, which can carry access keys', () => {
    expect(draft).not.toContain('access_token');
    expect(draft).toContain('* Imagery: custom imagery set in the Tasking Manager project');
  });

  it('leaves Todo markers for what only the organiser knows', () => {
    expect(draft).toContain('* Start: {{Todo|Start date}}');
    expect(draft.match(/\{\{Todo\|/g).length).toBeGreaterThanOrEqual(5);
  });

  it('marks missing details as Todo instead of leaving them empty', () => {
    const bare = buildWikiPageDraft({ projectId: 7, oeg: {} }, 'https://tasks.example.org');
    expect(bare).toContain('{{Todo|Describe the purpose of this activity');
    expect(bare).toContain('{{Todo|Link the post that told the local community');
    expect(bare).toContain('{{Todo|List the hashtag(s)');
  });

  it('lists every hashtag of the changeset comment', () => {
    expect(extractHashtags('#hotosm-project-42 #mapathon map roads')).toEqual([
      '#hotosm-project-42',
      '#mapathon',
    ]);
    expect(extractHashtags(null)).toEqual([]);
  });

  it('suggests a page named after the campaign, and links to its wiki editor', () => {
    expect(suggestedWikiPageName(project)).toBe('Nepal_Floods_2026');
    expect(suggestedWikiPageName({ ...project, campaigns: [] })).toBe('Flood_mapping');
    expect(wikiPageEditUrl('Nepal_Floods_2026')).toBe(
      'https://wiki.openstreetmap.org/w/index.php?title=Organised_Editing/Activities/Nepal_Floods_2026&action=edit',
    );
  });
});
