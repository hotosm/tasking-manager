import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { FormattedMessage } from 'react-intl';
import { Form, Field } from 'react-final-form';
import ReactPlaceholder from 'react-placeholder';

import { nCardPlaceholders } from './campaignsPlaceholder';
import messages from './messages';
import { Management } from './management';
import { Button } from '../button';
import { HashtagIcon } from '../svgIcons';
import { TextField } from '../formInputs';
import { isOsmWikiUrl } from '../../utils/oeg';

export function CampaignsManagement({ campaigns, userDetails, isCampaignsFetched }) {
  const [query, setQuery] = useState('');

  const onSearchInputChange = (e) => setQuery(e.target.value);

  const filteredCampaigns = campaigns?.filter((campaign) =>
    campaign.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Management
      title={
        <FormattedMessage
          {...messages.manage}
          values={{ entity: <FormattedMessage {...messages.campaigns} /> }}
        />
      }
      showAddButton={userDetails.role === 'ADMIN'}
      managementView
    >
      <ReactPlaceholder
        showLoadingAnimation={true}
        customPlaceholder={nCardPlaceholders(4)}
        delay={10}
        ready={isCampaignsFetched}
      >
        <div className="w-20-l w-25-m">
          <TextField
            value={query}
            placeholderMsg={messages.searchCampaigns}
            onChange={onSearchInputChange}
            onCloseIconClick={() => setQuery('')}
          />
        </div>
        {filteredCampaigns?.length ? (
          filteredCampaigns.map((campaign, n) => <CampaignCard campaign={campaign} key={n} />)
        ) : (
          <div>
            <FormattedMessage {...messages.noCampaigns} />
          </div>
        )}
      </ReactPlaceholder>
    </Management>
  );
}

CampaignsManagement.propTypes = {
  campaigns: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number,
      name: PropTypes.string,
    }),
  ),
  userDetails: PropTypes.shape({
    role: PropTypes.string,
  }),
  isCampaignsFetched: PropTypes.bool,
};

export function CampaignCard({ campaign }) {
  return (
    <Link to={`${campaign.id}/`} className="w-50-ns w-100 fl pr3">
      <div className="cf bg-white blue-dark br1 mv2 pv4 ph3 ba br1 b--grey-light shadow-hover">
        <div className="dib v-mid pr3">
          <div className="z-1 fl br-100 tc h2 w2 bg-blue-light white">
            <span className="relative w-50 dib">
              <HashtagIcon style={{ paddingTop: '0.4175rem' }} />
            </span>
          </div>
        </div>
        <h3 className="f3 mv0 dib v-mid">{campaign.name}</h3>
      </div>
    </Link>
  );
}

CampaignCard.propTypes = {
  campaign: PropTypes.shape({
    id: PropTypes.number,
    name: PropTypes.string,
  }),
};

export function CampaignInformation(props) {
  const labelClasses = 'db pt3 pb2';
  const fieldClasses = 'blue-grey w-100 pv3 ph2 input-reset ba b--grey-light bg-transparent';

  return (
    <>
      <div className="cf">
        <label className={labelClasses} htmlFor="name">
          <FormattedMessage {...messages.name} />
        </label>
        <Field
          id="name"
          name="name"
          component="input"
          type="text"
          className={fieldClasses}
          required
        />
      </div>
      <div className="cf">
        <label className={labelClasses} htmlFor="url">
          <FormattedMessage {...messages.campaignWikiUrl} />
        </label>
        {/* keep '' (instead of undefined) so clearing the link is saved too */}
        <Field name="url" validate={validateCampaignWikiUrl} parse={(value) => value}>
          {({ input, meta }) => (
            <>
              <input
                {...input}
                id="url"
                type="url"
                className={fieldClasses}
                placeholder="https://wiki.openstreetmap.org/wiki/Organised_Editing/Activities/..."
              />
              {meta.error && meta.touched && (
                <span className="db f6 red pt1" role="alert">
                  <FormattedMessage {...messages.campaignWikiUrlInvalid} />
                </span>
              )}
              {!meta.error && input.value && !isOsmWikiUrl(input.value) && (
                <span className="db f6 blue-dark pt1" role="status">
                  <FormattedMessage {...messages.campaignWikiUrlLegacy} />
                </span>
              )}
            </>
          )}
        </Field>
        <span className="db f6 blue-grey pt2 lh-copy">
          <FormattedMessage {...messages.campaignWikiUrlHelp} />
        </span>
      </div>
    </>
  );
}

// Empty is allowed; a new value must be an OSM wiki page, because every project in the
// campaign shows it as its activity documentation. A link the campaign already had
// (saved before this field was a wiki page) is left alone so the campaign can still be
// saved; projects ignore it because it isn't a wiki page.
export const validateCampaignWikiUrl = (value, allValues, meta) =>
  !value || isOsmWikiUrl(value) || value === meta?.initial ? undefined : 'invalidWikiUrl';

CampaignInformation.propTypes = {};

export function CampaignForm({ campaign, updateCampaignAsync, disabled, disableErrorAlert }) {
  return (
    <Form
      key={campaign.id || 'new'}
      onSubmit={(values) => updateCampaignAsync.execute(values)}
      initialValues={campaign}
      render={({
        handleSubmit,
        dirty,
        submitSucceeded,
        dirtySinceLastSubmit,
        form,
        submitting,
      }) => {
        const dirtyForm = submitSucceeded ? dirtySinceLastSubmit && dirty : dirty;
        if (dirtySinceLastSubmit) {
          disableErrorAlert();
        }
        return (
          <div className="blue-grey mb3">
            <div className={`bg-white b--grey-light pa4 ${dirtyForm ? 'bt bl br' : 'ba'}`}>
              <h3 className="f3 fw6 dib blue-dark mv0">
                <FormattedMessage {...messages.campaignInfo} />
              </h3>
              <form id="campaign-form" onSubmit={handleSubmit}>
                <fieldset className="bn pa0" disabled={submitting || disabled}>
                  <CampaignInformation />
                </fieldset>
              </form>
            </div>
            {dirtyForm && (
              <div className="cf pt0 h3">
                <div className="w-70-l w-50 fl tr dib bg-grey-light">
                  <Button className="blue-dark bg-grey-light h3" onClick={() => form.restart()}>
                    <FormattedMessage {...messages.cancel} />
                  </Button>
                </div>
                <div className="w-30-l w-50 h-100 fr dib">
                  <Button
                    onClick={() => handleSubmit()}
                    className="w-100 h-100 bg-red white"
                    disabledClassName="bg-red o-50 white w-100 h-100"
                    loading={updateCampaignAsync.status === 'pending'}
                    disabled={updateCampaignAsync.status === 'pending'}
                  >
                    <FormattedMessage {...messages.save} />
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      }}
    ></Form>
  );
}

CampaignForm.propTypes = {
  campaign: PropTypes.shape({
    id: PropTypes.number,
    name: PropTypes.string,
  }),
  updateCampaignAsync: PropTypes.object,
  disabled: PropTypes.bool,
  disableErrorAlert: PropTypes.func,
};
