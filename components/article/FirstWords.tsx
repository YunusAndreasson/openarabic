import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ReaderPressable } from '@/components/article/ReaderPressable';
import { ThemedText } from '@/components/primitives/ThemedText';
import { Icon, Spinner } from '@/components/ui';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import type { SentenceWord } from '@/types/vocabulary.types';

/**
 * Five cover about a fifth of the words that carry a text's meaning, and are few enough
 * to learn before reading it (229 texts, December 2026).
 */
const MAX_WORDS = 5;
/** Two words are no reason to put off reading. */
const MIN_WORDS = 3;

interface FirstWordsProps {
  recurring: readonly SentenceWord[];
  savedRootIds: ReadonlySet<number>;
  onSaveWord: (word: SentenceWord) => Promise<boolean>;
}

/**
 * The words worth learning before this text, folded away until asked for.
 *
 * A word that was just saved stays in the list, with the others, instead of making room
 * for a sixth. One the reader says they know leaves it.
 */
export function FirstWords({ recurring, savedRootIds, onSaveWord }: FirstWordsProps) {
  const colors = useColors();
  const [savedAtStart] = useState(savedRootIds);
  const words = recurring.filter(({ root_id }) => !savedAtStart.has(root_id)).slice(0, MAX_WORDS);
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  if (words.length < MIN_WORDS) return null;

  const unsaved = words.filter(({ root_id }) => !savedRootIds.has(root_id));

  const saveAll = async () => {
    setIsSaving(true);
    // One after the other: each counts towards the day's new words, and the first one
    // over the limit says so and ends it.
    for (const word of unsaved) {
      if (!(await onSaveWord(word))) break;
    }
    setIsSaving(false);
  };

  return (
    <View style={styles.container}>
      <ReaderPressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        hitSlop={LAYOUT.HIT_SLOP.MEDIUM}
        style={styles.heading}
        onPress={() => setIsOpen(open => !open)}
      >
        <ThemedText type="label">{STRINGS.WORDS_TO_LEARN_FIRST}</ThemedText>
        <Icon
          color={colors.textTertiary}
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
        />
      </ReaderPressable>
      {isOpen && (
        <View style={styles.words}>
          {words.map(({ id, root_id, root, word_form, english }) => (
            <View key={id} accessible style={styles.word}>
              <ThemedText style={styles.meaning}>{root?.meaning ?? english}</ThemedText>
              {/* The day's limit can stop between two words: this says which were saved. */}
              {savedRootIds.has(root_id) && (
                <Icon
                  accessibilityLabel={STRINGS.PUBLIC_DICTIONARY_IN_PRACTICE}
                  color={colors.tint}
                  name="checkmark-circle-outline"
                  size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
                />
              )}
              <ThemedText type="arabicCompact">{root?.letters ?? word_form}</ThemedText>
            </View>
          ))}
          {unsaved.length > 0 ? (
            // Not ThemedButton: inside the page only the reader's own Pressable gets the tap.
            <ReaderPressable
              accessibilityLabel={STRINGS.ADD_THESE_TO_PRACTICE}
              accessibilityRole="button"
              accessibilityState={{ busy: isSaving, disabled: isSaving }}
              disabled={isSaving}
              style={[styles.button, { backgroundColor: colors.elevation2 }]}
              onPress={() => void saveAll()}
            >
              {isSaving ? (
                <Spinner />
              ) : (
                <ThemedText type="bodyBold">{STRINGS.ADD_THESE_TO_PRACTICE}</ThemedText>
              )}
            </ReaderPressable>
          ) : (
            // As tall as the button, so that the text below stays where it is.
            <View style={styles.button}>
              <ThemedText accessibilityLiveRegion="polite" type="caption">
                {STRINGS.PUBLIC_DICTIONARY_IN_PRACTICE}
              </ThemedText>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: LAYOUT.SPACING.TINY },
  heading: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.TINY,
  },
  words: { gap: LAYOUT.SPACING.SMALL, paddingTop: LAYOUT.SPACING.MEDIUM },
  word: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.LARGE,
    justifyContent: 'space-between',
  },
  button: {
    alignItems: 'center',
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    justifyContent: 'center',
    marginTop: LAYOUT.SPACING.SMALL,
    minHeight: MIN_TOUCH_TARGET.MEDIUM,
  },
  meaning: { flex: 1 },
});
