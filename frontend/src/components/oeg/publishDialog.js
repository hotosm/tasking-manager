import { useEffect, useState } from 'react';
import Popup from 'reactjs-popup';
import { FormattedMessage, useIntl } from 'react-intl';

import messages from './messages';
import { ExternalLink, OEGDetailsFields } from './detailsFields';
import { Button } from '../button';
import { CloseIcon } from '../svgIcons';
import { pushToLocalJSONAPI } from '../../network/genericJSONRequest';
import {
  OEG_LINKS,
  emptyOegDetails,
  getCampaignWikiUrl,
  invalidOegFields,
  missingForFollowed,
  oegPayload,
} from '../../utils/oeg';

export const OEG_ANSWERS = {
  followed: 'FOLLOWED',
  notApplicable: 'NOT_APPLICABLE',
  notYet: null,
};

const RED = '#d73f3f';

export function OEGErrorMessage({ subCode }) {
  const message = messages[`error_${subCode}`] || messages.error_generic;
  return <FormattedMessage {...message} />;
}

function Step({ number, title, children }) {
  return (
    <li className="flex items-start mb2">
      <span
        className="flex-none tc br-100 bg-red white f7 fw6 mr2"
        style={{ width: '1.4rem', height: '1.4rem', lineHeight: '1.4rem' }}
        aria-hidden="true"
      >
        {number}
      </span>
      <span>
        <span className="db f6 fw6">{title}</span>
        <span className="db f7 blue-grey lh-copy">{children}</span>
      </span>
    </li>
  );
}

