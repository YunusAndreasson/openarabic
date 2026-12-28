import { router } from 'expo-router';

import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';

/**
 * The way past a refused save: the review session that clears the backlog, or
 * the screen that holds the daily limit.
 *
 * `dismissTo` for the tab: the word may have been saved from the reader, which
 * covers the tabs, and `navigate` would put a second set of tabs on top of it.
 */
export const getRefusedSaveAction = (reason: 'daily-limit' | 'due-backlog') =>
  reason === 'due-backlog'
    ? { label: STRINGS.REVIEW, onPress: () => router.push(ROUTE_PATHS.REVIEW) }
    : { label: STRINGS.SETTINGS, onPress: () => router.dismissTo(ROUTE_PATHS.ACCOUNT) };
