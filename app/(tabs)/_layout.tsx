import type { JSX } from 'react';
import { useMemo } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

import { NativeTabs } from 'expo-router/native-tabs';

import { ScreenErrorFallback } from '@/components/common';
import { InsideTabsContext } from '@/components/ui/TabSheet';
import { FONTS } from '@/constants/fonts';
import { LAYOUT } from '@/constants/layout';
import { PRACTICE_DUE_WORDS_LIMIT } from '@/constants/queries';
import { TAB_SCREENS } from '@/constants/tabs';
import { useAuth } from '@/hooks/auth';
import { useColors } from '@/hooks/theme';
import { useIsTabBarHidden } from '@/hooks/ui/useTabBarAutoHide';
import { useDueWordsCount } from '@/hooks/vocabulary/useFSRSQueries';
import { isInkTint, tonalInk, tonalSurface } from '@/utils/colorUtils';
import { formatDueCount, isDueCountCapped } from '@/utils/dueCountText';

// Let the navigator unwind the active stack before returning to Explore.
export const unstable_settings = { anchor: 'explore' };

/**
 * Reaches react-native-screens as an empty string, which it draws as Material's
 * small dot. expo-router turns a plain empty string into a space, and that is
 * drawn as a full-size badge with nothing in it.
 */
const DOT_BADGE = [''] as unknown as string;

// Android's labels, in the face of the page they stand on.
const LABEL_FONT = { fontFamily: FONTS.ENGLISH_MEDIUM } as const;
const LONGEST_TAB_LABEL = Math.max(...TAB_SCREENS.map(screen => screen.title.length));
// Material gives each one-line label a quarter of the available width.
const TAB_LABEL_AVERAGE_GLYPH_WIDTH = 0.55;

