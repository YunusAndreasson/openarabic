import type { JSX } from 'react';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BottomSheetHeader,
  BottomSheetStateHandler,
  ListRow,
  SheetGrabber,
} from '@/components/common';
import { WordListRow } from '@/components/practice';
import { WordDetailContent } from '@/components/practice/WordDetailContent';
import { ThemedText } from '@/components/primitives/ThemedText';
import { Icon } from '@/components/ui';
import { LAYOUT } from '@/constants/layout';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { useAndroidBackHandler } from '@/hooks/ui/useAndroidBackHandler';
import { useWordsToRevisit } from '@/hooks/vocabulary/useWordsToRevisit';
import type { RootId } from '@/types/branded.types';
import type { StudyWord } from '@/types/vocabulary.types';
import { fillTemplate } from '@/utils/fillTemplate';
import { getHorizonAccessibilityLabel, getMemoryHorizonDays } from '@/utils/memoryHorizon';
import { dismissSheetThenNavigate } from '@/utils/sheetNavigation';
import { getRootLemma } from '@/utils/stringUtils';

function formatForgotCount(count: number): string {
  return STRINGS.FORGOT_N_TIMES.replace('{count}', String(count));
}

interface LeechRowProps {
  word: StudyWord;
  divider: boolean;
  onSelect: (rootId: RootId) => void;
}

/**
 * One struggling word, in the SAME row the dictionary index uses.
 *
 * It used to be its own composition — Arabic stacked above the gloss, an error
 * badge, an inline reset button — which made the same objects out of the same
 * cache look like a different kind of thing depending on which screen you
 * reached them from. On the shared one-line row the 0.6 detent also shows
 * meaningfully more of the twenty.
 *
 * **The forgot-count is plain text, not a red badge.** Every row here is a
 * leech, so colouring all twenty as errors says nothing that the sheet's own
 * title has not already said — the failure `MEMORY_STAGE_COLORS` refuses for the
 * same reason.
 *
 * **No inline reset.** It is destructive and rare, and it now sits one tap away
 * on the word screen this row opens (and one swipe away in the dictionary's
 * `struggling` scope). The sheet promises another pass at these words, not a
 * way to wipe them.
 *
 * **Tapping a row swaps this sheet's own content, not a navigation.** It used
 * to `dismissSheetThenNavigate` to the practice tab's word screen — dismiss
 * this sheet, wait out iOS's "can't present while dismissing" backstop timer
 * (up to a second), then present a new one. Twenty rows about words the
 * learner is being told to act on, leading to a real gap before anything
 * happened, was the original defect that pattern fixed; the gap itself was
 * never the fix. `WordDetailContent` is the same content that word screen's
 * sibling `/word-detail` sheet shows, so selecting a root here just renders it
 * in place, instantly, with its own way back to this list.
 */
function LeechRow({ word, divider, onSelect }: LeechRowProps): JSX.Element {
  const { arabicText: letters, englishText: meaning } = getRootLemma(word);
  const lapses = word.fsrs_lapses ?? 0;

  return (
    <WordListRow
      accessibilityLabel={`${letters}, ${meaning}, ${formatForgotCount(lapses)}, ${getHorizonAccessibilityLabel(
        getMemoryHorizonDays(word),
      )}`}
      arabic={letters}
      divider={divider}
      gloss={meaning}
      trailing={<ThemedText type="caption">{formatForgotCount(lapses)}</ThemedText>}
      onPress={() => onSelect(word.root_id)}
    />
  );
}

/**
 * The way out of a capped list.
 *
 * This sheet ranks and shows the hardest `LEECH_LIST_LIMIT` (20). The tile that
 * opens it counts every leech, uncapped — deliberately, because saying "20" to
 * someone with 47 is a lie — so the two disagree by design, and until now the
 * sheet was where that disagreement dead-ended: twenty rows, nothing saying more
 * existed, and no route to them.
 *
 * The header's "20 of 47" says so before the list starts, and this row opens
 * the rest. The dictionary already holds the answer. `struggling` is one of its four
 * picker scopes and it runs the SAME `isLeechWord` predicate this list ranks by,
 * so the two can never disagree about which words qualify — only about how many
 * of them are shown.
 *
 * Rendered only when the list actually truncated. Offering to "see all" the
 * twenty words already on screen would be a drill-down leading back to what you
 * just read.
 */
function SeeAllRow({ total }: { total: number }): JSX.Element {
  const colors = useColors();

  return (
    <ListRow
      density="compact"
      accessibilityLabel={STRINGS.WORDS_TO_REVISIT_SEE_ALL_A11Y.replace('{count}', String(total))}
      onPress={() =>
        dismissSheetThenNavigate({
          pathname: ROUTE_PATHS.PRACTICE_DICTIONARY,
          params: { scope: 'struggling' },
        })
      }
    >
      <ThemedText type="body" style={styles.seeAll}>
        {STRINGS.WORDS_TO_REVISIT_SEE_ALL.replace('{count}', String(total))}
      </ThemedText>

      <Icon
        color={colors.textTertiary}
        name="chevron-forward"
        size={LAYOUT.BUTTON.ICON_SIZE.DISCLOSURE}
      />
    </ListRow>
  );
}

