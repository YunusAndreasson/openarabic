/**
 * Rewrites incoming deep links before Expo Router matches them.
 *
 * Supabase's password-reset link returns its tokens in the URL fragment, and
 * the router does not turn a fragment into route params — so the reset screen
 * saw an empty link and rejected every one of them.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return path.includes('reset-password#') ? path.replace('#', '?') : path;
}
