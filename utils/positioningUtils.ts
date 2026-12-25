import { LAYOUT, LINE_HEIGHT_MULTIPLIERS, MIN_TOUCH_TARGET } from '@/constants/layout';

// ===== TOOLTIP CONSTANTS =====
export const TOOLTIP_CONSTANTS = {
  ARROW_SIZE: 6,
  MIN_PADDING: 8, // Reduced for tighter appearance
  SCREEN_MARGIN: 16,
  Z_INDEX: 999999,
  // Must equal the rendered tooltip's `minWidth` style. If the math assumes a
  // narrower minimum than the view actually renders, the off-screen clamp below
  // positions against a too-small width and short tooltips overflow the edge.
  MIN_WIDTH: 120,
  // Must equal the rendered tooltip's `height`, for the same reason as
  // MIN_WIDTH: `tooltipTop` is `layout.y - HEIGHT`, so a height the view does
  // not actually render drops the bubble onto the word it is describing. It
  // was 32 while the view floored itself at the 44 touch target, which pushed
  // the bubble and its arrow 12px down over the word.
  HEIGHT: MIN_TOUCH_TARGET.MEDIUM,
  CHAR_WIDTH: 9, // Approximate average char width at fontSize 15 for tighter estimate (tests expect 9)
} as const;

// ===== TOOLTIP POSITIONING INTERFACES =====
export interface TooltipLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TooltipDimensions {
  tooltipLeft: number;
  tooltipTop: number;
  tooltipWidth: number;
  tooltipHeight: number;
  /** Where the arrow's point is, from the bubble's left edge. */
  arrowLeft: number;
}

// ===== TOOLTIP POSITIONING UTILITIES =====

/**
 * Calculates tooltip dimensions and positioning based on layout and content
 * Uses window coordinates directly - no coordinate conversion needed
 * @param layout - The layout information for the target element (window coordinates)
 * @param text - The text content to display
 * @param containerWidth - The actual width of the container (for right boundary checks)
 * @returns Calculated tooltip dimensions and positioning
 */
export const calculateTooltipDimensions = (
  layout: TooltipLayout,
  text: string,
  /** The live window width: the right edge to keep clear of, and the cap's basis. */
  containerWidth: number,
  fontScale = 1,
): TooltipDimensions => {
  const { ARROW_SIZE, MIN_PADDING, SCREEN_MARGIN, MIN_WIDTH, HEIGHT, CHAR_WIDTH } =
    TOOLTIP_CONSTANTS;

  const textWidth = text.length * CHAR_WIDTH * fontScale;
  // 90% of the window, or 400px for long words
  const maxWidth = Math.min(containerWidth * 0.9, 400);
  const finalTooltipWidth = Math.max(MIN_WIDTH, Math.min(textWidth + MIN_PADDING * 2, maxWidth));

  // Calculate tooltip height
  const lineCount = Math.max(1, Math.ceil(textWidth / (finalTooltipWidth - MIN_PADDING * 2)));
  const tooltipHeight = Math.max(
    HEIGHT,
    Math.ceil(
      lineCount * LAYOUT.TYPOGRAPHY.SCALE.MEDIUM * LINE_HEIGHT_MULTIPLIERS.NORMAL * fontScale,
    ) +
      MIN_PADDING * 2,
  );

  // Calculate position
  const wordCenterX = layout.x + layout.width / 2;
  const tooltipTop = layout.y - tooltipHeight;

  // Calculate horizontal position with better centering
  let tooltipLeft = wordCenterX - finalTooltipWidth / 2;
  let arrowLeft = finalTooltipWidth / 2;

  // Handle screen boundaries with simple, direct logic
  // Use window coordinates directly - no container offset conversion needed
  const effectiveScreenMargin = SCREEN_MARGIN;
  const effectiveScreenWidth = containerWidth;
  const tooltipRight = tooltipLeft + finalTooltipWidth;

  if (tooltipLeft < effectiveScreenMargin) {
    // Tooltip would go off left edge - align to left margin
    tooltipLeft = effectiveScreenMargin;
    arrowLeft = wordCenterX - effectiveScreenMargin;
  } else if (tooltipRight > effectiveScreenWidth - SCREEN_MARGIN) {
    // Tooltip would go off right edge - align to right margin
    tooltipLeft = effectiveScreenWidth - SCREEN_MARGIN - finalTooltipWidth;
    arrowLeft = wordCenterX - tooltipLeft;
  }

  // The arrow points at the word, as far round the bubble's corners as it can go.
  const cornerRoom = ARROW_SIZE + 8;
  arrowLeft = Math.max(cornerRoom, Math.min(arrowLeft, finalTooltipWidth - cornerRoom));

  return {
    tooltipLeft,
    tooltipTop,
    tooltipWidth: finalTooltipWidth,
    tooltipHeight,
    arrowLeft,
  };
};
