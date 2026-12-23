import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ArticleSentence } from '@/components/article/ArticleSentence';
import { ThemedText } from '@/components/primitives/ThemedText';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import { DisclosureChevron } from '@/components/ui';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import type { SentenceArticle, SentenceWithWords } from '@/services/sentences';
import type { RootId } from '@/types/branded.types';
import { pressedWash } from '@/utils/colorUtils';

interface WordExampleBlockProps {
  sentence: SentenceWithWords;
  /** The practised root, drawn with a thicker underline inside the line. */
  highlightRootId: RootId;
  /** Hairline above. Set on every block but the first. */
  showDivider: boolean;
  /**
   * Opens the source article. Omitted — or passed a sentence with no article —
   * and the block is inert, exactly as it was before attribution existed.
   */
  onOpenArticle?: (article: SentenceArticle, sentenceId: number) => void;
}

/**
 * One example of the word in real use, named and reachable.
 *
 * The section has always been headed "In articles" while naming no article and
 * going nowhere: `article_id` arrived with every sentence and was dropped on the
 * floor. Reading is where these words come from, so a word screen that cannot
 * send you back to the reading leaves the loop open in one direction.
 *
 * **The whole block is the control**, not a link tacked under it. The title, the
 * Arabic and the translation are one thing — an example — and giving it a sixth
 * row of chrome to carry a tap target would be the opposite of what this screen
 * was corrected into.
 *
 * Plain RN `Pressable` here, deliberately not gesture-handler's: that import
 * exists in `ArticleSentence` because the article screen wraps its body in an
 * RNGH background-tap catcher. This screen is an ordinary `ScrollView`.
 */
const WordExampleBlockComponent = ({
  sentence,
  highlightRootId,
  showDivider,
  onOpenArticle,
}: WordExampleBlockProps) => {
  const colors = useColors();
  const { article } = sentence;
  const canOpen = !!article && !!onOpenArticle;
  const { handlePress } = useButtonPress({
    onPress: () => {
      if (article) onOpenArticle?.(article, sentence.id);
    },
    disabled: !canOpen,
  });

  const body = (
    <>
      {article ? (
        <View style={styles.source}>
          <ThemedText
            type="caption"
            colorName="subtleLabelText"
            numberOfLines={1}
            style={styles.sourceTitle}
          >
            {article.title}
          </ThemedText>
          {canOpen ? <DisclosureChevron /> : null}
        </View>
      ) : null}

      {/* `english` is deliberately blanked so ArticleSentence renders only the
          Arabic words. The reader leads with the translation; a screen about one
          Arabic word leads with the Arabic, and the translation follows as
          support below. */}
      <ArticleSentence
        sentence={{ id: sentence.id, english: '', arabic: sentence.arabic }}
        words={sentence.sentence_words}
        colors={colors}
        highlightRootId={highlightRootId}
        containerStyle={styles.sentenceContainer}
      />

      {sentence.english ? (
        <ThemedText type="caption" style={styles.sentenceEnglish}>
          {sentence.english}
        </ThemedText>
      ) : null}
    </>
  );

  return (
    <>
      {showDivider ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
      {canOpen ? (
        <Pressable
          accessibilityLabel={STRINGS.WORD_EXAMPLE_OPEN_A11Y.replace('{title}', article.title)}
          accessibilityValue={{
            text: [sentence.arabic, sentence.english].filter(Boolean).join('. '),
          }}
          accessibilityRole="link"
          style={({ pressed }) => [
            styles.block,
            pressed && { backgroundColor: pressedWash(colors.text) },
          ]}
          onPress={handlePress}
        >
          {body}
        </Pressable>
      ) : (
        <View style={styles.block}>{body}</View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  // Outset by the inset its own lines carry, so they start on the same column as
  // the section title above and the pressed wash still has room around them.
  block: {
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
    marginHorizontal: -LAYOUT.SPACING.MEDIUM,
    paddingVertical: LAYOUT.SPACING.MEDIUM,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.TINY,
    // ArticleSentence insets its own words by MEDIUM; match it so the title
    // starts on the same column as the Arabic below it.
    paddingHorizontal: LAYOUT.SPACING.MEDIUM,
    marginBottom: LAYOUT.SPACING.TINY,
  },
  sourceTitle: {
    flexShrink: 1,
  },
  sentenceContainer: {
    marginVertical: 0,
  },
  sentenceEnglish: {
    paddingHorizontal: LAYOUT.SPACING.MEDIUM,
  },
});

export const WordExampleBlock = memo(WordExampleBlockComponent);

WordExampleBlock.displayName = 'WordExampleBlock';
