/**
 * iOS lifts a modal route above the root view, and the root's toasts with it
 * stay underneath: "Email sent" and a failed sign-in were never seen. Each
 * modal that reports something mounts its own provider, and the global
 * handlers go to it while it is open.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { act, render, screen, within } from '@testing-library/react-native';
import type { ComponentType } from 'react';
import { View } from 'react-native';

jest.mock('expo-router', () => {
  const Stack = () => null;
  Stack.Screen = () => null;
  return {
    Stack,
    router: { replace: jest.fn() },
    useIsFocused: () => true,
    useNavigation: () => ({ canGoBack: () => true, goBack: jest.fn() }),
  };
});
jest.mock('@/components/ui/Toast', () => {
  const { Text } = require('react-native');
  return {
    Toast: ({ visible, message }: { visible: boolean; message: string }) =>
      visible ? <Text>{message}</Text> : null,
  };
});
jest.mock('@/components/ui/CloseButton', () => ({ CloseButton: () => null }));
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false }) }));
jest.mock('@/hooks/auth/useCloseAuth', () => ({ useCloseAuth: () => jest.fn() }));
jest.mock('@/hooks/theme/useColors', () => ({ useColors: () => ({}) }));
jest.mock('@/utils/navigation', () => ({
  createNavigationOptions: () => ({}),
  renderCloseButton: () => null,
}));

import AuthLayout from '@/app/auth/_layout';
import DictionaryLayout from '@/app/dictionary/_layout';
import { ToastProvider } from '@/components/providers/ToastProvider';
import { showSuccessToast } from '@/utils/errorHandling';

describe('a toast while a modal is open', () => {
  test.each<[string, ComponentType]>([
    ['sign-in', AuthLayout],
    ['dictionary', DictionaryLayout],
  ])('is drawn inside the modal: %s', async (_, Layout) => {
    const app = (open: boolean) => (
      <ToastProvider>
        <View testID="modal">{open ? <Layout /> : null}</View>
      </ToastProvider>
    );
    // The app is up before the modal opens: the last provider to mount gets the global toasts.
    const { rerender } = await render(app(false));
    await rerender(app(true));
    await act(async () => showSuccessToast('Email sent'));
    expect(within(screen.getByTestId('modal')).getByText('Email sent')).toBeTruthy();
  });
});
