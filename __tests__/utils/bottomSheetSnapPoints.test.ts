import { getMediumSnapPoints } from '@/utils/bottomSheetUtils';

test.each([
  ['a phone', 914, 1, ['60%', '85%']],
  ['a smaller phone', 780, 1, ['69%', '85%']],
  ['a phone too small for two heights', 667, 1, ['85%']],
  ['large text', 914, 1.5, ['85%']],
])('%s', (_name, windowHeight, fontScale, heights) => {
  expect(getMediumSnapPoints(windowHeight, fontScale)).toEqual(heights);
});
