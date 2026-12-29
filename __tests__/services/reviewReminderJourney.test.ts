import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, expect, jest, test } from '@jest/globals';

import { mockReviewStorage } from '@/__tests__/helpers/reviewStorage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { analytics } from '@/services/analytics';
import {
  backgroundReminderSession,
  currentReminderSession,
  enterReminderSession,
} from '@/services/reviewReminderJourney';

jest.mock('@/services/analytics', () => ({
  analytics: { track: jest.fn(), registerSuperProperties: jest.fn() },
}));

const start = +new Date(2026, 10, 23, 12);
const minute = 60_000;
const stored = async () =>
  JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.REVIEW_REMINDER_JOURNEY)) ?? 'null');
beforeEach(mockReviewStorage);

test('a short trip out of the app stays in the session; a long one or a cold start opens the next', async () => {
  await enterReminderSession(true, start);
  const first = currentReminderSession();
  expect(analytics.registerSuperProperties).toHaveBeenCalledWith({
    foreground_session_id: first,
    foreground_session_number: 1,
  });

  await backgroundReminderSession(start + minute);
  expect(currentReminderSession()).toBeUndefined();
  await enterReminderSession(false, start + 2 * minute);
  expect(currentReminderSession()).toBe(first);

  await backgroundReminderSession(start + 3 * minute);
  await enterReminderSession(false, start + 33 * minute);
  expect(currentReminderSession()).not.toBe(first);
  expect(await stored()).toMatchObject({ session: { number: 2 } });

  await enterReminderSession(true, start + 34 * minute);
  expect(await stored()).toMatchObject({ session: { number: 3 } });
});

test('the count goes on after an update, without what the guided first review kept beside it', async () => {
  await AsyncStorage.setItem(
    STORAGE_KEYS.REVIEW_REMINDER_JOURNEY,
    JSON.stringify({
      claimed: true,
      withdrawnAt: start,
      firstReviewId: 'review',
      offer: { owner: 'learner', reviewId: 'review', state: 'requested' },
      session: { id: 'old', number: 7, start, newInstall: true, backgroundAt: start },
    }),
  );
  await enterReminderSession(true, start + minute);
  expect(await stored()).toEqual({ session: { id: currentReminderSession(), number: 8 } });
});
