import { FormattedMessage } from 'react-intl';

import messages from './messages';
import {
  OEG_LINKS,
  daysSince,
  invalidOegFields,
  isNoticeTooRecent,
  shortWikiLabel,
} from '../../utils/oeg';

const labelClass = 'db f6 fw6 mb1';
const inputClass = 'w-100 pa2 f6 ba b--grey-light br1 bg-white blue-dark';
const hintClass = 'db f7 blue-grey mt1 lh-copy';
const errorClass = 'db f7 red mt1 lh-copy';

export const ExternalLink = ({ href, children, className = 'red link underline' }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
    {children}
  </a>
);

/**
 * Inputs for a project's OEG details: wiki page, community notice link and date,
 * emergency flag. Controlled: `details` in, `onChange(newDetails)` out.
 */
export function OEGDetailsFields({ details, onChange, campaignWikiUrl, idPrefix = 'oeg' }) {
  const invalid = invalidOegFields(details);
  const today = new Date().toISOString().slice(0, 10);
  const id = (field) => `${idPrefix}-${field}`;
  const update = (field) => (event) =>
    onChange({
      ...details,
      [field]: event.target.type === 'checkbox' ? event.target.checked : event.target.value,
    });

  return (
    <div className="oeg-details-fields">
      <div className="mb3">
        <label className={labelClass} htmlFor={id('wikiUrl')}>
          <FormattedMessage {...messages.wikiUrlLabel} />
        </label>
        <input
          id={id('wikiUrl')}
          className={inputClass}
          type="url"
          placeholder="https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities/…"
          value={details.wikiUrl}
          onChange={update('wikiUrl')}
          aria-invalid={invalid.includes('wikiUrl')}
        />
        {invalid.includes('wikiUrl') ? (
          <span className={errorClass} role="alert">
            <FormattedMessage {...messages.invalidWikiUrl} />
          </span>
        ) : campaignWikiUrl && !details.wikiUrl ? (
          <span className={hintClass}>
            <FormattedMessage
              {...messages.wikiUrlFromCampaign}
              values={{
                url: (
                  <ExternalLink href={campaignWikiUrl}>
                    {shortWikiLabel(campaignWikiUrl)}
                  </ExternalLink>
                ),
              }}
            />
          </span>
        ) : (
          <span className={hintClass}>
            <FormattedMessage {...messages.wikiUrlHint} />
          </span>
        )}
      </div>

      <div className="mb3">
        <label className={labelClass} htmlFor={id('communityNoticeUrl')}>
          <FormattedMessage {...messages.communityNoticeUrlLabel} />
        </label>
        <input
          id={id('communityNoticeUrl')}
          className={inputClass}
          type="url"
          placeholder="https://community.openstreetmap.org/t/…"
          value={details.communityNoticeUrl}
          onChange={update('communityNoticeUrl')}
          aria-invalid={invalid.includes('communityNoticeUrl')}
        />
        {invalid.includes('communityNoticeUrl') ? (
          <span className={errorClass} role="alert">
            <FormattedMessage {...messages.invalidCommunityNoticeUrl} />
          </span>
        ) : (
          <span className={hintClass}>
            <FormattedMessage
              {...messages.communityNoticeUrlHint}
              values={{
                findCommunity: (
                  <ExternalLink href={OEG_LINKS.communityIndex}>
                    <FormattedMessage {...messages.findCommunity} />
                  </ExternalLink>
                ),
              }}
            />
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-end">
        <div className="mr4 mb2">
          <label className={labelClass} htmlFor={id('communityNotifiedOn')}>
            <FormattedMessage {...messages.communityNotifiedOnLabel} />
          </label>
          <input
            id={id('communityNotifiedOn')}
            className="pa2 f6 ba b--grey-light br1 bg-white blue-dark"
            type="date"
            max={today}
            value={details.communityNotifiedOn}
            onChange={update('communityNotifiedOn')}
          />
        </div>
        <label className="flex items-start mb2 pointer" htmlFor={id('isEmergency')}>
          <input
            id={id('isEmergency')}
            type="checkbox"
            className="mr2 mt1"
            style={{ accentColor: '#d73f3f' }}
            checked={details.isEmergency}
            onChange={update('isEmergency')}
          />
          <span>
            <span className="db f6 fw6">
              <FormattedMessage {...messages.isEmergencyLabel} />
            </span>
            <span className="db f7 blue-grey">
              <FormattedMessage {...messages.isEmergencyHint} />
            </span>
          </span>
        </label>
      </div>

      {isNoticeTooRecent(details) && (
        <p className="mt2 mb0 pa2 br1 bg-tan f7 lh-copy" role="status">
          <FormattedMessage
            {...messages.noticeTooRecent}
            values={{ days: daysSince(details.communityNotifiedOn) }}
          />
        </p>
      )}
    </div>
  );
}
