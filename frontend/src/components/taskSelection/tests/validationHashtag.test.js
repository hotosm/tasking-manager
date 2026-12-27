import '@testing-library/jest-dom';
import { act, screen, waitFor } from '@testing-library/react';

import { TaskMapAction } from '../action';
import TaskSelectionFooter from '../footer';
import { store } from '../../../store';
import { openEditor } from '../../../utils/openEditor';
import { getProjectSummary } from '../../../network/tests/mockData/projects';
import { userMultipleLockedTasksDetails } from '../../../network/tests/mockData/userStats';
import tasksGeojson from '../../../utils/tests/snippets/tasksGeometry';
import {
  createComponentWithMemoryRouter,
  QueryClientProviders,
  ReduxIntlProviders,
  renderWithRouter,
} from '../../../utils/testWithIntl';

jest.mock('../../../utils/openEditor', () => ({
  ...jest.requireActual('../../../utils/openEditor'),
  openEditor: jest.fn(),
}));
jest.mock('../../editor', () => ({
  __esModule: true,
  default: ({ comment }) => <div data-testid="editor">{comment}</div>,
}));
jest.mock('../../rapidEditor', () => ({
  __esModule: true,
  default: ({ comment }) => <div data-testid="editor">{comment}</div>,
}));

const project = getProjectSummary(123);
const mappingComment = project.changesetComment;
const validationComment = `${mappingComment} #validation`;

beforeEach(() => {
  // the jest configuration resets the mocks before each test
  openEditor.mockReturnValue('?editor=ID');
});

describe('Changeset comment on the task action page', () => {
  const setup = (action, editor) =>
    renderWithRouter(
      <QueryClientProviders>
        <ReduxIntlProviders>
          <TaskMapAction
            project={project}
            tasks={tasksGeojson}
            activeTasks={userMultipleLockedTasksDetails.tasks}
            action={action}
            editor={editor}
          />
        </ReduxIntlProviders>
      </QueryClientProviders>,
    );

  it.each([
    ['VALIDATION', 'ID', validationComment],
    ['VALIDATION', 'RAPID', validationComment],
    ['MAPPING', 'ID', mappingComment],
    ['MAPPING', 'RAPID', mappingComment],
  ])('on %s is sent to the %s editor', async (action, editor, expected) => {
    setup(action, editor);
    expect((await screen.findByTestId('editor')).textContent).toBe(expected);
  });

  it('shows the validation hashtag on the instructions tab', async () => {
    const { user } = setup('VALIDATION', 'JOSM');
    await user.click(screen.getAllByRole('button', { name: /instructions/i })[0]);
    expect(screen.getByText(validationComment)).toBeInTheDocument();
  });
});

describe('Changeset comment when opening the editor from the footer', () => {
  beforeEach(() => {
    act(() => {
      store.dispatch({ type: 'SET_TOKEN', token: 'validToken' });
    });
  });

  it.each([
    ['validateATask', /validate a task/i, [11], validationComment],
    ['resumeValidation', /resume validation/i, [11], validationComment],
    ['mapATask', /map a task/i, [1], mappingComment],
    ['resumeMapping', /resume mapping/i, [1], mappingComment],
  ])('is correct for %s', async (taskAction, buttonName, selectedTasks, expected) => {
    const { user } = createComponentWithMemoryRouter(
      <ReduxIntlProviders>
        <TaskSelectionFooter
          defaultUserEditor="ID"
          project={project}
          selectedTasks={selectedTasks}
          taskAction={taskAction}
          tasks={tasksGeojson}
        />
      </ReduxIntlProviders>,
    );
    await user.click(screen.getByRole('button', { name: buttonName }));
    await waitFor(() => expect(openEditor).toHaveBeenCalled());
    expect(openEditor.mock.calls[0][1].changesetComment).toBe(expected);
  });
});
