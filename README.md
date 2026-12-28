<p align="center">
  <a href="https://openarabic.io">
    <img src=".github/readme/og.jpg" alt="OpenArabic's name and the line Read the classics in Arabic, beside a man reading at a lamp-lit desk in a dark room, with a wet city street lit up outside the window." width="760">
  </a>
</p>

<p align="center">
  An Expo app on Supabase for reading classical Arabic with English above every line,<br>
  with FSRS reviews and speech recognition that runs on the phone.
</p>

<p align="center">
  <a href="https://openarabic.io"><b>openarabic.io</b></a> ·
  <a href="https://apps.apple.com/app/openarabic/id1594031029">App Store</a> ·
  <a href="https://play.google.com/store/apps/details?id=com.edenmind.OpenArabic">Google Play</a> ·
  <a href="#development">Development</a> ·
  <a href="#layout">Layout</a>
</p>

<p align="center">
  <a href="https://github.com/YunusAndreasson/openarabic/actions/workflows/verify.yml"><img src="https://github.com/YunusAndreasson/openarabic/actions/workflows/verify.yml/badge.svg" alt="verify"></a>
  <a href="https://apps.apple.com/app/openarabic/id1594031029"><img src="https://img.shields.io/itunes/v/1594031029?label=App%20Store" alt="App Store version"></a>
  <a href="https://play.google.com/store/apps/details?id=com.edenmind.OpenArabic"><img src="https://img.shields.io/badge/Google_Play-free-414141?logo=googleplay" alt="Google Play"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

<br>

<img src=".github/readme/screens.jpg" alt="Three screens from the app. The reader on Ibn al-Jawzī's Adam, Eve, and the Forbidden Tree, an English line above each Arabic line, parts of the Arabic words in colour. The sheet for the word كِتَاب: book, an audio button, Add to practice, and its root k-t-b with other words built on it. A review card showing الزَّبَّالَة, with Show answer and Speak to answer.">

## What it is

If you can sound out Arabic script, you can start reading classical texts. The
app holds excerpts from works by Ibn al-Jawzī, Ibn al-Qayyim, an-Nawawī, Ibn
Taymiyyah, al-Bukhārī and adh-Dhahabī, sorted by difficulty. Most are advanced;
some are easier. Nothing in it teaches the script. It's free, with no ads and no
subscription. You can read and listen without an account; saving words and
practising them needs one.

## Features

- **Read.** English above every Arabic line, so you can follow a text you
  couldn't yet read alone. The English is machine-translated. Colour shows what
  each part of a multi-part word does and pairs it with its English, in any of
  five Arabic typefaces.
- **Tap a word.** One tap gives you the meaning, a grammar note and audio, and
  for most words the root and other words built on it, so a word you don't
  know costs a tap instead of a trip to the dictionary. Long-press saves it to
  Practice.
- **Practice.** Saved words come back when your predicted recall falls to 90%,
  scheduled with FSRS. You recall the meaning before the app shows it.
- **Speak to answer.** Hear the Arabic, then say what it means in English, and
  the app grades the answer. Voice is off until you turn it on, because it
  downloads several hundred MB on Wi-Fi first. It is hands-free by default, or
  tap to speak, set in Account → Practice; “Show answer” reviews silently. Audio
  stays on the phone and the text of your answer is saved.
- **Playlist.** Arabic audio on every word and every line, from AI voices. A
  queued text plays English first, then Arabic, or Arabic only.
- **Widgets.** Your study streak and a word in its line, and on iOS a passage
  for the Lock Screen.

<table>
  <tr>
    <td width="33%"><img src=".github/readme/listen.jpg" alt="The Playlist: texts queued one under another, each with its scholar, topic and length, above a Play all button."></td>
    <td width="33%"><img src=".github/readme/remember.jpg" alt="Practice: 61 of 67 practised words you'd recall right now, a chart of how long words hold, 8 to review today, and a Review 8 words button."></td>
    <td width="33%"><img src=".github/readme/vocabulary.jpg" alt="Your words: 67 words in practice, sorted by difficulty, each Arabic word with its English and a strength bar in red."></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Playlist</b>, texts in a queue</sub></td>
    <td align="center"><sub><b>Practice</b>, how long words hold</sub></td>
    <td align="center"><sub><b>Your words</b>, hardest first</sub></td>
  </tr>
</table>

## Development

You need Node 22.13+, 24.3+ or 26+, and Yarn 4, which Corepack installs from
`packageManager`. Corepack ships with Node 22 and 24; on 26 it's a separate npm
package.

```sh
corepack enable
yarn install --immutable
yarn verify
```

`yarn verify` is what CI runs: TypeScript for the app and the tests, ESLint, a
deprecated-API check, knip and the Jest suite. Jest mocks Supabase, so it needs
no account or keys. While you work, `yarn validate` checks only the files
you've changed.

The app doesn't run in Expo Go. It needs a
[development build](https://docs.expo.dev/develop/development-builds/introduction/),
and it reads the production database with the public key in
[`constants/supabase.ts`](constants/supabase.ts). See [CONTRIBUTING.md](CONTRIBUTING.md) for pull request guidance.

## Layout

The app is the repository root. The other directories are separate projects
that share its Supabase database:

```
app/ components/ hooks/ services/   the Expo app
admin-dashboard/                    Next.js admin panel, not deployed
translate/                          Python pipeline: translation, vowel marks, audio
supabase/migrations/                schema changes to the shared database
social/ publish/                    word-of-the-day cards and the poster
brand/ store-listing/               the app mark and the store images
```

The website is its own repository,
[openarabic.io](https://github.com/YunusAndreasson/openarabic.io).

## Reference

- [Design tokens](constants/layout.ts) and [theme colours](constants/colors.ts)
- [Grammar invariants](__tests__/utils/arabicGrammar.uiInvariant.test.ts)
- [App state](store/rootReducer.ts) and [queries](constants/queries.ts)
- [Store releases](.github/workflows/release.yml) and [production OTA](scripts/eas-update.sh)
- [Verification](.github/workflows/verify.yml)

## Under the hood

- [Expo](https://expo.dev) SDK 58 and [React Native](https://reactnative.dev)
  0.88, with [Expo Router](https://docs.expo.dev/router/introduction/) and the
  React Compiler
- [Supabase](https://supabase.com) for accounts and the database
- [Redux Toolkit](https://redux-toolkit.js.org) and
  [TanStack Query](https://tanstack.com/query) for state
- [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) for review
  scheduling
- [ExecuTorch](https://github.com/software-mansion/react-native-executorch) running
  Qwen3-ASR 0.6B for speech recognition and FSMN for voice activity detection,
  with Parakeet TDT 110M via [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)
  as the offline fallback for existing installations
- [Skia](https://shopify.github.io/react-native-skia/),
  [Reanimated](https://docs.swmansion.com/react-native-reanimated/) and
  [FlashList](https://shopify.github.io/flash-list/) for drawing and lists
- [Sentry](https://sentry.io) for crash reports, and Mixpanel and the Meta SDK
  for analytics

## License

The code is [MIT](LICENSE). The texts, translations, photographs and the
OpenArabic name and mark aren't; [NOTICE.md](NOTICE.md) lists them and their
terms.