/**
 * The one sheet that genuinely scrolls — up to `LEECH_LIST_LIMIT` (20) rows
 * never fit a `fitToContents` detent, so this route uses a fixed one.
 *
 * Its layout is dictated by react-native-screens, not by taste. On iOS a form
 * sheet's scroll view is only sized correctly when it is a *direct* child of the
 * screen, at index 0, or at index 1 behind a single non-collapsable header view
 * (`RNSScreenContentWrapper.coerceChildScrollViewComponentSizeToSize`). Anything
 * deeper — e.g. the shared `SheetScreen` padding container in between — misses
 * that path, and the fallback force-sets the scroll view's frame to the *whole
 * screen view*: the rows jump to the sheet's top-left corner at full sheet size,
 * painting over the header and ignoring the container's padding. So:
 *
 * - no `SheetScreen` here; the header and the scroll view are the screen's own
 *   two children, and the sheet background comes from the route's `contentStyle`
 * - `collapsable={false}` on the header, or view flattening removes it from the
 *   native hierarchy and the scroll view silently becomes child 0
 * - padding lives on the header and on `contentContainerStyle`, never on a
 *   wrapper around the scroll view
 *
 * Selecting a row swaps in `WordDetailContent` for that same pair — its own
 * non-collapsable header View and its own `ScrollView`, so the screen's native
 * children are still exactly a header then a scroll view no matter which state
 * is showing. Neither branch may be wrapped in anything (an `Animated.View` for
 * a transition, a container `View`) without reintroducing the exact bug this
 * file's layout already had to be rebuilt around.
 */
export default function WordsToRevisitScreen(): JSX.Element {
  const { leeches, totalCount, isLoading, loadError, retry } = useWordsToRevisit();
  const isTruncated = totalCount > leeches.length;
  const insets = useSafeAreaInsets();
  const [selectedRootId, setSelectedRootId] = useState<RootId | null>(null);
  // The word view replaces the list, so the list's place is kept here.
  const scrollY = useRef(0);
  const [listOffset, setListOffset] = useState({ x: 0, y: 0 });
  const handleSelect = (rootId: RootId) => {
    setListOffset({ x: 0, y: scrollY.current });
    setSelectedRootId(rootId);
  };

  // Android's hardware/gesture back would otherwise close the whole sheet
  // while a word is open inline — this returns to the list first, the same
  // place the on-screen back control lands.
  useAndroidBackHandler(selectedRootId !== null, () => setSelectedRootId(null));

  if (selectedRootId !== null) {
    return <WordDetailContent rootId={selectedRootId} onBack={() => setSelectedRootId(null)} />;
  }

  return (
    <>
      <View collapsable={false} style={styles.header}>
        <SheetGrabber />
        <BottomSheetHeader
          title={STRINGS.WORDS_TO_REVISIT}
          subtitle={
            isTruncated
              ? fillTemplate(STRINGS.WORDS_TO_REVISIT_SHOWN, {
                  shown: leeches.length,
                  total: totalCount,
                })
              : undefined
          }
        />
      </View>

      <BottomSheetStateHandler
        isLoading={isLoading}
        isError={!!loadError}
        isEmpty={leeches.length === 0}
        loadingMessage={STRINGS.LOADING_WORDS_TO_REVISIT}
        errorMessage={loadError}
        onRetry={retry}
        emptyMessage={STRINGS.WORDS_TO_REVISIT_EMPTY_STATE}
      >
        <ScrollView
          // `flex: 1` is what sizes this on Android and pre-empts the iOS
          // correction; the fixed detent gives the wrapper a definite height,
          // so there is nothing here for iOS to measure and lose.
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + LAYOUT.SPACING.MEDIUM },
          ]}
          showsVerticalScrollIndicator={false}
          contentOffset={listOffset}
          scrollEventThrottle={16}
          onScroll={event => {
            scrollY.current = event.nativeEvent.contentOffset.y;
          }}
        >
          {leeches.map((word, index) => (
            <LeechRow
              key={word.root_id}
              word={word}
              // No rule under the last row — unless the overflow row follows it,
              // in which case the rule separates them rather than trailing off
              // before content that isn't there.
              divider={index < leeches.length - 1 || isTruncated}
              onSelect={handleSelect}
            />
          ))}

          {isTruncated && <SeeAllRow total={totalCount} />}
        </ScrollView>
      </BottomSheetStateHandler>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    // Clears the OS grabber pill, which otherwise draws through the title.
    paddingTop: LAYOUT.BOTTOM_SHEET.GRABBER_CLEARANCE,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  seeAll: {
    flex: 1,
  },
});
