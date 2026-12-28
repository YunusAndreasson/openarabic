import { useNavigation, useRouter } from 'expo-router';

import { PRESS_LOCK_WINDOW_MS } from '@/constants/animation';
import { getArticleRoute } from '@/utils/routeBuilders';

/** One lock for the whole page: a control's own press lock knows nothing of the others. */
let lockedUntil = 0;

/**
 * Opens a text from Explore, one at a time.
 *
 * The page stays in sight, and takes taps, until the reader has drawn the photograph
 * over it. A second cover tapped in that moment opened a second reader on top of the
 * first, and closing it led to the other one instead of back to the page. The router
 * takes a moment to act on a push, and the page counts as focused until it has: the
 * lock covers that moment, and the focus the rest.
 */
export function useOpenText() {
  const navigation = useNavigation();
  const router = useRouter();

  return (...text: Parameters<typeof getArticleRoute>) => {
    const now = Date.now();
    if (now < lockedUntil || !navigation.isFocused()) return;
    lockedUntil = now + PRESS_LOCK_WINDOW_MS;
    router.push(getArticleRoute(...text));
  };
}
