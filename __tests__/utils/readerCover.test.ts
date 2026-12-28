import { describe, expect, test } from '@jest/globals';

import { coverDepthUrl, readerCoverLayout } from '@/utils/readerCover';

describe('readerCoverLayout', () => {
  test('shows the whole 3:2 photograph across a phone, clear of the buttons', () => {
    const { width, height, top, bottom } = readerCoverLayout(59, 390);

    expect([width, height]).toEqual([390, 260]);
    expect(top).toBeGreaterThanOrEqual(59 + 44);
    expect(bottom).toBe(top + height);
  });

  test('is no wider than the reading column on a tablet', () => {
    expect(readerCoverLayout(24, 1280)).toMatchObject({ width: 720, height: 480 });
  });
});

describe('coverDepthUrl', () => {
  test('points beside the cover, under the same name', () => {
    expect(coverDepthUrl('https://host/storage/v1/object/public/images/abc.webp')).toBe(
      'https://host/storage/v1/object/public/images/depth/abc.webp',
    );
  });

  test('is null for a picture from elsewhere', () => {
    expect(coverDepthUrl('https://host/other/abc.webp')).toBeNull();
  });
});
