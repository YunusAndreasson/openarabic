import { describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { Provider } from 'react-redux';

import { setupTestStore } from '@/__tests__/helpers/testStore';
import { EditModeButton } from '@/components/playlist/EditModeButton';
import { STRINGS } from '@/constants/strings';
import { selectionFeedback } from '@/utils/haptics';

jest.mock('@/utils/haptics', () => ({ selectionFeedback: jest.fn() }));

describe('EditModeButton', () => {
  test('on iOS it says Edit, then Done', async () => {
    await render(
      <Provider store={setupTestStore()}>
        <EditModeButton type="playlist" />
      </Provider>,
    );
    await fireEvent.press(screen.getByText('Edit'));
    expect(screen.getByText('Done')).toBeTruthy();
    expect(selectionFeedback).toHaveBeenCalledTimes(1);
  });

  test('on Android the pencil ticks too', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await render(
      <Provider store={setupTestStore()}>
        <EditModeButton type="playlist" />
      </Provider>,
    );
    await fireEvent.press(screen.getByLabelText(STRINGS.EDIT_MODE_START_A11Y));
    expect(screen.getByLabelText(STRINGS.EDIT_MODE_DONE_A11Y)).toBeTruthy();
    expect(selectionFeedback).toHaveBeenCalledTimes(1);
  });
});
