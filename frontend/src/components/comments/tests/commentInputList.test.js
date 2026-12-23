import React, { useState } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import '@testing-library/jest-dom';
import userEvent from '@testing-library/user-event';

import { ReduxIntlProviders } from '../../../utils/testWithIntl';
import CommentInputField from '../commentInput';

const TestComment = ({ initialValue = '- test\n- ' }) => {
  const [comment, setComment] = useState(initialValue);

  return (
    <CommentInputField
      sessionKey="test-list"
      comment={comment}
      setComment={setComment}
      contributors={[]}
    />
  );
};
test('Enter exits an empty bullet list item', async () => {
  const { container } = render(
    <ReduxIntlProviders>
      <TestComment />
    </ReduxIntlProviders>,
  );
  const field = container.querySelector('textarea');
  act(() => field.focus());
  field.setSelectionRange(field.value.length, field.value.length);
  await act(async () => {
    await userEvent.keyboard('{Enter}');
  });
  expect(field.value).toBe('- test\n\n');
});
test.each(['* ', '+ ', '12. ', '2) ', '  - '])(
  'exits empty marker %s without affecting following text',
  async (marker) => {
    const preceding = `before\n\n${marker}item\n`;
    const initial = `${preceding}${marker}\nafter`;
    const { container } = render(
      <ReduxIntlProviders>
        <TestComment initialValue={initial} />
      </ReduxIntlProviders>,
    );
    const field = container.querySelector('textarea');
    act(() => field.focus());
    const caret = preceding.length + marker.length;
    field.setSelectionRange(caret, caret);
    await act(async () => {
      await userEvent.keyboard('{Enter}');
    });
    expect(field.value).toBe(`${preceding}\n\nafter`);
    expect(field.selectionStart).toBe(preceding.length + 1);
    expect(field.selectionEnd).toBe(field.selectionStart);
  },
);

test.each([
  ['nonempty', '- text', 6, 6, {}],
  ['selection', '- ', 0, 2, {}],
  ['caret inside', '-  ', 1, 1, {}],
  ['shift', '- ', 2, 2, { shiftKey: true }],
  ['composition', '- ', 2, 2, { isComposing: true }],
  ['fenced code', '```\n- ', 6, 6, {}],
  ['tilde fence', '~~~\n- ', 6, 6, {}],
  ['HTML block', '<pre>\n- ', 8, 8, {}],
  ['indented code', '    - ', 6, 6, {}],
  ['code in a list', '- text\n  ```\n  - ', 17, 17, {}],
])('does not intercept %s', (_name, initial, start, end, options) => {
  const { container } = render(
    <ReduxIntlProviders>
      <TestComment initialValue={initial} />
    </ReduxIntlProviders>,
  );
  const field = container.querySelector('textarea');
  act(() => field.focus());
  field.setSelectionRange(start, end);
  const listener = jest.fn();
  field.addEventListener('keydown', listener, true);
  fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, ...options });
  expect(listener).toHaveBeenCalled();
});
