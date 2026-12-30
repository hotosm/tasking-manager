import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import Popup from 'reactjs-popup';
import { FormattedMessage, useIntl } from 'react-intl';
import PropTypes from 'prop-types';

import messages from './messages';
import { getEditors } from '../../utils/editorsList';
import { openEditor, formatJosmUrl } from '../../utils/openEditor';
import { useFetchLockedTasks } from '../../hooks/UseLockedTasks';
import { pushToLocalJSONAPI, fetchLocalJSONAPI } from '../../network/genericJSONRequest';
import { Dropdown } from '../dropdown';
import { Button } from '../button';
import { Imagery } from './imagery';
import { MappingTypes } from '../mappingTypes';
import { LockedTaskModalContent } from './lockedTasks';
import { Alert } from '../alert';
import { getAssigneeName } from '../../utils/taskAssignments';
import { ButtonDivider } from './assignTasks';

export function AssignmentConflictAlert({ assignments = [], isBlocking }) {
  const intl = useIntl();
  if (!assignments.length && !isBlocking) return null;
  const assignees = Array.from(
    new Set(
      assignments.map((assignment) =>
        assignment.assigneeType === 'TEAM'
          ? intl.formatMessage(messages.assigneeTeam, { name: getAssigneeName(assignment) })
          : getAssigneeName(assignment),
      ),
    ),
  ).join(', ');
  return (
    <div className="w-100 cf pt2">
      <Alert type={isBlocking ? 'error' : 'warning'} compact>
        {assignments.length ? (
          <FormattedMessage
            {...messages[isBlocking ? 'assignedToOtherBlocked' : 'assignedToOtherWarning']}
            values={{ count: assignments.length, assignees }}
          />
        ) : (
          <FormattedMessage {...messages.noTasksLeftForUser} />
        )}
      </Alert>
    </div>
  );
}

