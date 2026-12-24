import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import {
  AccountRow,
  AppSection,
  PracticeSection,
  SupportSection,
} from '@/components/account/settings';
import { AccountGateActions } from '@/components/auth/PracticeGate';
import { BaseCard } from '@/components/common';
import { BrandFooter } from '@/components/explore';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useMiniPlayerClearance } from '@/hooks/audio/useMiniPlayerClearance';
import { useAuth } from '@/hooks/auth/useAuth';
import { useTabBarAutoHide } from '@/hooks/ui/useTabBarAutoHide';

/**
 * Settings (the `account` tab).
 *
 * Only what has no better home. Reading size sits in the reader, speed, audio
 * language and the sleep timer in the player, and shuffle beside Play all: a
 * control belongs where its effect is seen.
 *
 * Composition only: every group is a section that reads and writes what it shows.
 */
const AccountScreen = () => {
  const tabBarAutoHide = useTabBarAutoHide();
  const miniPlayerClearance = useMiniPlayerClearance();
  const { user } = useAuth();

  const scrollContentStyle = useMemo(
    () => [styles.scrollContent, { paddingBottom: miniPlayerClearance }],
    [miniPlayerClearance],
  );

  // A bare ScrollView at the top of the tree, NOT a nested pair of ThemedViews.
  // UIKit finds the scroll view that drives the large-title collapse with a
  // shallow search of the screen's view controller, so the two native views
  // this screen used to wrap it in (a SafeAreaView, then a plain View) hid it:
  // Account was the one tab whose big title never shrank into the nav bar.
  // Explore, Playlist and Practice all put their scrollable at the top for the
  // same reason — see `createTabHeaderOptions`.
  //
  // Nothing is lost by dropping those wrappers. The route's own content view
  // carries the theme background (that is why the other three set no
  // backgroundColor either), the app is portrait-only so the left/right insets
  // the SafeAreaView applied are always zero, and the bottom inset was already
  // switched off — the clearance now comes from `useMiniPlayerClearance`.
  return (
    <ScrollView
      {...tabBarAutoHide}
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator
      contentContainerStyle={scrollContentStyle}
    >
      {user ? (
        <AccountRow email={user.email || STRINGS.NO_EMAIL} />
      ) : (
        <BaseCard contentStyle={styles.guestAccount} style={styles.guestCard}>
          <ThemedText accessibilityRole="header" type="heading3">
            {STRINGS.GUEST_ACCOUNT_PROMPT}
          </ThemedText>
          <AccountGateActions layout="row" />
        </BaseCard>
      )}

      {user && <PracticeSection />}
      <AppSection />
      <SupportSection />

      <BrandFooter showDetails />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: LAYOUT.COMMON_STYLES.CONTENT_CONTAINER,
  guestCard: { marginTop: LAYOUT.SCREEN_TOP_PADDING },
  guestAccount: {
    gap: LAYOUT.SPACING.LARGE,
    padding: LAYOUT.SPACING.LARGE,
  },
});

AccountScreen.displayName = 'AccountScreen';

export default AccountScreen;
