// Organised Editing Guidelines (OEG) helpers.
// The OSMF guidelines ask every organised editing activity for a wiki page under
// Organised_Editing/Activities (which lists the activity's changeset hashtag), and a
// notice to the affected community at least two weeks before mapping starts (as soon
// as practical in an emergency).

import { BASE_URL } from '../config';
import { htmlFromMarkdown } from './htmlFromMarkdown';

export const OEG_LINKS = {
  guidelines: 'https://osmfoundation.org/wiki/Organised_Editing_Guidelines',
  activities: 'https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities',
  communityIndex: 'https://openstreetmap.community/',
  forum: 'https://community.openstreetmap.org/',
};

export const OEG_NOTICE_DAYS = 14;

const OSM_WIKI_URL_REGEX = /^https?:\/\/(wiki\.openstreetmap\.org|osm\.wiki)\/\S+$/i;
const LONG_WIKI_URL_REGEX = /^https?:\/\/wiki\.openstreetmap\.org\/(?:wiki\/)?(\S+)$/i;

export const isOsmWikiUrl = (url) => Boolean(url) && OSM_WIKI_URL_REGEX.test(url.trim());

export const isHttpUrl = (url) => {
  if (!url || /\s/.test(url)) return false;
  try {
    return ['http:', 'https:'].includes(new URL(url).protocol);
  } catch (e) {
    return false;
  }
};

