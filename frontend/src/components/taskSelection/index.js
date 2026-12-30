import { lazy, useState, useEffect, useCallback, useMemo, Suspense, useRef } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useQueryParam, StringParam } from 'use-query-params';
import Popup from 'reactjs-popup';
import ReactPlaceholder from 'react-placeholder';
import { FormattedMessage } from 'react-intl';
import { toast } from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';

import { useGetLockedTasks } from '../../hooks/UseLockedTasks';
import { useSetProjectPageTitleTag } from '../../hooks/UseMetaTags';
import { useEditProjectAllowed } from '../../hooks/UsePermissions';
import { getTaskAction, userCanValidate } from '../../utils/projectPermissions';
import { updateTasksStatus } from '../../utils/updateTasksStatus';
import {
  getAssignmentConflicts,
  getRandomTaskByAction,
  getUnassignedTaskIds,
  groupAssignmentsByTask,
  mergeAssignmentsIntoTasks,
} from '../../utils/taskAssignments';
import { getTaskIdsInPriorityAreas } from '../../utils/priorityAreaSelection';
import { TasksMap } from './map.js';
import { TabSelector } from './tabSelector.js';
import { TaskList } from './taskList';
import { TasksMapLegend } from './legend';
import { ProjectInstructions } from './instructions';
import { ChangesetCommentTags } from './changesetComment';
import { ProjectHeader } from '../projectDetail/header';
import { ProjectDetailMap } from '../projectDetail';
import Contributions from './contributions';
import { UserPermissionErrorContent } from './permissionErrorModal';
import { Alert } from '../alert';
import { AssignModeFooter, AssignTasksModal, UnassignTasksModal } from './assignTasks';
import messages from './messages';

import {
  usePriorityAreasQuery,
  useActivitiesQuery,
  useProjectContributionsQuery,
  useTasksQuery,
  useInvalidatedTasksQuery,
  useTaskAssignmentsQuery,
} from '../../api/projects';
import { useTeamsQuery } from '../../api/teams';

const TaskSelectionFooter = lazy(() => import('./footer'));

