import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { fsrsQueries, gated } from '@/constants/queries';
import { useAuth } from '@/hooks/auth/useAuth';
import { useAppSelector } from '@/store/hooks';
import { selectReaderEnglish, selectToldRootIds, type ReaderEnglish } from '@/store/settingsSlice';
import type { ArticleSentence } from '@/types/articles.types';
import type { SentenceWord } from '@/types/vocabulary.types';
import { knownWords, notesForText, type KnownWords, type TextNotes } from '@/utils/wordNotes';

const NO_NOTES: readonly SentenceWord[] = [];

interface WordNotes {
  mode: ReaderEnglish;
  /** Undefined until the practice list has answered */
  text: TextNotes | undefined;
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
 */
export function useWordNotes(sentences: readonly ArticleSentence[] | undefined): WordNotes {
  const { user } = useAuth();
  const mode = useAppSelector(selectReaderEnglish);
  const toldRootIds = useAppSelector(selectToldRootIds);
  const { data: studied, isLoading } = useQuery(gated(fsrsQueries.all, user?.id));

  const [openedAt] = useState(() => Date.now());
  const [known, setKnown] = useState<KnownWords | null>(null);
  if (!known && !isLoading) setKnown(knownWords(studied ?? [], openedAt));

  const text =
    sentences && known ? notesForText(sentences, known, new Set(toldRootIds)) : undefined;

  const notesOf = (sentenceId: number) => {
    if (mode === 'full') return undefined;
    return mode === 'notes' ? (text?.bySentence.get(sentenceId) ?? NO_NOTES) : NO_NOTES;
  };

  const [shown, setShown] = useState<ReadonlySet<number>>(() => new Set());
  const toggleEnglish = (sentenceId: number) => {
    setShown(current => current.symmetricDifference(new Set([sentenceId])));
  };
  const isEnglishShown = (sentenceId: number) => shown.has(sentenceId);

  return { mode, text, notesOf, isEnglishShown, toggleEnglish };
}
