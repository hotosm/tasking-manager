import { useState } from 'react';
import { useSelector } from 'react-redux';

import { hotAccountUrl, isHankoSession } from '../../utils/login';

export const useIsHankoSession = () => useSelector((state) => isHankoSession(state.auth.token));

// Languages of login.hotosm.org and Portal
const HOT_LANGUAGES = ['en', 'es', 'fr', 'pt'];

export const useHotLanguage = () => {
  const locale = useSelector((state) => state.preferences.locale);
  const lang = (locale || 'en').split('-')[0];
  return HOT_LANGUAGES.includes(lang) ? lang : 'en';
};

export const HotAccountLink = ({ className, children }) => (
  <a className={className} href={hotAccountUrl()} target="_blank" rel="noreferrer">
    {children}
  </a>
);

export const Avatar = ({ name, picture }) => {
  const [broken, setBroken] = useState(false);
  return (
    <span className="hot-avatar">
      {picture && !broken ? (
        <img src={picture} alt="" onError={() => setBroken(true)} />
      ) : (
        (name || '?')[0].toUpperCase()
      )}
    </span>
  );
};
