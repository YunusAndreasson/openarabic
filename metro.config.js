const { getSentryExpoConfig } = require('@sentry/react-native/metro');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getSentryExpoConfig(__dirname);

// Expo's defaults on purpose: its resolver platforms already cover iOS and
// Android (`.native.*` files resolve through Metro's preferNativePlatform, not
// through this list), and its tuned terser options are what a
// `minifierConfig` override would replace wholesale.
//
// getSentryExpoConfig is getDefaultConfig plus Sentry's serializer, which
// writes a debug ID into every bundle and its source map. Without it Sentry
// cannot match a minified frame to its map: every JS frame read
// `main.jsbundle:1` (2026-11-21), and scripts/eas-update.sh skipped the
// source-map upload for OTAs.
//
// React Compiler is opted into via `experiments.reactCompiler` in app.json,
// which babel-preset-expo reads — nothing to configure here.

// On Android a released app loads each module when it is first used, not every one
// before the first screen: Explore stands 0.3 s sooner (release build, 2026-12-29).
// A library that counts on being loaded early crashes the app as it opens, and only
// in a release build; see index.ts for the one that does. So after a native library
// is added or updated, open a release build. Not on iOS, where nobody has tried it.
const { getTransformOptions } = config.transformer;
config.transformer.getTransformOptions = async (entryPoints, options, getDependenciesOf) => {
  const base = await getTransformOptions(entryPoints, options, getDependenciesOf);
  return {
    ...base,
    transform: {
      ...base.transform,
      inlineRequires: !options.dev && options.platform === 'android',
    },
  };
};

module.exports = config;
