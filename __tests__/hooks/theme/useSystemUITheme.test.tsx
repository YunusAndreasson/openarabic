import { renderHook } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { Theme } from '@/constants/colors';
import { useSystemUITheme } from '@/hooks/theme/useSystemUITheme';

let mockStoredTheme: Theme = Theme.Dark;
jest.mock('@/store/hooks', () => ({
  useAppSelector: (selector: (state: { theme: { theme: Theme } }) => unknown) =>
    selector({ theme: { theme: mockStoredTheme } }),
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
});
