import { useEffect, useSyncExternalStore, type PropsWithChildren } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorState } from '@/components/common/ErrorState';
import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import * as SplashScreen from 'expo-splash-screen';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { accountTeardown } from '@/services/accountLifecycle';

function resume() {
  void accountTeardown.resume().catch(() => undefined);
}

export function AccountTeardownGate({ children }: PropsWithChildren) {
  const status = useSyncExternalStore(accountTeardown.subscribe, accountTeardown.snapshot);
  const colors = useColors();
  const background = { backgroundColor: colors.background };
  useEffect(() => {
    resume();
  }, []);
  useEffect(() => {
    if (status === 'failed') SplashScreen.hide();
  }, [status]);
  if (status === 'failed')
    return (
      <SafeAreaView style={[styles.blocked, background]}>
        <ErrorState message={STRINGS.SIGN_OUT_UNFINISHED} onRetry={resume} />
      </SafeAreaView>
    );
  if (status === 'deletionRetry' || status === 'deletionFailed') {
    const retryable = status === 'deletionRetry';
    return (
      <>
        {children}
        <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.banner, background]}>
          <ThemedText accessibilityRole="alert" align="center">
            {retryable ? STRINGS.DELETION_RETRY_MESSAGE : STRINGS.FAILED_TO_DELETE_ACCOUNT}
          </ThemedText>
          <ThemedButton
            title={retryable ? STRINGS.RETRY : STRINGS.DONE}
            variant="tonal"
            onPress={
              retryable
                ? () => void accountTeardown.retry().catch(() => undefined)
                : accountTeardown.dismissFailure
            }
          />
        </SafeAreaView>
      </>
    );
  }
  return status === 'ready' || status === 'deletionPending' ? children : null;
}

const styles = StyleSheet.create({
  blocked: { flex: 1 },
  banner: { alignItems: 'center', gap: LAYOUT.SPACING.SMALL, padding: LAYOUT.SPACING.MEDIUM },
});
