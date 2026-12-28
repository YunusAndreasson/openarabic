import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Platform, View } from 'react-native';
import { Canvas, type SkImage } from 'react-native-skia';

import { bakeRasterSprite } from '@/components/common/charts/rasterSprite';
import { StillCanvas } from '@/components/common/StillCanvas';

jest.mock('@/components/common/charts/rasterSprite', () => ({ bakeRasterSprite: jest.fn() }));

const originalOS = Platform.OS;
const bake = jest.mocked(bakeRasterSprite);
const image = (png: string) =>
  ({ encodeToBase64: async () => png, dispose: jest.fn() }) as unknown as SkImage;

beforeEach(() => {
  jest.mocked(Canvas).mockImplementation(() => <View testID="gpu-canvas" />);
  Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
});
afterEach(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS });
  jest.clearAllMocks();
});

const drawing = (revision: string) => (
  <StillCanvas width={100} height={40} revision={revision}>
    {null}
  </StillCanvas>
);

test('Android shows the drawing as an image and never opens a GPU canvas', async () => {
  bake.mockResolvedValue(image('AAA'));
  const view = await render(drawing('a'));
  await act(async () => {});
  expect(view.getByTestId('still-image').props.source).toEqual({
    uri: 'data:image/png;base64,AAA',
  });
  expect(view.queryByTestId('gpu-canvas')).toBeNull();
});

test('a changed drawing never shows the previous picture', async () => {
  bake.mockResolvedValueOnce(image('AAA'));
  const view = await render(drawing('a'));
  await act(async () => {});
  bake.mockReturnValueOnce(new Promise(() => {}));
  await view.rerender(drawing('b'));
  expect(view.getByTestId('still-image').props.source).toBeUndefined();
});

test('falls back to the canvas when the image cannot be made or shown', async () => {
  bake.mockResolvedValueOnce(null);
  const failed = await render(drawing('a'));
  await act(async () => {});
  expect(failed.getByTestId('gpu-canvas')).toBeTruthy();

  bake.mockResolvedValueOnce(image('AAA'));
  const broken = await render(drawing('b'));
  await act(async () => {});
  await fireEvent(broken.getByTestId('still-image'), 'error');
  expect(broken.getByTestId('gpu-canvas')).toBeTruthy();
});

test('iOS keeps the canvas and bakes nothing', async () => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
  const view = await render(drawing('a'));
  expect(view.getByTestId('gpu-canvas')).toBeTruthy();
  expect(bake).not.toHaveBeenCalled();
});
