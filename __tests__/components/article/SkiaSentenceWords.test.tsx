/**
 * SkiaSentenceWords: a sentence's Arabic words on one Skia canvas, with one
 * native press target per word laid over it.
 *
 * The canvas itself renders nothing under test (the Skia mock's component
 * exports reset to empty), so these tests pin the native side the user and the
 * screen reader actually touch: where each word's target sits, what a press or
 * a long-press reports, how a word is announced, and the plain-Text fallback
 * when there is no GPU.
 */

import { fireEvent, render, type RenderResult } from '@testing-library/react-native';
import React from 'react';
import * as RN from 'react-native';
import { StyleSheet } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { Canvas, Group, type SkPaint } from 'react-native-skia';

import { SkiaSentenceWords } from '@/components/article/SkiaSentenceWords';
import * as paragraphs from '@/utils/skiaParagraphBuilder';
import { LAYOUT } from '@/constants/layout';
import type { SentenceWord } from '@/types/vocabulary.types';

import { measuring, type MeasureCallback } from '../../helpers/testUtils';
import { rootId } from '@/__tests__/helpers/ids';

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/hooks/theme/useSkiaFonts', () => ({
  useSkiaFonts: () => ({
    isReady: true,
    fontSize: 17,
    fontFamily: 'Noto Sans Arabic',
    fontManager: {},
  }),
}));

jest.mock('@/hooks/theme/useSkiaGpuAvailable', () => ({
  useSkiaGpuAvailable: jest.fn(),
}));

jest.mock('@/hooks/vocabulary/useSentenceSelectedRoots', () => ({
  useSentenceSelectedRoots: jest.fn(),
}));

const { useSkiaGpuAvailable } = require('@/hooks/theme/useSkiaGpuAvailable');
const { useSentenceSelectedRoots } = require('@/hooks/vocabulary/useSentenceSelectedRoots');

const createWord = (position: number, overrides: Partial<SentenceWord> = {}): SentenceWord => ({
  id: position + 1,
  position,
  word_form: ['كتاب', 'جميل', 'جدا'][position] ?? 'كلمة',
  english: 'book',
  difficulty_level: 1,
  grammar_note: null,
  root_id: rootId(position + 1),
  sentence_id: 1,
  word_type_id: 1,
  audio_url: null,
  root: null,
  word_type: null,
  coloredSegments: [],
  ...overrides,
});

const WORDS = [createWord(0), createWord(1), createWord(2)];
const NO_SELECTION: ReadonlySet<number> = new Set();

/** The block reports its width the way Fabric does on the first layout pass. */
const layOut = async (screen: RenderResult, width = 360) => {
  await fireEvent(screen.getByTestId('sentence-words-block'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height: 0 } },
  });
};

