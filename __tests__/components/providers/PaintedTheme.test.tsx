/**
 * The theme is painted from a deferred context, so choosing one answers at once.
 */
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, render, screen } from '@testing-library/react-native';
import { Text, useColorScheme } from 'react-native';
import { Provider } from 'react-redux';

let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

import { setupTestStore } from '@/__tests__/helpers/testStore';
import { PaintedThemeProvider, TabThemeProvider } from '@/components/providers/PaintedTheme';
import { SYSTEM_THEME, Theme } from '@/constants/colors';
import { useCurrentTheme, useSelectedTheme } from '@/hooks/theme/useThemeDetection';
import { setTheme } from '@/store/themeSlice';

const painted: string[] = [];

function Probe() {
  const current = useCurrentTheme();
  const selected = useSelectedTheme();
  painted.push(`${selected}/${current}`);
  return <Text>{current}</Text>;
}

describe('PaintedThemeProvider', () => {
  beforeEach(() => {
    mockFocused = true;
    painted.length = 0;
  });

  const open = async () => {
    const store = setupTestStore({ theme: { theme: Theme.Dark, followsSystem: false } });
    const view = await render(
      <Provider store={store}>
        <PaintedThemeProvider>
          <TabThemeProvider>
            <Probe />
          </TabThemeProvider>
        </PaintedThemeProvider>
      </Provider>,
    );
    return { store, view };
  };

  test('shows the choice first and paints it after', async () => {
    const { store } = await open();
    await act(async () => {
      store.dispatch(setTheme(Theme.Sepia));
    });
    expect(painted).toContain(`${Theme.Sepia}/${Theme.Dark}`);
    expect(screen.getByText(Theme.Sepia)).toBeTruthy();
  });

  test('"System" paints the phone\'s own light or dark, and only when chosen', async () => {
    jest.mocked(useColorScheme).mockReturnValue('light');
    const { store } = await open();
    expect(screen.getByText(Theme.Dark)).toBeTruthy();

    await act(async () => {
      store.dispatch(setTheme(SYSTEM_THEME));
    });
    expect(screen.getByText(Theme.Light)).toBeTruthy();
  });

  test('a tab out of sight is repainted too', async () => {
    mockFocused = false;
    const { store } = await open();
    await act(async () => {
      store.dispatch(setTheme(Theme.Light));
    });
    expect(screen.getByText(Theme.Light)).toBeTruthy();
  });
});
