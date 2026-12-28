import { renderHook } from '@testing-library/react-native';
import { Appearance, Platform } from 'react-native';

import { Theme } from '@/constants/colors';
import { useAndroidAccentRefresh, useSystemUITheme } from '@/hooks/theme/useSystemUITheme';

let mockStoredTheme: Theme = Theme.Dark;
let mockFollowsSystem = false;
jest.mock('@/store/hooks', () => ({
  useAppSelector: (
    selector: (state: { theme: { theme: Theme; followsSystem: boolean } }) => unknown,
  ) => selector({ theme: { theme: mockStoredTheme, followsSystem: mockFollowsSystem } }),
}));

describe('useSystemUITheme', () => {
  test('system dialogs follow the app theme, not the phone', async () => {
    const setColorScheme = jest.mocked(Appearance.setColorScheme);
    const { rerender } = await renderHook(() => useSystemUITheme());
    expect(setColorScheme).toHaveBeenLastCalledWith('dark');

    mockStoredTheme = Theme.Sepia;
    await rerender({});
    expect(setColorScheme).toHaveBeenLastCalledWith('light');
  });

  test('"System" lets go of the override, so the phone\'s setting can be read', async () => {
    const setColorScheme = jest.mocked(Appearance.setColorScheme);
    setColorScheme.mockClear();
    mockFollowsSystem = true;
    await renderHook(() => useSystemUITheme());
    expect(setColorScheme.mock.calls).toEqual([['unspecified']]);
    mockFollowsSystem = false;
  });

  test('a search field gets its accent back after WebView reset the activity', async () => {
    const setColorScheme = jest.mocked(Appearance.setColorScheme);
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    mockStoredTheme = Theme.Dark;
    setColorScheme.mockClear();
    await renderHook(() => useAndroidAccentRefresh());
    // Asking for the mode Android already holds does nothing; it is let go of first.
    expect(setColorScheme.mock.calls).toEqual([['unspecified'], ['dark']]);
    os.restore();
  });
});
