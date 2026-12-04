import { useContext, useState } from 'react';
import { FormattedDate, FormattedMessage } from 'react-intl';

import messages from './messages';
import { ExternalLink, OEGDetailsFields } from './detailsFields';
import { StateContext, styleClasses } from '../../views/projectEdit';
import { Button } from '../button';
import {
  OEG_LINKS,
  buildWikiPageDraft,
  emptyOegDetails,
  getCampaignWikiUrl,
  suggestedWikiPageName,
  wikiPageEditUrl,
} from '../../utils/oeg';

function CheckStatus({ projectInfo }) {
  const oeg = projectInfo.oeg;
  let message;
  if (projectInfo.sandbox) {
    message = <FormattedMessage {...messages.sandboxExempt} />;
  } else if (!oeg?.declaration) {
    message = <FormattedMessage {...messages.statusUnanswered} />;
  } else {
    const date = oeg.declaredAt ? (
      <FormattedDate value={oeg.declaredAt} year="numeric" month="short" day="2-digit" />
    ) : (
      '-'
    );
    message = (
      <FormattedMessage
        {...(oeg.declaration === 'FOLLOWED'
          ? messages.statusFollowed
          : messages.statusNotApplicable)}
        values={{ date }}
      />
    );
  }
  return <p className="f6 lh-copy pa3 br1 bg-tan mt0 mb4">{message}</p>;
}

function WikiPageDraft({ projectInfo }) {
  const [copied, setCopied] = useState(false);
  const draft = buildWikiPageDraft(projectInfo);
  const pageName = suggestedWikiPageName(projectInfo);
  const copy = () =>
    navigator.clipboard
      ?.writeText(draft)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));

  return (
    <div className="mt4 pt4 bt b--grey-light">
      <h4 className="f6 fw6 mt0 mb1">
        <FormattedMessage {...messages.wikiDraftTitle} />
      </h4>
      <p className="f7 blue-grey lh-copy mt0 mb2">
        <FormattedMessage {...messages.wikiDraftHelp} />
      </p>
      <p className="f7 lh-copy mt0 mb3">
        <FormattedMessage
          {...messages.wikiDraftSuggestedPage}
          values={{ page: <code>Organised_Editing/Activities/{pageName}</code> }}
        />
      </p>
      <div className="flex items-center">
        <Button className="bg-blue-dark white mr3" onClick={copy}>
          <FormattedMessage {...messages.copyWikiDraft} />
        </Button>
        <ExternalLink href={wikiPageEditUrl(pageName)} className="f6 red link underline mr3">
          <FormattedMessage {...messages.openWikiEditor} />
        </ExternalLink>
        {copied && (
          <span className="f6 blue-grey" role="status">
            <FormattedMessage {...messages.wikiDraftCopied} />
          </span>
        )}
      </div>
      <details className="mt3">
        <summary className="pointer f7 blue-grey">
          <FormattedMessage {...messages.showWikiDraft} />
        </summary>
        <textarea
          className="w-100 pa2 mt2 ba b--grey-light br1 code f7"
          rows={14}
          readOnly
          value={draft}
          aria-label="wikitext"
        />
      </details>
    </div>
  );
}

export function OEGForm() {
  const { projectInfo, setProjectInfo } = useContext(StateContext);

  const onChange = (newDetails) =>
    setProjectInfo({ ...projectInfo, oeg: { ...(projectInfo.oeg || {}), ...newDetails } });

  return (
    <div className="w-100">
      <div className={styleClasses.divClass}>
        <h3 className={styleClasses.labelClass}>
          <FormattedMessage {...messages.editTitle} />
        </h3>
        <p className="f6 lh-copy mt0 mb3">
          <FormattedMessage
            {...messages.editIntro}
            values={{
              guidelines: (
                <ExternalLink href={OEG_LINKS.guidelines}>
                  <FormattedMessage {...messages.guidelines} />
                </ExternalLink>
              ),
            }}
          />
        </p>
        <CheckStatus projectInfo={projectInfo} />
        <div style={{ maxWidth: '36rem' }}>
          <OEGDetailsFields
            details={emptyOegDetails(projectInfo.oeg)}
            onChange={onChange}
            campaignWikiUrl={getCampaignWikiUrl(projectInfo)}
            idPrefix="oeg-edit"
          />
          <WikiPageDraft projectInfo={projectInfo} />
        </div>
      </div>
    </div>
  );
}