export function TaskSelection({ project }: Object) {
  useSetProjectPageTitleTag(project);
  const { projectId } = project;
  const { tabname: activeSection } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.userDetails);
  const token = useSelector((state) => state.auth.token);
  const userOrgs = useSelector((state) => state.auth.organisations);
  const lockedTasks = useGetLockedTasks();
  const [zoomedTaskId, setZoomedTaskId] = useState(null);
  const [selected, setSelectedTasks] = useState([]);
  const [mapInit, setMapInit] = useState(false);
  const [taskAction, setTaskAction] = useState('mapATask');
  const [activeStatus, setActiveStatus] = useState(null);
  const [activeUser, setActiveUser] = useState(null);
  const [textSearch, setTextSearch] = useQueryParam('search', StringParam);
  const [showChoropleth, setShowChoropleth] = useState(false);
  const isFirstRender = useRef(true); // to check if component is rendered first time
  const queryClient = useQueryClient();
  const [isProjectManager] = useEditProjectAllowed(project);
  // task assignment mode, available to project managers
  const [assignMode, setAssignMode] = useState(false);
  const [assignSelection, setAssignSelection] = useState([]);
  const [assignModal, setAssignModal] = useState(null); // 'assign' | 'unassign' | null

  const { data: userTeams, isLoading: isUserTeamsLoading } = useTeamsQuery(
    {
      omitMemberList: true,
      member: user.id,
    },
    {
      useErrorBoundary: true,
      enabled: !!token,
    },
  );
  const { data: activities, refetch: getActivities } = useActivitiesQuery(projectId);
  const { data: contributions } = useProjectContributionsQuery(projectId, {
    useErrorBoundary: true,
    refetchOnWindowFocus: true,
    refetchInterval: activeSection === 'contributions' ? 1000 * 60 : false,
  });
  const { data: tasksData, refetch: refetchTasks } = useTasksQuery(projectId, {
    useErrorBoundary: true,
    // Keep the cached grid so the map paints instantly (stale) on remount instead
    // of showing a white screen. `staleTime: 0` lets invalidateQueries mark it stale
    // so a background refetch is allowed; a fresh refetch is triggered on mount below.
    staleTime: 0,
    enabled: false,
  });
  const {
    data: priorityAreas,
    isLoading: isPriorityAreasLoading,
    isLoadingError: isPriorityAreasLoadingError,
  } = usePriorityAreasQuery(projectId);

  const {
    data: invalidatedTasksData,
    isInitialLoading: isInvalidatedTasksLoading,
    isLoadingError: isInvalidatedTasksLoadingError,
  } = useInvalidatedTasksQuery(projectId, {
    enabled: showChoropleth,
    // No staleTime — data is immediately stale so React Query refetches on
    // every window focus or remount. This ensures if a user invalidates a task
    // and comes back to this page, the count is always up to date.
    refetchOnWindowFocus: true,
  });

  const { data: assignments } = useTaskAssignmentsQuery(projectId, { enabled: !!token });
  const userTeamIds = useMemo(
    () => (userTeams?.teams || []).map((team) => team.teamId),
    [userTeams],
  );
  const assignmentsByTask = useMemo(() => groupAssignmentsByTask(assignments), [assignments]);

  const tasksWithStatus = useMemo(
    () => (tasksData && activities ? updateTasksStatus(tasksData, activities) : undefined),
    [tasksData, activities],
  );
  const tasks = useMemo(
    () => mergeAssignmentsIntoTasks(tasksWithStatus, assignmentsByTask, user.id, userTeamIds),
    [tasksWithStatus, assignmentsByTask, user.id, userTeamIds],
  );
  const assignmentContext = { assignmentsByTask, userId: user.id, userTeamIds };
  // with enforced assignment, tasks assigned to others can't be locked (managers are exempt)
  const canLockOthersTasks = !project.enforceTaskAssignment || isProjectManager;
  const randomTask = activities && [
    getRandomTaskByAction(activities.activity, taskAction, {
      ...assignmentContext,
      allowOthersAssigned: canLockOthersTasks,
    }),
  ];
  const isValidationAllowed = user && userTeams && userCanValidate(user, project, userTeams.teams);

  useEffect(() => {
    isPriorityAreasLoadingError &&
      toast.error(<FormattedMessage {...messages.priorityAreasLoadingError} />);
  }, [isPriorityAreasLoadingError]);

  useEffect(() => {
    isInvalidatedTasksLoadingError &&
      toast.error(<FormattedMessage {...messages.invalidatedTasksLoadingError} />);
  }, [isInvalidatedTasksLoadingError]);

  // Fetch fresh task geometry on mount. With the cache kept, the stale grid paints
  // immediately (no white screen) while this refetch silently refreshes it.
  useEffect(() => {
    if (token) refetchTasks();
  }, [token, refetchTasks]);

  useEffect(() => {
    const { lastLockedTasksIds, lastLockedProjectId } = location.state || {};
    if (lastLockedTasksIds && lastLockedProjectId === project.projectId) {
      setZoomedTaskId(lastLockedTasksIds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project]);

  // update tasks geometry if there are new tasks (caused by task splits)
  // update tasks state (when activities have changed)
  useEffect(() => {
    if (tasksData?.features.length !== activities?.activity.length && token) {
      refetchTasks();
    }
  }, [tasksData, activities, refetchTasks, token]);

  // use route instead of local state for active tab states
  const setActiveSection = useCallback(
    (section) => {
      navigate(`/projects/${projectId}/${section}`);
    },
    [navigate, projectId],
  );

  // remove history location state since react-router-dom persists state on reload
  useEffect(() => {
    function onBeforeUnload() {
      window.history.replaceState({}, '');
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  // show the tasks tab when the page loads if the user has already contributed
  // to the project. If no, show the instructions tab.
  useEffect(() => {
    // do not redirect if user is not from project detail page
    if (location?.state?.from !== `/projects/${projectId}`) return;
    if (contributions && isFirstRender.current) {
      const currentUserContributions = contributions.filter((u) => u.username === user.username);
      if (textSearch || (user.isExpert && currentUserContributions.length > 0)) {
        setActiveSection('tasks');
      } else {
        setActiveSection('instructions');
      }
      isFirstRender.current = false;
    }
  }, [contributions, user.username, user, textSearch, setActiveSection, location, projectId]);

  useEffect(() => {
    // run it only when the component is initialized
    // it checks if the user has tasks locked on the project and suggests to resume them
    if (!mapInit && activities && activities.activity && user.username && !isUserTeamsLoading) {
      const lockedByCurrentUser = activities.activity
        .filter((i) => i.taskStatus.startsWith('LOCKED_FOR_'))
        .filter((i) => i.actionBy === user.username);
      const userLockedTasks = lockedByCurrentUser.map((i) => i.taskId);
      if (lockedByCurrentUser.length) {
        setSelectedTasks(userLockedTasks);
        setTaskAction(
          lockedByCurrentUser[0].taskStatus === 'LOCKED_FOR_MAPPING'
            ? 'resumeMapping'
            : 'resumeValidation',
        );
        dispatch({ type: 'SET_LOCKED_TASKS', tasks: userLockedTasks });
        dispatch({ type: 'SET_PROJECT', project: project.projectId });
        dispatch({ type: 'SET_TASKS_STATUS', status: lockedByCurrentUser[0].taskStatus });
      } else {
        const isTextSearchValid = activities.activity
          .map((i) => i.taskId)
          .includes(Number(textSearch));
        if (isTextSearchValid) {
          setSelectedTasks([Number(textSearch)]);
          const currentStatus = activities.activity.find(
            (i) => i.taskId === Number(textSearch),
          ).taskStatus;
          setTaskAction(getTaskAction(user, project, currentStatus, userTeams.teams, userOrgs));
        } else {
          // otherwise we check if the user can map or validate the project
          setTaskAction(getTaskAction(user, project, null, userTeams.teams, userOrgs));
        }
      }
      dispatch({ type: 'SET_LOCKED_TASKS', tasks: userLockedTasks });
      setMapInit(true);
    }
  }, [
    dispatch,
    activities,
    mapInit,
    project,
    user,
    userTeams,
    isUserTeamsLoading,
    userOrgs,
    textSearch,
  ]);

  function selectTask(selection, status = null, selectedUser = null) {
    // if selection is an array, just update the state
    // Becomes truthy when user selects tasks worked on by a specific user
    // from the Contributions tab
    if (typeof selection === 'object') {
      setSelectedTasks(selection);
      setTaskAction(getTaskAction(user, project, status, userTeams.teams, userOrgs));
    } else {
      // unselecting tasks
      if (selected.includes(selection)) {
        // if there is only one task selected, just clear the selection
        if (selection.length === 1) {
          setSelectedTasks([]);
          setTaskAction(getTaskAction(user, project, null, userTeams.teams, userOrgs));
        } else {
          // if there are multiple tasks selected, remove the clicked one
          const selectedTasksTemp = selected.filter((i) => i !== selection);
          setSelectedTasks(selectedTasksTemp);
          selectedTasksTemp.length === 0 &&
            setTaskAction(getTaskAction(user, project, null, userTeams.teams, userOrgs));
        }
      } else {
        // if there is some task selected to validation and the user selects
        //  another MAPPED task, add the new task to the selected array
        if (taskAction === 'validateSelectedTask' && status === 'MAPPED') {
          setSelectedTasks(selected.concat([selection]));
        } else {
          setSelectedTasks([selection]);
          if (lockedTasks.tasks.includes(selection)) {
            setTaskAction(
              lockedTasks.status === 'LOCKED_FOR_MAPPING' ? 'resumeMapping' : 'resumeValidation',
            );
          } else {
            if (project.enforceRandomTaskSelection && status === 'READY') {
              setTaskAction(getTaskAction(user, project, null, userTeams.teams, userOrgs));
            } else {
              setTaskAction(getTaskAction(user, project, status, userTeams.teams, userOrgs));
            }
          }
        }
      }
    }
    if (selectedUser === null) {
      // when a task is selected directly on the map or in the task list,
      // reset the activeUser and activeStatus in order to disable the user highlight
      // on contributions tab
      setActiveUser(null);
      setActiveStatus(null);
    } else {
      // when a user is selected in the contributions tab, update the activeUser,
      // so we can highlight it there
      setActiveUser(selectedUser);
      setActiveStatus(status);
    }
  }

  const curatedSelectedTasks =
    project.enforceRandomTaskSelection && taskAction !== 'validateSelectedTask'
      ? randomTask
      : selected.length && !taskAction.endsWith('AnotherTask')
      ? selected
      : randomTask;

  const taskStatusById = useMemo(
    () =>
      Object.fromEntries(
        (activities?.activity || []).map((task) => [task.taskId, task.taskStatus]),
      ),
    [activities],
  );
  // selected tasks the project manager meant for someone else
  const assignmentConflicts = getAssignmentConflicts(curatedSelectedTasks, taskAction, {
    ...assignmentContext,
    taskStatusById,
  });
  // no random task to offer, but there would be one if tasks assigned to others were allowed
  const onlyOthersTasksLeft =
    !canLockOthersTasks &&
    !!randomTask &&
    curatedSelectedTasks === randomTask &&
    randomTask[0] === undefined &&
    getRandomTaskByAction(activities.activity, taskAction, assignmentContext) !== undefined;
  const isAssignmentBlocking =
    !canLockOthersTasks && (assignmentConflicts.length > 0 || onlyOthersTasksLeft);

  const toggleAssignSelection = (taskId) =>
    setAssignSelection((current) =>
      current.includes(taskId) ? current.filter((id) => id !== taskId) : current.concat([taskId]),
    );
  const addToAssignSelection = (taskIds) =>
    setAssignSelection((current) => Array.from(new Set([...current, ...taskIds])));
  // in assign mode a click toggles the task in the selection, whatever its status
  const handleSelectTask = assignMode
    ? (selection) =>
        typeof selection === 'object'
          ? setAssignSelection(selection)
          : toggleAssignSelection(selection)
    : selectTask;

  const toggleAssignMode = (enabled) => {
    setAssignMode(enabled);
    setAssignSelection([]);
    setAssignModal(null);
  };

  const selectTasksInPriorityAreas = () => {
    const taskIds = getTaskIdsInPriorityAreas(tasks, priorityAreas);
    if (taskIds.length) {
      addToAssignSelection(taskIds);
    } else {
      toast(<FormattedMessage {...messages.noTasksInPriorityAreas} />);
    }
  };

  const selectUnassignedTasks = (stage) => {
    const taskIds = getUnassignedTaskIds(stage, { assignmentsByTask, taskStatusById });
    if (taskIds.length) {
      addToAssignSelection(taskIds);
    } else {
      toast(<FormattedMessage {...messages.noUnassignedTasks} />);
    }
  };

  const onAssignmentsChanged = () => {
    queryClient.invalidateQueries({ queryKey: ['project-task-assignments', projectId] });
    setAssignSelection([]);
  };

  return (
    <div>
      <div className="cf vh-minus-200-ns">
        {!isUserTeamsLoading &&
          ['mappingIsComplete', 'selectAnotherProject'].includes(taskAction) && (
            <Popup modal open closeOnEscape={true} closeOnDocumentClick={true}>
              {(close) => (
                <UserPermissionErrorContent
                  project={project}
                  userLevel={user.mappingLevel}
                  close={close}
                />
              )}
            </Popup>
          )}
        <div className="w-100 w-50-ns fl pt3 overflow-y-auto-ns vh-minus-200-ns h-100">
          <div className="pl4-l pl2 pr4">
            <ProjectHeader project={project} showEditLink />
            <div className="mt3">
              <TabSelector activeSection={activeSection} setActiveSection={setActiveSection} />
              <div className="pt3">
                <div className={`${activeSection !== 'tasks' ? 'dn' : ''}`}>
                  <TaskList
                    project={project}
                    tasks={tasks}
                    userCanValidate={isValidationAllowed}
                    updateActivities={getActivities}
                    selectTask={handleSelectTask}
                    selected={assignMode ? assignSelection : selected}
                    textSearch={textSearch}
                    setTextSearch={setTextSearch}
                    setZoomedTaskId={setZoomedTaskId}
                    userContributions={contributions}
                  />
                </div>
                {activeSection === 'instructions' ? (
                  <>
                    {project.enforceRandomTaskSelection && (
                      <Alert type="info">
                        <FormattedMessage {...messages.enforcedRandomTaskSelection} />
                      </Alert>
                    )}
                    <ProjectInstructions
                      instructions={project.projectInfo?.instructions}
                      isProjectArchived={project.status === 'ARCHIVED'}
                    />
                    <ChangesetCommentTags tags={project.changesetComment} />
                  </>
                ) : null}

                {activeSection === 'contributions' ? (
                  <Contributions
                    project={project}
                    selectTask={handleSelectTask}
                    tasks={tasks}
                    contribsData={contributions}
                    activeUser={activeUser}
                    activeStatus={activeStatus}
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>
        <div className="w-100 w-50-ns fl h-100 relative">
          {!token ? (
            <ProjectDetailMap
              project={project}
              projectLoading={false}
              tasksError={false}
              tasks={project.tasks}
              navigate={navigate}
              type="detail"
              taskBordersOnly={false}
            />
          ) : (
            <ReactPlaceholder
              showLoadingAnimation={true}
              type={'media'}
              rows={26}
              delay={200}
              ready={typeof tasks === 'object' && mapInit && !isPriorityAreasLoading}
            >
              <TasksMap
                mapResults={tasks}
                projectId={project.projectId}
                error={typeof project !== 'object'}
                loading={typeof project !== 'object'}
                className="dib w-100 fl h-100-ns vh-75"
                zoomedTaskId={zoomedTaskId}
                selectTask={handleSelectTask}
                selected={assignMode ? assignSelection : selected}
                taskBordersOnly={false}
                priorityAreas={priorityAreas}
                animateZoom={false}
                showChoropleth={showChoropleth}
                invalidatedTasksData={invalidatedTasksData}
                isChoroplethLoading={isInvalidatedTasksLoading}
                showHoverTooltip
                onToggleChoropleth={() => setShowChoropleth((v) => !v)}
              />
              <TasksMapLegend
                showChoropleth={showChoropleth}
                showAssignments={!!assignments?.length}
              />
            </ReactPlaceholder>
          )}
        </div>
      </div>
      <div className="cf w-100 bt b--grey-light fixed bottom-0 left-0 z-4">
        {assignMode ? (
          <AssignModeFooter
            selectedTasks={assignSelection}
            hasPriorityAreas={!!priorityAreas?.length}
            onSelectPriorityAreas={selectTasksInPriorityAreas}
            onSelectUnassigned={selectUnassignedTasks}
            onClearSelection={() => setAssignSelection([])}
            onAssign={() => setAssignModal('assign')}
            onUnassign={() => setAssignModal('unassign')}
            onExit={() => toggleAssignMode(false)}
          />
        ) : (
          <Suspense fallback={<div>Loading...</div>}>
            <TaskSelectionFooter
              defaultUserEditor={user ? user.defaultEditor : 'iD'}
              project={project}
              tasks={tasks}
              taskAction={taskAction}
              selectedTasks={curatedSelectedTasks}
              setSelectedTasks={setSelectedTasks}
              assignmentConflicts={assignmentConflicts}
              isAssignmentBlocking={isAssignmentBlocking}
              onStartAssigning={token && isProjectManager ? () => toggleAssignMode(true) : null}
            />
          </Suspense>
        )}
      </div>
      {assignMode && assignModal && (
        <Popup
          modal
          open
          closeOnEscape={true}
          closeOnDocumentClick={false}
          onClose={() => setAssignModal(null)}
        >
          {(close) =>
            assignModal === 'assign' ? (
              <AssignTasksModal
                project={project}
                taskIds={assignSelection}
                assignmentsByTask={assignmentsByTask}
                taskStatusById={taskStatusById}
                close={close}
                onSuccess={onAssignmentsChanged}
              />
            ) : (
              <UnassignTasksModal
                project={project}
                taskIds={assignSelection}
                close={close}
                onSuccess={onAssignmentsChanged}
              />
            )
          }
        </Popup>
      )}
    </div>
  );
}
