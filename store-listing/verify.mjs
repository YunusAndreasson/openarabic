#!/usr/bin/env node
/** Asserts the store-side constraints that cause automated rejection. */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { SLIDES, TARGETS } from './slides.mjs';

const ROOT = import.meta.dirname;
let fail = 0;
const bad = m => {
  console.log(`  FAIL ${m}`);
  fail++;
};

for (const [name, t] of Object.entries(TARGETS)) {
  const dir = resolve(ROOT, 'dist', name);
  let files;
  try {
    files = readdirSync(dir)
      .filter(f => f.endsWith(`.${t.ext}`))
      .sort();
  } catch {
    console.log(`\n${name}: not built, skipping`);
    continue;
  }

  console.log(`\n${name}  (${files.length} files)`);
  for (const f of files) {
    const p = resolve(dir, f);
    // %[channels] can render as "srgb  3.0", so delimit explicitly rather than split on space.
    const [w, h, channels, depth] = execFileSync('magick', [
      'identify',
      '-format',
      '%w|%h|%[channels]|%z',
      p,
    ])
      .toString()
      .split('|')
      .map(s => s.trim());

    if (+w !== t.width || +h !== t.height) bad(`${f} is ${w}x${h}, want ${t.width}x${t.height}`);
    // Screenshots are flattened. Check the separate RGBA Play icon below.
    if (/a\b/.test(channels)) bad(`${f} has an alpha channel (${channels})`);
    if (depth !== '8') bad(`${f} is ${depth}-bit, want 8`);
    const ratio = Math.max(w, h) / Math.min(w, h);
    // Play's hard cap: the long side may not exceed twice the short side.
    if (name === 'play' && ratio > 2) bad(`${f} aspect ${ratio.toFixed(3)} exceeds Play's 2:1 cap`);
    console.log(
      `  ok  ${f}  ${w}x${h} ${channels} ${depth}-bit  ${(statSync(p).size / 1024).toFixed(0)}KB  ratio ${ratio.toFixed(3)}`,
    );
  }
}
const icon = resolve(ROOT, 'dist/play/icon.png');
if (existsSync(icon)) {
  const info = execFileSync('magick', [
    'identify',
    '-format',
    '%m %wx%h %z %[colorspace] %[png:IHDR.color-type-orig] %[opaque]',
    icon,
  ]).toString();
  console.log(`\nPlay icon  ${info}`);
  if (info !== 'PNG 512x512 8 sRGB 6 True') bad('Expected an opaque 512×512 sRGB RGBA PNG');
  if (statSync(icon).size > 1024 * 1024) bad('Play icon exceeds 1024 KB');
}

// The app's Dark page is a neutral black. A capture of the older green or indigo app
// shows a tinted one, and must not go to a store under the new art.
console.log('\ncaptures');
for (const { capture } of SLIDES) {
  const source = resolve(ROOT, 'captures/ios', capture);
  const histogram = execFileSync(
    'magick',
    [source, '-resize', '25%', '-depth', '8', '-format', '%c', 'histogram:info:-'],
    { maxBuffer: 1 << 28 },
  ).toString();
  const [, count, r, g, b] = histogram
    .split('\n')
    .map(line => /^\s*(\d+):\s*\(([\d.]+),([\d.]+),([\d.]+)/.exec(line))
    .filter(Boolean)
    .reduce((most, line) => (+line[1] > +most[1] ? line : most));
  const page = `rgb(${r}, ${g}, ${b})`;
  if (Math.max(r, g, b) - Math.min(r, g, b) > 4)
    bad(`${capture} is from an older app: its page is ${page}`);
  else console.log(`  ok  ${capture}  page ${page}, ${count} samples`);
}
console.log(fail ? `\n${fail} failure(s)` : '\nAll checks passed');
process.exit(fail ? 1 : 0);
