import BottomSheet, { useBottomSheetSpringConfigs } from '@gorhom/bottom-sheet';
import { useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandedBottomSheetHandle } from '@/components/ui/BrandedBottomSheetHandle';
import { SPRING_CONFIG } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { useBottomSheetDynamicStyles } from '@/hooks/ui/useBottomSheetDynamicStyles';
import { useBottomSheetVisibility } from '@/hooks/ui/useBottomSheetVisibility';
import {
  BottomSheetBackdrop,
  ClearBottomSheetBackdrop,
  FixedBottomSheetBackdrop,
  COMMON_BOTTOM_SHEET_PROPS,
  SHEET_MAX_HEIGHT_RATIO,
} from '@/utils/bottomSheetUtils';

export interface BrandedBottomSheetMethods {
  close: () => void;
}

const LARGE_SNAP_POINTS = [`${SHEET_MAX_HEIGHT_RATIO * 100}%`];

interface BrandedBottomSheetProps {
  ref?: Ref<BrandedBottomSheetMethods>;
  isVisible: boolean;
  dismissible?: boolean;
  /** Use a stable height when asynchronously loaded content can change during entry. */
  sizing?: 'content' | 'large';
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
  const { height: windowHeight } = useWindowDimensions();

  // Request the animation without clearing the caller's content. onClose is
  // the completion notification for buttons, back, backdrop and swipe alike.
  useImperativeHandle(ref, () => ({ close: () => bottomSheetRef.current?.close() }), [
    bottomSheetRef,
  ]);

  // expand() is a no-op until Gorhom measures its dynamic snap point. Mount at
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
      snapPoints={sizing === 'large' ? LARGE_SNAP_POINTS : undefined}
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
