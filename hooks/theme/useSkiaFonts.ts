import { useSyncExternalStore } from 'react';
import { Image } from 'react-native';

import { Skia, type SkTypefaceFontProvider } from 'react-native-skia';

import amiriFont from '@/assets/fonts/Amiri.ttf';
import madinaFont from '@/assets/fonts/Madina.otf';
import nastaliqFont from '@/assets/fonts/Nastaliq.ttf';
import notoSansFont from '@/assets/fonts/NotoSans.ttf';
import scheherazadeFont from '@/assets/fonts/Scheherazade.ttf';
import { SKIA_FALLBACK_FAMILY, SKIA_FONT_FAMILY_MAP, type SkiaFontFamily } from '@/constants/fonts';
import { useAppSelector } from '@/store/hooks';
import { selectArabicFont, selectArabicFontSize } from '@/store/settingsSlice';
import { createExternalStore } from '@/utils/createExternalStore';

/**
 * The .ttf/.otf behind each Skia family, keyed by the family name itself.
 *
 * `Record<SkiaFontFamily, number>` rather than `Record<string, number>`: these
 * keys have to be exactly the VALUES of `SKIA_FONT_FAMILY_MAP`, and as an open
 * string map they were two independent lists kept in step by eye. Rename a
 * family on one side only and the provider silently never registers that face,
 * so `paragraphBuilder` asks for a family nothing loaded and Skia quietly
 * substitutes a default — the learner's chosen Arabic typeface just stops
 * appearing, with no error anywhere.
 */
const FONT_SOURCES: Record<SkiaFontFamily, number> = {
  'Noto Sans Arabic': notoSansFont,
  Amiri: amiriFont,
  'Digital Khatt New Madina': madinaFont,
  'Scheherazade New': scheherazadeFont,
  'Noto Nastaliq Urdu': nastaliqFont,
};

const loadTypeface = async (family: SkiaFontFamily) => {
  const asset = Image.resolveAssetSource(FONT_SOURCES[family]);
  if (!asset) throw new Error(`Couldn't resolve the font asset for ${family}`);
  return Skia.Typeface.MakeFromData(await Skia.Data.fromURI(asset.uri));
};

// Each face gets its own immutable provider. Switching while an earlier load is
// pending never exposes the wrong face or wakes subscribers to another family.
function createFontStore(family: SkiaFontFamily) {
  const store = createExternalStore<SkTypefaceFontProvider | null>(null);
  let loading = false;

  async function load() {
    loading = true;
    try {
      const [typeface, fallback] = await Promise.all([
        loadTypeface(family),
        // A missing fallback costs a few rare letters, never the chosen face.
        family === SKIA_FALLBACK_FAMILY
          ? null
          : loadTypeface(SKIA_FALLBACK_FAMILY).catch(() => null),
      ]);
      const manager = Skia.TypefaceFontProvider.Make();
      manager.registerFont(typeface, family);
      if (fallback) manager.registerFont(fallback, SKIA_FALLBACK_FAMILY);
      store.set(manager);
    } catch (error) {
      if (__DEV__) console.warn(`[useSkiaFonts] Failed to load ${family}`, error);
    } finally {
      loading = false;
    }
  }

  return {
    get: () => store.get(),
    subscribe: (listener: () => void) => {
      const unsubscribe = store.subscribe(listener);
      // A new subscriber retries a failed load, even if other readers remain.
      if (!loading && !store.get()) void load();
      return unsubscribe;
    },
  };
}

const fontStores = Object.fromEntries(
  (Object.keys(FONT_SOURCES) as SkiaFontFamily[]).map(family => [family, createFontStore(family)]),
) as Record<SkiaFontFamily, ReturnType<typeof createFontStore>>;

export interface UseSkiaFontsResult {
  /** Whether fonts are ready to use */
  isReady: boolean;
  /** Current font size from settings */
  fontSize: number;
  /** Current font family name for Skia rendering */
  fontFamily: SkiaFontFamily;
  /** Shared provider for the selected face, null until loading succeeds */
  fontManager: SkTypefaceFontProvider | null;
}

/**
 * Hook to manage Skia fonts for Arabic text rendering
 * Provides the selected font family/size and the shared font manager
 * used by the Paragraph API. Font weight/style belong in the paragraph
 * text style (e.g. `fontStyle: { weight }`), not on an SkFont.
 */
export const useSkiaFonts = (): UseSkiaFontsResult => {
  const selectedFontName = useAppSelector(selectArabicFont);
  // Clamped (by the selector) rather than `|| LARGE`: the fallback only caught
  // 0/undefined, so a persisted size from outside the supported range — an
  // older build's, or a corrupted one — was painted at face value.
  const fontSize = useAppSelector(selectArabicFontSize);

  // No `|| 'Noto Sans Arabic'` fallback: `selectArabicFont` has already
  // narrowed the persisted name to an ArabicFontName, and the map is total over
  // those, so the lookup cannot miss. The fallback could only fire for a key the
  // type system no longer admits.
  const fontFamily = SKIA_FONT_FAMILY_MAP[selectedFontName];
  const store = fontStores[fontFamily];
  const fontManager = useSyncExternalStore(store.subscribe, store.get);

  return {
    isReady: fontManager !== null,
    fontSize,
    fontFamily,
    fontManager,
  };
};
