import { useIsFocused } from 'expo-router';
import { useState } from 'react';

import { BEGINNER_OPENINGS, EVERYONE_OPENINGS } from '@/constants/exploreOpenings';
import { COMPLETION_THRESHOLD } from '@/constants/layout';
import { APP_SESSION_ID } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { useResumeFromBackground } from '@/hooks/app/useResumeFromBackground';
import { useArticlesByDueWords } from '@/hooks/articles/useArticlesByDueWords';
import { useBulkReadingProgress } from '@/hooks/articles/useReadingProgress';
import { useAuth } from '@/hooks/auth/useAuth';
import { useHeldProgress } from '@/hooks/explore/useHeldProgress';
import type { ReadingProgress } from '@/services/readingProgress';
import type { Article } from '@/types/articles.types';
import { localDayNumber, MILLISECONDS_PER_HOUR } from '@/utils/dateTimeUtils';
import { shuffleInPlaces } from '@/utils/list';
import {
  calculateProgressPercentage,
  getArticleProgressPercentage,
  isHalfRead,
} from '@/utils/progressUtils';
import { getSavedReadingProgress } from '@/utils/savedReadingProgress';

/** How many half-read texts wait at the top of the page. */
const MAX_HALF_READ = 5;
/** Texts finished before the learner is past the beginner openings. */
const PAST_STARTING_FINISHED = 3;
/** The large photographs at the top of the page, one beside the other. */
const MAX_LEADS = 6;
/**
 * How far apart in the sets those are. Neighbouring sets would put tomorrow's lead
 * second today. Shares no factor with the number of sets, so it reaches them all.
 */
const LEAD_STRIDE = 3;
/**
 * The longest title that keeps to one line under one, in characters. One title of two
 * lines makes the whole row taller and leaves a gap under all the others.
 */
const ONE_LINE_TITLE = 26;
/** The two under them. */
const PAIR_SIZE = 2;
const MAX_ARTICLES_PER_SHELF = 8;
/** Fewer than this, and the words shelf is a gap with a heading over it. */
const MIN_WORD_ARTICLES = 3;
const SHORT_ARTICLE_MAX_SENTENCES = 10;
/** Eight minutes and up. At 15 the "Deep dives" shelf held texts of four. */
const LONG_ARTICLE_MIN_SENTENCES = 29;
const BEGINNER_MAX_DIFFICULTY = 3;
const ADVANCED_MIN_DIFFICULTY = 4;
/** Away for this long, the learner comes back to a new page and not to the one they left. */
const NEW_VISIT_AFTER_MS = MILLISECONDS_PER_HOUR / 2;

export interface ArticleRailItem {
  article: Article;
  /** Reading progress, 0-100, as it is now. */
  progress: number;
}

export interface Shelf {
  key: string;
  title: string;
  items: ArticleRailItem[];
}

export interface Opening {
  /** The day's lead text first, then others to swipe to. */
  leads: ArticleRailItem[];
  pair: ArticleRailItem[];
}

interface ExploreRails {
  /** Texts to pick up again, most recently read first. */
  halfRead: ArticleRailItem[];
  opening: Opening;
  /** Texts holding the words this learner is practising. Null without enough of them. */
  words: Shelf | null;
  discovery: Shelf[];
}

interface DiscoveryShelfConfig {
  key: string;
  title: string;
  /** XOR'd into the session seed so each shelf shuffles differently. */
  seed: number;
  matches: (article: Article) => boolean;
}

/**
 * In claim order: a text that qualifies for two shelves lands in the first one.
 * Beginner and Advanced split on difficulty, Quick and Deep on length, so every
 * overlap is a difficulty shelf against a length shelf.
 */
const DISCOVERY_SHELVES: readonly DiscoveryShelfConfig[] = [
  {
    key: 'beginner',
    title: STRINGS.SECTION_BEGINNER_FRIENDLY,
    seed: 3,
    matches: article => article.difficulty_level <= BEGINNER_MAX_DIFFICULTY,
  },
  {
    key: 'short-reads',
    title: STRINGS.SECTION_SHORT_READS,
    seed: 1,
    matches: article =>
      article.article_sentences.length > 0 &&
      article.article_sentences.length < SHORT_ARTICLE_MAX_SENTENCES,
  },
  {
    key: 'long-reads',
    title: STRINGS.SECTION_LONG_READS,
    seed: 2,
    matches: article => article.article_sentences.length >= LONG_ARTICLE_MIN_SENTENCES,
  },
  {
    key: 'advanced',
    title: STRINGS.SECTION_ADVANCED,
    seed: 4,
    matches: article => article.difficulty_level >= ADVANCED_MIN_DIFFICULTY,
  },
];

