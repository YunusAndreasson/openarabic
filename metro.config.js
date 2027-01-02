const { join } = require('node:path');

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
// A library that counts on being loaded early crashes the app, and only in a release
// build: as it opens (index.ts has the one that does) or when it is first used (the list
// below). So after a native library is added or updated, open a release build and use the
// library there. Not on iOS, where nobody has tried it.
//
// The files listed here load what they import at once. The audio library sets up its native
// half in a file that this one only passes on, so nothing ever ran it, and "Speak to answer"
// closed the app. The library itself still loads on first use.
const loadsAtOnce = {
  [join(__dirname, 'node_modules/react-native-audio-api/lib/module/AudioAPIModule/index.js')]: true,
};

const { getTransformOptions } = config.transformer;
config.transformer.getTransformOptions = async (entryPoints, options, getDependenciesOf) => {
  const base = await getTransformOptions(entryPoints, options, getDependenciesOf);
  return {
    ...base,
    transform: {
      ...base.transform,
      inlineRequires:
        !options.dev && options.platform === 'android' ? { blockList: loadsAtOnce } : false,
    },
  };
};

module.exports = config;
