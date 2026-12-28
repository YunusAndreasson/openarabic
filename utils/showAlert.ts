import { Alert, Platform, type AlertButton, type AlertOptions } from 'react-native';

import { createExternalStore } from '@/utils/createExternalStore';

export interface AppAlert {
  id: number;
  title: string;
  message?: string;
  buttons: AlertButton[];
  options?: AlertOptions;
}

/** Android alerts waiting for an answer, oldest first. `AlertDialogHost` draws them. */
export const pendingAlerts = createExternalStore<readonly AppAlert[]>([]);

let nextId = 0;

/**
 * `Alert.alert`, with Android's drawn by the app.
 *
 * iOS keeps the system's alert. Android's is an AppCompat box that knows only day
 * and night, so Sepia got Light's colours, and it ignores `style: 'destructive'`:
 * Delete looked the same as Cancel.
 */
export function showAlert(
  ...alert: [title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions]
): void {
  if (Platform.OS !== 'android') {
    // eslint-disable-next-line no-restricted-properties -- the one place iOS's alert is opened
    Alert.alert(...alert);
    return;
  }
  const [title, message, buttons, options] = alert;
  pendingAlerts.update(alerts => [
    ...alerts,
    {
      id: ++nextId,
      title,
      message,
      buttons: buttons?.length ? buttons : [{ text: 'OK' }],
      options,
    },
  ]);
}

export function closeAlert(id: number): void {
  pendingAlerts.update(alerts => alerts.filter(alert => alert.id !== id));
}