/** Partly read texts (above 0%, below completion), most recently read first. */
function getHalfRead(
  articlesData: Article[],
  progressMap: ReadonlyMap<number, ReadingProgress>,
): Article[] {
  const partial: { article: Article; updatedAt: string }[] = [];

  for (const article of articlesData) {
    const row = progressMap.get(article.id);
    if (!row) continue;
    if (isHalfRead(calculateProgressPercentage(row.last_sentence_read, row.total_sentences))) {
      partial.push({ article, updatedAt: row.updated_at ?? '' });
    }
  }

  // ISO timestamps, so the plain comparison sorts them; localeCompare asks the system each time.
  partial.sort((a, b) => Number(a.updatedAt < b.updatedAt) - Number(a.updatedAt > b.updatedAt));
  return partial.slice(0, MAX_HALF_READ).map(({ article }) => article);
}

/**
 * Which texts Explore shows, and where. Decided in one place, so that a text
 * appears on the page at most once, and so does its photograph: some texts share
 * one, and two cards with one picture read as one text shown twice.
 *
 * The page is arranged once and stays that way while the learner goes in and out of
 * texts: a text that was read keeps its place, and only the time under it changes. It is
 * arranged again on the next launch, a refresh, a new day, or a return after a while.
 *
 * Each part claims its texts and the next one chooses from what is left:
 *
 * 1. **Half-read**: a text that was started lives here and nowhere else, so its
 *    card always resumes.
 * 2. **Opening**: the day's photographs (`exploreOpenings`), a row of large ones and
 *    a pair. They hold for the day. A text that was started is not among them the
 *    next time: the next in the row moves up, and in the pair another takes its place.
 * 3. **Discovery**: the browse shelves.
 * 4. **Words**: the texts with the most words this learner is practising. The
 *    words can arrive seconds after the page, when the shelves are in sight, so
 *    they choose last and never take a text off one.
 *
 * @param now - The learner's clock. The day it falls on picks the opening.
 */
