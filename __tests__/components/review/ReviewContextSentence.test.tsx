/**
 * ReviewContextSentence Component Tests
 *
 * The example sentence is the review card's reason to be a surface, and it now
 * carries the reader's grammar colouring. Two things are worth guarding:
 *
 * - the practised word is marked from the corpus (root_id), not by matching the
 *   form against the sentence text. The old split-on-the-form approach marked
 *   EVERY occurrence, so a sentence using the word twice lit up twice and a form
 *   that was a substring of a longer word lit up inside it.
 * - the mark is the same tint-coloured underline SkiaSentenceWords uses for a
 *   saved word, never a text colour: in this palette `tint` is the same hue as
 *   the grammar palette's "possessive" and as `success` ("Knew it"), so a
 *   tinted word would read as a role or as a verdict.
 * - each word reaches the painter WHOLE, with its segments alongside it. The
 *   words used to be coloured spans nested in a `<Text>`; on Android each span
 *   is its own shaping run, so the Arabic came apart at every colour boundary.
 *
 * The Skia paragraph mock exposes the word and the segments passed to shaping.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { configure, fireEvent, render, resetToDefaults } from '@testing-library/react-native';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { Canvas, Group, Paragraph, Rect, type SkParagraph } from 'react-native-skia';

import { ReviewContextSentence } from '@/components/review/ReviewContextSentence';
import { STRINGS } from '@/constants/strings';
import type { ExampleWord, WordExample } from '@/services/sentences';
import { buildWordParagraph } from '@/utils/skiaParagraphBuilder';

jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/hooks/theme/useSkiaGpuAvailable', () => ({ useSkiaGpuAvailable: () => true }));
jest.mock('@/hooks/theme/useSkiaFonts', () => ({
  useSkiaFonts: () => ({ fontFamily: 'Amiri', fontManager: {} }),
}));
jest.mock('@/utils/skiaParagraphBuilder', () => ({
  ...jest.requireActual<object>('@/utils/skiaParagraphBuilder'),
  buildWordParagraph: jest.fn(),
}));

const ARABIC_TEXT = '#1a1a1a';
const DEFINITE_ARTICLE = '#C7894A';

function word(overrides: Partial<ExampleWord> & Pick<ExampleWord, 'position' | 'wordForm'>) {
  return {
    english: 'the book',
    rootId: 1,
    isTarget: false,
    ...overrides,
  } as ExampleWord;
}

function makeExample(overrides: Partial<WordExample> = {}): WordExample {
  return {
    rootId: 42,
    sentenceId: 7,
    arabic: 'قرأت الكتاب',
    english: 'I read the book',
    audioUrl: 'sentences/7.mp3',
    wordForm: 'الكتاب',
    wordType: 'Noun',
    words: [
      word({ position: 1, wordForm: 'قرأت', english: 'I read', rootId: 9 }),
      word({
        position: 2,
        wordForm: 'الكتاب',
        rootId: 42,
        isTarget: true,
        coloredSegments: [
          { text: 'ال', color: DEFINITE_ARTICLE, type: 'prefix' },
          { text: 'كتاب', color: ARABIC_TEXT, type: 'root' },
        ],
      }),
    ],
    ...overrides,
  };
}

/** True when at least one node showing `text` is painted `color`. Order-agnostic:
 *  a segment and the word that contains it can both match the text. */
function someNodeIsColored(nodes: { props: { style?: unknown } }[], color: string): boolean {
  return nodes.some(
    node => StyleSheet.flatten(node.props.style as StyleProp<TextStyle>)?.color === color,
  );
}

async function renderExample(example = makeExample()) {
  const view = await render(<ReviewContextSentence example={example} />);
  await fireEvent(view.getByLabelText(example.arabic), 'layout', {
    nativeEvent: { layout: { width: 320 } },
  });
  return view;
}

