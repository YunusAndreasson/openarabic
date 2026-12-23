/**
 * RootErrorFallback Tests
 *
 * The last screen the app can show. It used to say "Please try again" with
 * nothing to press, so the only way out was to force-quit.
 */

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';

import { RootErrorFallback } from '@/components/common/RootErrorFallback';
import { STRINGS } from '@/constants/strings';

jest.mock('expo-updates', () => ({ reloadAsync: jest.fn() }));
jest.mock('expo-splash-screen', () => ({ hide: jest.fn() }));

const mockReload = jest.mocked(Updates.reloadAsync);

describe('RootErrorFallback', () => {
  const resetError = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockReload.mockResolvedValue(undefined);
  });

  test('uncovers itself when the app threw behind the splash screen', async () => {
    await render(<RootErrorFallback resetError={resetError} />);

    expect(SplashScreen.hide).toHaveBeenCalled();
  });

  test('Retry reloads the app', async () => {
    const { getByText } = await render(<RootErrorFallback resetError={resetError} />);

    await fireEvent.press(getByText(STRINGS.RETRY));

    expect(mockReload).toHaveBeenCalledTimes(1);
    expect(resetError).not.toHaveBeenCalled();
  });

  test('renders the app again where a reload is refused', async () => {
    mockReload.mockRejectedValue(new Error('no updates in development'));
    const { getByText } = await render(<RootErrorFallback resetError={resetError} />);

    await fireEvent.press(getByText(STRINGS.RETRY));

    await waitFor(() => expect(resetError).toHaveBeenCalledTimes(1));
  });
});
