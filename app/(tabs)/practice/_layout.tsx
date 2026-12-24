import { Stack } from 'expo-router';
import type { JSX } from 'react';

import { DictionaryButton } from '@/components/practice/DictionaryButton';
import { TabThemeProvider } from '@/components/providers/PaintedTheme';
import { STRINGS } from '@/constants/strings';
import { useAuth } from '@/hooks/auth/useAuth';
import { useColors } from '@/hooks/theme/useColors';
import { createNavigationOptions, createTabHeaderOptions } from '@/utils/navigation';
import { AppTab } from '@/types/enums';

const renderDictionaryButton = () => <DictionaryButton />;

export const unstable_settings = { anchor: 'index' };

function StudyStack(): JSX.Element {
  const colors = useColors();
  const { user } = useAuth();

  return (
    <Stack>
      <Stack.Screen
        name="index"
        // Only the tab's own tool, your words. Start stands under the due count
        // on the screen itself (see `ReviewButton`).
        options={createTabHeaderOptions({
          title: AppTab.PRACTICE,
          rightComponent: user ? renderDictionaryButton : undefined,
        })}
      />
      <Stack.Screen
        name="dictionary"
        options={createNavigationOptions(colors, {
          title: STRINGS.PRACTICE_WORDS_TITLE,
        })}
      />
      <Stack.Screen
        name="word"
        options={createNavigationOptions(colors, {
          title: STRINGS.WORD_DETAIL_TITLE,
        })}
      />
    </Stack>
  );
}

export default function StudyLayout(): JSX.Element {
  return (
    <TabThemeProvider>
      <StudyStack />
    </TabThemeProvider>
  );
}
