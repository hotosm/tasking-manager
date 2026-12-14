import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FormattedMessage } from 'react-intl';
import Popup from 'reactjs-popup';
import toast from 'react-hot-toast';

import messages from './messages';
import { Avatar, HotAccountLink, useHotLanguage, useIsHankoSession } from './helpers';
import { useAuthStatusQuery } from '../../api/hotAccount';
import { OSM_SERVER_URL, PORTAL_URL } from '../../config';
import { HANKO_SESSION_TOKEN, isHankoSession, osmConnectError } from '../../utils/login';
import { pushToLocalJSONAPI } from '../../network/genericJSONRequest';
import { store } from '../../store';
import { logout } from '../../store/actions/auth';
import {
  cancelHotAccountLink,
  confirmHotAccountLink,
  syncHankoSession,
} from '../../store/actions/hanko';
import {
  CheckIcon,
  ClipboardIcon,
  CloseIcon,
  InternalLinkIcon,
  MappedIcon,
  UserIcon,
} from '../svgIcons';
import hotLogo from '../../assets/img/hot-logo-square.svg';

const POPUP_STYLE = { maxWidth: '34rem', borderRadius: '1rem' };
const LINK_ICONS = { link: InternalLinkIcon, linked: CheckIcon, unlinked: CloseIcon };

const ERROR_MESSAGES = {
  OSM_ACCESS_DENIED: messages.errorAccessDenied,
  OSM_ACCOUNT_MISMATCH: messages.errorAccountMismatch,
  OSM_ACCOUNT_ALREADY_LINKED: messages.errorAccountAlreadyLinked,
};

const showLinkError = (subCode) =>
  toast.error(<FormattedMessage {...(ERROR_MESSAGES[subCode] || messages.error)} />, {
    id: subCode, // shown once, even if the caller runs again
    duration: 10000,
  });

function AccountCards({ osmUsername, osmPicture, email, status }) {
  const at = email.indexOf('@');
  const Icon = LINK_ICONS[status];
  return (
    <div className="linked-accounts">
      <div className="account-card">
        <Avatar name={osmUsername} picture={osmPicture} />
        <span className="account-label">
          <FormattedMessage {...messages.osmLabel} />
        </span>
        <span className="account-name">@{osmUsername}</span>
      </div>
      <span className={`link-icon ${status}`}>
        <Icon />
      </span>
      <div className="account-card">
        <img src={hotLogo} alt="" className="hot-logo" />
        <span className="account-label">
          <FormattedMessage {...messages.hotLabel} />
        </span>
        <span className="account-name" title={email}>
          {/* On narrow screens the email wraps before the @ */}
          {email.slice(0, at)}
          <wbr />
          {email.slice(at)}
        </span>
      </div>
    </div>
  );
}

// The two accounts, then the step's title, text and buttons
function AccountsModal({
  accounts,
  status,
  title,
  confirmText,
  onConfirm,
  onCancel,
  onClose,
  busy = false,
  closeOnDocumentClick = true,
  footnote,
  children,
}) {
  return (
    <Popup
      modal
      open
      onClose={onClose}
      closeOnDocumentClick={closeOnDocumentClick}
      className="hot-account-popup"
      contentStyle={POPUP_STYLE}
    >
      <div className="hot-account-modal relative">
        <CloseIcon className="close-icon absolute top-1 right-1 h1 w1 pointer" onClick={onClose} />
        <AccountCards {...accounts} status={status} />
        <h2>
          <FormattedMessage {...title} />
        </h2>
        {children}
        <div className="modal-buttons">
          {onCancel && (
            <button className="hot-button secondary" onClick={onCancel} disabled={busy}>
              <FormattedMessage {...messages.linkCancel} />
            </button>
          )}
          <button className="hot-button" onClick={onConfirm} disabled={busy}>
            <FormattedMessage {...confirmText} />
          </button>
        </div>
        {footnote && <p className="modal-footnote">{footnote}</p>}
      </div>
    </Popup>
  );
}

// Lets a HOT account login unlink its OSM account, e.g. when the wrong one was linked
export function OsmUnlink() {
  const dispatch = useDispatch();
  const hankoSession = useIsHankoSession();
  const { username, pictureUrl } = useSelector((state) => state.auth.userDetails);
  const { data: status } = useAuthStatusQuery(hankoSession);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const email = status?.hanko_user?.email;
  if (!hankoSession || !email) return null;

  const osm = <strong>@{username}</strong>;
  const unlink = async () => {
    setBusy(true);
    let result;
    try {
      result = await pushToLocalJSONAPI(
        'system/authentication/osm/unlink/',
        null,
        HANKO_SESSION_TOKEN,
      );
    } catch {
      setBusy(false);
      toast.error(<FormattedMessage {...messages.unlinkError} />);
      return;
    }
    toast.success(<FormattedMessage {...messages.unlinkDone} />);
    // This browser didn't have the OSM token, so TM couldn't revoke it in OSM
    if (result?.revoked === false) {
      const link = (
        <a
          href={`${OSM_SERVER_URL}/oauth2/authorized_applications`}
          target="_blank"
          rel="noreferrer"
        >
          <FormattedMessage {...messages.unlinkNotRevokedLink} />
        </a>
      );
      toast(<FormattedMessage {...messages.unlinkNotRevoked} values={{ link }} />, {
        duration: 15000,
      });
    }
    dispatch(logout());
  };
  const close = () => setOpen(false);

  return (
    <div className="f6 mt3 pt3 bt b--grey-light">
      <button
        className="bg-transparent bn pa0 red underline-hover pointer f6"
        onClick={() => setOpen(true)}
      >
        <FormattedMessage {...messages.unlinkButton} />
      </button>
      {open && (
        <AccountsModal
          accounts={{ osmUsername: username, osmPicture: pictureUrl, email }}
          status="unlinked"
          title={messages.unlinkTitle}
          confirmText={messages.unlinkConfirm}
          onConfirm={unlink}
          onCancel={close}
          onClose={close}
          busy={busy}
        >
          <p className="modal-text">
            <FormattedMessage {...messages.unlinkText} values={{ osm }} />
          </p>
          <p className="modal-text mt2">
            <FormattedMessage {...messages.unlinkKeep} values={{ osm }} />
          </p>
        </AccountsModal>
      )}
    </div>
  );
}