describe('ReviewContextSentence', () => {
  // Individual glyphs and the underline are visual children of one accessible sentence.
  beforeAll(() => configure({ defaultIncludeHiddenElements: true }));
  afterAll(resetToDefaults);
  beforeEach(() => {
    jest.mocked(buildWordParagraph).mockImplementation(
      ({ word, colors }) =>
        ({
          getMaxIntrinsicWidth: () => 60,
          getHeight: () => 30,
          getPath: () => null,
          text: word.word_form,
          segments: word.coloredSegments ?? [{ text: word.word_form, color: colors.arabicText }],
        }) as unknown as SkParagraph,
    );
    jest.mocked(Canvas).mockImplementation(({ children }) => <View>{children}</View>);
    jest.mocked(Group).mockImplementation(({ children }) => <>{children}</>);
    jest.mocked(Paragraph).mockImplementation(({ paragraph }) => {
      const { text, segments } = paragraph as unknown as {
        text: string;
        segments: { text: string; color: string }[];
      };
      return (
        <View testID={`painted-word-${text}`}>
          {segments.map((segment, index) => (
            <Text key={index} style={{ color: segment.color }}>
              {segment.text}
            </Text>
          ))}
        </View>
      );
    });
  });
  describe('The sentence', () => {
    test('renders every word of the sentence', async () => {
      const { getAllByText } = await renderExample();

      expect(getAllByText('قرأت').length).toBeGreaterThan(0);
      expect(getAllByText('كتاب').length).toBeGreaterThan(0);
    });

    // Regression: the words were coloured spans nested inside one <Text>, which
    // Android shapes as a separate run per span — `أَزَالَتْ` painted with its
    // `تْ` floating free of the `ل`. Each word must reach the painter whole,
    // with its colours as data alongside it rather than as sibling text nodes.
    test('hands each word to the painter whole, not split per colour', async () => {
      const { queryByTestId } = await renderExample();

      expect(queryByTestId('painted-word-الكتاب')).toBeTruthy();
      expect(queryByTestId('painted-word-قرأت')).toBeTruthy();
      // The prefix must NOT arrive as a word of its own.
      expect(queryByTestId('painted-word-ال')).toBeNull();
    });

    test('paints a grammar segment in its role colour', async () => {
      const { getAllByText } = await renderExample();

      expect(someNodeIsColored(getAllByText('ال'), DEFINITE_ARTICLE)).toBe(true);
    });

    test('renders a word the analyzer found nothing in as plain text', async () => {
      const { getAllByText } = await renderExample();

      // "قرأت" has no coloredSegments in this fixture — it must still appear,
      // in the neutral Arabic colour rather than disappearing or throwing.
      expect(someNodeIsColored(getAllByText('قرأت'), DEFINITE_ARTICLE)).toBe(false);
    });

    test('falls back to the raw sentence when the word breakdown is missing', async () => {
      const { getByTestId } = await renderExample(makeExample({ words: [] }));

      expect(getByTestId('painted-word-قرأت')).toBeTruthy();
      expect(getByTestId('painted-word-الكتاب')).toBeTruthy();
    });

    test('reads as one sentence to a screen reader', async () => {
      const example = makeExample();
      const { getByLabelText } = await renderExample(example);

      expect(getByLabelText(example.arabic)).toBeTruthy();
    });
  });

  describe('Marking the practised word', () => {
    test('underlines the target word and only the target word', async () => {
      await renderExample();

      expect(jest.mocked(Rect)).toHaveBeenCalledTimes(1);
      const marker = jest.mocked(Rect).mock.calls[0]?.[0];
      expect(marker && 'x' in marker && marker.x).toBeLessThan(160);
    });

    // Regression: the old implementation split the sentence string on the
    // inflected form, so both occurrences were marked even though only one is
    // the practised root's.
    test('marks only the occurrence the corpus points at when a form repeats', async () => {
      const example = makeExample({
        arabic: 'الكتاب الكتاب',
        words: [
          word({ position: 1, wordForm: 'الكتاب', rootId: 42, isTarget: true }),
          word({ position: 2, wordForm: 'الكتاب', rootId: 77, isTarget: false }),
        ],
      });
      await renderExample(example);

      expect(jest.mocked(Rect)).toHaveBeenCalledTimes(1);
      const marker = jest.mocked(Rect).mock.calls[0]?.[0];
      expect(marker && 'x' in marker && marker.x).toBeGreaterThan(160);
    });

    test('marks the word with an underline, never with a text colour', async () => {
      const { getAllByText } = await renderExample();

      // The underline is a sibling of the word's text…
      expect(jest.mocked(Rect).mock.calls[0]?.[0].color).toBeDefined();
      // …and the word's own segments keep their grammar colours, which is what
      // makes the two channels readable at once.
      expect(someNodeIsColored(getAllByText('ال'), DEFINITE_ARTICLE)).toBe(true);
    });
  });

  describe('The audio control', () => {
    test('offers playback when there is a handler and a file', async () => {
      const onPlay = jest.fn();
      const { getByLabelText } = await render(
        <ReviewContextSentence example={makeExample()} onPlay={onPlay} />,
      );

      expect(getByLabelText(STRINGS.PLAY_SENTENCE_AUDIO)).toBeTruthy();
    });

    test('offers nothing when the sentence has no audio', async () => {
      const { queryByLabelText } = await render(
        <ReviewContextSentence example={makeExample({ audioUrl: null })} onPlay={jest.fn()} />,
      );

      expect(queryByLabelText(STRINGS.PLAY_SENTENCE_AUDIO)).toBeNull();
    });

    test('offers nothing when the card passed no handler', async () => {
      const { queryByLabelText } = await renderExample();

      expect(queryByLabelText(STRINGS.PLAY_SENTENCE_AUDIO)).toBeNull();
    });
  });
});
