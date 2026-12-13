Mobile work stays in the root app. Ask before publishing or deploying. Use `yarn validate` once after edits. Run the app test suite only when asked to commit.

## UI refinement

Open **Design preview** in the Expo developer menu for isolated samples of real components. From a freshly opened preview (Explore, Dark), run `argent e2e run design-preview --platform android` to capture all five sections. Check the actual screens too, especially Arabic rendering and gestures. Existing journeys live in `.argent/flows/`.

## Shared Supabase content

The user authorizes writes to Open Arabic's shared Supabase content for requested editorial work. This includes editing existing article titles and summaries, uploading improved images to the `images` bucket, and updating `articles.image_url`. These edits can affect live articles. Keep changes scoped to the request and verify the affected records and images afterward. Ask before publishing new content or deploying.

Use the Open Arabic project (`kkmnzbeugdoajtzfjkxg`). If `SUPABASE_SERVICE_ROLE_KEY` is unset, use the authenticated Supabase CLI as shown in `getSupabaseConfig` in `scripts/setup-argent-qa-account.mjs`. Reuse the lookup logic without running the account setup. Capture the CLI's JSON output in memory, select the `service_role` key, and use it only in a trusted local script or server process. Never print, log, commit, or bundle the key in the app.
