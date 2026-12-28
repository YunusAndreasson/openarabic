/**
 * Rewrites incoming deep links before Expo Router matches them.
 *
 * Supabase's password-reset link returns its tokens in the URL fragment, and
 * the router does not turn a fragment into route params — so the reset screen
 * saw an empty link and rejected every one of them.
 *
 * The Practice and Study streak widgets open Review itself. Routing them
 * through `/widget/[action]` first drew a blank screen over Explore (the root
 * anchor) and then navigated away from it, so a tap visibly bounced between
 * screens before landing. Rewritten here, the first screen drawn is Review;
 * with nothing due it hands over to Practice on its own.
 */
const WIDGET_REVIEW = /widget\/(practice|streak)(?:\?([^#]*))?/;

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (path.includes('reset-password#')) return path.replace('#', '?');
  return path.replace(WIDGET_REVIEW, (_: string, action: string, query: string | undefined) => {
    const v = /(?:^|&)v=([^&]*)/.exec(query ?? '')?.[1];
    return `review?source=widget&widget=${action}${v ? `&v=${v}` : ''}`;
  });
}
