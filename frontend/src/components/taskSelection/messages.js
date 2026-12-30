import { defineMessages } from 'react-intl';

/**
 * Internationalized messages for use on task selection.
 */
export default defineMessages({
  unsavedChanges: {
    id: 'project.tasks.unsaved_map_changes.title',
    defaultMessage: 'You have some unsaved map changes',
  },
  unsavedChangesToSplit: {
    id: 'project.tasks.unsaved_map_changes.split',
    defaultMessage: 'Save or undo it to be able to split the task',
  },
  unsavedChangesToUnlock: {
    id: 'project.tasks.unsaved_map_changes.unlock',
    defaultMessage: 'Save or undo it to be able to select another task',
  },
  unsavedChangesToReloadEditor: {
    id: 'project.tasks.unsaved_map_changes.reload_editor',
    defaultMessage: 'Save or undo it to be able to switch editors',
  },
  unsavedChangesTooltip: {
    id: 'project.tasks.unsaved_map_changes.tooltip',
    defaultMessage: 'You have unsaved edits. Save or undo them to submit this task.',
  },
  closeModal: {
    id: 'project.tasks.unsaved_map_changes.actions.close_modal',
    defaultMessage: 'Close',
  },
  deselectAndValidate: {
    id: 'project.tasks.validation.cannot_validate_mapped_tasks.deselect_and_validate',
    defaultMessage: 'Deselect and validate',
  },
  cantValidateMappedTask: {
    id: 'project.tasks.select.cantValidateMappedTask',
    defaultMessage: 'This task was mapped by you',
  },
  priorityAreasLoadingError: {
    id: 'project.tasks.selection.map.priorityAreas.loading.error',
    defaultMessage: 'An error occured while loading the priority areas for the project',
  },
  noMappedTasksSelectedError: {
    id: 'project.tasks.no_mapped_tasks_selected',
    defaultMessage: 'No mapped tasks selected',
  },
  noMappedTasksSelectedErrorDescription: {
    id: 'project.tasks.no_mapped_tasks_selected.description',
    defaultMessage:
      'It was not possible to lock the selected tasks, as none of them are on the mapped status.',
  },
  InvalidTaskStateError: {
    id: 'project.tasks.invalid_task_state_errortitle',
    defaultMessage: 'Invalid Task State',
  },
  InvalidTaskStateErrorDescription: {
    id: 'project.tasks.invalid_task_state_error.description',
    defaultMessage: 'Task in invalid state for mapping',
  },
  UserNotAllowedError: {
    id: 'project.tasks.user_not_allowed_error.title',
    defaultMessage: 'User Not Allowed Error',
  },
  UserNotAllowedErrorDescription: {
    id: 'project.tasks.user_not_allowed_error.description',
    defaultMessage: 'Mapping not allowed because user not on allowed list',
  },
  ProjectNotPublishedError: {
    id: 'project.tasks.project_not_published_error.title',
    defaultMessage: 'Project Not Published',
  },
  ProjectNotPublishedErrorDescription: {
    id: 'project.tasks.project_not_published_error.description',
    defaultMessage: 'Mapping not allowed because project not published',
  },
  TaskNotOwnedError: {
    id: 'project.tasks.task_not_owned_error.title',
    defaultMessage: 'Task Not Owned',
  },
  TaskNotOwnedErrorDescription: {
    id: 'project.tasks.task_not_owned_error.description',
    defaultMessage: 'Attempting to unlock a task owned by another user',
  },
  NotReadyForValidationError: {
    id: 'project.tasks.not_ready_for_validation_error.title',
    defaultMessage: 'Not Ready for Validation',
  },
  NotReadyForValidationErrorDescription: {
    id: 'project.tasks.not_ready_for_validation_error.description',
    defaultMessage: 'Task is not MAPPED, BADIMAGERY or INVALIDATED',
  },
  CannotValidateMappedTaskError: {
    id: 'project.tasks.cannot_validate_mapped_task_error.title',
    defaultMessage: 'Cannot Validate Mapped Task',
  },
  CannotValidateMappedTaskErrorDescription: {
    id: 'project.tasks.cannot_validate_mapped_task_error.description',
    defaultMessage:
      'Tasks cannot be validated by the same user who marked task as mapped or badimagery',
  },
  TaskAssignedToOtherError: {
    id: 'project.tasks.task_assigned_to_other_error.title',
    defaultMessage: 'Task assigned to someone else',
  },
  TaskAssignedToOtherErrorDescription: {
    id: 'project.tasks.task_assigned_to_other_error.description',
    defaultMessage:
      'In this project only the assignee, or members of the assigned team, can work on an assigned task. Select another task or ask a project manager to reassign it.',
  },
  JOSMError: {
    id: 'project.tasks.josm_error',
    defaultMessage: 'Connection with JOSM failed',
  },
  JOSMErrorDescription: {
    id: 'project.tasks.josm_error.description',
    defaultMessage:
      'Please verify if JOSM is running on your computer and the remote control is enabled.',
  },
  lockError: {
    id: 'project.tasks.lock_error.generic',
    defaultMessage: "It wasn't possible to lock this task for you...",
  },
  lockErrorDescription: {
    id: 'project.tasks.lock_error.generic.description',
    defaultMessage:
      'Some error occurred when trying to lock this task. Check if your user matches the level, role and permissions required by this project.',
  },
  lockErrorLicense: {
    id: 'project.tasks.lock_error.license.title',
    defaultMessage: 'This project has a required license.',
  },
  lockErrorLicenseDescription: {
    id: 'project.tasks.lock_error.license.description',
    defaultMessage: 'Please accept this license in order to collaborate in this project. ',
  },
  acceptLicense: {
    id: 'project.tasks.lock_error.license.accept',
    defaultMessage: 'Accept',
  },
  cancel: {
    id: 'project.tasks.lock_error.cancel',
    defaultMessage: 'Cancel',
  },
  anotherLockedTask: {
    id: 'project.tasks.lock_error.another_project',
    defaultMessage: 'We found another mapping task already locked by you',
  },
  anotherProjectLockTextSingular: {
    id: 'project.tasks.lock_error.another_project.description.singular',
    defaultMessage:
      'It is on the Project #{project}. You will need to update the status of that task before you can map another task.',
  },
  anotherProjectLockTextPlural: {
    id: 'project.tasks.lock_error.another_project.description.plural',
    defaultMessage:
      'It is on the Project #{project}. You will need to update the status of that task before you can map another task.',
  },
  currentProjectLockTextSingular: {
    id: 'project.tasks.lock_error.current_project.description.singular',
    defaultMessage:
      'The task #{taskId} was previously locked by you. You will need to update the status of that task before you can map another task.',
  },
  currentProjectLockTextPlural: {
    id: 'project.tasks.lock_error.current_project.description.plural',
    defaultMessage:
      'Some tasks were previously locked by you on this project. You will need to update the status of those tasks before you can map another task.',
  },
  goToProject: {
    id: 'project.tasks.lock_error.go_to_project.button',
    defaultMessage: 'Go to Project #{project}',
  },
  workOnTasksSingular: {
    id: 'project.tasks.lock_error.work_on_tasks.singular.button',
    defaultMessage: '{mapOrValidate} that task',
  },
  workOnTasksPlural: {
    id: 'project.tasks.lock_error.work_on_tasks.plural.button',
    defaultMessage: '{mapOrValidate} those tasks',
  },
  legend: {
    id: 'project.tasks.map.legend',
    defaultMessage: 'Legend',
  },
  typesOfMapping: {
    id: 'project.typesOfMapping',
    defaultMessage: 'Types of Mapping',
  },
  editor: {
    id: 'project.editor',
    defaultMessage: 'Editor',
  },
  selectEditor: {
    id: 'project.editor.select',
    defaultMessage: 'Select editor',
  },
  filterPlaceholder: {
    id: 'project.input.placeholders.filter',
    defaultMessage: 'Filter tasks by id or username',
  },
  reloadEditor: {
    id: 'project.editor.reload_editor',
    defaultMessage: 'Reload editor',
  },
  openEditor: {
    id: 'project.editor.open_editor',
    defaultMessage: 'Open editor',
  },
  showSidebar: {
    id: 'project.sidebar.show',
    defaultMessage: 'Show sidebar',
  },
  sessionAboutToExpireTitle: {
    id: 'project.sidebar.lockTimeAboutToExpire.title',
    defaultMessage: 'Extend session for this task',
  },
  sessionAboutToExpireDescription: {
    id: 'project.sidebar.lockTimeAboutToExpire.description',
    defaultMessage:
      'Your session of two hours is about to expire. Do you want to extend your time for this session to continue working on this task?',
  },
  extendTime: {
    id: 'project.sidebar.extendTime',
    defaultMessage: 'Extend session',
  },
  sessionExtended: {
    id: 'project.sidebar.sessionExtended',
    defaultMessage: 'Your session has been extended',
  },
  sessionExtensionError: {
    id: 'project.sidebar.sessionExtensionError',
    defaultMessage: 'An error occurred while extending your session.',
  },
  sessionExpiredTitle: {
    id: 'project.sidebar.sessionExpired.title',
    defaultMessage: 'Your session has expired',
  },
  sessionExpiredDescription: {
    id: 'project.sidebar.sessionExpired.description',
    defaultMessage:
      'Do you want to relock the tasks to extend the session so that you can update the status of the {count, plural, =1 {task} other{tasks}}?',
  },
  relockTask: {
    id: 'project.sidebar.relockTask',
    defaultMessage: 'Relock {count, plural, =1 {task} other{tasks}}',
  },
  taskRelocked: {
    id: 'project.sidebar.taskRelocked',
    defaultMessage: 'Your {count, plural, =1 {task has} other{tasks have}} been relocked.',
  },
  taskRelockError: {
    id: 'project.sidebar.taskRelockError',
    defaultMessage:
      'An error occurred while relocking your {count, plural, =1 {task} other{tasks}}.',
  },
  hideSidebar: {
    id: 'project.sidebar.hide',
    defaultMessage: 'Hide sidebar',
  },
  timeToUnlock: {
    id: 'project.sidebar.timeToUnlock',
    defaultMessage: 'Time available for you to complete work on this task',
  },
  task: {
    id: 'project.task',
    defaultMessage: 'Task',
  },
  tasks: {
    id: 'project.tasks',
    defaultMessage: 'Tasks',
  },
  taskId: {
    id: 'project.taskId',
    defaultMessage: 'Task #{id}',
  },
  instructions: {
    id: 'project.instructions',
    defaultMessage: 'Instructions',
  },
  projectIsArchived: {
    id: 'project.isArchived',
    defaultMessage:
      'This project is archived and read-only. You can view the project, but you cannot update tasks.',
  },
  enforcedRandomTaskSelection: {
    id: 'project.enforcedRandomTaskSelection',
    defaultMessage:
      "This project has enforced random task selection for mapping. When you click the 'Map a task' button, a random task will be presented for mapping.",
  },
  changesetComment: {
    id: 'project.changesetComment',
    defaultMessage: 'Changeset comment',
  },
  contributions: {
    id: 'project.contributions',
    defaultMessage: 'contributions',
  },
  registered: {
    id: 'project.contributions.registered',
    defaultMessage: 'Registered on',
  },
  imagery: {
    id: 'project.imagery',
    defaultMessage: 'Imagery',
  },
  customTMSLayer: {
    id: 'project.imagery.tms',
    defaultMessage: 'Custom TMS Layer',
  },
  customWMSLayer: {
    id: 'project.imagery.wms',
    defaultMessage: 'Custom WMS Layer',
  },
  customWMTSLayer: {
    id: 'project.imagery.wmts',
    defaultMessage: 'Custom WMTS Layer',
  },
  customLayer: {
    id: 'project.imagery.customLayer',
    defaultMessage: 'Custom Layer',
  },
  noImageryDefined: {
    id: 'project.imagery.noDefined',
    defaultMessage: 'Any available source',
  },
  copyImageryURL: {
    id: 'project.imagery.copy',
    defaultMessage: 'Copy imagery URL',
  },
  mapATask: {
    id: 'project.selectTask.footer.button.mapRandomTask',
    defaultMessage: 'Map a task',
  },
  mapSelectedTask: {
    id: 'project.selectTask.footer.button.mapSelectedTask',
    defaultMessage: 'Map selected task',
  },
  mapAnotherTask: {
    id: 'project.selectTask.footer.button.mapAnotherTask',
    defaultMessage: 'Map another task',
  },
  validateATask: {
    id: 'project.selectTask.footer.button.validateRandomTask',
    defaultMessage: 'Validate a task',
  },
  validateSelectedTask: {
    id: 'project.selectTask.footer.button.validateSelectedTask',
    defaultMessage:
      '{number, plural, one {Validate selected task} other {Validate # selected tasks}}',
  },
  validateAnotherTask: {
    id: 'project.selectTask.footer.button.validateAnotherTask',
    defaultMessage: 'Validate another task',
  },
  selectAnotherProject: {
    id: 'project.selectTask.footer.button.selectAnotherProject',
    defaultMessage: 'Select another project',
  },
  resumeMapping: {
    id: 'project.selectTask.footer.button.resumeMapping',
    defaultMessage: 'Resume mapping',
  },
  resumeValidation: {
    id: 'project.selectTask.footer.button.resumeValidation',
    defaultMessage: 'Resume validation',
  },
  taskLastUpdate: {
    id: 'project.tasks.list.lastUpdate',
    defaultMessage: 'Last updated by {user}',
  },
  seeTaskHistory: {
    id: 'project.tasks.list.details',
    defaultMessage: 'See task history',
  },
  zoomToTask: {
    id: 'project.tasks.list.zoom',
    defaultMessage: 'Zoom map to task',
  },
  copyTaskLink: {
    id: 'project.tasks.list.copyLink',
    defaultMessage: 'Copy task link',
  },
  taskLinkCopied: {
    id: 'project.tasks.list.linkCopied',
    defaultMessage: 'Task link copied to the clipboard',
  },
  taskStatus_PRIORITY_AREAS: {
    id: 'project.tasks.priority_areas',
    defaultMessage: 'Priority areas',
  },
  taskStatus_READY: {
    id: 'project.tasks.status.ready',
    defaultMessage: 'Available for mapping',
  },
  taskStatus_MAPPED: {
    id: 'project.tasks.status.mapped',
    defaultMessage: 'Ready for validation',
  },
  taskStatus_LOCKED: {
    id: 'project.tasks.status.locked',
    defaultMessage: 'Locked',
  },
  taskStatus_LOCKED_FOR_MAPPING: {
    id: 'project.tasks.status.lockedForMapping',
    defaultMessage: 'Locked for mapping',
  },
  taskStatus_LOCKED_FOR_VALIDATION: {
    id: 'project.tasks.status.lockedForValidation',
    defaultMessage: 'Locked for validation',
  },
  taskStatus_VALIDATED: {
    id: 'project.tasks.status.validated',
    defaultMessage: 'Finished',
  },
  taskStatus_INVALIDATED: {
    id: 'project.tasks.status.invalidated',
    defaultMessage: 'More mapping needed',
  },
  taskStatus_BADIMAGERY: {
    id: 'project.tasks.status.badImagery',
    defaultMessage: 'Unavailable',
  },
  taskStatus_SPLIT: {
    id: 'project.tasks.status.split',
    defaultMessage: 'Split',
  },
  sortById: {
    id: 'project.tasks.sorting.id',
    defaultMessage: 'Sort by task number',
  },
  sortByMostRecentlyUpdate: {
    id: 'project.tasks.sorting.date',
    defaultMessage: 'Most recently updated',
  },
  sortByLeastRecentlyUpdate: {
    id: 'project.tasks.sorting.date.reverse',
    defaultMessage: 'Least recently updated',
  },
  filterAll: {
    id: 'project.tasks.filter.all',
    defaultMessage: 'All',
  },
  filterReadyToValidate: {
    id: 'project.tasks.filter.readyToValidate',
    defaultMessage: 'Ready for validation',
  },
  filterReadyToMap: {
    id: 'project.tasks.filter.readyToMap',
    defaultMessage: 'Available for mapping',
  },
  noTasksFound: {
    id: 'project.tasks.filter.noTasksFound',
    defaultMessage: 'No tasks were found.',
  },
  readTaskComments: {
    id: 'project.tasks.readComments',
    defaultMessage: 'Please check the history tab for relevant comments.',
  },
  completion: {
    id: 'project.tasks.action.completion',
    defaultMessage: 'Completion',
  },
  history: {
    id: 'project.tasks.action.history',
    defaultMessage: 'History',
  },
  taskHistoryComments: {
    id: 'project.tasks.history.comments',
    defaultMessage: 'Comments',
  },
  taskHistoryActivities: {
    id: 'project.tasks.history.activities',
    defaultMessage: 'Activities',
  },
  taskHistoryAll: {
    id: 'project.tasks.history.all',
    defaultMessage: 'All',
  },
  copyComment: {
    id: 'project.tasks.action.comments.copy',
    defaultMessage: 'Copy comment',
  },
  copyCommentToAll: {
    id: 'project.tasks.action.comments.copy_to_all',
    defaultMessage: 'To all tasks',
  },
  copyCommentToINVALIDATED: {
    id: 'project.tasks.action.comments.copy_to_invalidated',
    defaultMessage: 'To tasks marked as "No"',
  },
  copyCommentToVALIDATED: {
    id: 'project.tasks.action.comments.copy_to_validated',
    defaultMessage: 'To tasks marked as "Yes"',
  },
  resources: {
    id: 'project.tasks.action.resources',
    defaultMessage: 'Resources',
  },
  finishMappingTitle: {
    id: 'project.tasks.action.finish_mapping.title',
    defaultMessage: 'Once you have finished mapping',
  },
  instructionsSelect: {
    id: 'project.tasks.action.instructions.select_task',
    defaultMessage: 'Select one of the options below that matches your edit status',
  },
  instructionTabDescription: {
    id: 'project.tasks.tab.instructions.description',
    defaultMessage: 'Read the task guidelines and mapping steps before you begin.',
  },
  historyTabDescription: {
    id: 'project.tasks.tab.history.description',
    defaultMessage: 'View past mapping and validation activity, including comments.',
  },
  completionTabDescription: {
    id: 'project.tasks.tab.completion.description',
    defaultMessage: 'Leave comments, unlock the task, and update its status.',
  },
  resourcesTabDescription: {
    id: 'project.tasks.tab.resources.description',
    defaultMessage: 'Access reference materials, links, and supporting data.',
  },
  otherTabs: {
    id: 'project.tasks.tab.heading',
    defaultMessage: 'Other tabs',
  },

  writeComment: {
    id: 'project.input.placeholder.write_comment',
    defaultMessage: 'Write a comment',
  },
  instructionsComment: {
    id: 'project.tasks.action.instructions.leave_comment',
    defaultMessage: 'Leave a comment (optional)',
  },
  instructionsSubmit: {
    id: 'project.tasks.action.instructions.submit_task',
    defaultMessage: 'Submit your work',
  },
  comment: {
    id: 'project.tasks.action.comment.title',
    defaultMessage: 'Comment',
  },
  redirectToPreviousProject: {
    id: 'project.tasks.action.redirectToPreviousProject',
    defaultMessage: 'Redirect to previous project #{projectId}',
  },
  commentPlaceholder: {
    id: 'project.tasks.action.comment.input.placeholder',
    defaultMessage: 'Write a comment on this task',
  },
  editStatus: {
    id: 'project.tasks.action.selection.title',
    defaultMessage: 'Task status',
  },
  revertVALIDATED: {
    id: 'project.tasks.action.invalidate',
    defaultMessage: 'Request revalidation',
  },
  confirmRevertVALIDATED: {
    id: 'project.tasks.action.invalidate.confirmation',
    defaultMessage: 'Task status will be changed to "Ready for validation".',
  },
  revertBADIMAGERY: {
    id: 'project.tasks.action.set_as_ready',
    defaultMessage: 'Request mapping',
  },
  confirmRevertBADIMAGERY: {
    id: 'project.tasks.action.set_as_ready.confirmation',
    defaultMessage: 'Task status will be changed to "Available for mapping".',
  },
  proceed: {
    id: 'project.tasks.action.proceed.confirmation',
    defaultMessage: 'Do want to proceed?',
  },
  yes: {
    id: 'project.tasks.action.confirmation.yes',
    defaultMessage: 'Yes',
  },
  no: {
    id: 'project.tasks.action.confirmation.no',
    defaultMessage: 'No',
  },
  mappedQuestion: {
    id: 'project.tasks.action.options.mapped_question',
    defaultMessage: 'Is this task completely mapped?',
  },
  validatedQuestion: {
    id: 'project.tasks.action.options.validated_question',
    defaultMessage:
      '{number, plural, one {Is this task well mapped?} other {Are these tasks well mapped?}}',
  },
  complete: {
    id: 'project.tasks.action.options.complete',
    defaultMessage: 'Yes',
  },
  validMapping: {
    id: 'project.tasks.action.options.valid_mapping',
    defaultMessage: 'Task well mapped, thanks for mapping',
  },
  incomplete: {
    id: 'project.tasks.action.options.incomplete',
    defaultMessage: 'No',
  },
  invalidMapping: {
    id: 'project.tasks.action.options.invalid_mapping',
    defaultMessage:
      'More work is required to complete this task. Please carefully read the comment section for further information.',
  },
  badImagery: {
    id: 'project.tasks.action.options.bad_imagery',
    defaultMessage: 'The imagery is bad',
  },
  splitTask: {
    id: 'project.tasks.action.split_task',
    defaultMessage: 'Split task',
  },
  splitTaskError: {
    id: 'project.tasks.action.split_task.error',
    defaultMessage: 'It was not possible to split the task',
  },
  splitTaskErrorDescription: {
    id: 'project.tasks.action.split_task.error.description',
    defaultMessage: 'This task is already too small and can not be split.',
  },
  splitTaskGenericError: {
    id: 'project.tasks.action.split_task.error.generic',
    defaultMessage: 'An error occured while splitting the task.',
  },
  selectAnotherTask: {
    id: 'project.tasks.action.select_another_task',
    defaultMessage: 'Select another task',
  },
  stopMappingError: {
    id: 'project.tasks.action.stop_mapping.error',
    defaultMessage: 'An error occured while stopping mapping.',
  },
  stopValidation: {
    id: 'project.tasks.action.stop_validation',
    defaultMessage: 'Stop validation',
  },
  stopValidationError: {
    id: 'project.tasks.action.stop_validation.error',
    defaultMessage: 'An error occured while stopping validation.',
  },
  tasksMap: {
    id: 'project.tasks.action.tasks_map',
    defaultMessage: 'Tasks map',
  },
  submitTask: {
    id: 'project.tasks.action.submit_task',
    defaultMessage: 'Submit task',
  },
  submitTasks: {
    id: 'project.tasks.action.submit_tasks',
    defaultMessage: 'Submit tasks',
  },
  submitTaskError: {
    id: 'project.tasks.action.submit_task.error',
    defaultMessage:
      'An error occured while submitting your {numTasks, plural, =1 {task} other {tasks}}.',
  },
  taskActivity: {
    id: 'project.tasks.history.title',
    defaultMessage: 'Task {n}',
  },
  taskUnavailable: {
    id: 'project.tasks.history.unavailable',
    defaultMessage: 'Task unavailable',
  },
  taskSplitDescription: {
    id: 'project.tasks.history.split.description',
    defaultMessage: 'The task {id} was split and its history is not available anymore',
  },
  taskData: {
    id: 'project.tasks.activity.data.links',
    defaultMessage: 'Task data',
  },
  projectId: {
    id: 'project.tasks.activity.project_id',
    defaultMessage: 'Project #{id}',
  },
  overpassDownload: {
    id: 'project.tasks.activity.overpass.download',
    defaultMessage: 'Download from Overpass',
  },
  overpassVisualization: {
    id: 'project.tasks.activity.overpass.visualization',
    defaultMessage: 'Visualize with Overpass',
  },
  projectData: {
    id: 'project.resources.data',
    defaultMessage: "Project's data",
  },
  changesets: {
    id: 'project.resources.changesets',
    defaultMessage: 'Changesets',
  },
  selectTask: {
    id: 'project.resources.changesets.select_task',
    defaultMessage: 'Select task',
  },
  entireProject: {
    id: 'project.resources.changesets.entire_project',
    defaultMessage: 'Entire project',
  },
  seeTaskChangesets: {
    id: 'project.resources.changesets.task',
    defaultMessage: "See task's changesets",
  },
  taskOnOSMCha: {
    id: 'project.tasks.activity.osmcha',
    defaultMessage: 'View changesets in OSMCha',
  },
  taskHistoryComment: {
    id: 'project.tasks.history.comment',
    defaultMessage: 'commented',
  },
  taskDetailFetchError: {
    id: 'project.tasks.history.taskDetailFetchError',
    defaultMessage: 'An error occured while fetching the task details.',
  },
  noCommentsYet: {
    id: 'project.tasks.history.noCommentsYet',
    defaultMessage: 'No comments have been made on the task yet.',
  },
  noActivitiesToDisplay: {
    id: 'project.tasks.history.nothingToDisplay',
    defaultMessage: 'No comments/activities have been made on this task yet.',
  },
  taskHistoryLockedMapping: {
    id: 'project.tasks.history.lockedmapping',
    defaultMessage: 'locked for mapping',
  },
  taskHistoryLockedValidation: {
    id: 'project.tasks.history.lockedvalidation',
    defaultMessage: 'locked for validation',
  },
  taskHistoryAutoUnlockedMapping: {
    id: 'project.tasks.history.autounlockedmapping',
    defaultMessage: 'automatically unlocked for mapping',
  },
  taskHistoryAutoUnlockedValidation: {
    id: 'project.tasks.history.autounlockedvalidation',
    defaultMessage: 'automatically unlocked for validation',
  },
  taskHistoryExtendedForMapping: {
    id: 'project.tasks.history.extendedForMapping',
    defaultMessage: 'extended the lock session for mapping',
  },
  taskHistoryExtendedForValidation: {
    id: 'project.tasks.history.extendedForValidation',
    defaultMessage: 'extended the lock session for validation',
  },
  taskHistoryBadImagery: {
    id: 'project.tasks.history.badimagery',
    defaultMessage: 'marked as unavailable',
  },
  taskHistoryMapped: {
    id: 'project.tasks.history.mapped',
    defaultMessage: 'marked as mapped',
  },
  taskHistoryValidated: {
    id: 'project.tasks.history.validated',
    defaultMessage: 'marked as validated',
  },
  taskHistoryInvalidated: {
    id: 'project.tasks.history.invalidated',
    defaultMessage: 'marked as more mapping needed',
  },
  taskHistorySplit: {
    id: 'project.tasks.history.split',
    defaultMessage: 'split a task',
  },
  taskHistoryReady: {
    id: 'project.tasks.history.ready',
    defaultMessage: 'marked as ready for mapping',
  },
  map: {
    id: 'project.tasks.action.map',
    defaultMessage: 'Map',
  },
  mapped: {
    id: 'project.tasks.action.mapped',
    defaultMessage: 'Mapped',
  },
  validate: {
    id: 'project.tasks.action.validate',
    defaultMessage: 'Validate',
  },
  validated: {
    id: 'project.tasks.action.validated',
    defaultMessage: 'Validated',
  },
  total: {
    id: 'project.tasks.number.total',
    defaultMessage: 'Total',
  },
  lockedBy: {
    id: 'project.tasks.locked_by_user',
    defaultMessage: '{lockStatus} by {user}',
  },
  taskExtraInfo: {
    id: 'project.tasks.extra_information.title',
    defaultMessage: 'Specific task information',
  },
  userFilterDefaultLabel: {
    id: 'project.users.all',
    defaultMessage: 'All users',
  },
  mappingLevelALL: {
    id: 'project.level.all',
    defaultMessage: 'All levels',
  },
  mappingLevelADVANCED: {
    id: 'project.level.advanced',
    defaultMessage: 'Advanced',
  },
  mappingLevelINTERMEDIATE: {
    id: 'project.level.intermediate',
    defaultMessage: 'Intermediate',
  },
  mappingLevelBEGINNER: {
    id: 'project.level.beginner',
    defaultMessage: 'Beginner',
  },
  mappingLevelNEWUSER: {
    id: 'project.level.new_users',
    defaultMessage: 'New users',
  },
  statistics: {
    id: 'project.contributions.stats',
    defaultMessage: 'Statistics',
  },
  mappedByUser: {
    id: 'project.contributions.user.select.mapped',
    defaultMessage: 'Select tasks mapped by {username}',
  },
  validatedByUser: {
    id: 'project.contributions.user.select.validated',
    defaultMessage: 'Select tasks validated by {username}',
  },
  allUserTasks: {
    id: 'project.contributions.user.select.all',
    defaultMessage: 'Select all tasks mapped or validated by {username}',
  },
  permissionErrorTitle: {
    id: 'project.permissions.error.title',
    defaultMessage: 'You are not ready to work on this project...',
  },
  permissionError_userLevelToValidate: {
    id: 'project.permissions.error.userLevelToValidate',
    defaultMessage:
      'Only users with intermediate or advanced experience level can validate this project.',
  },
  permissionError_userLevelToMap: {
    id: 'project.permissions.error.userLevelToMap',
    defaultMessage:
      'Only users with intermediate or advanced experience level can map this project.',
  },
  permissionError_userIsNotValidationTeamMember: {
    id: 'project.permissions.error.userIsNotValidationTeamMember',
    defaultMessage:
      'You need to be member of one of the validation teams to be able to validate this project.',
  },
  permissionError_userIsNotMappingTeamMember: {
    id: 'project.permissions.error.userIsNotMappingTeamMember',
    defaultMessage:
      'You need to be member of one of the mapping teams to be able to map this project.',
  },
  infoBox: {
    id: 'project.detail.sandbox',
    defaultMessage: 'Sandbox(Practice)',
  },
  infoBoxTooltip: {
    id: 'project.detail.sandbox.tooltip',
    defaultMessage: 'This is a training project. Edits will not be saved to OpenStreetMap.',
  },
  osmDataControlsTitle: {
    id: 'project.tasks.osm_data_controls.title',
    defaultMessage: 'OSM Data Controls',
  },
  osmDataControlsOpacityDescription: {
    id: 'project.tasks.osm_data_controls.opacity.description',
    defaultMessage: 'Adjust OSM data layer opacity',
  },
  osmDataControlsOpacityHidden: {
    id: 'project.tasks.osm_data_controls.opacity.hidden',
    defaultMessage: '0% (Hidden)',
  },
  osmDataControlsOpacitySolid: {
    id: 'project.tasks.osm_data_controls.opacity.solid',
    defaultMessage: '100% (Solid)',
  },
  osmDataControlsFetching: {
    id: 'project.tasks.osm_data_controls.fetching',
    defaultMessage: 'Fetching OSM features...',
  },
  osmDataControlsErrorTitle: {
    id: 'project.tasks.osm_data_controls.error.title',
    defaultMessage: 'Error Loading Features',
  },
  osmDataControlsErrorDescription: {
    id: 'project.tasks.osm_data_controls.error.description',
    defaultMessage: 'Failed to fetch OSM features for this task.',
  },
  osmDataControlsReset: {
    id: 'project.tasks.osm_data_controls.reset',
    defaultMessage: 'Reset',
  },
  osmDataControlsLayerTitle: {
    id: 'project.tasks.osm_data_controls.layer.title',
    defaultMessage: 'OSM Features Layer',
  },
  osmDataControlsLayerDescriptionInitial: {
    id: 'project.tasks.osm_data_controls.layer.description.initial',
    defaultMessage: 'Load and display existing OpenStreetMap features.',
  },
  osmDataControlsLayerDescriptionReady: {
    id: 'project.tasks.osm_data_controls.layer.description.ready',
    defaultMessage: 'OSM features are loaded and ready.',
  },
  osmDataControlsLoadButton: {
    id: 'project.tasks.osm_data_controls.load.button',
    defaultMessage: 'Load OSM Features',
  },
  osmDataControlsShowButton: {
    id: 'project.tasks.osm_data_controls.show.button',
    defaultMessage: 'Show OSM Features',
  },
  osmDataControlsHideTitle: {
    id: 'project.tasks.osm_data_controls.hide.title',
    defaultMessage: 'Hide OSM features',
  },
  osmDataControlsShowTitle: {
    id: 'project.tasks.osm_data_controls.show.title',
    defaultMessage: 'Show OSM features',
  },
  invalidationChoropleth: {
    id: 'project.tasks.map.invalidationChoropleth',
    defaultMessage: 'Legend',
  },
  invalidationChoroplethToggle: {
    id: 'project.tasks.map.invalidationChoropleth.toggle',
    defaultMessage: 'Show invalidation heatmap',
  },
  invalidationChoroplethToggleOff: {
    id: 'project.tasks.map.invalidationChoropleth.toggle.off',
    defaultMessage: 'Hide invalidation heatmap',
  },
  invalidationChoroplethLoading: {
    id: 'project.tasks.map.invalidationChoropleth.loading',
    defaultMessage: 'Loading invalidation data...',
  },
  invalidatedTasksLoadingError: {
    id: 'project.tasks.map.invalidationChoropleth.loading.error',
    defaultMessage: 'An error occured while loading the invalidation counts for the project',
  },
  invalidationChoroplethLegendTitle: {
    id: 'project.tasks.map.invalidationChoropleth.legend.title',
    defaultMessage: 'Invalidation count',
  },
  invalidationChoroplethNone: {
    id: 'project.tasks.map.invalidationChoropleth.legend.none',
    defaultMessage: 'Never invalidated',
  },
  invalidationChoroplethLow: {
    id: 'project.tasks.map.invalidationChoropleth.legend.low',
    defaultMessage: '1–2 times',
  },
  invalidationChoroplethMedium: {
    id: 'project.tasks.map.invalidationChoropleth.legend.medium',
    defaultMessage: '3–5 times',
  },
  invalidationChoroplethHigh: {
    id: 'project.tasks.map.invalidationChoropleth.legend.high',
    defaultMessage: '6+ times',
  },
  invalidationCountTooltip: {
    id: 'project.tasks.map.invalidationChoropleth.tooltip.count',
    defaultMessage:
      '{count, plural, =0 {Never invalidated} one {Invalidated # time} other {Invalidated # times}}',
  },
  invalidationChoroplethRampHint: {
    id: 'project.tasks.map.invalidationChoropleth.legend.rampHint',
    defaultMessage: 'Colour blends continuously between stops',
  },
  // Task assignment
  assignedForMapping: {
    id: 'project.tasks.assignment.mapping',
    defaultMessage: 'Mapping assigned to {assignee}',
  },
  assignedForValidation: {
    id: 'project.tasks.assignment.validation',
    defaultMessage: 'Validation assigned to {assignee}',
  },
  assigneeTeam: {
    id: 'project.tasks.assignment.assignee.team',
    defaultMessage: '{name} (team)',
  },
  legendAssignedToMe: {
    id: 'project.tasks.map.legend.assigned_to_me',
    defaultMessage: 'Assigned to you or your team',
  },
  legendAssignedToOther: {
    id: 'project.tasks.map.legend.assigned_to_other',
    defaultMessage: 'Assigned to someone else',
  },
  filterAssignedToMe: {
    id: 'project.tasks.filter.assigned_to_me',
    defaultMessage: 'Assigned to me',
  },
  assignedToOtherWarning: {
    id: 'project.tasks.assignment.other.warning',
    defaultMessage:
      '{count, plural, one {This task is} other {Some of these tasks are}} assigned to {assignees}. You can still work on {count, plural, one {it} other {them}}, but the project manager meant {count, plural, one {it} other {them}} for someone else.',
  },
  assignedToOtherBlocked: {
    id: 'project.tasks.assignment.other.blocked',
    defaultMessage:
      '{count, plural, one {This task is} other {Some of these tasks are}} assigned to {assignees}. In this project only the assignee can work on assigned tasks.',
  },
  noTasksLeftForUser: {
    id: 'project.tasks.assignment.other.none_left',
    defaultMessage:
      'All the available tasks are assigned to other people, and in this project only the assignee can work on assigned tasks. Ask a project manager to assign a task to you.',
  },
  assignTasksMode: {
    id: 'project.tasks.assignment.mode.enter',
    defaultMessage: 'Assign tasks',
  },
  exitAssignMode: {
    id: 'project.tasks.assignment.mode.exit',
    defaultMessage: 'Done assigning',
  },
  assignModeHint: {
    id: 'project.tasks.assignment.mode.hint',
    defaultMessage: 'Click tasks on the map or in the list to add them to the selection.',
  },
  selectTasksInPriorityAreas: {
    id: 'project.tasks.assignment.select.priority_areas',
    defaultMessage: 'Select tasks in priority areas',
  },
  selectUnassigned_MAPPING: {
    id: 'project.tasks.assignment.select.unassigned.mapping',
    defaultMessage: 'Select unassigned tasks to map',
  },
  selectUnassigned_VALIDATION: {
    id: 'project.tasks.assignment.select.unassigned.validation',
    defaultMessage: 'Select unassigned tasks to validate',
  },
  noUnassignedTasks: {
    id: 'project.tasks.assignment.select.unassigned.none',
    defaultMessage: 'No unassigned tasks are waiting for this stage.',
  },
  clearSelection: {
    id: 'project.tasks.assignment.select.clear',
    defaultMessage: 'Clear selection',
  },
  selectedTasksCount: {
    id: 'project.tasks.assignment.selected_count',
    defaultMessage: '{number, plural, one {# task selected} other {# tasks selected}}',
  },
  noTasksInPriorityAreas: {
    id: 'project.tasks.assignment.select.priority_areas.none',
    defaultMessage: 'No tasks overlap the priority areas.',
  },
  assignSelectedTasks: {
    id: 'project.tasks.assignment.assign_selected',
    defaultMessage: 'Assign {number, plural, one {# task} other {# tasks}}',
  },
  unassignSelectedTasks: {
    id: 'project.tasks.assignment.unassign_selected',
    defaultMessage: 'Unassign {number, plural, one {# task} other {# tasks}}',
  },
  assignToUser: {
    id: 'project.tasks.assignment.modal.user',
    defaultMessage: 'User',
  },
  assignToTeam: {
    id: 'project.tasks.assignment.modal.team',
    defaultMessage: 'Team',
  },
  assignStage: {
    id: 'project.tasks.assignment.modal.stage',
    defaultMessage: 'Assign for',
  },
  stage_MAPPING: {
    id: 'project.tasks.assignment.stage.mapping',
    defaultMessage: 'Mapping',
  },
  stage_VALIDATION: {
    id: 'project.tasks.assignment.stage.validation',
    defaultMessage: 'Validation',
  },
  stage_BOTH: {
    id: 'project.tasks.assignment.stage.both',
    defaultMessage: 'Mapping and validation',
  },
  searchUsers: {
    id: 'project.tasks.assignment.modal.search_users',
    defaultMessage: 'Search for a user...',
  },
  searchTeams: {
    id: 'project.tasks.assignment.modal.search_teams',
    defaultMessage: 'Search for a team...',
  },
  projectTeams: {
    id: 'project.tasks.assignment.modal.project_teams',
    defaultMessage: 'Teams on this project',
  },
  otherTeams: {
    id: 'project.tasks.assignment.modal.other_teams',
    defaultMessage: 'Other teams',
  },
  noOptions: {
    id: 'project.tasks.assignment.modal.no_options',
    defaultMessage: 'No matches',
  },
  notifyAssignees: {
    id: 'project.tasks.assignment.modal.notify',
    defaultMessage: 'Notify the assignee (team assignments notify every active member)',
  },
  stageDoneWarning: {
    id: 'project.tasks.assignment.modal.stage_done',
    defaultMessage:
      '{number, plural, one {# selected task has} other {# selected tasks have}} already passed this stage, so the assignee will have nothing to do on {number, plural, one {it} other {them}}.',
  },
  stageAssignedWarning: {
    id: 'project.tasks.assignment.modal.stage_assigned',
    defaultMessage:
      '{number, plural, one {# selected task already has} other {# selected tasks already have}} an assignee for this stage, who will be replaced.',
  },
  assign: {
    id: 'project.tasks.assignment.modal.assign',
    defaultMessage: 'Assign',
  },
  unassign: {
    id: 'project.tasks.assignment.modal.unassign',
    defaultMessage: 'Unassign',
  },
  done: {
    id: 'project.tasks.assignment.modal.done',
    defaultMessage: 'Done',
  },
  assignSuccess: {
    id: 'project.tasks.assignment.success',
    defaultMessage: '{number, plural, one {# task assigned} other {# tasks assigned}}',
  },
  assignWarningsTitle: {
    id: 'project.tasks.assignment.warnings.title',
    defaultMessage: 'Tasks assigned, but check this:',
  },
  warning_AssigneeMappingLevelTooLow: {
    id: 'project.tasks.assignment.warning.mapping_level',
    defaultMessage:
      "The assignee's mapping level is below what this project requires, so they may not be able to work on these tasks yet.",
  },
  warning_AssigneeIsMapper: {
    id: 'project.tasks.assignment.warning.assignee_is_mapper',
    defaultMessage:
      'The assignee mapped some of these tasks, so they will not be able to validate them.',
  },
  assignError_InvalidData: {
    id: 'project.tasks.assignment.error.invalid_data',
    defaultMessage: 'The assignment request was not valid. Check the selection and try again.',
  },
  assignError_UserBlocked: {
    id: 'project.tasks.assignment.error.user_blocked',
    defaultMessage: 'This user is blocked and cannot be assigned tasks.',
  },
  assignError_AssigneeNotPermitted: {
    id: 'project.tasks.assignment.error.not_permitted',
    defaultMessage:
      'This user cannot work on this project. Add them (or one of their teams) to the project first.',
  },
  assignError_TeamNotOnProject: {
    id: 'project.tasks.assignment.error.team_not_on_project',
    defaultMessage:
      'This project only allows its teams to work on it. Add the team to the project with a suitable role first.',
  },
  assignError_UserPermissionError: {
    id: 'project.tasks.assignment.error.permission',
    defaultMessage: 'Only managers of this project can assign tasks.',
  },
  assignErrorGeneric: {
    id: 'project.tasks.assignment.error.generic',
    defaultMessage: 'The tasks could not be assigned. Please try again.',
  },
  unassignTitle: {
    id: 'project.tasks.assignment.unassign.title',
    defaultMessage: 'Unassign {number, plural, one {# task} other {# tasks}}',
  },
  unassignDescription: {
    id: 'project.tasks.assignment.unassign.description',
    defaultMessage: 'Remove the assignment of the selected tasks for:',
  },
  unassignSuccess: {
    id: 'project.tasks.assignment.unassign.success',
    defaultMessage:
      '{number, plural, =0 {No assignments removed} one {# assignment removed} other {# assignments removed}}',
  },
  unassignError: {
    id: 'project.tasks.assignment.unassign.error',
    defaultMessage: 'The assignments could not be removed. Please try again.',
  },
});
