import { createContext, useState, useLayoutEffect } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import ReactPlaceholder from 'react-placeholder';
import { FormattedMessage } from 'react-intl';

import messages from './messages';
import projectEditMessages from '../components/projectEdit/messages';
import { DescriptionForm } from '../components/projectEdit/descriptionForm';
import { InstructionsForm } from '../components/projectEdit/instructionsForm';
import { MetadataForm } from '../components/projectEdit/metadataForm';
import { PriorityAreasForm } from '../components/projectEdit/priorityAreasForm';
import { ImageryForm } from '../components/projectEdit/imageryForm';
import { PermissionsForm } from '../components/projectEdit/permissionsForm';
import { SettingsForm } from '../components/projectEdit/settingsForm';
import { ActionsForm } from '../components/projectEdit/actionsForm';
import { CustomEditorForm } from '../components/projectEdit/customEditorForm';
import { PartnersForm } from '../components/projectEdit/partnersForm';
import { OEGForm } from '../components/oeg/projectEditForm';
import { OEGPublishDialog, OEGErrorMessage } from '../components/oeg/publishDialog';
import oegMessages from '../components/oeg/messages';
import { emptyOegDetails, needsOegAnswer, oegPayload } from '../utils/oeg';

import { Button } from '../components/button';
import { Dropdown } from '../components/dropdown';
import { Alert } from '../components/alert';
import { fetchLocalJSONAPI, pushToLocalJSONAPI } from '../network/genericJSONRequest';
import { useSetTitleTag } from '../hooks/UseMetaTags';
import { useFetch } from '../hooks/UseFetch';
import { useAsync } from '../hooks/UseAsync';
import { useEditProjectAllowed } from '../hooks/UsePermissions';

export const StateContext = createContext();

export const styleClasses = {
  divClass: 'w-70-l w-100 pb4 mb3',
  labelClass: 'f4 fw6 db mb3',
  pClass: 'db mb3 f5',
  inputClass: 'w-80 pa2 db mb2 ba b--grey-light',
  numRows: '4',
  buttonClass: 'bg-blue-dark dib white',
  modalTitleClass: 'f3 pb3 mv0 bb',
  drawButtonClass: 'bg-blue-dark white mr2',
  redButtonClass: 'bg-red white',
  whiteButtonClass: 'bg-white blue-dark mr2',
  modalClass: 'pa4',
  actionClass: 'bg-blue-dark white dib mr2 mt2 pointer',
};

export const handleCheckButton = (event, arrayElement) => {
  if (event.target.checked === true) {
    arrayElement.push(event.target.value);
  } else {
    arrayElement = arrayElement.filter((t) => t !== event.target.value);
  }

  return arrayElement;
};

const doesMappingTeamNotExist = (teams, mappingPermission) =>
  ['TEAMS', 'TEAMS_LEVEL'].includes(mappingPermission) &&
  teams.filter((team) => team.role === 'MAPPER').length === 0;

const doesValidationTeamNotExist = (teams, validationPermission) =>
  ['TEAMS', 'TEAMS_LEVEL'].includes(validationPermission) &&
  teams.filter((team) => team.role === 'VALIDATOR').length === 0;

const doesSameTeamAndRoleExists = (teams) => {
  const visited = {};
  return teams?.some((team) => {
    if (visited[team.teamId] === team.role) return true;
    visited[team.teamId] = team.role;
    return false;
  });
};

