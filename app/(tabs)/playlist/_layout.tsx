import { Stack } from 'expo-router';
import type { JSX } from 'react';
import { Platform } from 'react-native';

import { EditModeButton } from '@/components/playlist/EditModeButton';
import { PlayAllButton } from '@/components/playlist/PlayAllButton';
import { TabThemeProvider } from '@/components/providers/PaintedTheme';
import { useAuth } from '@/hooks/auth/useAuth';
import { useReadingListCount } from '@/hooks/playlist/useReadingListCount';
import { AppTab } from '@/types/enums';
import { createTabHeaderOptions } from '@/utils/navigation';

const renderEditModeButton = () => <EditModeButton type="playlist" />;
const renderPlayAllButton = () => <PlayAllButton />;

function BookmarksStack(): JSX.Element {
  const { user } = useAuth();
  // Nothing to edit or play in an empty list.
  const showHeaderViews = useReadingListCount(user?.id) > 0 && Platform.OS !== 'ios';

  return (
    <Stack>
      <Stack.Screen
        name="index"
        // Leading: the tab's own tool (reorder / remove). Trailing: the one
        // action the tab exists for, in words rather than a glyph. On iOS both
        // are native bar buttons that the screen adds itself.
        options={createTabHeaderOptions({
          title: AppTab.PLAYLIST,
          leftComponent: showHeaderViews ? renderEditModeButton : undefined,
          rightComponent: showHeaderViews ? renderPlayAllButton : undefined,
        })}
      />
    </Stack>
  );
}

export default function BookmarksLayout(): JSX.Element {
  return (
    <TabThemeProvider>
      <BookmarksStack />
    </TabThemeProvider>
  );
}
