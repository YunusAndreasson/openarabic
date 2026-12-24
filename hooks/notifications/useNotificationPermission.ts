import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getPermissionStatus } from '@/services/notificationService';

type PermissionStatus = Awaited<ReturnType<typeof getPermissionStatus>>;

/**
 * Whether the phone lets the app notify, read without asking for it.
 *
 * It changes outside the app, so it is read again on every visit to the screen
 * and every return from the background. `undefined` until the first answer.
 */
export function useNotificationPermission(): {
  status: PermissionStatus | undefined;
  refresh: () => void;
} {
  const [status, setStatus] = useState<PermissionStatus>();

  const [request, setRequest] = useState(0);
  const isFocused = useIsFocused();

  useEffect(() => {
    if (!isFocused) return undefined;
    let current = true;
    void getPermissionStatus()
      .then(next => {
        if (current) setStatus(next);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [isFocused, request]);

  const refresh = () => setRequest(count => count + 1);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active') setRequest(count => count + 1);
    });
    return () => subscription.remove();
  }, []);

  return { status, refresh };
}
