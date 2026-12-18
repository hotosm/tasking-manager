import { FormattedDate, FormattedMessage } from 'react-intl';

import messages from './messages';
import { shortWikiLabel } from '../../utils/oeg';

const ExternalLink = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="fw6 link blue-dark underline">
    {children}
  </a>
);

/**
 * "Organised editing" section of the project page: the activity's OSM wiki page and
 * the post that told the local community, readable without logging in. This is
 * where a changeset's `host` link leads reviewers. Rendered only when there is
 * something to show, with the same heading and text styles as the other sections.
 */
export function OEGProjectSection({ project, headingClassName }) {
  if (!project || project.sandbox) return null;
  const oeg = project.oeg || {};
  const wikiUrl = project.oegWikiUrl;
  const noticeUrl = oeg.communityNoticeUrl;
  if (!wikiUrl && !noticeUrl) return null;

  const noticeLink = noticeUrl && <ExternalLink href={noticeUrl}>{noticeUrl}</ExternalLink>;

  return (
    <>
      <a href="#organisedEditing" style={{ visibility: 'hidden' }} name="organisedEditing">
        <FormattedMessage {...messages.projectPageTitle} />
      </a>
      <h3 className={headingClassName}>
        <FormattedMessage {...messages.projectPageTitle} />
      </h3>
      <div className="db mb3 ph4 blue-dark-abbey" data-testid="oeg-project-section">
        {wikiUrl && (
          <p className="ma0 mb2">
            <FormattedMessage
              {...messages.projectPageWiki}
              values={{
                link: <ExternalLink href={wikiUrl}>{shortWikiLabel(wikiUrl)}</ExternalLink>,
              }}
            />
          </p>
        )}
        {noticeUrl && (
          <p className="ma0 mb2">
            {oeg.communityNotifiedOn ? (
              <FormattedMessage
                {...messages.projectPageNotice}
                values={{
                  link: noticeLink,
                  date: (
                    <FormattedDate
                      value={`${oeg.communityNotifiedOn}T00:00:00`}
                      year="numeric"
                      month="long"
                      day="numeric"
                    />
                  ),
                }}
              />
            ) : (
              <FormattedMessage
                {...messages.projectPageNoticeNoDate}
                values={{ link: noticeLink }}
              />
            )}
          </p>
        )}
        {oeg.isEmergency && (
          <p className="ma0 mb2">
            <FormattedMessage {...messages.projectPageEmergency} />
          </p>
        )}
      </div>
    </>
  );
}
