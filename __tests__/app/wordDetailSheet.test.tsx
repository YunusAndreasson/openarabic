/**
 * `/word-detail` — one saved word, as a sheet that presents over any tab.
 *
 * The rules worth pinning:
 *
 * - It reports on a word the learner has ALREADY saved, so "not in your
 *   practice list" is a real outcome and must not read as a screen that never
 *   loaded. Both used to render an indefinite spinner on the word screen; this
 *   sheet inherits the fix, not the bug.
 * - The stats come from the same helpers the word screen uses, so the same word
 *   cannot report a different difficulty depending on which surface opened it.
 * - The way out is `dismissSheetThenNavigate`, never a bare push: iOS refuses to
 *   present from a controller that is still dismissing, so a push issued while
 *   the sheet slides away is dropped and the tap does nothing.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Share } from 'react-native';
import { State } from 'ts-fsrs';

import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import { rootId } from '@/__tests__/helpers/ids';
import { LEECH_MIN_LAPSES } from '@/constants/fsrs';
import { getPracticeWordRoute } from '@/utils/routeBuilders';
import { STRINGS } from '@/constants/strings';
import type { RootEnrichment } from '@/types/rootEnrichment.types';
import type { StudyWord } from '@/types/vocabulary.types';

const mockNavigate = jest.fn();

const searchParams: { rootId?: string } = { rootId: '42' };

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  useLocalSearchParams: () => searchParams,
}));

jest.mock('@/utils/sheetNavigation', () => ({
  dismissSheetThenNavigate: (...args: unknown[]) => mockNavigate(...args),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

const mockRetry = jest.fn();
const fsrs: { isPaused?: boolean; allWords: StudyWord[]; isLoading: boolean; error: Error | null } =
  {
    allWords: [],
    isLoading: false,
    error: null,
  };

jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query'),
  useQuery: () => ({
    isPaused: fsrs.isPaused,
    refetch: mockRetry,
    data: fsrs.allWords,
    isLoading: fsrs.isLoading,
    error: fsrs.error,
  }),
}));

let mockEnrichment: RootEnrichment | undefined;

jest.mock('@/hooks/vocabulary/useRootEnrichment', () => ({
  useRootEnrichment: () => mockEnrichment,
}));

jest.mock('@/hooks/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'test-user' } }),
}));

const mockPlayAudio = jest.fn();
jest.mock('@/hooks/audio/useWordAudioPlayback', () => ({
  useWordAudioPlayback: () => mockPlayAudio,
}));

// eslint-disable-next-line import/first -- must be imported after the mocks above
import WordDetailSheet from '@/app/word-detail';

const savedWord = (overrides: Partial<StudyWord> = {}): StudyWord =>
  createTestWord({
    root_id: rootId(42),
    fsrs_state: State.Review,
    fsrs_reps: 7,
    fsrs_lapses: LEECH_MIN_LAPSES + 2,
    fsrs_stability: 12,
    fsrs_difficulty: 8.2,
    root: {
      id: 42,
      letters: 'فَسَاد',
      meaning: 'corruption',
      audio_url: 'audio/fasad.mp3',
      audio_url_en: '',
    },
    ...overrides,
  });

const setFsrs = (next: Partial<typeof fsrs>): void => {
  Object.assign(fsrs, { isPaused: false, allWords: [], isLoading: false, error: null }, next);
};

const familyEnrichment = (member: RootEnrichment['wordFamily'][number]): RootEnrichment => ({
  rootId: rootId(42),
  triliteralRoot: 'ف س د',
  rootTransliteration: 'f-s-d',
  rootMeaning: 'to corrupt, spoil',
  headwordTransliteration: 'fasād',
  senses: [{ gloss: 'corruption' }],
  wordFamily: [member],
  usageNote: null,
  source: 'test',
  sourceUrl: '',
});

describe('WordDetailSheet', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockPlayAudio.mockClear();
    searchParams.rootId = '42';
    mockEnrichment = undefined;
  });

  test('leads with the headword and its meaning', async () => {
    setFsrs({ allWords: [savedWord()] });
    await render(<WordDetailSheet />);

    expect(screen.getByText('فَسَاد')).toBeTruthy();
    expect(screen.getByText('Corruption')).toBeTruthy();
    expect(screen.getByText('فَسَاد')).toHaveProp('selectable', true);
    expect(screen.getByText('Corruption')).toHaveProp('selectable', true);
  });

  test('shares the dictionary page for the displayed root', async () => {
    setFsrs({ allWords: [savedWord()] });
    await render(<WordDetailSheet />);

    const shareButton = screen.getByLabelText(STRINGS.SHARE_WORD);
    expect(shareButton).toHaveProp('accessibilityRole', 'button');
    await fireEvent.press(shareButton);
    expect(Share.share).toHaveBeenCalledWith({
      title: 'فَسَاد · corruption',
      url: 'https://openarabic.io/word/corruption-42',
    });
  });

  test('omits sharing when the saved word has no root record', async () => {
    setFsrs({ allWords: [savedWord({ root: null })] });
    await render(<WordDetailSheet />);

    expect(screen.queryByLabelText(STRINGS.SHARE_WORD)).toBeNull();
  });

  test('reports the FSRS stats for the word the route names', async () => {
    setFsrs({ allWords: [savedWord()] });
    await render(<WordDetailSheet />);

    expect(screen.getByText(STRINGS.WORD_STAT_DIFFICULTY)).toBeTruthy();
    expect(screen.getByText(STRINGS.WORD_STAT_NEXT_REVIEW)).toBeTruthy();
    // A word with lapses states them alongside the rep count — the number that
    // put it in the Explore rail in the first place.
    expect(
      screen.getByText(
        STRINGS.WORD_REVIEWS_WITH_LAPSES.replace('{count}', '7').replace(
          '{lapses}',
          String(LEECH_MIN_LAPSES + 2),
        ),
      ),
    ).toBeTruthy();
  });

  test('a word the learner has not saved says so, rather than spinning forever', async () => {
    setFsrs({ allWords: [] });
    await render(<WordDetailSheet />);

    expect(screen.getByText(STRINGS.WORD_NOT_FOUND)).toBeTruthy();
    expect(screen.queryByText(STRINGS.WORD_STAT_DIFFICULTY)).toBeNull();
  });

  test('a list still in flight is loading, not missing', async () => {
    setFsrs({ allWords: [], isLoading: true });
    await render(<WordDetailSheet />);

    expect(screen.queryByText(STRINGS.WORD_NOT_FOUND)).toBeNull();
  });

  test('a failed background refresh does not replace a word we already hold', async () => {
    // `fsrsQueries.all` keeps refetching under this sheet. An error with data
    // still in the cache means the refresh failed, not that the word is gone —
    // swapping the word for an apology would be a regression the learner sees.
    setFsrs({ allWords: [savedWord()], error: new Error('network') });
    await render(<WordDetailSheet />);

    expect(screen.getByText('فَسَاد')).toBeTruthy();
    expect(screen.queryByText(STRINGS.WORD_SHEET_ERROR)).toBeNull();
  });

  test('a paused lookup offers Retry without claiming the word is absent', async () => {
    setFsrs({ isPaused: true });
    await render(<WordDetailSheet />);
    expect(screen.getByText(STRINGS.NO_INTERNET_CONNECTION)).toBeTruthy();
    await fireEvent.press(screen.getByText(STRINGS.RETRY));
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(STRINGS.WORD_NOT_FOUND)).toBeNull();
  });

  test('an error with nothing cached does report itself', async () => {
    setFsrs({ allWords: [], error: new Error('network') });
    await render(<WordDetailSheet />);

    expect(screen.getByText(STRINGS.WORD_SHEET_ERROR)).toBeTruthy();
  });

  test('the way out dismisses the sheet before navigating', async () => {
    setFsrs({ allWords: [savedWord()] });
    await render(<WordDetailSheet />);

    await fireEvent.press(screen.getByText(STRINGS.WORD_SHEET_OPEN_IN_DICTIONARY));

    expect(mockNavigate).toHaveBeenCalledWith(getPracticeWordRoute(rootId(42)));
  });

  test('the audio control plays the root recording', async () => {
    setFsrs({ allWords: [savedWord()] });
    await render(<WordDetailSheet />);

    await fireEvent.press(screen.getByLabelText(STRINGS.PLAY_AUDIO));

    expect(mockPlayAudio).toHaveBeenCalledWith(
      expect.objectContaining({ id: 42, audio_url: 'audio/fasad.mp3', letters: 'فَسَاد' }),
    );
  });

  test('no audio control for a word with no recording', async () => {
    setFsrs({
      allWords: [
        savedWord({
          root: {
            id: 42,
            letters: 'فَسَاد',
            meaning: 'corruption',
            audio_url: '',
            audio_url_en: '',
          },
        }),
      ],
    });
    await render(<WordDetailSheet />);

    expect(screen.queryByLabelText(STRINGS.PLAY_AUDIO)).toBeNull();
  });

  test('shows how to say the word once the enrichment record arrives', async () => {
    setFsrs({ allWords: [savedWord()] });
    mockEnrichment = familyEnrichment({
      letters: 'فَاسِد',
      transliteration: 'fāsid',
      meaning: 'corrupt',
      rootId: rootId(99),
    });
    await render(<WordDetailSheet />);

    expect(screen.getByText('fasād')).toBeTruthy();
  });

  test('a family member already in the practice list opens it', async () => {
    setFsrs({
      allWords: [
        savedWord(),
        savedWord({
          root_id: rootId(99),
          root: { id: 99, letters: 'فَاسِد', meaning: 'corrupt', audio_url: '', audio_url_en: '' },
        }),
      ],
    });
    mockEnrichment = familyEnrichment({
      letters: 'فَاسِد',
      transliteration: 'fāsid',
      meaning: 'corrupt',
      rootId: rootId(99),
    });
    await render(<WordDetailSheet />);

    await fireEvent.press(screen.getByText('فَاسِد'));

    expect(mockNavigate).toHaveBeenCalledWith(getPracticeWordRoute(rootId(99)));
  });

  test('a family member not in the practice list stays a dead end', async () => {
    // Only root 42 is saved — the family member's root (99) is not, so the row
    // must render as plain text, not a link to "no longer in your practice
    // list" for a word that was never saved in the first place.
    setFsrs({ allWords: [savedWord()] });
    mockEnrichment = familyEnrichment({
      letters: 'فَاسِد',
      transliteration: 'fāsid',
      meaning: 'corrupt',
      rootId: rootId(99),
    });
    await render(<WordDetailSheet />);

    await fireEvent.press(screen.getByText('فَاسِد'));

    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('a missing rootId says the link is invalid, not that the word left the practice list', async () => {
    searchParams.rootId = undefined;
    setFsrs({ allWords: [savedWord()] });
    await render(<WordDetailSheet />);

    expect(screen.getByText(STRINGS.WORD_SHEET_INVALID_LINK)).toBeTruthy();
    expect(screen.queryByText(STRINGS.WORD_NOT_FOUND)).toBeNull();
  });
});
