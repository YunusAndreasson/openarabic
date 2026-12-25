import { useState } from 'react';

import { COMPLETION_THRESHOLD } from '@/constants/layout';
import { APP_SESSION_ID } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import {
  MAX_FEATURED_ARTICLES,
  useMultipleFeaturedArticles,
} from '@/hooks/articles/useMultipleFeaturedArticles';
import { useBulkReadingProgress } from '@/hooks/articles/useReadingProgress';
import { useAuth } from '@/hooks/auth/useAuth';
import type { ReadingProgress } from '@/services/readingProgress';
import type { Article } from '@/types/articles.types';
import { pickStarterArticles } from '@/utils/articleUtils';
import { seededRandom, shuffleArray, shuffleInPlaces } from '@/utils/list';
import { getSavedReadingProgress } from '@/utils/savedReadingProgress';
import { calculateProgressPercentage, getArticleProgressPercentage } from '@/utils/progressUtils';

/** How many cards the lead rail ("Continue reading" / "Getting started") carries. */
const MAX_LEAD_ARTICLES = 5;
/** Texts finished before "Getting started" no longer describes the learner. */
const PAST_STARTING_FINISHED = 3;
/** Featured cards settled on the first frame: one in full and the edge of the next. */
const FIRST_FEATURED = 2;
/** Kept to step in when the progress that arrives says one of those is half-read. */
const SPARE_FEATURED = 3;
const MAX_ARTICLES_PER_DISCOVERY_RAIL = 8;
const SHORT_ARTICLE_MAX_SENTENCES = 10;
/** Eight minutes and up. At 15 the "Deep dives" shelf held texts of four. */
const LONG_ARTICLE_MIN_SENTENCES = 29;
const BEGINNER_MAX_DIFFICULTY = 3;
const ADVANCED_MIN_DIFFICULTY = 4;

export interface ArticleRailItem {
  article: Article;
  /** Reading progress 0-100 — rendered as the card's bottom progress bar */
  progress?: number;
}

/** The rail at the top of the feed: where the learner left off, or where to begin. */
export interface LeadRail {
  title: string;
  items: ArticleRailItem[];
  /** A tap resumes at the saved position (Continue reading) rather than at the top. */
  resumes: boolean;
}

export interface DiscoveryRail {
  key: string;
  title: string;
  items: ArticleRailItem[];
}

interface ExploreRails {
  /** Null when there is nothing to lead with, or when the checklist already says it. */
  lead: LeadRail | null;
  featured: Article[];
  discovery: DiscoveryRail[];
}

interface DiscoveryRailConfig {
  key: string;
  title: string;
  /** XOR'd into the session seed so each rail shuffles differently. */
  seed: number;
  matches: (article: Article) => boolean;
}

/**
 * In claim order: a text that qualifies for two rails lands in the first one.
 * Beginner and Advanced split on difficulty, Quick and Deep on length, so every
 * overlap is a difficulty rail against a length rail.
 */
