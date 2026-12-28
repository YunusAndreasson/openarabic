/** Where a cover stands on the screen. Its height follows, every cover being 3:2. */
export interface CoverFrame {
  x: number;
  y: number;
  width: number;
  radius: number;
}

/** A cover's place as the reader's `coverFrom` route param. */
export const writeCoverFrame = ({ x, y, width, radius }: CoverFrame): string =>
  [x, y, width, radius].map(value => Math.round(value * 10) / 10).join(',');

/** Null without a usable one: a deep link, or any way in that has no cover to come from. */
export function readCoverFrame(param: string | undefined): CoverFrame | null {
  const [x = NaN, y = NaN, width = NaN, radius = NaN] = (param ?? '').split(',').map(Number);
  return [x, y, width, radius].every(Number.isFinite) && width > 0 ? { x, y, width, radius } : null;
}
