import { Platform } from 'react-native';

import { BrandedBottomSheetHandle } from '@/components/ui/BrandedBottomSheetHandle';

/**
 * The grab handle at the top of a native form sheet.
 *
 * iOS draws its own. Android draws none for `presentation: 'formSheet'`
 * (react-native-screens reads `sheetGrabberVisible` only on its standalone
 * `<FormSheet>`), so half the app's sheets had a handle and half did not. This
 * takes the space `GRABBER_CLEARANCE` keeps free on iOS.
 */
export function SheetGrabber() {
  return Platform.OS === 'android' ? <BrandedBottomSheetHandle /> : null;
}
