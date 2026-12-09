import Popup from 'reactjs-popup';
import { FormattedMessage } from 'react-intl';

import messages from './messages';
import headerMessages from '../header/messages';
import { useAuthStatusQuery } from '../../api/hotAccount';
import { goToHotLogin, lastLogin, rememberLogin } from '../../utils/login';
import { Button } from '../button';
import { CloseIcon } from '../svgIcons';
import hotLogo from '../../assets/img/hot-logo-square.svg';
import osmLogo from '../../assets/img/osm_logo.png';

const LoginOption = ({ logo, title, description, lastUsed, onClick }) => (
  <button
    className={`w-100 flex items-center tl pa2 pa3-ns mb2 br2 ba bg-white pointer bg-animate hover-bg-near-white ${
      lastUsed ? 'b--red' : 'b--grey-light'
    }`}
    onClick={onClick}
  >
    <img src={logo} alt="" className="h2 w2 mr2 mr3-ns" />
    <span className="flex-auto">
      <span className="db f5 fw6 blue-dark">
        <FormattedMessage {...title} />
      </span>
      <span className="db f6 blue-grey mt1">{description}</span>
    </span>
    {lastUsed && (
      <span className="f7 white bg-red br-pill ph2 pv1 ml2 nowrap">
        <FormattedMessage {...messages.lastUsed} />
      </span>
    )}
  </button>
);

function LoginChoiceContent({ close, redirectTo, osmLogin }) {
  const last = lastLogin();
  // A HOT account open on this browser that TM can't use yet (it would have logged in with it)
  const hotEmail = useAuthStatusQuery().data?.hanko_user?.email;

  const options = [
    {
      method: 'osm',
      logo: osmLogo,
      title: messages.osmLabel,
      description: <FormattedMessage {...messages.logInOsmDescription} />,
      logIn: () => osmLogin(redirectTo),
    },
    {
      method: 'hot',
      logo: hotLogo,
      title: messages.hotLabel,
      description: hotEmail ? (
        <FormattedMessage {...messages.loggedInAs} values={{ email: hotEmail }} />
      ) : (
        <FormattedMessage {...messages.logInHotDescription} />
      ),
      logIn: () => goToHotLogin(redirectTo),
    },
  ];
  if (last === 'hot') options.reverse();

  const footerLink = (text) => (
    <button
      className="bg-transparent bn pa0 red fw6 pointer underline-hover"
      onClick={() => {
        rememberLogin('hot');
        void goToHotLogin(redirectTo, !!hotEmail);
      }}
    >
      <FormattedMessage {...text} />
    </button>
  );

  return (
    <div className="tl pa3 pa4-ns bg-white blue-dark">
      <div className="flex items-start justify-between">
        <h1 className="barlow-condensed f3 f2-ns fw6 ma0">
          <FormattedMessage {...messages.logInTitle} />
        </h1>
        <button
          className="bg-transparent bn pa0 blue-light pointer ml3 pt2"
          aria-label="Close popup"
          onClick={close}
        >
          <CloseIcon style={{ height: '18px', width: '18px' }} />
        </button>
      </div>
      <p className="f6 blue-grey mt2 mb4">
        <FormattedMessage {...messages.logInSubtitle} />
      </p>
      {options.map(({ method, logIn, ...option }) => (
        <LoginOption
          key={method}
          {...option}
          lastUsed={method === last}
          onClick={() => {
            rememberLogin(method);
            logIn();
          }}
        />
      ))}
      <p className="f6 blue-grey mt3 pt3 pb2 mb0 bt b--grey-light tc">
        {hotEmail ? (
          <FormattedMessage
            {...messages.notYou}
            values={{ link: footerLink(messages.useAnotherAccount) }}
          />
        ) : (
          <FormattedMessage
            {...messages.noHotAccount}
            values={{ link: footerLink(messages.createHotAccount) }}
          />
        )}
      </p>
    </div>
  );
}

export function LoginChoice({ className, redirectTo, osmLogin }) {
  return (
    <Popup
      trigger={
        <span>
          <Button className={className}>
            <FormattedMessage {...headerMessages.logIn} />
          </Button>
        </span>
      }
      modal
      closeOnDocumentClick
      className="hot-account-popup"
      contentStyle={{ maxWidth: '28rem' }}
    >
      {(close) => <LoginChoiceContent close={close} redirectTo={redirectTo} osmLogin={osmLogin} />}
    </Popup>
  );
}
