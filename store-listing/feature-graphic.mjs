#!/usr/bin/env node
/**
 * Play feature graphic — 1024x500, mandatory for a Play listing.
 *
 * Google overlays a play button in the dead centre when a preview video exists,
 * so the lockup sits left and the centre-right is deliberately quiet. Content is
 * kept well inside the edges because Play crops this asset in some surfaces.
 */
import { execFileSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { PALETTE } from './slides.mjs';

const ROOT = import.meta.dirname;
const OUT = resolve(ROOT, 'dist/play/feature-graphic.png');
const CHROME = process.env.CHROMIUM_BIN ?? 'chromium';
const [W, H] = [1024, 500];

function fontFace(family, file, weight) {
  const b64 = readFileSync(resolve(ROOT, '../assets/fonts', file)).toString('base64');
  return `@font-face{font-family:'${family}';font-weight:${weight};
    src:url(data:font/ttf;base64,${b64}) format('truetype');}`;
}

// The ring's vector source, which takes its colour here.
const ring = readFileSync(resolve(ROOT, '../brand/src/mark-ring.svg'), 'utf8').replace(
  'fill="currentColor"',
  `fill="${PALETTE.ink}"`,
);
const ringUri = `data:image/svg+xml;base64,${Buffer.from(ring).toString('base64')}`;

const html = `<!doctype html><meta charset="utf-8"><style>
${fontFace('Inter', 'Inter-SemiBold.ttf', 600)}
${fontFace('Amiri', 'Amiri.ttf', 400)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
body{background:${PALETTE.page};color:${PALETTE.ink};font-family:'Inter',sans-serif;
  font-weight:600;-webkit-font-smoothing:antialiased;position:relative}
/* The lockup of the website's share card: the mark top left, the line bottom left. */
.brand{position:absolute;left:72px;top:68px;display:flex;align-items:center;gap:15px;
  font-size:36px;letter-spacing:-0.03em}
.brand img{width:40px;height:40px;display:block}
.tagline{position:absolute;left:72px;bottom:66px;font-size:46px;line-height:1.16;
  letter-spacing:-0.032em}
/* Centred by its ink, which spans the lockup's top to the tagline's last baseline. */
.arabic{position:absolute;right:84px;top:50%;transform:translateY(calc(-50% + 51px));
  font-family:'Amiri',serif;font-weight:400;font-size:236px;line-height:1.5;direction:rtl}
</style>
<div class="brand"><img src="${ringUri}">OpenArabic</div>
<div class="tagline">Read classical Arabic,<br>even as a beginner</div>
<div class="arabic">اقْرَأْ</div>`;

const work = mkdtempSync(resolve(tmpdir(), 'oa-fg-'));
try {
  const page = resolve(work, 'fg.html');
  writeFileSync(page, html);
  const raw = resolve(work, 'raw.png');
  execFileSync(
    CHROME,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${W},${H}`,
      `--screenshot=${raw}`,
      `file://${page}`,
    ],
    { stdio: 'pipe' },
  );
  execFileSync(
    'magick',
    [
      raw,
      '-background',
      PALETTE.page,
      '-alpha',
      'remove',
      '-alpha',
      'off',
      '-depth',
      '8',
      '-colorspace',
      'sRGB',
      OUT,
    ],
    { stdio: 'pipe' },
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(
  `feature-graphic.png  ${execFileSync('magick', ['identify', '-format', '%wx%h %[channels]', OUT])}`,
);
