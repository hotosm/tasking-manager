import { defineMessages } from 'react-intl';

/**
 * Internationalized messages for the Organised Editing Guidelines (OEG) components.
 */
export default defineMessages({
  // Shared fields
  wikiUrlLabel: {
    id: 'project.oeg.fields.wikiUrl.label',
    defaultMessage: 'Wiki page',
  },
  wikiUrlHint: {
    id: 'project.oeg.fields.wikiUrl.hint',
    defaultMessage: 'The activity’s page under Organised_Editing/Activities on the OSM wiki.',
  },
  wikiUrlFromCampaign: {
    id: 'project.oeg.fields.wikiUrl.fromCampaign',
    defaultMessage: 'Optional: this project’s campaign already links {url}.',
  },
  communityNoticeUrlLabel: {
    id: 'project.oeg.fields.communityNoticeUrl.label',
    defaultMessage: 'Community notice',
  },
  communityNoticeUrlHint: {
    id: 'project.oeg.fields.communityNoticeUrl.hint',
    defaultMessage:
      'Your post on the community forum or the local community’s channel. {findCommunity}',
  },
  findCommunity: {
    id: 'project.oeg.fields.findCommunity',
    defaultMessage: 'Find the local community',
  },
  communityNotifiedOnLabel: {
    id: 'project.oeg.fields.communityNotifiedOn.label',
    defaultMessage: 'Posted on',
  },
  isEmergencyLabel: {
    id: 'project.oeg.fields.isEmergency.label',
    defaultMessage: 'Emergency response',
  },
  isEmergencyHint: {
    id: 'project.oeg.fields.isEmergency.hint',
    defaultMessage: 'The notice can be less than two weeks before mapping starts.',
  },
  invalidWikiUrl: {
    id: 'project.oeg.fields.wikiUrl.invalid',
    defaultMessage: 'Use a page on wiki.openstreetmap.org or osm.wiki.',
  },
  invalidCommunityNoticeUrl: {
    id: 'project.oeg.fields.communityNoticeUrl.invalid',
    defaultMessage: 'Use a full web address starting with https://',
  },
  noticeTooRecent: {
    id: 'project.oeg.fields.noticeTooRecent',
    defaultMessage:
      'Posted {days, plural, =0 {today} one {# day ago} other {# days ago}}. Unless this is an emergency, the community should get at least 14 days before mapping starts.',
  },
  guidelines: {
    id: 'project.oeg.links.guidelines',
    defaultMessage: 'Organised Editing Guidelines',
  },

  // Publish dialog
  dialogTitle: {
    id: 'project.oeg.dialog.title',
    defaultMessage: 'Before you publish',
  },
  dialogTitleLive: {
    id: 'project.oeg.dialog.titleLive',
    defaultMessage: 'Organised editing check',
  },
  dialogIntro: {
    id: 'project.oeg.dialog.intro',
    defaultMessage:
      'OpenStreetMap’s {guidelines} ask organisers to do two things before mapping starts:',
  },
  dialogIntroLive: {
    id: 'project.oeg.dialog.introLive',
    defaultMessage:
      'This project is live but was never checked against OpenStreetMap’s {guidelines}. They ask organisers to:',
  },
  stepWikiTitle: {
    id: 'project.oeg.dialog.stepWiki.title',
    defaultMessage: 'Document the activity on the OSM wiki',
  },
  stepWikiDetail: {
    id: 'project.oeg.dialog.stepWiki.detail',
    defaultMessage: 'One page can cover a whole campaign. {examples}',
  },
  stepWikiExamples: {
    id: 'project.oeg.dialog.stepWiki.examples',
    defaultMessage: 'See existing pages',
  },
  stepNoticeTitle: {
    id: 'project.oeg.dialog.stepNotice.title',
    defaultMessage: 'Tell the local community',
  },
  stepNoticeDetail: {
    id: 'project.oeg.dialog.stepNotice.detail',
    defaultMessage:
      'At least two weeks before mapping starts. In an emergency, as soon as practical.',
  },
  question: {
    id: 'project.oeg.dialog.question',
    defaultMessage: 'Have you done both?',
  },
  choiceFollowedTitle: {
    id: 'project.oeg.dialog.choice.followed.title',
    defaultMessage: 'Yes, both are done',
  },
  choiceFollowedDetail: {
    id: 'project.oeg.dialog.choice.followed.detail',
    defaultMessage: 'Add the links. They are shown on the project page.',
  },
  choiceNotYetTitle: {
    id: 'project.oeg.dialog.choice.notYet.title',
    defaultMessage: 'Not yet',
  },
  choiceNotYetDetail: {
    id: 'project.oeg.dialog.choice.notYet.detail',
    defaultMessage: 'The project stays a draft. Publish it once both are done.',
  },
  choiceNotYetDetailLive: {
    id: 'project.oeg.dialog.choice.notYet.detailLive',
    defaultMessage: 'The project stays live. You will be asked again the next time you save.',
  },
  choiceNotApplicableTitle: {
    id: 'project.oeg.dialog.choice.notApplicable.title',
    defaultMessage: 'The guidelines don’t apply to this project',
  },
  choiceNotApplicableDetail: {
    id: 'project.oeg.dialog.choice.notApplicable.detail',
    defaultMessage: 'No wiki page or community notice is needed.',
  },
  actionPublish: {
    id: 'project.oeg.dialog.action.publish',
    defaultMessage: 'Publish',
  },
  actionKeepDraft: {
    id: 'project.oeg.dialog.action.keepDraft',
    defaultMessage: 'Keep as draft',
  },
  actionSave: {
    id: 'project.oeg.dialog.action.save',
    defaultMessage: 'Save',
  },
  actionRemindLater: {
    id: 'project.oeg.dialog.action.remindLater',
    defaultMessage: 'Save and remind me later',
  },
  cancel: {
    id: 'project.oeg.dialog.cancel',
    defaultMessage: 'Cancel',
  },
  close: {
    id: 'project.oeg.dialog.close',
    defaultMessage: 'Close',
  },
  savedAsDraft: {
    id: 'project.oeg.dialog.savedAsDraft',
    defaultMessage:
      'Saved as a draft. Publish it once the wiki page exists and the community has been told.',
  },

  // Errors from the API (SubCode)
  error_InvalidWikiUrl: {
    id: 'project.oeg.errors.InvalidWikiUrl',
    defaultMessage: 'The wiki link must be a page on wiki.openstreetmap.org.',
  },
  error_InvalidCommunityNoticeUrl: {
    id: 'project.oeg.errors.InvalidCommunityNoticeUrl',
    defaultMessage: 'The community notice link must be a web address.',
  },
  error_InvalidCommunityNotifiedOn: {
    id: 'project.oeg.errors.InvalidCommunityNotifiedOn',
    defaultMessage: 'The community notice date cannot be in the future.',
  },
  error_WikiUrlRequired: {
    id: 'project.oeg.errors.WikiUrlRequired',
    defaultMessage: 'Add the link to the activity’s OSM wiki page.',
  },
  error_CommunityNoticeRequired: {
    id: 'project.oeg.errors.CommunityNoticeRequired',
    defaultMessage: 'Add the link to the post that told the local community.',
  },
  error_CommunityNotifiedOnRequired: {
    id: 'project.oeg.errors.CommunityNotifiedOnRequired',
    defaultMessage: 'Add the date the local community was told.',
  },
  error_OEGDeclarationRequired: {
    id: 'project.oeg.errors.OEGDeclarationRequired',
    defaultMessage: 'Answer the Organised Editing Guidelines check before publishing this project.',
  },
  error_generic: {
    id: 'project.oeg.errors.generic',
    defaultMessage: 'The organised editing details could not be saved.',
  },

  // Project edit tab
  editTitle: {
    id: 'project.oeg.edit.title',
    defaultMessage: 'Organised editing',
  },
  editIntro: {
    id: 'project.oeg.edit.intro',
    defaultMessage:
      'Link the activity’s OSM wiki page and the post that told the local community, as the {guidelines} ask. Both are shown on the project page. Changes are saved with the Save button.',
  },
  statusFollowed: {
    id: 'project.oeg.edit.status.followed',
    defaultMessage: 'Checked on {date}: wiki page and community notice done.',
  },
  statusNotApplicable: {
    id: 'project.oeg.edit.status.notApplicable',
    defaultMessage: 'Checked on {date}: the guidelines don’t apply to this project.',
  },
  statusUnanswered: {
    id: 'project.oeg.edit.status.unanswered',
    defaultMessage:
      'Not checked yet. You will be asked when you publish, or on the next save if the project is already live.',
  },
  sandboxExempt: {
    id: 'project.oeg.edit.sandboxExempt',
    defaultMessage: 'Sandbox projects don’t edit OpenStreetMap, so the guidelines don’t apply.',
  },
  wikiDraftTitle: {
    id: 'project.oeg.edit.wikiDraft.title',
    defaultMessage: 'No wiki page yet?',
  },
  wikiDraftHelp: {
    id: 'project.oeg.edit.wikiDraft.help',
    defaultMessage:
      'Copy a draft that follows the OSM wiki’s template for activity pages, filled in with this project’s details. Paste it into a new wiki page, replace each Todo, and save. Nothing is posted for you.',
  },
  wikiDraftSuggestedPage: {
    id: 'project.oeg.edit.wikiDraft.suggestedPage',
    defaultMessage: 'Suggested page: {page}',
  },
  openWikiEditor: {
    id: 'project.oeg.edit.wikiDraft.openEditor',
    defaultMessage: 'Open the wiki editor',
  },
  copyWikiDraft: {
    id: 'project.oeg.edit.wikiDraft.copy',
    defaultMessage: 'Copy wiki page draft',
  },
  wikiDraftCopied: {
    id: 'project.oeg.edit.wikiDraft.copied',
    defaultMessage: 'Copied',
  },
  showWikiDraft: {
    id: 'project.oeg.edit.wikiDraft.show',
    defaultMessage: 'Show the draft',
  },

  // Project page
  projectPageTitle: {
    id: 'project.oeg.detail.title',
    defaultMessage: 'Organised editing',
  },
  projectPageWiki: {
    id: 'project.oeg.detail.wiki',
    defaultMessage:
      'This project is part of an organised editing activity documented on the OSM wiki at {link}.',
  },
  projectPageNotice: {
    id: 'project.oeg.detail.notice',
    defaultMessage: 'The local community was told on {date}: {link}',
  },
  projectPageNoticeNoDate: {
    id: 'project.oeg.detail.noticeNoDate',
    defaultMessage: 'The local community was told here: {link}',
  },
  projectPageEmergency: {
    id: 'project.oeg.detail.emergency',
    defaultMessage: 'This is an emergency response.',
  },

  // Admin list
  missingTitle: {
    id: 'project.oeg.missing.title',
    defaultMessage: 'Projects without an organised editing answer',
  },
  missingIntro: {
    id: 'project.oeg.missing.intro',
    defaultMessage:
      'Published projects whose managers have not answered the Organised Editing Guidelines check. Managers are asked on their next save.',
  },
  missingNone: {
    id: 'project.oeg.missing.none',
    defaultMessage: 'Every published project has an answer.',
  },
  missingTotal: {
    id: 'project.oeg.missing.total',
    defaultMessage: '{total, plural, one {# project} other {# projects}}',
  },
  missingColumnProject: {
    id: 'project.oeg.missing.column.project',
    defaultMessage: 'Project',
  },
  missingColumnOrganisation: {
    id: 'project.oeg.missing.column.organisation',
    defaultMessage: 'Organisation',
  },
  missingColumnAuthor: {
    id: 'project.oeg.missing.column.author',
    defaultMessage: 'Author',
  },
  missingColumnUpdated: {
    id: 'project.oeg.missing.column.updated',
    defaultMessage: 'Last updated',
  },
  missingColumnWiki: {
    id: 'project.oeg.missing.column.wiki',
    defaultMessage: 'Wiki page',
  },
  missingError: {
    id: 'project.oeg.missing.error',
    defaultMessage: 'The list could not be loaded.',
  },
  previousPage: {
    id: 'project.oeg.missing.previous',
    defaultMessage: 'Previous',
  },
  nextPage: {
    id: 'project.oeg.missing.next',
    defaultMessage: 'Next',
  },
});
