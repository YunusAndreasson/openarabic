import { act, render, screen } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import { ReaderCover } from '@/components/article/ReaderCover';
import type { CoverArrival } from '@/hooks/articles/useCoverArrival';
import { useCoverDepth } from '@/hooks/articles/useCoverDepth';
import type { EnhancedImageProps } from '@/types/ui/image.types';

import { createThemeColorsMock } from '../../helpers/themeMocks';

const mockImage = jest.fn<void, [EnhancedImageProps]>();

jest.mock('@/components/ui', () => ({
  EnhancedImage: (props: EnhancedImageProps) => {
    mockImage(props);
    return null;
  },
}));
jest.mock('@/hooks/articles/useCoverDepth');
jest.mock('@/components/article/CoverDepthCanvas', () => {
  const { View } = require('react-native');
  return { CoverDepthCanvas: () => <View testID="depth" /> };
});
jest.mock('@/components/article/CoverTilt', () => ({ CoverTilt: () => null }));

const URL = 'https://host/images/a.webp';
const Cover = ({
  from = null,
  hasArrived,
  isTextShown = hasArrived,
}: Pick<CoverArrival, 'hasArrived'> & Partial<CoverArrival> & { isTextShown?: boolean }) => (
  <ReaderCover
    imageUrl={URL}
    colors={createThemeColorsMock()}
    layout={{ width: 390, height: 260, top: 111, bottom: 371 }}
    scrollY={useSharedValue(0)}
    coverArrival={{
      from,
      arrival: useSharedValue(hasArrived ? 1 : 0),
      pageOpacity: useSharedValue(hasArrived ? 1 : 0),
      hasSetOut: hasArrived,
      hasArrived,
      onPhotoShown: () => {},
    }}
    isTextShown={isTextShown}
  />
);

const sharpImages = () =>
  mockImage.mock.calls.map(([props]) => props).filter(props => !props.blurRadius);

describe('ReaderCover', () => {
  beforeEach(() => {
    mockImage.mockClear();
    jest.mocked(useCoverDepth).mockReturnValue(null);
  });

  test('stays a flat photograph without a depth map, and asks for one once it shows', async () => {
    await render(<Cover hasArrived />);

    expect(jest.mocked(useCoverDepth)).toHaveBeenLastCalledWith(URL, false);
    expect(screen.queryByTestId('depth', { includeHiddenElements: true })).toBeNull();

    await act(() => sharpImages().at(-1)?.onDisplay?.());

    expect(jest.mocked(useCoverDepth)).toHaveBeenLastCalledWith(URL, true);
  });

  test('leaves the GPU to the words until they are on the screen', async () => {
    const view = await render(<Cover hasArrived isTextShown={false} />);
    await act(() => sharpImages().at(-1)?.onDisplay?.());
    expect(jest.mocked(useCoverDepth)).toHaveBeenLastCalledWith(URL, false);

    await view.rerender(<Cover hasArrived isTextShown />);
    expect(jest.mocked(useCoverDepth)).toHaveBeenLastCalledWith(URL, true);
  });

  test('a picture still loading never hides the one behind it', async () => {
    const from = { x: 16, y: 540, width: 170, radius: 12 };
    const view = await render(<Cover from={from} hasArrived={false} />);
    await view.rerender(<Cover from={from} hasArrived />);

    const placeholders = sharpImages().map(props => props.placeholderColor);
    expect(new Set(placeholders)).toEqual(new Set(['transparent']));
  });

  test('moves only after the photograph has reached its place', async () => {
    jest
      .mocked(useCoverDepth)
      .mockReturnValue({ photo: {}, depth: {} } as ReturnType<typeof useCoverDepth>);
    const from = { x: 16, y: 540, width: 170, radius: 12 };
    const view = await render(<Cover from={from} hasArrived={false} />);
    expect(screen.queryByTestId('depth', { includeHiddenElements: true })).toBeNull();

    await view.rerender(<Cover from={from} hasArrived />);
    expect(screen.getByTestId('depth', { includeHiddenElements: true })).toBeTruthy();
  });
});
