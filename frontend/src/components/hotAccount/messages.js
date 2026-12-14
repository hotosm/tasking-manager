import { defineMessages } from 'react-intl';

/**
 * Internationalized messages for use on hotAccount components.
 */
export default defineMessages({
  noHotAccountStatus: {
    id: 'hotAccount.menu.status.none',
    defaultMessage: 'HOT account not created',
  },
  notLinkedStatus: {
    id: 'hotAccount.menu.status.notLinked',
    defaultMessage: 'HOT account not linked',
  },
  otherOsmStatus: {
    id: 'hotAccount.menu.status.otherOsm',
    defaultMessage: 'HOT account linked to another OpenStreetMap account',
  },
  otherHotStatus: {
    id: 'hotAccount.menu.status.otherHot',
    defaultMessage: 'Linked to another HOT account',
  },
  linkedStatus: {
    id: 'hotAccount.menu.status.linked',
    defaultMessage: 'Linked to a HOT account',
  },
  createButton: {
    id: 'hotAccount.menu.create',
    defaultMessage: 'Create HOT account',
  },
  alreadyHaveOne: {
    id: 'hotAccount.menu.alreadyHaveOne',
    defaultMessage: 'I already have one',
  },
  logInHotButton: {
    id: 'hotAccount.menu.logInHot',
    defaultMessage: 'Log in with HOT account',
  },
  linkTitle: {
    id: 'hotAccount.link.title',
    defaultMessage: 'Link your accounts',
  },
  linkDescription: {
    id: 'hotAccount.link.description',
    defaultMessage:
      'Your OpenStreetMap account {osm} will be linked to the HOT account {email}. From now on you log in to Tasking Manager with that HOT account, and keep all your projects and contributions.',
  },
  linkAccounts: {
    id: 'hotAccount.link.confirm',
    defaultMessage: 'Link accounts',
  },
  linkCancel: {
    id: 'hotAccount.link.cancel',
    defaultMessage: 'Cancel',
  },
  linkNotYours: {
    id: 'hotAccount.link.notYours',
    defaultMessage: 'Not the right accounts? Cancel and log in with the right ones.',
  },
  linkedTitle: {
    id: 'hotAccount.linked.title',
    defaultMessage: "You're all set!",
  },
  linkedSubtitle: {
    id: 'hotAccount.linked.subtitle',
    defaultMessage: '{osm} and {email} are now one HOT account.',
  },
  portalTag: {
    id: 'hotAccount.linked.portalTag',
    defaultMessage: 'In Portal',
  },
  linkedPlansAction: {
    id: 'hotAccount.linked.plans.action',
    defaultMessage: 'Create a plan',
  },
  linkedProfileAction: {
    id: 'hotAccount.linked.profile.action',
    defaultMessage: 'Set up your profile',
  },
  linkedEitherAccount: {
    id: 'hotAccount.linked.eitherAccount',
    defaultMessage: 'Log in with either account, your mapping history stays the same.',
  },
  myHotAccount: {
    id: 'hotAccount.linked.myHotAccount',
    defaultMessage: 'My HOT account',
  },
  continueToTm: {
    id: 'hotAccount.linked.continue',
    defaultMessage: 'Continue to Tasking Manager',
  },
  barNoAccount: {
    id: 'hotAccount.bar.noAccount',
    defaultMessage:
      'Create a HOT account to log in once to all HOT tools, plan your work in Portal and show your mapping on your public profile.',
  },
  barNotLinked: {
    id: 'hotAccount.bar.notLinked',
    defaultMessage:
      'You are logged in to HOT as {email}. Link it to your OpenStreetMap account to log in once to all HOT tools, plan your work in Portal and show your mapping on your public profile.',
  },
  barOtherOsm: {
    id: 'hotAccount.bar.otherOsm',
    defaultMessage:
      'The HOT account {email} is linked to another OpenStreetMap account. Log in with another HOT account to use it here.',
  },
  barOtherHot: {
    id: 'hotAccount.bar.otherHot',
    defaultMessage:
      'Your OpenStreetMap account is linked to another HOT account, not {email}. Log in with that HOT account to use it here.',
  },
  barLinked: {
    id: 'hotAccount.bar.linked',
    defaultMessage:
      'Your OpenStreetMap account is linked to a HOT account. Log in with it to use all HOT tools, plan your work in Portal and show your mapping on your public profile.',
  },
  unlinkButton: {
    id: 'hotAccount.unlink.button',
    defaultMessage: 'Disconnect this OSM account',
  },
  unlinkConfirm: {
    id: 'hotAccount.unlink.confirm',
    defaultMessage: 'Disconnect',
  },
  unlinkTitle: {
    id: 'hotAccount.unlink.title',
    defaultMessage: 'Disconnect this OpenStreetMap account?',
  },
  unlinkText: {
    id: 'hotAccount.unlink.text',
    defaultMessage:
      'Tasking Manager will stop using {osm} to save your edits and you will be logged out.',
  },
  unlinkKeep: {
    id: 'hotAccount.unlink.keep',
    defaultMessage:
      'Your projects, contributions and teams stay with {osm}. Next time you log in with your HOT account you can connect this or another OpenStreetMap account.',
  },
  unlinkDone: {
    id: 'hotAccount.unlink.done',
    defaultMessage: 'Your OpenStreetMap account was disconnected.',
  },
  unlinkNotRevoked: {
    id: 'hotAccount.unlink.notRevoked',
    defaultMessage:
      'Tasking Manager could not remove its access to your OpenStreetMap account from this browser. You can remove it in your {link}.',
  },
  unlinkNotRevokedLink: {
    id: 'hotAccount.unlink.notRevoked.link',
    defaultMessage: 'OpenStreetMap settings',
  },
  unlinkError: {
    id: 'hotAccount.unlink.error',
    defaultMessage: 'Your OpenStreetMap account could not be disconnected. Please try again.',
  },
  error: {
    id: 'hotAccount.error',
    defaultMessage:
      'Your OpenStreetMap account could not be linked to your HOT account. Please try again.',
  },
  errorAccessDenied: {
    id: 'hotAccount.error.accessDenied',
    defaultMessage:
      'Tasking Manager needs access to your OpenStreetMap account to save your edits. Please authorize it to continue.',
  },
  errorAccountMismatch: {
    id: 'hotAccount.error.accountMismatch',
    defaultMessage:
      'Your HOT account is linked to another OpenStreetMap account. Please log in to OpenStreetMap with that account.',
  },
  errorAccountAlreadyLinked: {
    id: 'hotAccount.error.accountAlreadyLinked',
    defaultMessage:
      'That OpenStreetMap account is linked to another HOT account. Log in to HOT with that account, or contact an administrator to change it.',
  },
  osmAccessLost: {
    id: 'hotAccount.osmAccessLost',
    defaultMessage:
      'Your edits could not be saved: Tasking Manager lost access to your OpenStreetMap account. Connect it again to keep mapping.',
  },
  osmReconnect: {
    id: 'hotAccount.osmAccessLost.reconnect',
    defaultMessage: 'Connect OpenStreetMap',
  },
  logInTitle: {
    id: 'hotAccount.logIn.title',
    defaultMessage: 'Log in to Tasking Manager',
  },
  logInSubtitle: {
    id: 'hotAccount.logIn.subtitle',
    defaultMessage: 'Choose how you want to log in.',
  },
  hotLabel: {
    id: 'hotAccount.logIn.hot',
    defaultMessage: 'HOT account',
  },
  logInHotDescription: {
    id: 'hotAccount.logIn.hot.description',
    defaultMessage: 'One login for all HOT tools',
  },
  osmLabel: {
    id: 'hotAccount.logIn.osm',
    defaultMessage: 'OpenStreetMap',
  },
  logInOsmDescription: {
    id: 'hotAccount.logIn.osm.description',
    defaultMessage: 'Your OpenStreetMap account, as always',
  },
  lastUsed: {
    id: 'hotAccount.logIn.lastUsed',
    defaultMessage: 'Last used',
  },
  noHotAccount: {
    id: 'hotAccount.logIn.noHotAccount',
    defaultMessage: 'No HOT account yet? {link}',
  },
  createHotAccount: {
    id: 'hotAccount.logIn.createHotAccount',
    defaultMessage: 'Create one',
  },
  loggedInAs: {
    id: 'hotAccount.logIn.loggedInAs',
    defaultMessage: 'Logged in as {email}',
  },
  notYou: {
    id: 'hotAccount.logIn.notYou',
    defaultMessage: 'Not you? {link}',
  },
  useAnotherAccount: {
    id: 'hotAccount.logIn.useAnotherAccount',
    defaultMessage: 'Use another HOT account',
  },
});