export default function TabLayout(): JSX.Element {
  const { session } = useAuth();
  const colors = useColors();
  const { width, fontScale } = useWindowDimensions();
  const tabContentStyle =
    Platform.OS === 'android' ? { backgroundColor: colors.background } : undefined;
  // Android only — always false on iOS, where `minimizeBehavior` below hands
  // the same job to UIKit. See `useTabBarAutoHide`.
  const isTabBarHidden = useIsTabBarHidden();
  const dueWordsCount = useDueWordsCount({
    userId: session?.user?.id,
    limit: PRACTICE_DUE_WORDS_LIMIT,
  });

  // Android's selected pill is tonal, as Material draws it. In solid tint it was
  // the loudest block of colour on every screen, over content the eye came for.
  // The dark theme has no colour to be tonal in: there a solid white glyph beside
  // three outlined grey ones already says which tab this is.
  const inkTint = isInkTint(colors);
  const indicatorColor = inkTint
    ? 'transparent'
    : tonalSurface(colors.background, colors.tint).backgroundColor;
  // Material pins the badge's leading edge over the glyph, so three figures and a
  // plus cover it. Past the cap the number says no more than a dot does.
  const badgeIsDot = Platform.OS === 'android' && isDueCountCapped(dueWordsCount);
  const iconColor = useMemo(
    () => ({
      default: colors.tabIconDefault,
      selected:
        Platform.OS === 'android' ? tonalInk(colors.tint, colors.text) : colors.tabIconSelected,
    }),
    [colors.tabIconDefault, colors.tabIconSelected, colors.text, colors.tint],
  );
  const labelWidth = width / TAB_SCREENS.length - 2 * LAYOUT.SPACING.TINY;
  const maxLabelSize = labelWidth / (LONGEST_TAB_LABEL * TAB_LABEL_AVERAGE_GLYPH_WIDTH * fontScale);
  const labelFontSize =
    Platform.OS === 'android' && maxLabelSize < LAYOUT.TYPOGRAPHY.SCALE.SMALL
      ? maxLabelSize
      : undefined;
  const labelStyle = useMemo(
    () => ({
      default: { color: colors.tabIconDefault, ...LABEL_FONT, fontSize: labelFontSize },
      selected: { color: colors.tabLabelSelected, ...LABEL_FONT, fontSize: labelFontSize },
    }),
    [colors.tabIconDefault, colors.tabLabelSelected, labelFontSize],
  );

  return (
    <InsideTabsContext value>
      <NativeTabs
        backBehavior="initialRoute"
        // Hidden tabs stay live. Paused by React Activity they kept their pixels,
        // so the native bar showed the old picture first and then every effect on
        // the screen (theme, queries, animated styles, native switches) connected
        // again in view: a flicker on each switch.
        activityEnabled={false}
        // A tab that throws shows a Refresh state in place of itself while the
        // tab bar and the other tabs keep working.
        unstable_screenErrorBoundary={ScreenErrorFallback}
        tintColor={colors.tint}
        // Scrolled-away tab bar. Two mechanisms for one behaviour, because only
        // iOS has a native one:
        //   iOS 26+ — UIKit watches the screen's primary scroll view and
        //     minimizes the bar to a pill on the way down. Re-introduced
        //     deliberately: this prop was removed once alongside `blurEffect`
        //     and `disableTransparentOnScrollEdge` when one of the three was
        //     killing the top nav bar's large-title collapse. The other two set
        //     `scrollEdgeAppearance` and are the far likelier culprits, so only
        //     this one comes back — verify the large title still collapses on
        //     the next iOS build before assuming it is innocent.
        //   Android — no equivalent exists, so `hidden` is driven from JS by
        //     the scroll-direction hook the tab roots spread onto their lists.
        minimizeBehavior={Platform.OS === 'ios' ? 'onScrollDown' : undefined}
        hidden={isTabBarHidden}
        // The theme's own fill, not the system red: a due count is an invitation,
        // and red is kept for errors and for deleting.
        badgeBackgroundColor={badgeIsDot ? colors.tint : colors.badge}
        // iOS has NO API for badge text color — UIKit always paints system white
        // on whatever background you set. badgeTextColor is Android/Web only
        // (verified in react-native-screens TabsScreen.ios.types.d.ts: only
        // tabBarItemBadgeBackgroundColor is exposed). Gate explicitly so the
        // limitation is obvious in code.
        badgeTextColor={Platform.OS === 'android' ? colors.white : undefined}
        // UIKit adapts inactive symbols and labels to the glass underneath.
        // NativeTabs uses tintColor for both parts of the selected iOS tab.
        // Material needs explicit colors for contrast on our themed surfaces.
        iconColor={Platform.OS === 'ios' ? undefined : iconColor}
        labelStyle={Platform.OS === 'ios' ? undefined : labelStyle}
        // Material hides the labels of unselected tabs by default, which left
        // three of the four destinations as a bare compass, headphones and
        // graduation cap. With four tabs there is room for every name, and a
        // name is what tells a new learner that the cap is where practice lives.
        labelVisibilityMode="labeled"
        // `blurEffect` and `disableTransparentOnScrollEdge` stay unset on iOS:
        // both write `scrollEdgeAppearance`, which is what killed the top nav
        // bar's large-title collapse and scroll-edge fade when the three iOS
        // props were set together. Leaving them at their iOS defaults is what
        // makes Mail / Photos behave correctly, so we do the same.
        // Android-only: explicit background because there's no system blur to
        // fall back on (otherwise the bar reads as bright white in dark mode).
        // The page's own colour, so the bar is where the screen ends and not a
        // slab laid over it.
        backgroundColor={Platform.OS === 'android' ? colors.background : undefined}
        // Android Material 3 expressive theming (no-op on iOS)
        indicatorColor={indicatorColor}
        rippleColor={colors.navigationRipple}
      >
        {TAB_SCREENS.map(screen => (
          <NativeTabs.Trigger
            key={screen.name}
            testID={`tab-${screen.name}`}
            name={screen.name}
            accessibilityLabel={screen.title}
            contentStyle={tabContentStyle}
          >
            {/* These three must be *direct* children and the exact element
                types expo-router exports: NativeTabTrigger reads its own
                `props.children` and keeps only elements whose `type ===`
                NativeTabsTriggerIcon / Label / Badge (identity check in
                `filterAllowedChildrenElements`). It never renders them, so a
                wrapper component — even one that returns the right element —
                is silently dropped and the tab loses its icon entirely. */}
            <NativeTabs.Trigger.Icon sf={screen.icon.sf} drawable={screen.icon.drawable} />
            <NativeTabs.Trigger.Label>{screen.title}</NativeTabs.Trigger.Label>
            {/* Spelled by the same function as the practice screen's lead card,
                so the number a learner follows into the tab is the number they
                find there — including the "+" once the due query clips. */}
            {screen.name === 'practice' && dueWordsCount > 0 && (
              <NativeTabs.Trigger.Badge>
                {badgeIsDot ? DOT_BADGE : formatDueCount(dueWordsCount)}
              </NativeTabs.Trigger.Badge>
            )}
          </NativeTabs.Trigger>
        ))}
      </NativeTabs>
    </InsideTabsContext>
  );
}
