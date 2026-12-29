import { act, renderHook } from '@testing-library/react-native';

import { useSkiaFonts } from '@/hooks/theme/useSkiaFonts';

const mockRead = jest.fn<Promise<string>, [string]>();
const mockRegister = jest.fn();
let mockFont: string;

jest.mock('react-native-skia', () => ({
  Skia: {
    Data: { fromURI: (uri: string) => mockRead(uri) },
    Typeface: { MakeFromData: (data: string) => data },
    TypefaceFontProvider: { Make: () => ({ registerFont: mockRegister }) },
  },
}));
jest.mock('@/store/hooks', () => ({
  useAppSelector: (selector: (state: unknown) => unknown) =>
    selector({ settings: { arabicFont: mockFont } }),
}));

beforeEach(() => {
  // The shared Jest setup represents Image with a host string.
  jest.replaceProperty(jest.requireMock('react-native'), 'Image', {
    resolveAssetSource: () => ({ uri: 'asset://font' }),
  });
});

test('readers share one load per selected face, even when a previous face finishes late', async () => {
  const noto = Promise.withResolvers<string>();
  mockFont = 'NotoSansArabic-Regular';
  mockRead
    .mockReturnValueOnce(noto.promise)
    .mockResolvedValueOnce('amiri')
    .mockResolvedValueOnce('fallback');
  const first = await renderHook(useSkiaFonts);
  const second = await renderHook(useSkiaFonts);
  expect(mockRead).toHaveBeenCalledTimes(1);
  expect(first.result.current.fontManager).toBeNull();

  mockFont = 'Amiri-Regular';
  await first.rerender(undefined);
  await second.rerender(undefined);
  const amiri = first.result.current.fontManager;
  expect(amiri).toBeTruthy();
  expect(mockRegister).toHaveBeenCalledWith('amiri', 'Amiri');
  // Amiri has no one-letter honorifics; Noto draws those.
  expect(mockRegister).toHaveBeenCalledWith('fallback', 'Noto Sans Arabic');

  await act(async () => {
    noto.resolve('noto');
    await noto.promise;
  });
  expect(mockRegister).toHaveBeenCalledWith('noto', 'Noto Sans Arabic');
  expect(first.result.current.fontManager).toBe(amiri);
  expect(second.result.current.fontManager).toBe(amiri);

  mockFont = 'NotoSansArabic-Regular';
  await first.rerender(undefined);
  await second.rerender(undefined);
  expect(first.result.current.fontManager).toBeTruthy();
  expect(first.result.current.fontManager).not.toBe(amiri);
  expect(first.result.current.fontManager).toBe(second.result.current.fontManager);
  expect(mockRead).toHaveBeenCalledTimes(3);
});

test('a later subscriber retries a failed face and wakes existing readers', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockFont = 'ScheherazadeNew-Regular';
  mockRead
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce('fallback')
    .mockResolvedValueOnce('scheherazade')
    // The chosen face is shown even if its fallback won't load.
    .mockRejectedValueOnce(new Error('offline'));
  const first = await renderHook(useSkiaFonts);
  expect(first.result.current.fontManager).toBeNull();

  const second = await renderHook(useSkiaFonts);
  expect(mockRead).toHaveBeenCalledTimes(4);
  expect(mockRegister).toHaveBeenCalledWith('scheherazade', 'Scheherazade New');
  expect(first.result.current.fontManager).toBeTruthy();
  expect(first.result.current.fontManager).toBe(second.result.current.fontManager);
});