export function useExploreRails(
  articlesData: Article[],
  refreshKey: number,
  now: number,
): ExploreRails {
  const articleIds = articlesData.map(article => article.id);
  const { user } = useAuth();
  const { data: knownProgress, isPlaceholderData, isError } = useBulkReadingProgress(articleIds);
  // Until the server answers, choose from what this device last knew. Guest rows
  // not yet on the account are in `knownProgress` already and win.
  const progressMap =
    isPlaceholderData || isError
      ? new Map([...getSavedReadingProgress(user?.id), ...knownProgress])
      : knownProgress;
  const { articles: withWords, isLoading: areWordsLoading } = useArticlesByDueWords(
    user?.id,
    articlesData,
    articlesData.length,
  );

  // Not from inside a text: closing it leads back to the page it was opened on.
  const [visit, setVisit] = useState(0);
  const isFocused = useIsFocused();
  useResumeFromBackground(awayMs => {
    if (isFocused && awayMs >= NEW_VISIT_AFTER_MS) setVisit(count => count + 1);
  });

  const today = localDayNumber(now);
  // The saved catalogue gives way to the new one, with texts the first did not have.
  const layout = [user?.id, articlesData.length, today, refreshKey, visit].join();
  const arrangedBy = useHeldProgress(
    progressMap,
    articlesData.length > 0 && !isPlaceholderData && !isError,
    layout,
  );

  // Saving a word ranks the texts again. The shelf keeps the order it opened with, and
  // stays away if there was none: it stands above the other shelves.
  const [wordOrder, setWordOrder] = useState<{ layout: string; ids: number[] } | null>(null);
  if (articlesData.length > 0 && !areWordsLoading && wordOrder?.layout !== layout) {
    setWordOrder({ layout, ids: withWords.map(article => article.id) });
  }

  if (articlesData.length === 0) {
    return { halfRead: [], opening: { leads: [], pair: [] }, words: null, discovery: [] };
  }

  const byId = new Map<number, Article>(articlesData.map(article => [article.id, article]));
  const claimed = new Set<number>();
  const covers = new Set<string>();
  const progressOf = (article: Article) => getArticleProgressPercentage(arrangedBy, article.id);
  const show = (articles: Article[]): ArticleRailItem[] =>
    articles.map(article => ({
      article,
      progress: getArticleProgressPercentage(progressMap, article.id),
    }));
  const isUnclaimed = (article: Article) =>
    !claimed.has(article.id) && !covers.has(article.image_url);
  const isFree = (article: Article) => progressOf(article) === 0 && isUnclaimed(article);
  const claim = (article: Article) => {
    claimed.add(article.id);
    if (article.image_url) covers.add(article.image_url);
  };
  /** The first `limit` of these that no other part of the page has. */
  const take = (candidates: Iterable<Article>, limit: number, isOpen = isFree) => {
    const taken: Article[] = [];
    for (const article of candidates) {
      if (taken.length >= limit) break;
      if (!isOpen(article)) continue;
      claim(article);
      taken.push(article);
    }
    return taken;
  };

  // 1. Half-read
  const halfRead = getHalfRead(articlesData, arrangedBy);
  for (const article of halfRead) claim(article);

  // 2. Opening. Counted from the day the learner joined, so everyone's first day
  // has the first set.
  const isStarting =
    articlesData.filter(article => progressOf(article) >= COMPLETION_THRESHOLD).length <
    PAST_STARTING_FINISHED;
  const openings = isStarting ? BEGINNER_OPENINGS : EVERYONE_OPENINGS;
  const joined = user?.created_at ? Date.parse(user.created_at) : NaN;
  const day = today - (Number.isNaN(joined) ? 0 : localDayNumber(joined));
  /** The texts at one place in the sets, from today's set on. */
  const chosen = (place: 0 | 1 | 2, stride = 1) =>
    openings.flatMap((_, step) => {
      const set = openings[(Math.max(0, day) + step * stride) % openings.length];
      return (set && byId.get(set[place])) ?? [];
    });
  const isShort = (article: Article) => article.title.length <= ONE_LINE_TITLE;
  const leads = take(chosen(0, LEAD_STRIDE), 1);
  leads.push(...take(chosen(0, LEAD_STRIDE).filter(isShort), MAX_LEADS - 1));
  const pair = [...take(chosen(1), 1), ...take(chosen(2), 1)];
  if (leads.length < MAX_LEADS || pair.length < PAIR_SIZE) {
    // The chosen sets are used up. Unread texts come next, the easy ones first for
    // a beginner, and someone who has read everything meets old favourites.
    const rest = shuffleInPlaces(articlesData, article => article.id, day);
    const easy = isStarting
      ? rest.filter(article => article.difficulty_level <= BEGINNER_MAX_DIFFICULTY)
      : [];
    // The first lead and the pair are always there, so they choose before the row.
    const fill = (
      part: Article[],
      size: number,
      fits: (article: Article) => boolean = () => true,
    ) => {
      part.push(...take([...easy, ...rest].filter(fits), size - part.length));
      part.push(...take(rest.filter(fits), size - part.length, isUnclaimed));
    };
    fill(leads, 1);
    fill(pair, PAIR_SIZE);
    fill(leads, MAX_LEADS, isShort);
  }

  // 3. Discovery
  const discovery: Shelf[] = [];
  for (const shelf of DISCOVERY_SHELVES) {
    // Seeded by APP_SESSION_ID, the refresh and the shelf, so a shelf's order holds
    // until the learner asks for a new one, and is fresh on the next launch.
    const seed = APP_SESSION_ID ^ (shelf.seed + refreshKey * DISCOVERY_SHELVES.length);
    const candidates = articlesData.filter(shelf.matches);
    const articles = take(
      shuffleInPlaces(candidates, item => item.id, seed),
      MAX_ARTICLES_PER_SHELF,
    );
    if (articles.length > 0) {
      discovery.push({ key: shelf.key, title: shelf.title, items: show(articles) });
    }
  }

  // 4. Words
  const ranked = (wordOrder?.ids ?? []).flatMap(id => byId.get(id) ?? []);
  const wordArticles = take(ranked, MAX_ARTICLES_PER_SHELF);
  const words =
    wordArticles.length >= MIN_WORD_ARTICLES
      ? { key: 'words', title: STRINGS.SECTION_YOUR_WORDS, items: show(wordArticles) }
      : null;

  return {
    halfRead: show(halfRead),
    opening: { leads: show(leads), pair: show(pair) },
    words,
    discovery,
  };
}