export function ProjectEdit() {
  const { id } = useParams();
  useSetTitleTag(`Edit project #${id}`);
  const [errorLanguages, loadingLanguages, languages] = useFetch('system/languages/');
  const mandatoryFields = ['name', 'shortDescription', 'description', 'instructions'];
  const token = useSelector((state) => state.auth.token);
  const userDetails = useSelector((state) => state.auth.userDetails);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [option, setOption] = useState('description');
  // Organised Editing Guidelines: status as last saved, OEG details as last saved
  const [initialStatus, setInitialStatus] = useState(null);
  const [savedOeg, setSavedOeg] = useState(null);
  const [savedCampaigns, setSavedCampaigns] = useState(null);
  const [oegDialogOpen, setOegDialogOpen] = useState(false);
  const [projectInfo, setProjectInfo] = useState({
    mappingTypes: [],
    customMappingTypes: [],
    mappingEditors: [],
    validationEditors: [],
    organisation: '',
    teams: [],
    projectInfoLocales: [
      {
        locale: '',
        name: '',
        shortDescription: '',
        description: '',
        instructions: '',
        perTaskInstructions: '',
      },
    ],
    rapidPowerUser: false,
  });
  const [userCanEditProject] = useEditProjectAllowed(projectInfo);
  const supportedLanguages =
    !errorLanguages && !loadingLanguages ? languages.supportedLanguages : [];

  useLayoutEffect(() => {
    setSuccess(false);
    setError(null);
  }, [projectInfo, option]);

  useLayoutEffect(() => {
    async function fetchData() {
      try {
        const res = await fetchLocalJSONAPI(`projects/${id}/`, token, 'GET');
        setProjectInfo(res);
        setInitialStatus(res.status);
        setSavedOeg(serializeOeg(res.oeg));
        setSavedCampaigns(campaignIds(res.campaigns));
      } catch (e) {}
    }
    fetchData();
  }, [id, token]);

  const patchProject = (info, savedAsDraft = false) =>
    pushToLocalJSONAPI(`projects/${id}/`, JSON.stringify(info), token, 'PATCH')
      .then(() => {
        setInitialStatus(info.status);
        setSavedCampaigns(campaignIds(info.campaigns));
        setSuccess(savedAsDraft ? 'oegDraft' : true);
        setError(null);
      })
      .catch((e) =>
        setError(
          e.message === 'OEGDeclarationRequired' ? [{ type: 'oeg', subCode: e.message }] : 'SERVER',
        ),
      );

  // Saves edits made in the Organised editing tab (a separate API resource)
  const saveOegIfChanged = async (info) => {
    if (serializeOeg(info.oeg) === savedOeg) return info;
    const oeg = await pushToLocalJSONAPI(
      `projects/${id}/oeg/`,
      JSON.stringify(oegPayload(emptyOegDetails(info.oeg))),
      token,
      'PUT',
    );
    setSavedOeg(serializeOeg(oeg));
    const updated = { ...info, oeg };
    setProjectInfo(updated);
    return updated;
  };

  const handleOegAnswer = (choice, oeg) => {
    const isFirstPublish = initialStatus !== 'PUBLISHED';
    const keepAsDraft = choice === 'notYet' && isFirstPublish;
    const info = {
      ...projectInfo,
      oeg: oeg || projectInfo.oeg,
      ...(keepAsDraft ? { status: initialStatus } : {}),
    };
    setSavedOeg(serializeOeg(info.oeg));
    setProjectInfo(info);
    setOegDialogOpen(false);
    return patchProject(info, keepAsDraft);
  };

  const saveChanges = async () => {
    const [defaultLocaleInfo] = projectInfo.projectInfoLocales.filter(
      (l) => l.locale === projectInfo.defaultLocale,
    );
    // Get data for default locale.
    let missingFields = [];
    if (defaultLocaleInfo === undefined) {
      missingFields.push({
        locale: projectInfo.defaultLocale,
        fields: mandatoryFields,
      });
    } else {
      const mandatoryFieldsMissing = mandatoryFields.filter(
        (m) =>
          Object.keys(defaultLocaleInfo).includes(m) === false ||
          defaultLocaleInfo[m].trim() === '',
      );
      if (mandatoryFieldsMissing.length) {
        missingFields.push({
          locale: defaultLocaleInfo.locale,
          fields: mandatoryFieldsMissing,
        });
      }
    }
    const nonLocaleMissingFields = [];
    if (projectInfo.mappingTypes.length === 0) nonLocaleMissingFields.push('mappingTypes');
    if (
      projectInfo.customMappingTypes?.some(
        (customType) => !customType.name.trim() || customType.tags.length === 0,
      )
    )
      nonLocaleMissingFields.push('customMappingTypes');
    const { mappingEditors, validationEditors, customEditor } = projectInfo;
    if (
      (mappingEditors.filter((editor) => editor !== 'CUSTOM').length === 0 &&
        mappingEditors.includes('CUSTOM') &&
        customEditor === undefined) ||
      mappingEditors.length === 0
    )
      nonLocaleMissingFields.push('noMappingEditor');
    if (
      (validationEditors.filter((editor) => editor !== 'CUSTOM').length === 0 &&
        validationEditors.includes('CUSTOM') &&
        customEditor === undefined) ||
      validationEditors.length === 0
    )
      nonLocaleMissingFields.push('noValidationEditor');
    if (!projectInfo.organisation) nonLocaleMissingFields.push('organisation');

    if (nonLocaleMissingFields.length) {
      missingFields.push({ locale: null, fields: nonLocaleMissingFields });
    }
    const { teams, mappingPermission, validationPermission } = projectInfo;
    if (
      doesMappingTeamNotExist(teams, mappingPermission) ||
      doesValidationTeamNotExist(teams, validationPermission)
    ) {
      missingFields.push({ type: 'noTeamsAssigned' });
    }
    if (doesSameTeamAndRoleExists(teams)) {
      missingFields.push({ type: 'duplicateTeamsAssigned' });
    }
    // validate name
    if (!missingFields?.[0]?.fields?.includes('name')) {
      const projectName = defaultLocaleInfo.name;
      if (!/^[a-zA-Z]/.test(projectName)) {
        missingFields.push({
          locale: projectInfo.defaultLocale,
          fields: ['projectNameValidationError'],
          type: 'nameValidationError',
        });
      }
    }
    if (missingFields.length > 0) {
      setError(missingFields);
      return Promise.reject();
    }
    let info = projectInfo;
    try {
      info = await saveOegIfChanged(projectInfo);
    } catch (e) {
      setError([{ type: 'oeg', subCode: e.message }]);
      return;
    }
    if (needsOegAnswer(info)) {
      if (campaignIds(info.campaigns) !== savedCampaigns) {
        // A campaign was added or removed in this edit. Save the edits first, without
        // changing the status, so the campaign's wiki page counts for the check (the
        // API reads it from the saved campaigns), then reload the campaigns with
        // their wiki links for the dialog.
        try {
          await pushToLocalJSONAPI(
            `projects/${id}/`,
            JSON.stringify({ ...info, status: initialStatus }),
            token,
            'PATCH',
          );
          const saved = await fetchLocalJSONAPI(`projects/${id}/`, token, 'GET');
          info = { ...info, campaigns: saved.campaigns, oegWikiUrl: saved.oegWikiUrl };
          setSavedCampaigns(campaignIds(saved.campaigns));
          setProjectInfo(info);
        } catch (e) {
          setError('SERVER');
          return;
        }
      }
      setOegDialogOpen(true);
      return;
    }
    return patchProject(info);
  };
  const saveChangesAsync = useAsync(saveChanges);

  if (projectInfo.projectId && !userCanEditProject) {
    return (
      <div className="cf w-100 pv5">
        <div className="tc">
          <h3 className="f3 fw8 mb4 barlow-condensed">
            <FormattedMessage {...messages.projectEditNotAllowed} />
          </h3>
        </div>
      </div>
    );
  }

  const renderList = () => {
    const checkSelected = (optionSelected) => {
      let liClass = 'w-90 link barlow-condensed f4 fw5 pv3 pl2 pointer';
      if (option === optionSelected) {
        liClass = liClass.concat(' fw6 bg-grey-light');
      }
      return liClass;
    };

    const elements = [
      { value: 'description', required: true },
      { value: 'instructions', required: true },
      { value: 'metadata', required: true },
      { value: 'oeg' },
      { value: 'priority_areas' },
      { value: 'imagery' },
      { value: 'permissions' },
      { value: 'settings' },
      { value: 'actions' },
      { value: 'custom_editor' },
    ];

    if (userDetails.role === 'ADMIN') elements.splice(3, 0, { value: 'partners' });

    return (
      <div>
        <ul className="list pl0 mt0 ttu">
          {elements.map((elm, n) => (
            <li key={n} className={checkSelected(elm.value)} onClick={() => setOption(elm.value)}>
              <FormattedMessage {...messages[`projectEditSection_${elm.value}`]} />
              {elm.required && ' *'}
            </li>
          ))}
        </ul>
      </div>
    );
  };

  const renderForm = (option) => {
    switch (option) {
      case 'description':
        return <DescriptionForm languages={supportedLanguages} />;
      case 'instructions':
        return <InstructionsForm languages={supportedLanguages} />;
      case 'metadata':
        return <MetadataForm />;
      case 'oeg':
        return <OEGForm />;
      case 'partners':
        return <PartnersForm />;
      case 'imagery':
        return <ImageryForm />;
      case 'permissions':
        return <PermissionsForm />;
      case 'settings':
        return (
          <SettingsForm languages={supportedLanguages} defaultLocale={projectInfo.defaultLocale} />
        );
      case 'priority_areas':
        return <PriorityAreasForm />;
      case 'actions':
        return (
          <ActionsForm
            projectId={projectInfo.projectId}
            projectName={projectInfo.projectInfo.name}
            orgId={projectInfo.organisation}
          />
        );
      case 'custom_editor':
        return (
          <CustomEditorForm
            languages={supportedLanguages}
            defaultLocale={projectInfo.defaultLocale}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="cf pv3 blue-dark">
      <h2 className="pb2 f2 fw6 mt2 mb3 ttu barlow-condensed blue-dark">
        <FormattedMessage {...messages.editProject} />
      </h2>
      <div className="fl w-30-l w-100 ph0-ns ph4-m ph2 pb4 sticky-top-l">
        <ReactPlaceholder
          showLoadingAnimation={true}
          rows={8}
          ready={projectInfo && projectInfo.projectInfo}
          className="pr3"
        >
          {renderList()}
          <Button
            onClick={() => saveChangesAsync.execute()}
            className="db bg-red white pa3 bn"
            loading={saveChangesAsync.status === 'pending'}
          >
            <FormattedMessage {...messages.save} />
          </Button>
          <div style={{ minHeight: '3rem' }}>
            {(error || success) && (
              <SaveStatus error={error} success={success} projectInfo={projectInfo} />
            )}
          </div>
          <span className="db">
            <Dropdown
              value={null}
              options={[
                {
                  label: <FormattedMessage {...messages.projectPage} />,
                  href: `/projects/${projectInfo.projectId}/`,
                  internalLink: true,
                },
                {
                  label: <FormattedMessage {...messages.tasksPage} />,
                  href: `/projects/${projectInfo.projectId}/tasks/`,
                  internalLink: true,
                },
                {
                  label: <FormattedMessage {...messages.projectStats} />,
                  href: `/projects/${projectInfo.projectId}/stats/`,
                  internalLink: true,
                },
              ]}
              display={<FormattedMessage {...messages.accessProject} />}
              className={'ba b--grey-light bg-white mr1 f5 v-mid pv2 ph3'}
            />
          </span>
        </ReactPlaceholder>
      </div>
      <ReactPlaceholder
        showLoadingAnimation={true}
        type={'media'}
        rows={26}
        delay={200}
        ready={projectInfo && projectInfo.projectInfo}
      >
        <StateContext.Provider
          value={{
            projectInfo: projectInfo,
            setProjectInfo: setProjectInfo,
            success: success,
            setSuccess: setSuccess,
            error: error,
            setError: setError,
          }}
        >
          <div className="fl w-70-l w-100 ph0-l ph4-m ph2">{renderForm(option)}</div>
          {projectInfo.projectId && (
            <OEGPublishDialog
              open={oegDialogOpen}
              projectInfo={projectInfo}
              isFirstPublish={initialStatus !== 'PUBLISHED'}
              token={token}
              onAnswered={handleOegAnswer}
              onClose={() => setOegDialogOpen(false)}
            />
          )}
        </StateContext.Provider>
      </ReactPlaceholder>
    </div>
  );
}

const serializeOeg = (oeg) => JSON.stringify(oegPayload(emptyOegDetails(oeg)));
const campaignIds = (campaigns) =>
  (campaigns || [])
    .map((campaign) => campaign.id)
    .sort((a, b) => a - b)
    .join(',');

const ErrorTitle = ({ locale, numberOfMissingFields, type, subCode, projectInfo }) => {
  if (type === 'oeg') {
    return <OEGErrorMessage subCode={subCode} />;
  }
  if (type === 'noTeamsAssigned') {
    // message if mapping or validation permissions is set to team only but no team has been added
    const { teams, mappingPermission, validationPermission } = projectInfo;

    return (
      <FormattedMessage
        {...messages.noTeamsAssigned}
        values={{
          mapping: doesMappingTeamNotExist(teams, mappingPermission),
          validation: doesValidationTeamNotExist(teams, validationPermission),
        }}
      />
    );
  }
  if (type === 'duplicateTeamsAssigned') {
    return <FormattedMessage {...messages.duplicateTeamsAssigned} />;
  }
  if (type === 'nameValidationError') {
    return (
      <FormattedMessage
        id="management.projects.create.errors.project_name_validation_error"
        defaultMessage="Project Name Validation Error"
      />
    );
  }
  if (locale === null) {
    return (
      <FormattedMessage {...messages.missingFields} values={{ number: numberOfMissingFields }} />
    );
  }

  return <FormattedMessage {...messages.missingFieldsForLocale} values={{ locale: locale }} />;
};

const ErrorMessage = ({ errors, projectInfo }) => {
  return (
    <>
      <span className="fw6">
        <FormattedMessage {...messages.saveProjectError} />
      </span>
      {errors.map((error, i) => {
        return (
          <div className="cf w-100 pt2 ml3 pl2" key={i}>
            <span>
              <ErrorTitle
                locale={error.locale}
                numberOfMissingFields={error.fields?.length || 0}
                type={error.type}
                subCode={error.subCode}
                projectInfo={projectInfo}
              />
            </span>
            <ul className="mt2 mb0">
              {error.fields?.map((f, i) => {
                return (
                  <li key={i}>
                    {<FormattedMessage {...projectEditMessages[f]} />}
                    {i === error.fields.length - 1 ? '' : ','}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </>
  );
};

const SaveStatus = ({ error, success, projectInfo }) => {
  let message = null;
  if (success === true) {
    message = <FormattedMessage {...messages.updateSuccess} />;
  }
  if (success === 'oegDraft') {
    message = <FormattedMessage {...oegMessages.savedAsDraft} />;
  }
  if (error !== null && error !== 'SERVER') {
    message = <ErrorMessage errors={error} projectInfo={projectInfo} />;
  }
  if (error !== null && error === 'SERVER') {
    message = <FormattedMessage {...messages.serverError} />;
  }

  return (
    <div className="pv3 pr3">
      <Alert type={success ? 'success' : 'error'}>{message}</Alert>
    </div>
  );
};
