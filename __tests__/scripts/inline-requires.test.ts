/** A released Android app loads modules on first use. What that needs, and where it stops. */
import { expect, jest, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const expoDefaults = { transform: { experimentalImportSupport: true, inlineRequires: false } };

const transformFor = async (platform: string, dev: boolean) => {
  let config: any;
  jest.isolateModules(() => {
    jest.doMock('@sentry/react-native/metro', () => ({
      getSentryExpoConfig: () => ({
        transformer: { getTransformOptions: async () => expoDefaults },
      }),
    }));
    config = require('../../metro.config.js');
  });
  return (await config.transformer.getTransformOptions([], { platform, dev }, () => [])).transform;
};

test('only a release build for Android loads modules on first use', async () => {
  expect(await transformFor('android', false)).toEqual({
    ...expoDefaults.transform,
    inlineRequires: true,
  });
  expect(await transformFor('android', true)).toEqual(expoDefaults.transform);
  expect(await transformFor('ios', false)).toEqual(expoDefaults.transform);
});

// Without it the release build closes as it opens: "Tried to access a non-existent registry".
test('the gesture library is there before the first screen', () => {
  const entry = readFileSync(resolve(__dirname, '../../index.ts'), 'utf8');
  const gestures = entry.indexOf("TurboModuleRegistry.get('RNGestureHandlerModule')");
  expect(gestures).toBeGreaterThan(-1);
  expect(gestures).toBeLessThan(entry.indexOf("import 'expo-router/entry'"));
});
