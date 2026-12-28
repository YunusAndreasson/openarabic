import BottomSheet, { useBottomSheetSpringConfigs } from '@gorhom/bottom-sheet';
import { useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandedBottomSheetHandle } from '@/components/ui/BrandedBottomSheetHandle';
import { SPRING_CONFIG } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { useBottomSheetDynamicStyles } from '@/hooks/ui/useBottomSheetDynamicStyles';
import { useBottomSheetVisibility } from '@/hooks/ui/useBottomSheetVisibility';
import { useScreenReaderEnabled } from '@/hooks/ui/useScreenReaderEnabled';
import {
  BottomSheetBackdrop,
  ClearBottomSheetBackdrop,
  FixedBottomSheetBackdrop,
  COMMON_BOTTOM_SHEET_PROPS,
  SHEET_MAX_HEIGHT_RATIO,
  getMediumSnapPoints,
} from '@/utils/bottomSheetUtils';

export interface BrandedBottomSheetMethods {
  close: () => void;
}

interface BrandedBottomSheetProps {
  ref?: Ref<BrandedBottomSheetMethods>;
  isVisible: boolean;
  dismissible?: boolean;
  /**
   * `medium` opens at a height of its own and pulls up to a taller one, so content
   * that is still loading can't change the height while the sheet opens.
   */
  sizing?: 'content' | 'medium';
  /** Leave the page behind undimmed, for a sheet that changes how it looks. */
  clearBackdrop?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * The room under a sheet's last control. A component, so that the inset is read
 * where the sheet is drawn: a tab's sheet is drawn by the host at the app root,
 * and on iOS the tab's own inset would add the height of a tab bar it covers.
 */
export function SheetBottomInset() {
  const { bottom } = useSafeAreaInsets();
  return <View style={{ height: bottom + LAYOUT.SPACING.LARGE }} />;
}

/** Shared branded shell and visibility lifecycle for app-owned bottom sheets. */
export function BrandedBottomSheet({
  ref,
  isVisible,
  onClose,
  children,
  dismissible = true,
  sizing = 'content',
  clearBackdrop = false,
}: BrandedBottomSheetProps) {
  const [hasOpened, setHasOpened] = useState(isVisible);
  const bottomSheetRef = useBottomSheetVisibility(isVisible, dismissible);
  const dynamicStyles = useBottomSheetDynamicStyles();
  const animationConfigs = useBottomSheetSpringConfigs(SPRING_CONFIG.BOTTOM_SHEET);
  const { height: windowHeight, fontScale } = useWindowDimensions();
  const isScreenReaderOn = useScreenReaderEnabled();
  const snapPoints = getMediumSnapPoints(windowHeight, fontScale);

  // Request the animation without clearing the caller's content. onClose is
  // the completion notification for buttons, back, backdrop and swipe alike.
  useImperativeHandle(ref, () => ({ close: () => bottomSheetRef.current?.close() }), [
    bottomSheetRef,
  ]);

  // snapToIndex() is a no-op until Gorhom measures its dynamic snap point. Mount at
  // the open index on first presentation, including a restored reader sheet.
  // Keep the host for subsequent ref-driven close animations and reopens.
  if (!hasOpened) {
    if (!isVisible) return null;
    setHasOpened(true);
  }
  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={isVisible ? 0 : -1}
      {...COMMON_BOTTOM_SHEET_PROPS}
      enablePanDownToClose={dismissible}
      maxDynamicContentSize={windowHeight * SHEET_MAX_HEIGHT_RATIO}
      // gorhom defaults the content wrapper to accessible="true" (label "Bottom
      // Sheet", role "adjustable"). On iOS that collapses the whole sheet into
      // ONE VoiceOver element, so nothing inside it — "Add to practice", every
      // picker option, the time picker — could be focused or activated.
      accessible={false}
      // Below its tallest stop a sheet can only be dragged, not scrolled, and a
      // screen reader has no drag. It gets the tallest stop at once.
      snapPoints={
        sizing === 'content' ? undefined : isScreenReaderOn ? snapPoints.slice(-1) : snapPoints
      }
      enableDynamicSizing={sizing === 'content'}
      animationConfigs={animationConfigs}
      onClose={onClose}
      backgroundStyle={dynamicStyles.bottomSheet}
      handleComponent={BrandedBottomSheetHandle}
      backdropComponent={
        !dismissible
          ? FixedBottomSheetBackdrop
          : clearBackdrop
            ? ClearBottomSheetBackdrop
            : BottomSheetBackdrop
      }
    >
      {children}
    </BottomSheet>
  );
}
