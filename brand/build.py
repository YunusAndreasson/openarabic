#!/usr/bin/env python3
"""Regenerate every OpenArabic brand asset from the geometric definition.

The mark is defined once (see DESIGN.md). Nothing here is hand-drawn: every
coordinate is derived from the outer diameter D, so the artwork can be rebuilt
at any size without drift.

    python3 brand/build.py             # reference exports under brand/dist
    python3 brand/build.py --mobile    # Expo assets and Google Play icon

Requires rsvg-convert (librsvg) and, for Google Play, ImageMagick 7.
"""

from __future__ import annotations

import argparse
import math
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')

PHI = (1 + 5 ** 0.5) / 2

# ---------------------------------------------------------------- palette
# Black and white, from the app's Dark theme (constants/colors.ts, `night`).
INK = '#F1F0ED'          # night.white    the ring, and all text beside it
PAGE = '#0A0909'         # night.page     the ground
RAISED = '#21201F'       # night.raised   the top of the launcher tile

# The app's Light and Sepia themes keep the green ring (components/ui/BrandRing),
# and so do the light web exports.
SAGE = '#568066'
SAGE_PAPER = '#F2F7F4'   # sage.lighter

# ---------------------------------------------------------------- geometry
CANVAS = 1024

# The ring: ink area and counter area stand in golden ratio (1 : phi), which is
# the same as saying R^2 : r^2 = phi : 1.
RING_R_RATIO = 1 / math.sqrt(PHI)          # r / R  = 0.7861514
RING_W_RATIO = (1 - RING_R_RATIO) / 2      # w / D  = 0.1069243

# iOS: the mark and the total margin also stand in golden ratio, so D = C / phi.
D_IOS = CANVAS / PHI                       # 632.87 px
# Android shows the middle 72 dp. Leave 12 dp on either side of the ring.
D_ANDROID = CANVAS * 48 / 108
# Web/social: matches the old oaLogo.png's mean outer diameter so downstream
# consumers that size the whole canvas render the ring at the same size.
D_WEB = 770
# Favicons render at 16 px; fill more of the canvas so the stroke survives.
D_FAVICON = CANVAS * 0.88                  # 901.12 px


def ring_path(D: float, cx: float, cy: float) -> str:
    """Even-odd annulus: two concentric circles wound in opposite directions."""
    R = D / 2
    r = R * RING_R_RATIO

    def circ(rr: float, sweep: int) -> str:
        return (f'M {cx - rr:.5f} {cy:.5f} '
                f'A {rr:.5f} {rr:.5f} 0 1 {sweep} {cx + rr:.5f} {cy:.5f} '
                f'A {rr:.5f} {rr:.5f} 0 1 {sweep} {cx - rr:.5f} {cy:.5f} Z')

    return f'{circ(R, 1)} {circ(r, 0)}'


# The alternative mark, kept for reference: the ring plus a tangent stem, which
# reads as a single-storey 'a'. Built on a rational 8-unit grid, not on phi.
MARK_A = ('M 0 4 A 4 4 0 1 1 8 4 A 4 4 0 1 1 0 4 Z '
          'M 1 4 A 3 3 0 1 0 7 4 A 3 3 0 1 0 1 4 Z '
          'M 7 0 H 8 V 8 H 7 Z')
D_IOS_A, D_ANDROID_A = 640, 480            # 5/8 and 15/32 of the canvas
SHIFT_A = 3 / 80                           # optical shift, leftward


def source_svg(inner: str, viewbox: str) -> str:
    return ('<svg xmlns="http://www.w3.org/2000/svg" '
            f'viewBox="{viewbox}" width="512" height="512" fill="currentColor">\n'
            f'  {inner}\n</svg>\n')


def compose(variant: str, D: float, fg: str, bg: str | None,
            canvas: int = CANVAS, *, backdrop: str = '') -> str:
    """Place the mark on a square canvas at outer diameter D."""
    rect = f'<rect width="{canvas}" height="{canvas}" fill="{bg}"/>' if bg else ''
    if variant == 'ring':
        c = canvas / 2   # a circle is symmetric; no optical shift is needed
        shape = f'<path d="{ring_path(D, c, c)}" fill="{fg}" fill-rule="evenodd"/>'
    else:
        s = D / 8.0
        dx = (canvas - D) / 2.0 - D * SHIFT_A
        dy = (canvas - D) / 2.0
        shape = (f'<g transform="translate({dx:.4f} {dy:.4f}) scale({s:.6f})">'
                 f'<path fill-rule="nonzero" fill="{fg}" d="{MARK_A}"/></g>')
    return ('<svg xmlns="http://www.w3.org/2000/svg" '
            f'width="{canvas}" height="{canvas}" viewBox="0 0 {canvas} {canvas}">'
            f'{backdrop}{rect}{shape}</svg>')


def write(path: str, text: str) -> str:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        f.write(text)
    return path


def png(svg_text: str, out: str, size: int = CANVAS) -> str:
    os.makedirs(os.path.dirname(out), exist_ok=True)
    tmp = out + '.tmp.svg'
    write(tmp, svg_text)
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), '-o', out, tmp],
                   check=True)
    os.remove(tmp)
    return out


def launcher_background(inset: float = 0) -> str:
    # Match the default Icon Composer fill over the visible part of the tile.
    return (f'<defs><linearGradient id="ground" x1="0" x2="0" '
            f'y1="{inset}" y2="{1 - inset}">'
            f'<stop stop-color="{RAISED}"/><stop offset="1" stop-color="{PAGE}"/>'
            '</linearGradient></defs><rect width="100%" height="100%" fill="url(#ground)"/>')


