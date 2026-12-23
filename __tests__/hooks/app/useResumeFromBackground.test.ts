import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useResumeFromBackground } from '@/hooks/app/useResumeFromBackground';

const onResume = jest.fn();

beforeEach(() => {
  jest.mocked(AppState.addEventListener).mockClear();
});

async function moveApp(...states: AppStateStatus[]) {
  await act(() => {
    for (const state of states) {
      for (const [, listener] of jest.mocked(AppState.addEventListener).mock.calls) listener(state);
    }
  });
}

test('runs once for each return from the background, not for a passing interruption', async () => {
  await renderHook(() => useResumeFromBackground(onResume));
  await moveApp('active', 'inactive', 'active');
  expect(onResume).not.toHaveBeenCalled();
  await moveApp('inactive', 'background', 'active', 'active');
  expect(onResume).toHaveBeenCalledTimes(1);
});

test('a pause the caller does not count as leaving is no return', async () => {
  let dialogUp = true;
  await renderHook(() => useResumeFromBackground(onResume, true, () => !dialogUp));
  await moveApp('background', 'active');
  expect(onResume).not.toHaveBeenCalled();
  dialogUp = false;
  await moveApp('background', 'active');
  expect(onResume).toHaveBeenCalledTimes(1);
});
