const { transformIgnorePatterns: expoTransformIgnorePatterns } = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  // Every run in Europe/Stockholm, whatever the machine's zone (see the file).
  globalSetup: './jest.global-setup.js',
  setupFilesAfterEnv: ['./jest.setup.js'],

  // No `transform` here: jest-expo's applies. Its babel-jest runs
  // babel-preset-expo with the iOS caller (so EXPO_OS inlines to "ios").
  //
  // Its ignore list already lets react-native, expo and @react-navigation
  // packages through; immer is added, because under the `react-native` export
  // condition it resolves to an ES-module build (Redux Toolkit loads it).
  // The early-scroll regression test exercises FlashList's shipped ESM.
  // fast-check 5 ships only ESM.
  transformIgnorePatterns: expoTransformIgnorePatterns.map(pattern =>
    pattern.replace(
      '/node_modules/(?!(',
      '/node_modules/(?!(immer|@shopify/flash-list|fast-check|',
    ),
  ),

  // The one place the timeout and the worker count are set: the package.json
  // scripts no longer pass them, and jest.setup.js no longer calls setTimeout.
  testTimeout: 15000,
  maxWorkers: '75%',

  // resetMocks wipes every jest.fn() implementation before each test (and
  // implies clearMocks). Implementations a shared mock must keep are made with
  // mockStable() in jest.setup.js, which re-applies them right after the reset.
  resetMocks: true,
  restoreMocks: true, // Restore original implementations

  // Disable watch mode - AI agents run tests programmatically
  watchman: false,

  // Jest 30's globals-cleanup soft-delete wraps globals in warning proxies;
  // react-native's lazy module getters (e.g. BackHandler) can then recurse
  // inside jest-util's emitAccessWarning (constructor access re-triggers the
  // proxy) and crash the suite with a stack overflow. Disable the proxying —
  // it only produced advisory warnings.
  testEnvironmentOptions: {
    globalsCleanup: 'off',
  },

  // Every suite lives under __tests__. A repo-wide pattern also picked up the
  // other projects' tests and every agent checkout under .claude/worktrees.
  testMatch: ['<rootDir>/__tests__/**/*.test.[jt]s?(x)'],

  // Kept out of the module map as well: each agent checkout under
  // .claude/worktrees carries its own __mocks__, and a duplicate manual mock is
  // resolved to whichever copy the crawler saw last. The other projects share
  // no code with the app.
  modulePathIgnorePatterns: [
    '<rootDir>/.claude/',
    '<rootDir>/admin-dashboard/',
    '<rootDir>/translate/',
    '<rootDir>/social/',
    '<rootDir>/publish/',
    '<rootDir>/brand/',
    '<rootDir>/store-listing/',
  ],

  // Comprehensive module mapping for AI predictability
  moduleNameMapper: {
    // Static file imports (mobile-only optimized)
    '\\.(jpg|jpeg|png|gif|otf|svg|ttf|mp4|wav|mp3|m4a|aac|oga)$': '<rootDir>/__mocks__/fileMock.js',

    // Core React Native mocks
    'react-native-skia': '<rootDir>/__mocks__/react-native-skia.js',
    'react-native-gesture-handler': '<rootDir>/__mocks__/react-native-gesture-handler.js',
    // NOTE: react-native-reanimated is intentionally NOT mapped here. It is mocked
    // in jest.setup.js, which is the richer of the two mocks that used to coexist
    // (this mapper's target lacked useDerivedValue/useAnimatedReaction/interpolateColor).
    '@sentry/react-native': '<rootDir>/__mocks__/sentry-react-native.js',
    // Anchored, so the stub can load the real build through a subpath.
    '^react-redux$': '<rootDir>/__mocks__/react-redux.js',
    'expo-image': '<rootDir>/__mocks__/expo-image.js',
    '@react-native-vector-icons/ionicons':
      '<rootDir>/__mocks__/react-native-vector-icons-ionicons.js',

    // Expo Router native tabs mock
    'expo-router/native-tabs': '<rootDir>/__mocks__/expo-router-native-tabs.js',

    // @expo/ui ships untranspiled TS source, so a real import pulls
    // expo/src/Expo.fx.tsx (and an undefined EXDevLauncher) into the module graph.
    '@expo/ui/community/datetime-picker': '<rootDir>/__mocks__/expo-ui-datetime-picker.js',
    '^@expo/ui/swift-ui$': '<rootDir>/__mocks__/expo-ui-swift-ui.js',
    '^@expo/ui/swift-ui/modifiers$': '<rootDir>/__mocks__/expo-ui-swift-ui-modifiers.js',
    '^@expo/ui/jetpack-compose$': '<rootDir>/__mocks__/expo-ui-jetpack-compose.js',
    '^expo-symbols$': '<rootDir>/__mocks__/expo-symbols.js',
    // Same failure for expo-blur since SDK 58: it imports from 'expo'.
    '^expo-blur$': '<rootDir>/__mocks__/expo-blur.js',

    // Enhanced mocks for critical dependencies
    'expo-haptics': '<rootDir>/__mocks__/expo-haptics.js',
    'expo-notifications': '<rootDir>/__mocks__/expo-notifications.js',
    'expo-audio': '<rootDir>/__mocks__/expo-audio.js',
    'expo-asset': '<rootDir>/__mocks__/expo-asset.js',

    // Voice grading native modules
    'react-native-audio-api': '<rootDir>/__mocks__/react-native-audio-api.js',
    // Ships untransformed ESM; only the handful of calls the app makes are mocked.
    '^@dr\\.pogodin/react-native-fs$': '<rootDir>/__mocks__/@dr.pogodin/react-native-fs.js',
    '^react-native-sherpa-onnx$': '<rootDir>/__mocks__/react-native-sherpa-onnx.js',
    // Reaches for a JSI installer at import time, so the real module cannot be
    // loaded under Jest at all — not even to be spied on.
    '^react-native-executorch$': '<rootDir>/__mocks__/react-native-executorch.js',
    '^react-native-sherpa-onnx/download$':
      '<rootDir>/__mocks__/react-native-sherpa-onnx-download.js',
    '^react-native-sherpa-onnx/stt$': '<rootDir>/__mocks__/react-native-sherpa-onnx-stt.js',

    // The tsconfig.json path alias
    '^@/(.*)$': '<rootDir>/$1',
  },

  // Comprehensive coverage for AI analysis
  collectCoverageFrom: [
    'components/**/*.{js,jsx,ts,tsx}',
    'hooks/**/*.{js,jsx,ts,tsx}',
    'services/**/*.{js,jsx,ts,tsx}',
    'utils/**/*.{js,jsx,ts,tsx}',
    'store/**/*.{js,jsx,ts,tsx}',
    'app/**/*.{js,jsx,ts,tsx}',
    '!**/__tests__/**',
    '!**/__mocks__/**',
    '!**/node_modules/**',
    '!**/*.d.ts',
    '!**/coverage/**',
  ],

  coverageThreshold: {
    global: {
      branches: 20,
      functions: 25,
      lines: 30,
      statements: 30,
    },
    // Per-directory thresholds, aggregated over each directory. A glob key
    // would apply the threshold to every matching file on its own.
    './utils/': {
      branches: 50,
      functions: 60,
      lines: 60,
      statements: 60,
    },
    './hooks/': {
      branches: 40,
      functions: 50,
      lines: 50,
      statements: 50,
    },
    './services/': {
      branches: 45,
      functions: 55,
      lines: 55,
      statements: 55,
    },
  },

  // Enhanced reporting for AI analysis
  reporters: [
    [
      'default',
      {
        // Optimize output for AI agent parsing
        summaryThreshold: 0, // Always show detailed summary for AI analysis
      },
    ],
    // Note: jest-junit can be added when needed: yarn add --dev jest-junit
  ],

  // Coverage reporting optimized for AI parsing
  coverageReporters: ['text', 'text-summary', 'lcov', 'json', 'json-summary'],

  // Verbose output for AI debugging - show individual test results
  verbose: true,

  // Error handling optimized for AI analysis
  errorOnDeprecated: true,

  // Module file extensions in priority order
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
};