// Display form: https://wiki.openstreetmap.org/wiki/Page -> osm.wiki/Page
export const shortWikiLabel = (url) => {
  if (!url) return url;
  const trimmed = url.trim();
  const match = trimmed.match(LONG_WIKI_URL_REGEX);
  return match ? `osm.wiki/${match[1]}` : trimmed.replace(/^https?:\/\//i, '');
};

// The campaigns' wiki link, which stands in for a project link (same rule as the
// API): only when the project's campaigns agree on a single OSM wiki page.
export const getCampaignWikiUrl = (projectInfo) => {
  const urls = [
    ...new Set(
      (projectInfo?.campaigns || []).map((c) => c.url?.trim()).filter((url) => isOsmWikiUrl(url)),
    ),
  ];
  return urls.length === 1 ? urls[0] : null;
};

// Publishing (or saving an already-published project) needs an answer to the check.
// Sandbox projects never edit OSM.
export const needsOegAnswer = (projectInfo) =>
  Boolean(projectInfo) &&
  !projectInfo.sandbox &&
  projectInfo.status === 'PUBLISHED' &&
  !projectInfo.oeg?.declaration;

export const daysSince = (isoDate, today = new Date()) => {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const then = Date.UTC(year, month - 1, day);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.floor((now - then) / 86400000);
};

export const isNoticeTooRecent = ({ communityNotifiedOn, isEmergency } = {}, today) => {
  if (isEmergency || !communityNotifiedOn) return false;
  const days = daysSince(communityNotifiedOn, today);
  return days !== null && days < OEG_NOTICE_DAYS;
};

// Fields needed for "both are done"
export const missingForFollowed = (details, campaignWikiUrl) => {
  const missing = [];
  if (!details.wikiUrl && !campaignWikiUrl) missing.push('wikiUrl');
  if (!details.communityNoticeUrl) missing.push('communityNoticeUrl');
  if (!details.communityNotifiedOn) missing.push('communityNotifiedOn');
  return missing;
};

export const invalidOegFields = (details) => {
  const invalid = [];
  if (details.wikiUrl && !isOsmWikiUrl(details.wikiUrl)) invalid.push('wikiUrl');
  if (details.communityNoticeUrl && !isHttpUrl(details.communityNoticeUrl))
    invalid.push('communityNoticeUrl');
  return invalid;
};

export const emptyOegDetails = (oeg) => ({
  wikiUrl: oeg?.wikiUrl || '',
  communityNoticeUrl: oeg?.communityNoticeUrl || '',
  communityNotifiedOn: oeg?.communityNotifiedOn || '',
  isEmergency: Boolean(oeg?.isEmergency),
});

// Body for PUT projects/{id}/oeg/
export const oegPayload = (details, declaration) => ({
  wikiUrl: details.wikiUrl?.trim() || null,
  communityNoticeUrl: details.communityNoticeUrl?.trim() || null,
  communityNotifiedOn: details.communityNotifiedOn || null,
  isEmergency: Boolean(details.isEmergency),
  ...(declaration ? { declaration } : {}),
});

export const extractHashtags = (comment) => (comment || '').match(/#[^\s#]+/g) || [];

// ---------------------------------------------------------------------------------
// Wiki page draft
// ---------------------------------------------------------------------------------

const WIKI_EDIT_URL = 'https://wiki.openstreetmap.org/w/index.php';

// Project descriptions are markdown or HTML; the OSM wiki uses wikitext.
const childrenToWikitext = (node, list) =>
  Array.from(node.childNodes)
    .map((child) => nodeToWikitext(child, list))
    .join('');

const nodeToWikitext = (node, list = '') => {
  if (node.nodeType === 3) return node.textContent.replace(/\s+/g, ' ');
  if (node.nodeType !== 1) return '';
  const tag = node.tagName.toLowerCase();
  const inner = () => childrenToWikitext(node, list).trim();
  switch (tag) {
    case 'br':
      return '\n';
    case 'strong':
    case 'b':
      return inner() ? `'''${inner()}'''` : '';
    case 'em':
    case 'i':
      return inner() ? `''${inner()}''` : '';
    case 'code':
      return `<code>${node.textContent}</code>`;
    case 'pre':
      return `\n\n<pre>${node.textContent}</pre>\n\n`;
    case 'a': {
      const href = node.getAttribute('href') || '';
      const text = inner();
      if (!/^https?:\/\//i.test(href)) return text;
      return text && text !== href ? `[${href} ${text}]` : href;
    }
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return `\n\n'''${inner()}'''\n\n`;
    case 'ul':
    case 'ol': {
      const marker = list + (tag === 'ol' ? '#' : '*');
      const items = Array.from(node.children)
        .filter((child) => child.tagName.toLowerCase() === 'li')
        .map((item) => `${marker} ${childrenToWikitext(item, marker).trim()}`);
      return `\n${items.join('\n')}\n`;
    }
    case 'img':
    case 'iframe':
    case 'video':
    case 'script':
    case 'style':
      return '';
    case 'p':
    case 'div':
    case 'blockquote':
    case 'section':
      return `\n\n${inner()}\n\n`;
    default:
      return childrenToWikitext(node, list);
  }
};

export const htmlToWikitext = (html) => {
  const container = document.createElement('div');
  container.innerHTML = html || '';
  return childrenToWikitext(container, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const descriptionToWikitext = (text) =>
  text ? htmlToWikitext(htmlFromMarkdown(text).__html) : '';

// Links in the draft use this Tasking Manager's public address (TM_APP_BASE_URL),
// falling back to the address the page was opened from.
export const tmBaseUrl = () => (BASE_URL || window.location.origin).replace(/\/+$/, '');

const defaultLocaleInfo = (projectInfo) =>
  projectInfo.projectInfoLocales?.find((l) => l.locale === projectInfo.defaultLocale) ||
  projectInfo.projectInfo ||
  {};

// Activity pages usually cover a campaign, so its name comes first
export const suggestedWikiPageName = (projectInfo) => {
  const name =
    projectInfo.campaigns?.[0]?.name ||
    defaultLocaleInfo(projectInfo).name ||
    `Tasking Manager project ${projectInfo.projectId}`;
  return name
    .replace(/[#<>[\]|{}]/g, ' ')
    .trim()
    .replace(/\s+/g, '_');
};

export const wikiPageEditUrl = (pageName) =>
  `${WIKI_EDIT_URL}?title=Organised_Editing/Activities/${encodeURIComponent(pageName)}&action=edit`;

const EDITOR_NAMES = {
  ID: 'iD',
  JOSM: 'JOSM',
  RAPID: 'Rapid',
  POTLATCH_2: 'Potlatch 2',
  FIELD_PAPERS: 'Field Papers',
};

const VALIDATORS = {
  ANY: 'any mapper',
  LEVEL: 'experienced mappers',
  TEAMS: 'the project’s validation teams',
  TEAMS_LEVEL: 'experienced members of the project’s validation teams',
};

const todo = (text) => `{{Todo|${text}}}`;

// A draft for the activity's page under Organised_Editing/Activities, following the
// wiki's own template for new activity pages (Organised_Editing/Activities/Preload),
// prefilled with what the Tasking Manager knows. The organiser completes each Todo and
// creates the page themselves; nothing is posted for them.
export const buildWikiPageDraft = (projectInfo, baseUrl = tmBaseUrl()) => {
  const info = defaultLocaleInfo(projectInfo);
  const projectUrl = `${baseUrl}/projects/${projectInfo.projectId}`;
  const projectName = info.name || `#${projectInfo.projectId}`;
  const rationale = descriptionToWikitext(info.shortDescription);
  const hashtags = extractHashtags(projectInfo.changesetComment);
  const oeg = projectInfo.oeg || {};
  const editors = (projectInfo.mappingEditors || [])
    .map((editor) =>
      editor === 'CUSTOM'
        ? projectInfo.customEditor?.name || 'a custom editor'
        : EDITOR_NAMES[editor] || editor,
    )
    .join(', ');
  // A custom imagery URL can be long or carry an access key, so it is not copied
  const imagery = projectInfo.imagery
    ? /https?:\/\//i.test(projectInfo.imagery)
      ? 'custom imagery set in the Tasking Manager project'
      : projectInfo.imagery
    : null;
  const validators = VALIDATORS[projectInfo.validationPermission];

  return [
    `<!-- Draft from the Tasking Manager, project #${
      projectInfo.projectId
    }. Suggested page: Organised Editing/Activities/${suggestedWikiPageName(projectInfo).replace(
      /_/g,
      ' ',
    )}. Replace every Todo before saving. -->`,
    '== Rationale ==',
    rationale || todo('Describe the purpose of this activity and why it is being done.'),
    '',
    `This activity is coordinated through the Tasking Manager project [${projectUrl} ${projectName}].`,
    '',
    '== Contact ==',
    ...(projectInfo.author ? [`* {{User|${projectInfo.author}}}`] : []),
    ...(projectInfo.organisationName
      ? [
          projectInfo.organisationSlug
            ? `* [${baseUrl}/organisations/${projectInfo.organisationSlug} ${projectInfo.organisationName}]`
            : `* ${projectInfo.organisationName}`,
        ]
      : []),
    todo(
      'Add a public, archived way to reach the coordinators, such as a forum thread. Questions should be answered within two working days.',
    ),
    '',
    '== Community consultation ==',
    oeg.communityNoticeUrl
      ? `The local community was informed${
          oeg.communityNotifiedOn ? ` on ${oeg.communityNotifiedOn}` : ''
        }: ${oeg.communityNoticeUrl}`
      : todo(
          'Link the post that told the local community about this activity, at least two weeks before mapping starts.',
        ),
    '',
    '== Hashtag ==',
    ...(hashtags.length
      ? hashtags.map((tag) => `* <code>${tag}</code>`)
      : [todo('List the hashtag(s) used in changeset comments.')]),
    '',
    '== Timeframe ==',
    `* Start: ${todo('Start date')}`,
    `* End: ${projectInfo.dueDate ? projectInfo.dueDate.slice(0, 10) : todo('Expected end date')}`,
    '',
    '== Tools and data sources ==',
    ...(editors ? [`* Editors: ${editors}`] : []),
    ...(imagery ? [`* Imagery: ${imagery}`] : []),
    todo('List any other tools and data sources, with their licences or usage conditions.'),
    '',
    '== Participants ==',
    `Anyone can join through the [${projectUrl} Tasking Manager project]. Contributors are listed at ${projectUrl}/contributions.`,
    '',
    '== Measuring our success ==',
    `* Mapping and validation progress: ${projectUrl}`,
    `* Statistics: ${projectUrl}/stats`,
    '',
    '== Training/instructions ==',
    `* Mapping instructions: ${projectUrl}/instructions`,
    todo('Link any training material or sessions for participants.'),
    '',
    '== Post-event clean-up ==',
    `Every mapped task is checked by a validator in the Tasking Manager before it is marked as done.${
      validators ? ` Validation is open to ${validators}.` : ''
    }`,
    todo('Describe any further clean-up, especially if new mappers take part.'),
    '',
    '== Results ==',
    todo('Describe how results will be shared, at least once a month while the activity runs.'),
    '',
    '[[Category:Organised editing activities|{{SUBPAGENAME}}]]',
  ].join('\n');
};
