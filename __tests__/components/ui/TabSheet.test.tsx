/**
 * A tab's sheet is drawn by the host at the app root, so it covers the header,
 * the tab bar and the mini player. A sheet on any other screen stays in place:
 * on iOS a modal is above the root view, and a hosted sheet would open behind it.
 */

import { render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import { Text, View } from 'react-native';

import { InsideTabsContext, TabSheet, TabSheetHost } from '@/components/ui/TabSheet';

let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

function App({ insideTabs, sheet }: { insideTabs: boolean; sheet: string | null }) {
  return (
    <>
      <View testID="screen">
        <InsideTabsContext value={insideTabs}>
          {sheet === null ? null : (
            <TabSheet>
              <Text>{sheet}</Text>
            </TabSheet>
          )}
        </InsideTabsContext>
      </View>
      <View testID="host">
        <TabSheetHost />
      </View>
    </>
  );
}

describe('TabSheet', () => {
  beforeEach(() => {
    mockFocused = true;
  });

  test('inside the tabs the sheet is drawn by the host', async () => {
    const { getByTestId } = await render(<App insideTabs sheet="Theme" />);

    expect(getByTestId('screen')).not.toHaveTextContent('Theme');
    expect(getByTestId('host')).toHaveTextContent('Theme');
  });

  test('the host follows the owner and lets go of the sheet when it closes', async () => {
    const { getByTestId, rerender } = await render(<App insideTabs sheet="Theme" />);

    await rerender(<App insideTabs sheet="Speed" />);
    expect(getByTestId('host')).toHaveTextContent('Speed');

    await rerender(<App insideTabs sheet={null} />);
    expect(getByTestId('host')).toHaveTextContent('');
  });

  test('outside the tabs the sheet stays on its own screen', async () => {
    const { getByTestId } = await render(<App insideTabs={false} sheet="Theme" />);

    expect(getByTestId('screen')).toHaveTextContent('Theme');
    expect(getByTestId('host')).not.toHaveTextContent('Theme');
  });

  test('a tab that lost focus takes its sheet with it', async () => {
    const { getByTestId, rerender } = await render(<App insideTabs sheet="Theme" />);

    mockFocused = false;
    await rerender(<App insideTabs sheet="Theme again" />);
    expect(getByTestId('host')).toHaveTextContent('');
  });
});