describe('SkiaSentenceWords', () => {
  beforeEach(() => {
    jest.mocked(useSkiaGpuAvailable).mockReturnValue(true);
    jest.mocked(useSentenceSelectedRoots).mockReturnValue(NO_SELECTION);
  });

  describe('layout', () => {
    test('draws nothing until it knows its width, rather than a provisional layout', async () => {
      const shape = jest.spyOn(paragraphs, 'buildWordParagraph');
      const screen = await render(
        <SkiaSentenceWords words={WORDS} selectedRootIds={NO_SELECTION} />,
      );

      expect(screen.queryByTestId('sentence-word-0')).toBeNull();
      expect(shape).not.toHaveBeenCalled();

      await layOut(screen);

      expect(shape).toHaveBeenCalledTimes(WORDS.length);
      expect(screen.getByTestId('sentence-word-0')).toBeTruthy();
      expect(screen.getByTestId('sentence-word-2')).toBeTruthy();
    });

    test('places the first word at the right edge and the next ones to its left', async () => {
      const screen = await render(
        <SkiaSentenceWords words={WORDS} selectedRootIds={NO_SELECTION} />,
      );
      await layOut(screen);

      const first = StyleSheet.flatten(screen.getByTestId('sentence-word-0').props.style);
      const second = StyleSheet.flatten(screen.getByTestId('sentence-word-1').props.style);

      expect(first.left).toBeGreaterThan(second.left);
      expect(first.top).toBe(second.top);
    });

    test('a larger system font grows the painted line and its matching native target', async () => {
      const window = { width: 390, height: 850, scale: 2, fontScale: 1 };
      const dimensions = jest.spyOn(RN, 'useWindowDimensions').mockReturnValue(window);
      try {
        const view = await render(
          <SkiaSentenceWords words={WORDS} selectedRootIds={NO_SELECTION} />,
        );
        await layOut(view);
        const height = () =>
          StyleSheet.flatten(view.getByTestId('sentence-word-0').props.style).height;
        const initial = height();
        dimensions.mockReturnValue({ ...window, fontScale: 2 });
        await view.rerender(
          <SkiaSentenceWords words={[...WORDS]} selectedRootIds={NO_SELECTION} />,
        );
        expect(height()).toBeGreaterThan(initial);
      } finally {
        dimensions.mockRestore();
      }
    });

    test('wraps onto a second line when the sentence is narrower than the words', async () => {
      const screen = await render(
        <SkiaSentenceWords words={WORDS} selectedRootIds={NO_SELECTION} />,
      );
      await layOut(screen, 80);

      const first = StyleSheet.flatten(screen.getByTestId('sentence-word-0').props.style);
      const third = StyleSheet.flatten(screen.getByTestId('sentence-word-2').props.style);

      expect(third.top).toBeGreaterThan(first.top);
    });
  });

  describe('the sentence as it is written', () => {
    const text = (view: RenderResult, index: number) =>
      view.getByTestId(`sentence-word-${index}`).props;

    test('draws the punctuation with its word, and reads out the word alone', async () => {
      const build = jest.spyOn(paragraphs, 'buildWordParagraph');
      const view = await render(
        <SkiaSentenceWords
          words={WORDS}
          arabic="كتاب جميل جدا؟"
          onWordPress={jest.fn()}
          selectedRootIds={NO_SELECTION}
        />,
      );
      await layOut(view);

      expect(build.mock.calls.at(-1)?.[0]).toMatchObject({ word: WORDS[2], after: '؟' });
      expect(text(view, 2).accessibilityLabel).toBe('جدا');
    });

    test('shows a part that has no word, without making it a button', async () => {
      const onWordPress = jest.fn();
      const view = await render(
        <SkiaSentenceWords
          words={WORDS}
          arabic="كتاب مفيد جميل جدا"
          onWordPress={onWordPress}
          selectedRootIds={NO_SELECTION}
        />,
      );
      await layOut(view);

      expect(text(view, 1)).toMatchObject({
        accessibilityLabel: 'مفيد',
        accessibilityRole: 'text',
      });
      expect(text(view, 2)).toMatchObject({
        accessibilityLabel: 'جميل',
        accessibilityRole: 'button',
      });
    });

    test('keeps the colours of a sentence that has an empty word row', async () => {
      const view = await render(
        <SkiaSentenceWords
          words={[WORDS[0]!, createWord(1, { word_form: '' }), WORDS[2]!]}
          arabic="كتاب جدا"
          selectedRootIds={NO_SELECTION}
        />,
      );
      await layOut(view);

      // Plain text is the fallback, and it has no grammar colours.
      expect(view.queryByText('كتاب')).toBeNull();
      expect(view.getByTestId('sentence-word-1').props.accessibilityLabel).toBe('جدا');
      expect(view.queryByTestId('sentence-word-2')).toBeNull();
    });

    test('takes a new canvas for another sentence, and keeps it for a new text size', async () => {
      const mounted = jest.fn();
      jest.mocked(Canvas).mockImplementation(function MockCanvas() {
        React.useEffect(() => mounted(), []);
        return <></>;
      });
      const sentence = (arabic: string, words = WORDS) => (
        <SkiaSentenceWords words={words} arabic={arabic} selectedRootIds={NO_SELECTION} />
      );
      const view = await render(sentence('كتاب جميل جدا'));
      await layOut(view);
      await layOut(view, 80);
      expect(mounted).toHaveBeenCalledTimes(1);

      await view.rerender(sentence('كتاب', [WORDS[0]!]));
      expect(mounted).toHaveBeenCalledTimes(2);
    });
  });

  describe('the word whose tooltip is open', () => {
    // The canvas renders nothing under the reset Skia mock; pass its children
    // through so the per-word groups are recorded.
    beforeEach(() => {
      jest.mocked(Canvas).mockImplementation(({ children }) => <>{children}</>);
      jest.mocked(Group).mockImplementation(({ children }) => <>{children}</>);
    });

    const activeWord = (id: number | null) =>
      ({ value: id, get: () => id }) as unknown as SharedValue<string | number | null>;

    /** The `layer` of each word's group in the latest draw, in word order. */
    const latestLayers = () =>
      jest
        .mocked(Group)
        .mock.calls.slice(-WORDS.length)
        .map(([props]) => (props as { layer?: SkPaint }).layer);

    test('is dimmed through a layer of its own, since a paragraph ignores group opacity', async () => {
      const screen = await render(
        <SkiaSentenceWords
          words={WORDS}
          selectedRootIds={NO_SELECTION}
          activeWordIdSV={activeWord(WORDS[1]!.id)}
        />,
      );
      await layOut(screen);

      const [first, active, last] = latestLayers();

      expect(active?.getAlphaf()).toBe(0.7);
      expect(first).toBeUndefined();
      expect(last).toBeUndefined();
    });

    test('leaves the sentence without a layer when the tooltip is in another sentence', async () => {
      const screen = await render(
        <SkiaSentenceWords
          words={WORDS}
          selectedRootIds={NO_SELECTION}
          activeWordIdSV={activeWord(999)}
        />,
      );
      await layOut(screen);

      expect(latestLayers()).toEqual([undefined, undefined, undefined]);
    });
  });

  describe('the reader tutorial pulse', () => {
    // Under Reduce Motion an infinite reversing withRepeat holds its START
    // value, and the mock plays nothing at all — so this pins where the pulse
    // starts and which way it breathes. It used to start at SUBTLE, where the
    // setting then parked the marker its comment promised would stay solid.
    test('starts at full strength and breathes down, so Reduce Motion holds it solid', async () => {
      const realUseSharedValue = Reanimated.useSharedValue;
      let pulse: SharedValue<number> | undefined;
      jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((initial: number) => {
        pulse = realUseSharedValue(initial);
        return pulse;
      }) as typeof Reanimated.useSharedValue);
      const realWithRepeat = Reanimated.withRepeat;
      let startValue: number | undefined;
      const repeat = jest.spyOn(Reanimated, 'withRepeat').mockImplementation(((
        ...args: Parameters<typeof realWithRepeat>
      ) => {
        startValue = pulse?.get();
        return realWithRepeat(...args);
      }) as typeof realWithRepeat);
      const timing = jest.spyOn(Reanimated, 'withTiming');

      await render(
        <SkiaSentenceWords words={WORDS} selectedRootIds={NO_SELECTION} highlightFirstWord />,
      );

      expect(startValue).toBe(LAYOUT.OPACITY.FULL);
      expect(timing).toHaveBeenCalledWith(LAYOUT.OPACITY.SUBTLE, expect.anything());
      expect(repeat).toHaveBeenCalledWith(expect.anything(), -1, true);
    });
  });

  describe('selection', () => {
    test('uses a screen-level selection without subscribing per sentence', async () => {
      await render(<SkiaSentenceWords words={WORDS} selectedRootIds={NO_SELECTION} />);

      expect(useSentenceSelectedRoots).not.toHaveBeenCalled();
    });

    test('subscribes once for the whole sentence when no selection is passed', async () => {
      await render(<SkiaSentenceWords words={WORDS} />);

      expect(useSentenceSelectedRoots).toHaveBeenCalledWith(WORDS);
    });
  });

  describe('pressing a word', () => {
    test('is not a control at all without a handler, rather than an inert one', async () => {
      const screen = await render(
        <SkiaSentenceWords words={WORDS} selectedRootIds={NO_SELECTION} />,
      );
      await layOut(screen);

      const word = screen.getByTestId('sentence-word-0');
      expect(word.props.onPress).toBeUndefined();
      expect(word.props.accessibilityRole).toBe('text');
    });

    test('opens the tooltip on the word it was measured at', async () => {
      const onWordPress = jest.fn();
      const screen = await render(
        <SkiaSentenceWords
          words={WORDS}
          onWordPress={onWordPress}
          selectedRootIds={NO_SELECTION}
        />,
      );
      await layOut(screen);
      measuring(screen, /^sentence-word-/, (cb: MeasureCallback) => cb(12, 34, 56, 20));

      await fireEvent.press(screen.getByTestId('sentence-word-1'));

      expect(onWordPress).toHaveBeenCalledWith(WORDS[1], { x: 12, y: 34, width: 56, height: 20 });
    });

    test('ignores a measurement that came back with no frame', async () => {
      const onWordPress = jest.fn();
      const screen = await render(
        <SkiaSentenceWords
          words={WORDS}
          onWordPress={onWordPress}
          selectedRootIds={NO_SELECTION}
        />,
      );
      await layOut(screen);
      // A word scrolled out of the window measures as a zero box.
      measuring(screen, /^sentence-word-/, (cb: MeasureCallback) => cb(undefined, undefined, 0, 0));

      await fireEvent.press(screen.getByTestId('sentence-word-0'));

      expect(onWordPress).not.toHaveBeenCalled();
    });

    test('survives a measurement that throws', async () => {
      const onWordPress = jest.fn();
      const screen = await render(
        <SkiaSentenceWords
          words={WORDS}
          onWordPress={onWordPress}
          selectedRootIds={NO_SELECTION}
        />,
      );
      await layOut(screen);
      measuring(screen, /^sentence-word-/, () => {
        throw new Error('Measurement failed');
      });

      await expect(fireEvent.press(screen.getByTestId('sentence-word-0'))).resolves.not.toThrow();
      expect(onWordPress).not.toHaveBeenCalled();
    });

    test('saves on a long-press even when the measurement fails', async () => {
      const onWordLongPress = jest.fn();
      const screen = await render(
        <SkiaSentenceWords
          words={WORDS}
          onWordLongPress={onWordLongPress}
          selectedRootIds={NO_SELECTION}
        />,
      );
      await layOut(screen);
      measuring(screen, /^sentence-word-/, () => {
        throw new Error('Measurement failed');
      });

      await fireEvent(screen.getByTestId('sentence-word-0'), 'longPress');

      expect(onWordLongPress).toHaveBeenCalledWith(WORDS[0], undefined);
    });
  });

  describe('screen readers', () => {
    test('announces an interactive word as an Arabic button with a save action', async () => {
      const onWordLongPress = jest.fn();
      const screen = await render(
        <SkiaSentenceWords
          words={WORDS}
          onWordPress={jest.fn()}
          onWordLongPress={onWordLongPress}
          selectedRootIds={NO_SELECTION}
        />,
      );
      await layOut(screen);
      measuring(screen, /^sentence-word-/, (cb: MeasureCallback) => cb(12, 34, 56, 20));

      const element = screen.getByLabelText('كتاب');
      expect(element.props.accessibilityRole).toBe('button');
      expect(element.props.accessibilityLanguage).toBe('ar');
      expect(element.props.accessibilityActions).toEqual([
        expect.objectContaining({ name: 'longpress' }),
      ]);

      // The save that press-and-hold does, reachable without press-and-hold.
      await fireEvent(element, 'accessibilityAction', { nativeEvent: { actionName: 'longpress' } });
      expect(onWordLongPress).toHaveBeenCalledWith(WORDS[0], {
        x: 12,
        y: 34,
        width: 56,
        height: 20,
      });
    });
  });

  test('one failed paragraph leaves the whole sentence readable and interactive', async () => {
    const build = paragraphs.buildWordParagraph;
    jest
      .spyOn(paragraphs, 'buildWordParagraph')
      .mockImplementation(options =>
        options.word.word_form === WORDS[1]!.word_form ? null : build(options),
      );
    const onWordLongPress = jest.fn();
    const screen = await render(
      <SkiaSentenceWords
        words={WORDS}
        onWordLongPress={onWordLongPress}
        selectedRootIds={NO_SELECTION}
      />,
    );

    await layOut(screen);
    for (const word of WORDS) {
      expect(screen.getByText(word.word_form)).toBeOnTheScreen();
    }
    measuring(screen, /^sentence-word-/, (cb: MeasureCallback) => cb(1, 2, 3, 4));
    await fireEvent(screen.getByTestId('sentence-word-1'), 'longPress');
    expect(onWordLongPress).toHaveBeenCalledWith(WORDS[1], { x: 1, y: 2, width: 3, height: 4 });
  });

  describe('without a GPU', () => {
    beforeEach(() => {
      jest.mocked(useSkiaGpuAvailable).mockReturnValue(false);
    });

    test('renders the Arabic as plain Text, which needs no layout pass', async () => {
      const screen = await render(
        <SkiaSentenceWords words={WORDS} selectedRootIds={NO_SELECTION} />,
      );

      expect(screen.getByText('كتاب')).toBeTruthy();
      expect(screen.getByText('جدا')).toBeTruthy();
    });

    test('keeps the punctuation of the sentence', async () => {
      const view = await render(
        <SkiaSentenceWords
          words={WORDS}
          arabic="﴿كتاب جميل﴾ جدا."
          selectedRootIds={NO_SELECTION}
        />,
      );

      for (const text of ['﴿كتاب', 'جميل﴾', 'جدا.']) expect(view.getByText(text)).toBeTruthy();
    });

    test('keeps the whole inflected form on one line at its intrinsic width', async () => {
      const word = createWord(0, { word_form: 'وَقَعْتُ' });
      const screen = await render(
        <SkiaSentenceWords words={[word]} selectedRootIds={NO_SELECTION} />,
      );
      const label = screen.getByText(word.word_form);
      expect(label.props.children).toBe(word.word_form);
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.adjustsFontSizeToFit).toBe(true);
      expect(StyleSheet.flatten(screen.getByTestId('sentence-word-0').props.style).flexShrink).toBe(
        0,
      );
    });

    test('keeps the words pressable', async () => {
      const onWordPress = jest.fn();
      const screen = await render(
        <SkiaSentenceWords
          words={WORDS}
          onWordPress={onWordPress}
          selectedRootIds={NO_SELECTION}
        />,
      );
      measuring(screen, /^sentence-word-/, (cb: MeasureCallback) => cb(1, 2, 3, 4));

      await fireEvent.press(screen.getByTestId('sentence-word-2'));

      expect(onWordPress).toHaveBeenCalledWith(WORDS[2], { x: 1, y: 2, width: 3, height: 4 });
    });
  });
});
