import { Stack } from 'expo-router';
import type { JSX } from 'react';
import { Platform } from 'react-native';

import { DictionaryButton } from '@/components/practice/DictionaryButton';
import { ReviewButton } from '@/components/practice/ReviewButton';
import { TabThemeProvider } from '@/components/providers/PaintedTheme';
import { STRINGS } from '@/constants/strings';
import { useAuth } from '@/hooks/auth/useAuth';
import { useColors } from '@/hooks/theme/useColors';
import { createNavigationOptions, createTabHeaderOptions } from '@/utils/navigation';
import { AppTab } from '@/types/enums';

const renderDictionaryButton = () => <DictionaryButton />;
const renderReviewButton = () => <ReviewButton />;

export const unstable_settings = { anchor: 'index' };

function StudyStack(): JSX.Element {
  const colors = useColors();
  const { user } = useAuth();

  return (
    <Stack>
      <Stack.Screen
        name="index"
        // Leading: the tab's own tool (your words). Trailing: the one action
        // the tab exists for, in words rather than a glyph. On iOS the screen
        // adds that one itself (see `HeaderPrimaryAction`).
        options={createTabHeaderOptions({
          title: AppTab.PRACTICE,
          leftComponent: user ? renderDictionaryButton : undefined,
          rightComponent: user && Platform.OS !== 'ios' ? renderReviewButton : undefined,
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
