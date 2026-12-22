import { router, Stack } from 'expo-router';
import { useCallback, type JSX } from 'react';

import { ExploreSearchButton } from '@/components/explore/ExploreSearchButton';
import { TabThemeProvider } from '@/components/providers/PaintedTheme';
import { TransparentHeaderButton } from '@/components/ui';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { createNavigationOptions, createTabHeaderOptions } from '@/utils/navigation';
import { useColors } from '@/hooks/theme/useColors';
import { AppTab } from '@/types/enums';
import type { FilterParams } from '@/types/navigation.types';
import { getCategoryDisplayName } from '@/utils/stringUtils';

/**
 * Get display title for filter screen based on route params.
 *
 * `name` arrives decoded — the router decodes the query string when it parses
 * the URL. Decoding it a second time threw a URIError on any name with a
 * literal `%` in it.
 */
function getFilterTitle(params: FilterParams | undefined): string {
  const name = params?.name;

  if (name) {
    return getCategoryDisplayName(name);
  }

  return STRINGS.CATEGORY;
}

const renderSearchButton = () => <ExploreSearchButton />;

const openReadLater = () => router.navigate(ROUTE_PATHS.READ_LATER);
const renderReadLaterButton = () => (
  <TransparentHeaderButton
    accessibilityLabel={STRINGS.READ_LATER_TITLE}
    icon="bookmark-outline"
    onPress={openReadLater}
  />
);

export const unstable_settings = { anchor: 'index' };

function LibraryStack(): JSX.Element {
  const colors = useColors();

  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={createTabHeaderOptions({
          title: AppTab.EXPLORE,
          leftComponent: renderReadLaterButton,
          rightComponent: renderSearchButton,
        })}
      />
      <Stack.Screen
        name="read-later"
        options={createNavigationOptions(colors, {
          title: STRINGS.READ_LATER_TITLE,
        })}
      />
      <Stack.Screen
        name="search"
        options={createNavigationOptions(colors, {
          title: STRINGS.SEARCH_TEXTS_TITLE,
        })}
      />
      <Stack.Screen
        name="filter"
        options={useCallback(
          ({ route }) => {
            // `route.params` is `object | undefined` — a screen reached without
            // its query string really does arrive with nothing here, which the
            // previous `as FilterParams` cast asserted away and then destructured.
            const params: FilterParams | undefined = route.params;

            return createNavigationOptions(colors, {
              title: getFilterTitle(params),
            });
          },
          [colors],
        )}
      />
    </Stack>
  );
}

export default function LibraryLayout(): JSX.Element {
  return (
    <TabThemeProvider>
      <LibraryStack />
    </TabThemeProvider>
  );
}
