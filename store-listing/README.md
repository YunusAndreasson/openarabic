# Store listing assets

Generates the App Store and Google Play screenshot sets, the Play feature graphic,
and holds the store copy. Regenerating is a re-run, not a redesign.

```bash
node store-listing/build.mjs             # both screenshot sets
node store-listing/build.mjs app-store   # one set
node store-listing/feature-graphic.mjs   # 1024x500 Play feature graphic
python3 brand/build.py --mobile          # Expo assets and dist/play/icon.png
node store-listing/verify.mjs            # assert store constraints (exits 1 on failure)
```

Screenshots use `chromium` and `magick` (ImageMagick 7). The icon export also uses
`rsvg-convert` from librsvg.
Override the browser with `CHROMIUM_BIN`.

## Layout

| file                  | role                                                             |
| --------------------- | ---------------------------------------------------------------- |
| `slides.mjs`          | caption + capture per slide, palette, and the two canvas configs |
| `template.mjs`        | HTML/CSS for one slide                                           |
| `build.mjs`           | renders, flattens, writes `dist/`                                |
| `feature-graphic.mjs` | the Play feature graphic                                         |
| `verify.mjs`          | dimensions, alpha, bit depth, Play aspect cap, capture age       |
| `captures/ios/`       | source screenshots, 8-bit sRGB, no alpha                         |
| `metadata/`           | store copy with character limits noted                           |

## Constraints these scripts enforce

- **App Store**: 1320×2868 is the only required iPhone size — Apple scales it down to every
  smaller device. iPad is not needed while `supportsTablet: false`.
- **Play caps aspect ratio at 2:1.** The App Store canvas is 1:2.17, so it can _not_ be
  rescaled for Play. The two sets are laid out independently; `verify.mjs` asserts the cap.
- Screenshots are flattened. The separate [Play icon](https://developer.android.com/distribute/google-play/resources/icon-design-specifications)
  uses a full 512×512 square in 32-bit sRGB PNG format. Google supplies the mask and shadow.
  The App Store gets the icon from the iOS build.
- Play metadata policy bans ranking claims, award icons and price/promo text, so the feature
  graphic does not say "Free".

## Replacing a capture

Drop a new PNG into `captures/ios/` under the same name and re-run. Notes:

- Any modern full-screen iPhone works. The art sits ~1000px wide inside a 1320px canvas, so
  a 1206×2622 capture is downscaled, never upscaled.
- Capture in **Dark**, signed in, from a build whose Dark theme is the black and white one.
  `verify.mjs` fails on a capture whose page is tinted: that is the older green or indigo app.
- Use a real iPhone. An Android capture shows the wrong status bar, tab bar and sheets.
- **Never crop a capture horizontally.** Phone UI runs edge to edge; cropping the sides cuts
  real content (button labels, the gloss column). This was tried and reverted.

## Colour

The slides, the feature graphic and the icon share the app's Dark theme: `PALETTE` in
`slides.mjs` is `nightOKLCH` in `constants/colors.ts`, resolved to hex. The ground is the app's
own page colour, so a hairline is the only edge the screen has. Colour comes from the app's
screens and nowhere else.