const DISCOVERY_RAILS: readonly DiscoveryRailConfig[] = [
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
function getContinueReading(
  articlesData: Article[],
  progressMap: ReadonlyMap<number, ReadingProgress>,
): ArticleRailItem[] {
  const partial: { article: Article; progress: number; updatedAt: string }[] = [];

  for (const article of articlesData) {
    const row = progressMap.get(article.id);
    if (!row) continue;
    const progress = calculateProgressPercentage(row.last_sentence_read, row.total_sentences);
    if (progress > 0 && progress < COMPLETION_THRESHOLD) {
      partial.push({ article, progress, updatedAt: row.updated_at ?? '' });
    }
  }

  // ISO timestamps, so the plain comparison sorts them; localeCompare asks the system each time.
  partial.sort((a, b) => Number(a.updatedAt < b.updatedAt) - Number(a.updatedAt > b.updatedAt));
  return partial
    .slice(0, MAX_LEAD_ARTICLES)
    .map(({ article, progress }) => ({ article, progress }));
}

/**
 * Which texts Explore shows, and in which rail — decided in one place so that a
 * text appears on the screen at most once.
 *
 * The rails used to choose independently. For a new learner that put the same
 * beginner pool in "Getting started", "Featured" and "Beginner friendly" at
 * once, and every half-read text appeared both under "Continue reading" and in
 * a discovery rail — where, opened with no resume, the same card started the
 * text over. Now each rail claims its texts in screen order and the next one
 * chooses from what is left:
 *
 * 1. **Lead** — "Continue reading" when anything is part-read, otherwise
 *    "Getting started", until a few texts are finished. The starter rail stands
 *    down while the "Get started" checklist is up: the card and a rail headed
 *    "Getting started" one line apart said the same thing twice. The starter
 *    texts then lead Featured, which sits directly under the card, so they stay
 *    one tap away.
 * 2. **Featured** — the personalised pick, minus anything already claimed. Its
 *    first two cards claim here; a pick that arrives later takes what the
 *    shelves left.
 * 3. **Discovery** — what is left, in claim order (see `DISCOVERY_RAILS`).
 *
 * A cover is claimed with its text, so no photograph appears twice either.
 *
 * Featured and Discovery hold unread texts only (progress === 0). A part-read
 * text lives under Continue reading and nowhere else, so its card always
 * resumes.
 */
export function useExploreRails(
  articlesData: Article[],
  refreshKey: number,
  isChecklistVisible: boolean,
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
  const { articles: featuredPicks } = useMultipleFeaturedArticles(
    articlesData,
    refreshKey,
    'global',
  );

  // The catalogue can arrive before recommendations. Keep the first visible
  // fallback stable when the personalised selection fills the rest of the rail.
  const [firstPicks, setFirstPicks] = useState<Article['id'][] | null>(null);

  if (articlesData.length === 0) {
    return { lead: null, featured: [], discovery: [] };
  }

  const claimed = new Set<number>();
  // Some texts share a photograph. Two cards with one picture read as one text
  // shown twice, so a cover is claimed along with its text.
  const covers = new Set<string>();
  const isUnread = (article: Article) =>
    getArticleProgressPercentage(progressMap, article.id) === 0;
  const isFree = (article: Article) =>
    isUnread(article) && !claimed.has(article.id) && !covers.has(article.image_url);
  const claim = (article: Article) => {
    claimed.add(article.id);
    if (article.image_url) covers.add(article.image_url);
  };

  // 1. Lead
  const continueReading = getContinueReading(articlesData, progressMap);
  const finishedCount = articlesData.filter(
    article => getArticleProgressPercentage(progressMap, article.id) >= COMPLETION_THRESHOLD,
  ).length;
  const starterItems =
    continueReading.length > 0 || finishedCount >= PAST_STARTING_FINISHED
      ? []
      : pickStarterArticles(articlesData, progressMap, MAX_LEAD_ARTICLES);

  let lead: LeadRail | null = null;
  let pinnedToFeatured: Article[] = [];

  if (continueReading.length > 0) {
    lead = { title: STRINGS.CONTINUE_READING, items: continueReading, resumes: true };
  } else if (isChecklistVisible) {
    pinnedToFeatured = starterItems.map(item => item.article);
  } else if (starterItems.length > 0) {
    lead = { title: STRINGS.SECTION_GETTING_STARTED, items: starterItems, resumes: false };
  }

  for (const item of lead?.items ?? []) claim(item.article);

  // 2. Featured. Its own pick is already unread-only once progress has loaded;
  // the check holds that for the provisional pick it shows before then.
  const featured: Article[] = [];
  const feature = (articles: Article[], limit: number) => {
    for (const article of articles) {
      if (featured.length >= limit) break;
      if (!isFree(article)) continue;
      claim(article);
      featured.push(article);
    }
  };

  if (pinnedToFeatured.length > 0) {
    feature(pinnedToFeatured, MAX_FEATURED_ARTICLES);
  } else if (refreshKey === 0) {
    let settled: Article[];
    if (firstPicks === null) {
      const order = featuredPicks.some(isFree)
        ? featuredPicks
        : shuffleArray(articlesData, seededRandom(APP_SESSION_ID));
      settled = order.filter(isFree).slice(0, FIRST_FEATURED + SPARE_FEATURED);
      setFirstPicks(settled.map(article => article.id));
    } else {
      settled = firstPicks
        .map(id => articlesData.find(item => item.id === id))
        .filter(article => article !== undefined);
    }
    feature(settled, FIRST_FEATURED);
  }
  // The personalised picks can come seconds after the page, and the shelves below
  // are in sight by then. They fill in around the shelves; only a refresh, which
  // is asked for, may take a text off one.
  if (refreshKey > 0) feature(featuredPicks, MAX_FEATURED_ARTICLES);

  // 3. Discovery
  const discovery: DiscoveryRail[] = [];
  for (const rail of DISCOVERY_RAILS) {
    // Seeded by APP_SESSION_ID, the refresh and the rail, so a rail's order holds
    // until the learner asks for a new one, and is fresh on the next launch.
    const seed = APP_SESSION_ID ^ (rail.seed + refreshKey * DISCOVERY_RAILS.length);
    const candidates = articlesData.filter(rail.matches);
    const items: ArticleRailItem[] = [];
    for (const article of shuffleInPlaces(candidates, item => item.id, seed)) {
      if (items.length >= MAX_ARTICLES_PER_DISCOVERY_RAIL) break;
      if (!isFree(article)) continue;
      claim(article);
      items.push({ article });
    }
    if (items.length > 0) discovery.push({ key: rail.key, title: rail.title, items });
  }

  feature(featuredPicks, MAX_FEATURED_ARTICLES);

  return { lead, featured, discovery };
}
