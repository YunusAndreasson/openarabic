import type { Article } from '@/types/articles.types';
import type { ThemeColors } from '@/types/ui/theme.types';
import type { RootId } from '@/types/branded.types';
import type { SentenceWord } from '@/types/vocabulary.types';
import { computeColoredSegments } from '@/utils/arabicGrammar/coloring';
import { eachWhenIdle } from '@/utils/runWhenIdle';

type Sentences = NonNullable<Article['article_sentences']>;

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/**
 * The words of a text by sentence, in order and coloured. Colouring one word takes
 * a phone about a millisecond and a long text has hundreds, so a sentence is
 * coloured when it is first asked for: the reader opens on its first few without
 * waiting for the rest.
 */
export class ReaderWords {
  private readonly source = new Map<number, NonNullable<Sentences[number]['sentence_words']>>();
  private readonly colored = new Map<number, SentenceWord[]>();
  private readonly colors: ThemeColors;

  constructor(sentences: Sentences, colors: ThemeColors) {
    this.colors = colors;
    for (const { id, sentence_words: words } of [...sentences].sort(byPosition)) {
      if (words?.length) this.source.set(id, words);
    }
  }

  get size(): number {
    return this.source.size;
  }

  has(sentenceId: number): boolean {
    return this.source.has(sentenceId);
  }

  get(sentenceId: number): SentenceWord[] | undefined {
    const done = this.colored.get(sentenceId);
    if (done) return done;
    const words = this.source
      .get(sentenceId)
      ?.slice()
      .sort(byPosition)
      .map(word => ({
        ...word,
        coloredSegments: computeColoredSegments(word.word_form, word.english || '', this.colors),
      }));
    if (words) this.colored.set(sentenceId, words);
    return words;
  }

  /** Every root in the text, once. */
  rootIds(): RootId[] {
    return [...new Set([...this.source.values()].flat().map(word => word.root_id))];
  }

  /**
   * Colours what is left between other work, a sentence at a time from the top, so
   * that scrolling finds it done. Returns the way to stop.
   */
  colorAhead(): () => void {
    return eachWhenIdle(this.source.keys(), id => this.get(id));
  }
}
