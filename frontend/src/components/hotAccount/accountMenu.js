import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { FormattedMessage } from 'react-intl';

import messages from './messages';
import headerMessages from '../header/messages';
import { useHotLanguage, useIsHankoSession } from './helpers';
import { useHankoLinkQuery } from '../../api/hotAccount';
import { API_URL, HANKO_URL, IS_HANKO_AUTH } from '../../config';
import { goToHotLogin, hotLoginUrl } from '../../utils/login';
import { logout } from '../../store/actions/auth';
import { ChevronDownIcon, SettingsIcon } from '../svgIcons';
import hotLogo from '../../assets/img/hot-logo-square.svg';

const hotAccountState = ({ linked, hanko_user: hotUser }) => {
  if (hotUser?.conflict) {
    const otherHot = hotUser.conflict === 'OSM_ACCOUNT_ALREADY_LINKED';
    return {
      status: otherHot ? messages.otherHotStatus : messages.otherOsmStatus,
      bar: otherHot ? messages.barOtherHot : messages.barOtherOsm,
      action: messages.useAnotherAccount,
      email: hotUser.email,
      switchAccount: true,
    };
  }
  if (hotUser && !linked) {
    return {
      status: messages.notLinkedStatus,
      bar: messages.barNotLinked,
      action: messages.linkAccounts,
      email: hotUser.email,
    };
  }
  if (linked) {
    return {
      status: messages.linkedStatus,
      bar: messages.barLinked,
      action: messages.logInHotButton,
      linked,
    };
  }
  return {
    status: messages.noHotAccountStatus,
    bar: messages.barNoAccount,
    action: messages.createButton,
    hint: true,
  };
};

function HotAccountActions({ hot, inMenu = false }) {
  const location = useLocation();
  const redirectTo = location.pathname + location.search;
  const loginUrl = hotLoginUrl(redirectTo);
  const buttonClass = inMenu ? 'hot-button' : 'hot-button outline';
  return (
    <div className="account-actions">
      {hot.switchAccount ? (
        <button className={buttonClass} onClick={() => goToHotLogin(redirectTo, true)}>
          <FormattedMessage {...hot.action} />
        </button>
      ) : (
        <a className={buttonClass} href={loginUrl}>
          <FormattedMessage {...hot.action} />
        </a>
      )}
      {hot.hint && (
        <a className={inMenu ? 'hot-button secondary' : 'hot-button link hint'} href={loginUrl}>
          <FormattedMessage {...messages.alreadyHaveOne} />
        </a>
      )}
    </div>
  );
}

// Items in the menu-items slot of <hotosm-auth> look like its own rows
function HotAccountMenuRow({ hot }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <button
        slot="menu-items"
        className={`hot-account-row ${expanded ? 'expanded' : ''}`}
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <img src={hotLogo} alt="" />
        <span className="flex-auto">
          <FormattedMessage {...hot.status} />
        </span>
        {!hot.linked && <span className="hot-dot" />}
        <ChevronDownIcon className={`toggle-icon ${expanded ? 'expanded' : ''}`} />
      </button>
      {expanded && (
        <div slot="menu-items" className="hot-account-expand">
          {hot.email && <p className="account-email">{hot.email}</p>}
          {hot.hint && (
            <p className="account-hint">
              <FormattedMessage {...messages.logInHotDescription} />
            </p>
          )}
          <HotAccountActions hot={hot} inMenu />
        </div>
      )}
    </>
  );
}

// The mobile menu has its own Settings link
const SettingsItem = ({ display }) =>
  display === 'bar' ? null : (
    <Link slot="menu-items" className="hot-menu-item" to="/settings">
      <SettingsIcon />
      <FormattedMessage {...headerMessages.settings} />
    </Link>
  );

// <hotosm-auth> shows the OSM login as an external user and leaves its logout to TM
function OsmAccountMenu({ display }) {
  const dispatch = useDispatch();
  const lang = useHotLanguage();
  const { username, pictureUrl } = useSelector((state) => state.auth.userDetails);
  const { data: linkStatus } = useHankoLinkQuery();
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    const onLogout = () => dispatch(logout());
    element.addEventListener('logout', onLogout);
    return () => element.removeEventListener('logout', onLogout);
  }, [dispatch]);

  const hot = linkStatus && hotAccountState(linkStatus);
  return (
    <hotosm-auth
      ref={ref}
      user-name={username}
      user-avatar={pictureUrl}
      osm-username={username}
      lang={lang}
      display={display}
    >
      {hot && <HotAccountMenuRow hot={hot} />}
      <SettingsItem display={display} />
    </hotosm-auth>
  );
}

// Its OSM routes are TM's (system/authentication/osm), where the OSM account is linked
function HotosmAuth({ display }) {
  const lang = useHotLanguage();
  return (
    <hotosm-auth
      hanko-url={HANKO_URL}
      base-path={String(API_URL).replace(/\/$/, '')}
      auth-path="/system/authentication/osm"
      osm-required
      redirect-after-logout={window.location.origin}
      lang={lang}
      button-variant="filled"
      button-color="danger"
      display={display}
    >
      <SettingsItem display={display} />
    </hotosm-auth>
  );
}

// Whether HotUserMenu takes the place of TM's user menu
export const useHotUserMenu = () => {
  const hankoSession = useIsHankoSession();
  const username = useSelector((state) => state.auth.userDetails.username);
  return IS_HANKO_AUTH && (hankoSession || !!username);
};

export function HotUserMenu({ display }) {
  const hankoSession = useIsHankoSession();
  return hankoSession ? <HotosmAuth display={display} /> : <OsmAccountMenu display={display} />;
}

export function HotAccountBar() {
  const hankoSession = useIsHankoSession();
  const enabled = IS_HANKO_AUTH && !hankoSession;
  const { data: linkStatus } = useHankoLinkQuery(enabled);
  if (!enabled || !linkStatus) return null;

  const hot = hotAccountState(linkStatus);
  return (
    <div className="hot-account-bar flex flex-wrap items-center mb3 br2 bg-white">
      <img src={hotLogo} alt="" />
      <p className="ma0 f6 lh-copy">
        <FormattedMessage {...hot.bar} values={{ email: <strong>{hot.email}</strong> }} />
      </p>
      <HotAccountActions hot={hot} />
    </div>
  );
}
