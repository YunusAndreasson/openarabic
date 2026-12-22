import { Stack } from 'expo-router';
import type { JSX } from 'react';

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
  // Only install native header items when they have content. A renderer
  // returning null still reserves a glass button on iOS.
  const hasItems = useReadingListCount(user?.id) > 0;

  return (
    <Stack>
      <Stack.Screen
        name="index"
        // Leading: the tab's own tool (reorder / remove). Trailing: the one
        // action the tab exists for, in words rather than a glyph.
        options={createTabHeaderOptions({
          title: AppTab.PLAYLIST,
          leftComponent: hasItems ? renderEditModeButton : undefined,
          rightComponent: hasItems ? renderPlayAllButton : undefined,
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
