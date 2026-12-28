import { Stack } from 'expo-router';

import { ToastProvider } from '@/components/providers/ToastProvider';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { createNavigationOptions, renderCloseButton } from '@/utils/navigation';

interface LookupOptions {
  navigation: { getState(): { routes: readonly { key: string }[] } };
  route: { key?: string };
}

export default function DictionaryLayout() {
  const colors = useColors();

  // A lookup may open directly on a word from the reader. Close returns to
  // that reader. Subsequent words push inside the same presentation so Back
  // retraces the family or returns to the original search result list.
  return (
    // Its own toasts: iOS lifts this modal above the root's, which would show them underneath.
    <ToastProvider>
      <Stack
        screenOptions={({ navigation, route }: LookupOptions) => {
          const first = navigation.getState().routes[0]?.key === route.key;
          return createNavigationOptions(colors, {
            headerBackVisible: !first,
            headerRight: first ? renderCloseButton : undefined,
          });
        }}
      >
        <Stack.Screen name="index" options={{ title: STRINGS.PUBLIC_DICTIONARY_TITLE }} />
        <Stack.Screen name="word" options={{ title: STRINGS.WORD_DETAIL_TITLE }} />
      </Stack>
    </ToastProvider>
  );
}
