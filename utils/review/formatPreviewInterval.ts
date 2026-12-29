const PREVIEW_UNITS = ['s', 'm', 'h', 'd', 'mo', 'y'] as const;
const PREVIEW_UNIT_SIZES = [60, 60, 24, 31, 12];

export function formatPreviewInterval(due: Date, now: Date): string {
  let amount = (due.getTime() - now.getTime()) / 1000;
  let unit = 0;
  while (unit < PREVIEW_UNIT_SIZES.length && amount >= (PREVIEW_UNIT_SIZES[unit] ?? Infinity)) {
    amount /= PREVIEW_UNIT_SIZES[unit] ?? 1;
    unit += 1;
  }
  return `${Math.floor(amount)}${PREVIEW_UNITS[unit] ?? ''}`;
}