def build_mobile() -> None:
    out = os.path.join(ROOT, '..', 'assets', 'images')
    # The .icon document owns the materials. Only regenerate its vector layer.
    ring = compose('ring', D_IOS, INK, None)
    write(f'{out}/OpenArabic.icon/Assets/Ring.svg', ring + '\n')
    default = compose('ring', D_IOS, INK, None, backdrop=launcher_background())
    png(default, f'{out}/icon.png')

    background = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{CANVAS}" height="{CANVAS}">'
                  f'{launcher_background(18 / 108)}</svg>')
    png(background, f'{out}/adaptive-background.png')
    png(compose('ring', D_ANDROID, INK, None), f'{out}/adaptive-foreground.png')
    png(compose('ring', D_ANDROID, '#FFFFFF', None), f'{out}/adaptive-monochrome.png')
    png(compose('ring', CANVAS * 0.80, '#FFFFFF', None), f'{out}/notification-icon.png')

    # Play requires a 32-bit PNG even though the entire square is opaque.
    play = os.path.join(ROOT, '..', 'store-listing', 'dist', 'play', 'icon.png')
    os.makedirs(os.path.dirname(play), exist_ok=True)
    subprocess.run(['magick', f'{out}/icon.png', '-resize', '512x512', '-strip',
                    '-colorspace', 'sRGB', f'PNG32:{play}'], check=True)


def build(variant: str) -> None:
    out = os.path.join(ROOT, 'dist', variant)
    d_ios = D_IOS if variant == 'ring' else D_IOS_A
    d_and = D_ANDROID if variant == 'ring' else D_ANDROID_A

    # colour-agnostic vector source, normalised to its own box
    if variant == 'ring':
        src = source_svg(f'<path d="{ring_path(1000, 500, 500)}" fill-rule="evenodd"/>',
                         '0 0 1000 1000')
    else:
        src = source_svg(f'<path fill-rule="nonzero" d="{MARK_A}"/>', '0 0 8 8')
    write(os.path.join(SRC, f'mark-{variant}.svg'), src)
    write(f'{out}/mark.svg', src)

    # --- iOS: the tile, and the flat ground it takes in the dark appearance --
    png(compose(variant, d_ios, INK, None, backdrop=launcher_background()), f'{out}/icon.png')
    png(compose(variant, d_ios, INK, PAGE), f'{out}/icon-dark.png')
    # Tinted: iOS supplies the colour, so the artwork is greyscale.
    png(compose(variant, d_ios, '#FFFFFF', '#000000'), f'{out}/icon-tinted.png')

    # --- Android: transparent, so the adaptive background layer shows through -
    png(compose(variant, d_and, INK, None), f'{out}/adaptive-foreground.png')
    png(compose(variant, d_and, '#FFFFFF', None), f'{out}/adaptive-monochrome.png')

    # --- Android notification small icon ------------------------------------
    # Android draws this from the alpha channel alone and tints it, so it must
    # be a white silhouette on transparent. It also renders at 24 dp, so the
    # mark is set larger here than in the launcher icon to keep any presence.
    png(compose(variant, CANVAS * 0.80, '#FFFFFF', None), f'{out}/notification.png')

    # --- web / social ---------------------------------------------------------
    # Transparent, for a dark ground and for a light one.
    png(compose(variant, d_ios, INK, None), f'{out}/mark-on-dark.png')
    png(compose(variant, d_ios, PAGE, None), f'{out}/mark-on-light.png')

    # logo-web is framed to match the *old* oaLogo.png (mean outer diameter
    # 770 px on a 1024 canvas) so it is a true drop-in for social/lib/card.mjs
    # and the app's BrandRing, which both size it by the whole canvas and
    # compensate for its internal padding.
    png(compose(variant, D_WEB, INK, None), f'{out}/logo-web.png')
    # A favicon renders at 16 px, so the mark is set larger to keep the stroke
    # above a pixel. It is opaque: a white ring is lost on a light browser tab.
    png(compose(variant, D_FAVICON * 0.88, INK, PAGE), f'{out}/favicon.png', size=512)
    # apple-touch-icon: iOS puts no background behind it, so it must be opaque.
    png(compose(variant, d_ios, INK, PAGE), f'{out}/apple-icon.png')

    # The green set, for surfaces that are still light: the app's paper themes
    # (assets/images/oaLogo.png) and admin-dashboard.
    png(compose(variant, D_WEB, SAGE, None), f'{out}/logo-web-sage.png')
    png(compose(variant, D_FAVICON, SAGE, None), f'{out}/favicon-sage.png', size=512)
    png(compose(variant, d_ios, SAGE, SAGE_PAPER), f'{out}/apple-icon-sage.png')

    print(f'  {variant:5s} D_ios={d_ios:7.2f}  D_android={d_and:7.2f}  -> brand/dist/{variant}/')


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mobile', action='store_true', help='Export Expo and Play assets')
    args = parser.parse_args()
    if subprocess.run(['which', 'rsvg-convert'], capture_output=True).returncode != 0:
        print('error: rsvg-convert not found (install librsvg)', file=sys.stderr)
        return 1
    if args.mobile:
        build_mobile()
        return 0
    print('Building OpenArabic brand assets')
    print(f'  ring: w/D = {RING_W_RATIO:.7f}   r/R = {RING_R_RATIO:.7f}   '
          f'ink:counter = 1:{PHI:.6f}')
    for variant in ('ring', 'a'):
        build(variant)
    print('done.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
