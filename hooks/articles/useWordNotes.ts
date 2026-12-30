import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { fsrsQueries, gated } from '@/constants/queries';
import { useAuth } from '@/hooks/auth/useAuth';
import { useAppSelector } from '@/store/hooks';
import { selectReaderEnglish, selectToldRootIds, type ReaderEnglish } from '@/store/settingsSlice';
import type { ArticleSentence } from '@/types/articles.types';
import type { SentenceWord } from '@/types/vocabulary.types';
import {
  countWords,
  knownWords,
  notesForText,
  type KnownWords,
  type TextNotes,
  type WordCount,
} from '@/utils/wordNotes';

const NO_NOTES: readonly SentenceWord[] = [];
const NOTHING_KNOWN = knownWords([], 0);

interface WordNotes {
  mode: ReaderEnglish;
  /** Undefined while the practice list is on its way */
  count: WordCount | undefined;
  /** Undefined then too, and while the translation stands over every sentence */
  text: TextNotes | undefined;
  /** Whether the practice list has answered: without it, no word can be called new */
  isPracticeKnown: boolean;
  /** Undefined while the translation stands over every sentence */
  notesOf: (sentenceId: number) => readonly SentenceWord[] | undefined;
  isEnglishShown: (sentenceId: number) => boolean;
  toggleEnglish: (sentenceId: number) => void;
}

/**
 * Which words of this text its reader still needs explained.
 *
 * What practice says is taken once, when the text opens: a word saved or reviewed
 * meanwhile must not move the lines under someone's eyes. A word the reader says they
 * know goes at once, because they asked for it.
 *
 * Without an answer (offline, or a guest) every word is noted, and an answer that comes
 * later, or for an account signed in to meanwhile, still counts.
 */
export function useWordNotes(sentences: readonly ArticleSentence[] | undefined): WordNotes {
  const { user } = useAuth();
  const mode = useAppSelector(selectReaderEnglish);
  const toldRootIds = useAppSelector(selectToldRootIds);
  const { data: studied, isLoading } = useQuery(gated(fsrsQueries.all, user?.id));

  const [openedAt] = useState(() => Date.now());
  const [taken, setTaken] = useState<{ userId: string | undefined; known: KnownWords } | null>(
    null,
  );
  const userId = user?.id;
  if (sentences && studied && taken?.userId !== userId) {
    setTaken({ userId, known: knownWords(studied, openedAt) });
  }
  const answered = taken?.userId === userId ? taken?.known : undefined;
  const known = answered ?? (isLoading ? undefined : NOTHING_KNOWN);

  const told = new Set(toldRootIds);
  const text =
    sentences && known && mode !== 'full' ? notesForText(sentences, known, told) : undefined;
  const count = text ?? (sentences && known ? countWords(sentences, known, told) : undefined);

  const notesOf = (sentenceId: number) => {
    if (mode === 'full') return undefined;
    return mode === 'notes' ? (text?.bySentence.get(sentenceId) ?? NO_NOTES) : NO_NOTES;
  };

  const [shown, setShown] = useState<ReadonlySet<number>>(() => new Set());
  const toggleEnglish = (sentenceId: number) => {
    setShown(current => current.symmetricDifference(new Set([sentenceId])));
  };
  const isEnglishShown = (sentenceId: number) => shown.has(sentenceId);

  return {
    mode,
    count,
    text,
    isPracticeKnown: answered !== undefined,
    notesOf,
    isEnglishShown,
    toggleEnglish,
  };
}
