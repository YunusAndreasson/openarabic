import { act, fireEvent, render } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';

import { AlertDialogHost } from '@/components/ui/AlertDialog';
import { selectionFeedback } from '@/utils/haptics';
import { pendingAlerts, showAlert } from '@/utils/showAlert';

jest.mock('@/utils/haptics', () => ({ selectionFeedback: jest.fn() }));

const onRemove = jest.fn();
const ask = (options = { cancelable: true }) =>
  showAlert(
    'Remove word?',
    'Its progress goes too.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: onRemove },
    ],
    options,
  );

describe('showAlert', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
  });
  afterEach(() => {
    jest.restoreAllMocks();
    pendingAlerts.set([]);
  });

  test('asks in the app on Android, and closes on the answer', async () => {
    const view = await render(<AlertDialogHost />);
    await act(() => ask());

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(view.getByText('Its progress goes too.')).toBeTruthy();

    await fireEvent.press(view.getByText('Remove'));
    expect(onRemove).toHaveBeenCalledTimes(1);
    // As silent as the system's: what the answer does has its own haptic.
    expect(selectionFeedback).not.toHaveBeenCalled();
    expect(view.queryByText('Remove word?')).toBeNull();
  });

  test('offers a way out of an alert with no buttons', async () => {
    const view = await render(<AlertDialogHost />);
    await act(() => showAlert('Couldn’t share'));

    await fireEvent.press(view.getByText('OK'));
    expect(view.queryByText('Couldn’t share')).toBeNull();
  });

  test('shows one alert at a time, oldest first', async () => {
    const view = await render(<AlertDialogHost />);
    await act(() => {
      ask();
      showAlert('Second');
    });
    expect(view.queryByText('Second')).toBeNull();

    await fireEvent.press(view.getByText('Cancel'));
    expect(onRemove).not.toHaveBeenCalled();
    expect(view.getByText('Second')).toBeTruthy();
  });

  test('leaves iOS to the system', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    ask();

    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(pendingAlerts.get()).toHaveLength(0);
  });
});
