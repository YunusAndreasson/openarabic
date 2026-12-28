import { StyleSheet } from 'react-native';

import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';

/**
 * The one size scale for circular icon buttons.
 *
 * `IconButton` (filled) and `HeaderIconButton` (transparent) used to size
 * themselves independently — one took a numeric `iconSize`, the other a
 * `'small' | 'medium' | 'large'` token — so two controls that look identical on
 * screen had no shared definition of what "medium" meant. Both read this now.
 */
export type IconButtonSize = 'small' | 'medium' | 'large';

/** Fixed diameter of an iOS 26 native navigation-bar glass control. */
const IOS_HEADER_CONTROL_SIZE = 36;

const circle = (diameter: number) =>
  ({
    alignItems: 'center',
    borderRadius: diameter / 2,
    height: diameter,
    justifyContent: 'center',
    width: diameter,
  }) as const;

const containers = StyleSheet.create({
  small: circle(MIN_TOUCH_TARGET.SMALL),
  medium: circle(MIN_TOUCH_TARGET.MEDIUM),
  large: circle(MIN_TOUCH_TARGET.LARGE),
  iosHeader: circle(IOS_HEADER_CONTROL_SIZE),
});

export const IOS_HEADER_CONTAINER = containers.iosHeader;

export const ICON_BUTTON_SIZES = {
  small: {
    container: containers.small,
    dimension: MIN_TOUCH_TARGET.SMALL,
    iconSize: LAYOUT.BUTTON.ICON_SIZE.SMALL,
    // 32pt is under both platforms' minimum; slop makes up the difference.
    hitSlop: LAYOUT.HIT_SLOP.SMALL,
    rippleSize: 'small',
  },
  medium: {
    container: containers.medium,
    dimension: MIN_TOUCH_TARGET.MEDIUM,
    iconSize: LAYOUT.BUTTON.ICON_SIZE.MEDIUM,
    hitSlop: LAYOUT.HIT_SLOP.MEDIUM,
    rippleSize: 'medium',
  },
  large: {
    container: containers.large,
    dimension: MIN_TOUCH_TARGET.LARGE,
    iconSize: LAYOUT.BUTTON.ICON_SIZE.LARGE,
    hitSlop: LAYOUT.HIT_SLOP.LARGE,
    rippleSize: 'medium',
  },
} as const;
