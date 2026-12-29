import { useFocusEffect, useRouter } from 'expo-router';

import { ROUTE_PATHS } from '@/constants/routes';

/**
 * Goes to Explore from a page that shows nothing of its own.
 *
 * The tabs already lie under every page (the root's anchor). `<Redirect>` replaces
 * the page with a second set of them: every launch drew all four tabs twice, kept
 * both, and took two presses of Back to leave.
 */
export function ToExplore() {
  const router = useRouter();
  useFocusEffect(() => {
    router.dismissTo(ROUTE_PATHS.EXPLORE_TAB);
  });
  return null;
}