// link: { osmUsername, osmPicture, email, pending } from syncHankoSession
function LinkAccountsModal({ link, onClose }) {
  const dispatch = useDispatch();
  const lang = useHotLanguage();
  const [step, setStep] = useState('confirm'); // confirm | linking | linked
  const osm = <strong>@{link.osmUsername}</strong>;
  const email = <strong>{link.email}</strong>;

  const confirm = async () => {
    setStep('linking');
    const error = await dispatch(confirmHotAccountLink(link));
    if (error) {
      showLinkError(error);
      // Otherwise the pending link comes back with the same error on every reload
      cancelHotAccountLink(link);
      onClose();
    } else {
      setStep('linked');
    }
  };
  const cancel = () => {
    cancelHotAccountLink(link);
    onClose();
  };

  if (step !== 'linked') {
    return (
      <AccountsModal
        accounts={link}
        status="link"
        title={messages.linkTitle}
        confirmText={messages.linkAccounts}
        onConfirm={confirm}
        onCancel={cancel}
        onClose={cancel}
        busy={step === 'linking'}
        closeOnDocumentClick={false}
        footnote={<FormattedMessage {...messages.linkNotYours} />}
      >
        <p className="modal-text">
          <FormattedMessage {...messages.linkDescription} values={{ osm, email }} />
        </p>
      </AccountsModal>
    );
  }

  const portalLinks = [
    { icon: ClipboardIcon, text: messages.linkedPlansAction, path: '/plan/new' },
    { icon: UserIcon, text: messages.linkedProfileAction, path: '' },
  ];
  return (
    <AccountsModal
      accounts={link}
      status="linked"
      title={messages.linkedTitle}
      confirmText={messages.continueToTm}
      onConfirm={onClose}
      onClose={onClose}
      closeOnDocumentClick={false}
      footnote={
        <HotAccountLink>
          <FormattedMessage {...messages.myHotAccount} />
        </HotAccountLink>
      }
    >
      <p className="modal-text">
        <FormattedMessage {...messages.linkedSubtitle} values={{ osm, email }} />
      </p>
      <ul className="linked-list">
        {portalLinks.map(({ icon: Icon, text, path }) => (
          <li key={text.id}>
            <Icon />
            <a href={`${PORTAL_URL}/${lang}${path}`} target="_blank" rel="noreferrer">
              <FormattedMessage {...text} />
            </a>
            <span className="portal-tag">
              <FormattedMessage {...messages.portalTag} />
            </span>
          </li>
        ))}
        <li>
          <MappedIcon />
          <FormattedMessage {...messages.linkedEitherAccount} />
        </li>
      </ul>
    </AccountsModal>
  );
}

// The session comes from login.hotosm.org, shared by all HOT apps. onLoaded runs after the
// first sync.
export function HankoSession({ onLoaded }) {
  // HOT account to link to the OSM account, waiting for the user to confirm it
  const [accountLink, setAccountLink] = useState(null);

  useEffect(() => {
    if (osmConnectError) showLinkError(osmConnectError);
    store
      .dispatch(syncHankoSession(osmConnectError))
      .then(({ linkError, confirmLink }) => {
        if (linkError) showLinkError(linkError);
        if (confirmLink) setAccountLink(confirmLink);
      })
      .finally(onLoaded);
    // <hotosm-auth> fires these when the user logs in or out, here or in another HOT app
    const onHankoLogin = () => {
      if (!store.getState().auth.token) store.dispatch(syncHankoSession());
    };
    const onHankoLogout = () => {
      if (isHankoSession(store.getState().auth.token)) store.dispatch(logout());
    };
    document.addEventListener('hanko-login', onHankoLogin);
    document.addEventListener('logout', onHankoLogout);
    return () => {
      document.removeEventListener('hanko-login', onHankoLogin);
      document.removeEventListener('logout', onHankoLogout);
    };
  }, [onLoaded]);

  if (!accountLink) return null;
  return <LinkAccountsModal link={accountLink} onClose={() => setAccountLink(null)} />;
}
