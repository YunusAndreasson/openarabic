import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import { setupTestStore } from '@/__tests__/helpers/testStore';
import { EditModeButton } from '@/components/playlist/EditModeButton';

describe('EditModeButton', () => {
  test('on iOS it says Edit, then Done', async () => {
    await render(
      <Provider store={setupTestStore()}>
        <EditModeButton type="playlist" />
      </Provider>,
    );
    await fireEvent.press(screen.getByText('Edit'));
    expect(screen.getByText('Done')).toBeTruthy();
  });
});
