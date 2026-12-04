import { Link } from 'react-router-dom';
import { FormattedDate, FormattedMessage } from 'react-intl';
import ReactPlaceholder from 'react-placeholder';

import messages from './messages';
import { Button } from '../button';
import { shortWikiLabel } from '../../utils/oeg';

/**
 * Table of published projects whose managers never answered the Organised Editing
 * Guidelines check. `data` is the response of projects/queries/oeg-missing/.
 */
export function OEGMissingList({ data, loading, error, onPageChange }) {
  const projects = data?.projects || [];
  const pagination = data?.pagination;

  return (
    <div className="pv4 blue-dark">
      <h3 className="f2 ttu fw7 barlow-condensed ma0">
        <FormattedMessage {...messages.missingTitle} />
      </h3>
      <p className="lh-copy measure-wide">
        <FormattedMessage {...messages.missingIntro} />
      </p>
      {error && (
        <p className="red" role="alert">
          <FormattedMessage {...messages.missingError} />
        </p>
      )}
      <ReactPlaceholder showLoadingAnimation rows={8} ready={!loading}>
        {!error && projects.length === 0 && (
          <p>
            <FormattedMessage {...messages.missingNone} />
          </p>
        )}
        {projects.length > 0 && (
          <>
            <p className="f6 blue-grey">
              <FormattedMessage
                {...messages.missingTotal}
                values={{ total: pagination?.total || projects.length }}
              />
            </p>
            <div className="overflow-x-auto">
              <table className="w-100 collapse f6" data-testid="oeg-missing-table">
                <thead>
                  <tr className="tl bb b--grey-light">
                    <th className="pv2 pr3">
                      <FormattedMessage {...messages.missingColumnProject} />
                    </th>
                    <th className="pv2 pr3">
                      <FormattedMessage {...messages.missingColumnOrganisation} />
                    </th>
                    <th className="pv2 pr3">
                      <FormattedMessage {...messages.missingColumnAuthor} />
                    </th>
                    <th className="pv2 pr3">
                      <FormattedMessage {...messages.missingColumnUpdated} />
                    </th>
                    <th className="pv2">
                      <FormattedMessage {...messages.missingColumnWiki} />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project.projectId} className="bb b--grey-light">
                      <td className="pv2 pr3">
                        <Link
                          className="link blue-dark fw6"
                          to={`/manage/projects/${project.projectId}`}
                        >
                          #{project.projectId} {project.name}
                        </Link>
                      </td>
                      <td className="pv2 pr3">{project.organisationName}</td>
                      <td className="pv2 pr3">
                        {project.author && (
                          <Link className="link blue-dark" to={`/users/${project.author}`}>
                            {project.author}
                          </Link>
                        )}
                      </td>
                      <td className="pv2 pr3">
                        {project.lastUpdated && (
                          <FormattedDate
                            value={project.lastUpdated}
                            year="numeric"
                            month="short"
                            day="2-digit"
                          />
                        )}
                      </td>
                      <td className="pv2">
                        {project.wikiUrl && (
                          <a
                            className="link blue-dark underline"
                            href={project.wikiUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {shortWikiLabel(project.wikiUrl)}
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination && pagination.pages > 1 && (
              <div className="mt3">
                <Button
                  className="bg-white blue-dark ba b--grey-light mr2"
                  disabled={!pagination.hasPrev}
                  onClick={() => onPageChange(pagination.prevNum)}
                >
                  <FormattedMessage {...messages.previousPage} />
                </Button>
                <span className="f6 mr2">
                  {pagination.page} / {pagination.pages}
                </span>
                <Button
                  className="bg-white blue-dark ba b--grey-light"
                  disabled={!pagination.hasNext}
                  onClick={() => onPageChange(pagination.nextNum)}
                >
                  <FormattedMessage {...messages.nextPage} />
                </Button>
              </div>
            )}
          </>
        )}
      </ReactPlaceholder>
    </div>
  );
}