const TaskSelectionFooter = ({
  defaultUserEditor,
  project,
  tasks,
  taskAction,
  selectedTasks,
  setSelectedTasks,
  assignmentConflicts = [],
  isAssignmentBlocking = false,
  onStartAssigning = null,
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const token = useSelector((state) => state.auth.token);
  const locale = useSelector((state) => state.preferences.locale);
  const [editor, setEditor] = useState(project?.sandbox ? 'ID' : defaultUserEditor);
  const [editorOptions, setEditorOptions] = useState([]);
  const [isPending, setIsPending] = useState(false);
  const [lockError, setLockError] = useState(null);
  const dispatch = useDispatch();
  const fetchLockedTasks = useFetchLockedTasks();

  const lockSuccess = (status, endpoint, windowObjectReference) => {
    const urlParams = openEditor(
      editor,
      project,
      tasks,
      selectedTasks,
      [window.innerWidth, window.innerHeight],
      windowObjectReference,
      locale,
    );
    updateReduxState(selectedTasks, project.projectId, status);
    setIsPending(false);
    navigate(`/projects/${project.projectId}/${endpoint}/${urlParams}`);
  };

  const lockFailed = (windowObjectReference, message) => {
    // JOSM and iD don't open a new window
    if (!['JOSM', 'ID', 'RAPID'].includes(editor)) {
      windowObjectReference.close();
    }
    fetchLockedTasks();
    setLockError(message);
    setIsPending(false);
  };

  const updateReduxState = (tasks, project, status) => {
    dispatch({ type: 'SET_LOCKED_TASKS', tasks: tasks });
    dispatch({ type: 'SET_PROJECT', project: project });
    dispatch({ type: 'SET_TASKS_STATUS', status: status });
  };

  const lockTasks = async () => {
    // if user can not map or validate the project, lead him to the explore projects page
    if (
      ['selectAnotherProject', 'mappingIsComplete', 'projectIsComplete'].includes(taskAction) ||
      project.status === 'ARCHIVED'
    ) {
      navigate(`/explore/`);
      return;
    }
    // then pass to the JOSM check and validate/map checks
    if (editor === 'JOSM' && !window.safari) {
      try {
        await fetch(formatJosmUrl('version', { jsonp: 'checkJOSM' }));
      } catch (e) {
        setLockError('JOSM');
        return;
      }
    }
    let windowObjectReference;
    if (!['JOSM', 'ID', 'RAPID'].includes(editor)) {
      windowObjectReference = window.open('', `TM-${project.projectId}-${selectedTasks}`);
    }
    if (['validateSelectedTask', 'validateAnotherTask', 'validateATask'].includes(taskAction)) {
      const mappedTasks = selectedTasks.filter(
        (id) =>
          tasks.features.filter(
            (task) => task.properties.taskId === id && task.properties.taskStatus === 'MAPPED',
          ).length,
      );
      if (!mappedTasks.length) {
        setLockError('noMappedTasksSelected');
      } else {
        setIsPending(true);
        pushToLocalJSONAPI(
          `projects/${project.projectId}/tasks/actions/lock-for-validation/`,
          JSON.stringify({ taskIds: mappedTasks }),
          token,
        )
          .then((res) => {
            lockSuccess('LOCKED_FOR_VALIDATION', 'validate', windowObjectReference);
          })
          .catch((e) => lockFailed(windowObjectReference, e.message));
      }
    }
    if (['mapSelectedTask', 'mapAnotherTask', 'mapATask'].includes(taskAction)) {
      setIsPending(true);
      fetchLocalJSONAPI(
        `projects/${project.projectId}/tasks/actions/lock-for-mapping/${selectedTasks[0]}/`,
        token,
        'POST',
      )
        .then((res) => {
          lockSuccess('LOCKED_FOR_MAPPING', 'map', windowObjectReference);
        })
        .catch((e) => lockFailed(windowObjectReference, e.message));
    }
    if (['resumeMapping', 'resumeValidation'].includes(taskAction)) {
      const urlParams = openEditor(
        editor,
        project,
        tasks,
        selectedTasks,
        [window.innerWidth, window.innerHeight],
        windowObjectReference,
        locale,
      );
      const endpoint = taskAction === 'resumeMapping' ? 'map' : 'validate';
      navigate(`/projects/${project.projectId}/${endpoint}/${urlParams}`);
    }
  };

  // update the editors options for mapping or for validation,
  // according to the status of the task that is currently selected
  useEffect(() => {
    if (
      taskAction &&
      project.mappingEditors &&
      (taskAction.startsWith('validate') || taskAction === 'resumeValidation')
    ) {
      let validationEditorOptions = null;
      if (project?.sandbox && project?.database !== 'OSM') {
        validationEditorOptions = setEditorOptions(getEditors('ID'));
      } else {
        validationEditorOptions = getEditors(project.validationEditors, project.customEditor);
        setEditorOptions(validationEditorOptions);
      }

      // activate defaultUserEditor if it's allowed. If not, use the first allowed editor for validation
      if (!project.validationEditors.includes(editor)) {
        updateEditor(validationEditorOptions);
      }
    } else {
      let mappingEditorOptions = null;
      if (project?.sandbox && project?.database !== 'OSM') {
        mappingEditorOptions = setEditorOptions(getEditors('ID'));
      } else {
        mappingEditorOptions = getEditors(project.mappingEditors, project.customEditor);
        setEditorOptions(mappingEditorOptions);
      }
      // activate defaultUserEditor if it's allowed. If not, use the first allowed editor
      if (!project.mappingEditors.includes(editor)) {
        updateEditor(mappingEditorOptions);
      }
    }
  }, [
    editor,
    taskAction,
    project.mappingEditors,
    project.validationEditors,
    project.customEditor,
    defaultUserEditor,
    project?.sandbox,
    project?.database,
  ]);

  const updateEditor = (arr) => setEditor(arr?.[0].value);
  const titleClasses = 'db ttu f7 blue-grey mb2 fw5';

  return (
    <div className="cf bg-white pb2 ph4-l ph2">
      {lockError !== null && (
        <Popup
          modal
          open
          closeOnEscape={true}
          closeOnDocumentClick={true}
          onClose={() => setLockError(null)}
        >
          {(close) => (
            <LockedTaskModalContent
              project={project}
              error={lockError}
              close={close}
              lockTasks={lockTasks}
              tasks={tasks}
              selectedTasks={selectedTasks}
              setSelectedTasks={setSelectedTasks}
            />
          )}
        </Popup>
      )}
      <AssignmentConflictAlert
        assignments={assignmentConflicts}
        isBlocking={isAssignmentBlocking}
      />
      <div className="w-25-ns w-40 fl">
        <h3 className={titleClasses}>
          <FormattedMessage {...messages.typesOfMapping} />
        </h3>
        <div className="db fl pt1">
          <MappingTypes types={project.mappingTypes} />
        </div>
      </div>
      <div className="w-25-ns w-60 fl">
        <h3 className={titleClasses}>
          <FormattedMessage {...messages.imagery} />
        </h3>
        <Imagery value={project.imagery} />
      </div>
      <div className="w-20-ns w-40 fl">
        <h3 className={titleClasses}>
          <FormattedMessage {...messages.editor} />
        </h3>
        <Dropdown
          options={editorOptions}
          value={editor}
          display={<FormattedMessage {...messages.selectEditor} />}
          className="bg-white bn pl0"
          toTop={true}
          onChange={updateEditor}
        />
      </div>
      <div className="w-30-ns w-60 fl tr">
        <div className="mt3 flex flex-wrap justify-end items-center">
          {onStartAssigning && (
            <>
              <Button className="white bg-red fw5 mb1" onClick={onStartAssigning}>
                <FormattedMessage {...messages.assignTasksMode} />
              </Button>
              <ButtonDivider />
            </>
          )}
          <Button
            className="white bg-red fw5 mb1"
            onClick={() => {
              if (!token) {
                navigate('/login', {
                  // for redirecting to the same page after login
                  state: { from: pathname },
                });
              } else {
                lockTasks();
              }
            }}
            loading={isPending}
            disabled={isAssignmentBlocking}
          >
            {['selectAnotherProject', 'mappingIsComplete', 'projectIsComplete'].includes(
              taskAction,
            ) || project.status === 'ARCHIVED' ? (
              <FormattedMessage {...messages.selectAnotherProject} />
            ) : (
              <FormattedMessage
                {...messages[taskAction]}
                values={{ number: selectedTasks ? selectedTasks.length : 0 }}
              />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

TaskSelectionFooter.propTypes = {
  defaultUserEditor: PropTypes.string,
  project: PropTypes.object,
  tasks: PropTypes.object,
  taskAction: PropTypes.string,
  selectedTasks: PropTypes.array,
  setSelectedTasks: PropTypes.func,
  assignmentConflicts: PropTypes.array,
  isAssignmentBlocking: PropTypes.bool,
  // given to project managers: opens the task assignment mode
  onStartAssigning: PropTypes.func,
};

export default TaskSelectionFooter;