function Choice({ value, selected, onSelect, title, detail, children }) {
  const isSelected = selected === value;
  return (
    <div
      className={`ba br1 mb2 bg-white ${isSelected ? 'b--red' : 'b--grey-light'}`}
      style={isSelected ? { boxShadow: `inset 3px 0 0 ${RED}` } : undefined}
    >
      <label className="flex items-start pa3 pointer">
        <input
          type="radio"
          name="oeg-answer"
          value={value}
          checked={isSelected}
          onChange={() => onSelect(value)}
          className="flex-none mr3 mt1"
          style={{ accentColor: RED }}
        />
        <span>
          <span className="db f6 fw6">{title}</span>
          <span className="db f7 blue-grey mt1 lh-copy">{detail}</span>
        </span>
      </label>
      {isSelected && children && (
        <div className="pr3 pb3" style={{ paddingLeft: '2.6rem' }}>
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Asks a project manager whether the Organised Editing Guidelines were followed,
 * before a project goes live (isFirstPublish) or when saving a live project that
 * was never answered. Saves to projects/{id}/oeg/, then hands the choice back:
 * onAnswered('followed' | 'notApplicable' | 'notYet', oeg).
 */
export function OEGPublishDialog({
  open,
  projectInfo,
  isFirstPublish,
  token,
  onAnswered,
  onClose,
}) {
  const intl = useIntl();
  const [choice, setChoice] = useState(null);
  const [details, setDetails] = useState(emptyOegDetails(projectInfo.oeg));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setChoice(null);
      setDetails(emptyOegDetails(projectInfo.oeg));
      setError(null);
    }
  }, [open, projectInfo.oeg]);

  const campaignWikiUrl = getCampaignWikiUrl(projectInfo);
  const invalid = invalidOegFields(details);
  const missing = missingForFollowed(details, campaignWikiUrl);
  const canSubmit =
    choice !== null && invalid.length === 0 && (choice !== 'followed' || missing.length === 0);

  const primaryLabel = {
    followed: isFirstPublish ? messages.actionPublish : messages.actionSave,
    notApplicable: isFirstPublish ? messages.actionPublish : messages.actionSave,
    notYet: isFirstPublish ? messages.actionKeepDraft : messages.actionRemindLater,
  }[choice || 'followed'];

  // What to send for each answer. "Not applicable" keeps the links already stored
  // (a PUT replaces them); "not yet" only saves links if some were typed.
  const payloadFor = (answer) => {
    if (answer === 'followed') return oegPayload(details, OEG_ANSWERS.followed);
    if (answer === 'notApplicable')
      return oegPayload(emptyOegDetails(projectInfo.oeg), OEG_ANSWERS.notApplicable);
    const typed = details.wikiUrl || details.communityNoticeUrl || details.communityNotifiedOn;
    return typed ? oegPayload(details) : null;
  };

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = payloadFor(choice);
      const oeg = payload
        ? await pushToLocalJSONAPI(
            `projects/${projectInfo.projectId}/oeg/`,
            JSON.stringify(payload),
            token,
            'PUT',
          )
        : projectInfo.oeg;
      setSaving(false);
      onAnswered(choice, oeg);
    } catch (e) {
      setSaving(false);
      setError(e.message);
    }
  };

  const guidelinesLink = (
    <ExternalLink href={OEG_LINKS.guidelines}>
      <FormattedMessage {...messages.guidelines} />
    </ExternalLink>
  );

  return (
    <Popup
      modal
      open={open}
      onClose={onClose}
      closeOnDocumentClick={false}
      className="oeg-popup"
      contentStyle={{ maxHeight: '92vh', overflowY: 'auto', padding: 0, borderRadius: '4px' }}
    >
      <div className="blue-dark" role="dialog" aria-modal="true" aria-labelledby="oeg-dialog-title">
        <div className="flex items-start justify-between ph4 pt4 pb2">
          <h3 id="oeg-dialog-title" className="barlow-condensed f3 fw6 ma0">
            <FormattedMessage
              {...(isFirstPublish ? messages.dialogTitle : messages.dialogTitleLive)}
            />
          </h3>
          <button
            type="button"
            className="flex-none bg-transparent bn pointer blue-grey pa1 ml3"
            onClick={onClose}
            aria-label={intl.formatMessage(messages.close)}
          >
            <CloseIcon style={{ width: '14px', height: '14px' }} />
          </button>
        </div>

        <div className="ph4">
          <p className="f6 lh-copy mt0 mb3">
            <FormattedMessage
              {...(isFirstPublish ? messages.dialogIntro : messages.dialogIntroLive)}
              values={{ guidelines: guidelinesLink }}
            />
          </p>
          <ol className="list pl0 mt0 mb3">
            <Step number={1} title={<FormattedMessage {...messages.stepWikiTitle} />}>
              <FormattedMessage
                {...messages.stepWikiDetail}
                values={{
                  examples: (
                    <ExternalLink href={OEG_LINKS.activities}>
                      <FormattedMessage {...messages.stepWikiExamples} />
                    </ExternalLink>
                  ),
                }}
              />
            </Step>
            <Step number={2} title={<FormattedMessage {...messages.stepNoticeTitle} />}>
              <FormattedMessage {...messages.stepNoticeDetail} />
            </Step>
          </ol>

          <p className="f6 fw6 mt0 mb2" id="oeg-question">
            <FormattedMessage {...messages.question} />
          </p>
          <div role="radiogroup" aria-labelledby="oeg-question">
            <Choice
              value="followed"
              selected={choice}
              onSelect={setChoice}
              title={<FormattedMessage {...messages.choiceFollowedTitle} />}
              detail={<FormattedMessage {...messages.choiceFollowedDetail} />}
            >
              <OEGDetailsFields
                details={details}
                onChange={setDetails}
                campaignWikiUrl={campaignWikiUrl}
                idPrefix="oeg-dialog"
              />
            </Choice>
            <Choice
              value="notYet"
              selected={choice}
              onSelect={setChoice}
              title={<FormattedMessage {...messages.choiceNotYetTitle} />}
              detail={
                <FormattedMessage
                  {...(isFirstPublish
                    ? messages.choiceNotYetDetail
                    : messages.choiceNotYetDetailLive)}
                />
              }
            />
            <Choice
              value="notApplicable"
              selected={choice}
              onSelect={setChoice}
              title={<FormattedMessage {...messages.choiceNotApplicableTitle} />}
              detail={<FormattedMessage {...messages.choiceNotApplicableDetail} />}
            />
          </div>

          {error && (
            <p className="mt2 mb0 pa2 br1 bg-red white f7" role="alert">
              <OEGErrorMessage subCode={error} />
            </p>
          )}
        </div>

        <div className="flex justify-end items-center ph4 pv3 mt3 bt b--grey-light">
          <Button className="bg-white blue-dark mr2" onClick={onClose} disabled={saving}>
            <FormattedMessage {...messages.cancel} />
          </Button>
          <Button
            className="bg-red white"
            onClick={submit}
            disabled={!canSubmit || saving}
            loading={saving}
          >
            <FormattedMessage {...primaryLabel} />
          </Button>
        </div>
      </div>
    </Popup>
  );
}
