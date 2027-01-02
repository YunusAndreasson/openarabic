/** A released Android app loads modules on first use. What that needs, and where it stops. */
import { expect, jest, test } from '@jest/globals';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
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
    inlineRequires: { blockList: expect.any(Object) },
  });
  expect(await transformFor('android', true)).toEqual(expoDefaults.transform);
  expect(await transformFor('ios', false)).toEqual(expoDefaults.transform);
});

// Metro takes a path that is not there without a word, and the file loads late again.
test('every file that loads its imports at once is there', async () => {
  const { blockList } = (await transformFor('android', false)).inlineRequires;
  expect(Object.keys(blockList).filter(file => !existsSync(file))).toEqual([]);
});

// Runs the audio library's own files as Metro turns them out for a release build, in a process
// of its own: Jest swaps the library and Sentry's Metro config for mocks.
const loadAudioLibrary = `
const fs = require('node:fs');
const path = require('node:path');
const config = require('./metro.config.js');
const { getTransformFn } = require('@expo/metro/metro/lib/transformHelpers');
const worker = require(config.transformerPath);
const library = path.resolve('node_modules/react-native-audio-api');
const { exports: entries } = JSON.parse(fs.readFileSync(path.join(library, 'package.json')));

const bundler = {
  transformFile: (file, options) =>
    worker.transform(config.transformer, config.projectRoot, path.relative(config.projectRoot, file),
      fs.readFileSync(file), options),
};
const options = { dev: false, minify: false, platform: 'android', type: 'module', customTransformOptions: {} };

(async () => {
  const transform = await getTransformFn(['index.ts'], bundler, {}, config, options, {});
  const modules = new Map();
  // Its entry and the files that set it up run; every other file is an empty module.
  const add = async file => {
    if (modules.has(file)) return;
    const { dependencies, output } = await transform(file);
    const links = dependencies.map(({ name }) =>
      [path.resolve(path.dirname(file), name), path.resolve(path.dirname(file), name + '.js')]
        .find(target => fs.existsSync(target) && fs.statSync(target).isFile()));
    modules.set(file, { code: output[0].data.code, links });
    for (const link of links) if (link && /\\/(api|AudioAPIModule(\\/index)?)\\.js$/.test(link)) await add(link);
  };
  const entry = path.join(library, entries['.']['react-native'].default);
  await add(entry);

  let installs = 0;
  const native = { NativeAudioAPIModule: { install: () => installs++ } };
  const load = file => {
    const found = modules.get(file);
    if (!found) return /\\/specs\\//.test(file) ? native : {};
    if (!found.module) {
      found.module = { exports: {} };
      const define = factory =>
        factory(globalThis, load, null, null, found.module, found.module.exports, found.links);
      new Function('__d', found.code)(define);
    }
    return found.module.exports;
  };
  load(entry);
  console.log('installs: ' + installs);
})();
`;

// Without it "Speak to answer" closes the release build: "communicationSession has not been
// initialized".
test('the audio library sets up its native half when it is loaded', () => {
  const printed = execFileSync(process.execPath, ['-e', loadAudioLibrary], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', EXPO_NO_DOTENV: '1', EXPO_NO_TELEMETRY: '1' },
  });
  expect(printed).toContain('installs: 1');
}, 60000);

// Without it the release build closes as it opens: "Tried to access a non-existent registry".
test('the gesture library is there before the first screen', () => {
  const entry = readFileSync(resolve(root, 'index.ts'), 'utf8');
  const gestures = entry.indexOf("TurboModuleRegistry.get('RNGestureHandlerModule')");
  expect(gestures).toBeGreaterThan(-1);
  expect(gestures).toBeLessThan(entry.indexOf("import 'expo-router/entry'"));
});
