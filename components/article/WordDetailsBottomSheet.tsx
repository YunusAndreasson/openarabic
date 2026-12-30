import { BottomSheetErrorBoundary, ColoredGloss, RootExplanation } from '@/components/common';
import { Prose } from '@/components/common/Prose';
import { SkiaColoredArabic } from '@/components/common/SkiaColoredArabic';
import { BrandedBottomSheet, IconButton } from '@/components/ui';
import type { BrandedBottomSheetMethods } from '@/components/ui/BrandedBottomSheet';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import {
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useOptimistic,
  useRef,
  useState,
} from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WordParts } from '@/components/article/WordParts';
import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { useToast } from '@/components/providers';
import { LAYOUT, getArabicHeroFontSize } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useWordAudioPlayback } from '@/hooks/audio/useWordAudioPlayback';
import { useColors } from '@/hooks/theme/useColors';
import { useDebouncedArabicFontSize } from '@/hooks/theme/useDebouncedArabicFontSize';
import { useRootEnrichment } from '@/hooks/vocabulary/useRootEnrichment';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectReaderEnglish, selectToldRootIds, wordTold } from '@/store/settingsSlice';
import { useStudyWordByRoot } from '@/hooks/vocabulary/useStudyWordByRoot';
import { useWordMemory } from '@/hooks/vocabulary/useWordMemory';

import { preload } from 'expo-audio';

import { audioCache } from '@/services/audioCache';
import type { StudyWordPressOptions } from '@/hooks/articles/useStudyWordMutations';
import type { RootId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import type { SentenceWord, StudyWordIntent } from '@/types/vocabulary.types';
import { analyzeWord } from '@/utils/arabicGrammar/analyzeWord';
import { paintArabic } from '@/utils/arabicGrammar/coloring';
import { handleError } from '@/utils/errorHandling';
import { commitFeedback, selectionFeedback } from '@/utils/haptics';
import { getWordShareLink, sharePublicLink } from '@/utils/publicShare';
import { generateStorageUrl } from '@/utils/storageUtils';
import { cleanGloss, cleanWordText } from '@/utils/stringUtils';

export interface WordDetailsBottomSheetProps {
  isVisible: boolean;
  onClose: () => void;
  word: SentenceWord | null;
  onGuidedAdd?: (word: SentenceWord) => void;
  onAddToStudy: (
    word: SentenceWord,
    intent: StudyWordIntent,
    options?: StudyWordPressOptions,
  ) => Promise<boolean>;
  isInStudyList?: boolean;
  isStudyStateLoading?: boolean;
}

/**
 * The grammar note for this word IN THIS SENTENCE, which is what the tap asked
 * about: its voice, its mood and what triggered it, which noun a suffix reaches
 * back to. So it comes first, and the root, which is about the dictionary entry
 * behind the word, comes after. The headings keep the two apart; unlabelled, they
 * read as two opinions on one word.
 *
 * Every word has a note and one tap in four has no root. With the note on top the
 * card looks the same for both, and a root that arrives late moves nothing.
 */
function SentenceNote({ note }: { note: string }) {
  return (
    <View style={styles.noteSection}>
      <ThemedText colorName="subtleLabelText" type="overline">
        {STRINGS.WORD_SENTENCE_NOTE_TITLE}
      </ThemedText>
      <Prose>{note}</Prose>
    </View>
  );
}

/**
 * Where the word comes from: the Lane's-grounded account of its root, and nothing
 * at all for a word that has none.
 *
 * On its own so that it can come second. A root and its family are the largest
 * part of the card, and drawing them with the word, or redrawing the word when
 * they arrive, held up the sheet while it was opening.
 */
function RootSection({ rootId }: { rootId: RootId }) {
  // Null, since React takes an initial `undefined` for none and defers nothing.
  const enrichment = useRootEnrichment(useDeferredValue(rootId, null) ?? undefined);
  return enrichment ? <RootExplanation enrichment={enrichment} variant="sheet" /> : null;
}

/**
 * "I know this word", for someone reading by notes. Practice holds only the words they
 * chose to practise, so without this the page would go on explaining what they knew
 * before they came. It says nothing to practice: knowing is not a review.
 */
function ToldKnown({ rootId, onTold }: { rootId: RootId; onTold: () => void }) {
  const dispatch = useAppDispatch();
  const isByNotes = useAppSelector(selectReaderEnglish) === 'notes';
  const isTold = useAppSelector(state => selectToldRootIds(state).includes(rootId));
  if (!isByNotes || !rootId) return null;
  return (
    <ThemedButton
      title={isTold ? STRINGS.WORD_IS_NOT_KNOWN : STRINGS.WORD_IS_KNOWN}
      variant="ghost"
      hapticType="selection"
      onPress={() => {
        dispatch(wordTold({ rootId, known: !isTold }));
        if (!isTold) onTold();
      }}
    />
  );
}

export function WordDetailsBottomSheet({
  isVisible,
  onClose,
  word: selectedWord,
  onAddToStudy,
  onGuidedAdd,
  isInStudyList = false,
  isStudyStateLoading = false,
}: WordDetailsBottomSheetProps) {
  // Keep one prepared word while the mounted sheet is closed. Clearing it
  // tears down the entire explanation tree on every dismissal, then rebuilds
  // it during the next entrance. A new selection replaces this bounded cache.
  const [word, setWord] = useState(selectedWord);
  if (selectedWord && selectedWord !== word) setWord(selectedWord);

  const [opening, setOpening] = useState({ isVisible, wordId: selectedWord?.id });
  if (opening.isVisible !== isVisible || opening.wordId !== selectedWord?.id) {
    setOpening({ isVisible, wordId: selectedWord?.id });
  }

  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { showToast } = useToast();
  const sheetRef = useRef<BrandedBottomSheetMethods>(null);
  const openingGeneration = useRef(0);
  const shareLink = getWordShareLink(word?.root);

  // A gate for an old opening must never dismiss a newer word (including a
  // second opening of the same word) or act after this component unmounts.
  useEffect(() => {
    return () => {
      openingGeneration.current += 1;
    };
  }, [isVisible, selectedWord?.id]);

  // What the learner's memory of this word looks like, if they have one.
  //
  // The sheet shows the INFLECTED form with its contextual gloss, but practice
  // is keyed on the ROOT — so this line describes the dictionary entry behind
  // the form, which is the same thing the add/remove button below acts on.
  // Correct, and non-obvious enough to say out loud.
  const studyWord = useStudyWordByRoot(word?.root_id ?? undefined);
  const memory = useWordMemory(studyWord);
  // Use consolidated word audio playback hook
  const playWordAudio = useWordAudioPlayback({ showErrorToast: true });
  // Scales with the learner's reading size, like the review card's hero. It was
  // pinned to 38pt, so the setting that exists to make Arabic bigger left the
  // word they tapped to inspect at a fixed size.
  const heroFontSize = getArabicHeroFontSize(useDebouncedArabicFontSize(100));

  // React 19: useOptimistic auto-reverts when the underlying prop unchanged after the
  // transition settles, so no manual revert/sync code is needed.
  const [optimisticStudyState, setOptimisticStudyState] = useOptimistic(
    { opening, value: isInStudyList },
    (state, update: { opening: typeof opening; value: boolean }) =>
      update.opening === state.opening ? update : state,
  );
  const optimisticIsInStudyList = optimisticStudyState.value;
  const setOptimisticIsInStudyList = (value: boolean) =>
    setOptimisticStudyState({ opening, value });

  // Prefetch and cache audio when sheet opens for instant playback
  useEffect(() => {
    if (!isVisible || !word?.audio_url) return;

    const prefetchAudio = async () => {
      try {
        const fullAudioUrl = generateStorageUrl('audio', word.audio_url);
        if (!fullAudioUrl) return;

        // Prefetch to disk cache, then buffer in native memory for instant playback
        audioCache
          .getAudio(fullAudioUrl)
          .then(localPath => preload(localPath))
          .catch(() => {
            // Silent fail for background prefetch - user can still manually play
          });
      } catch {
        // Silent fail for background prefetch
      }
    };

    void prefetchAudio();
  }, [isVisible, word?.audio_url, word?.id]);

  // Handle play audio using consolidated hook
  const handlePlayAudio = useCallback(async () => {
    if (!word) return;
    await playWordAudio(word);
  }, [word, playWordAudio]);

  // Own in-flight flag for THIS mutation — `isStudyStateLoading` is the study-
  // words query's loading state, not this button's own toggle, so it doesn't
  // cover the gap while `onAddToStudy` is in flight. That gap matters most on
  // the remove path: unlike add (which closes the sheet immediately), remove
  // leaves the button up and tappable, and by the time a fast second tap
  // lands, `optimisticIsInStudyList` has usually already flipped — so the
  // second tap doesn't just re-fire the same mutation, it computes the
  // OPPOSITE `newValue` and re-adds the word the user just removed.
  // Offline mutations can stay paused after dismissal. Only the opening that
  // started the request is busy; older completions must not unlock a newer one.
  const [pendingOpening, setPendingOpening] = useState<typeof opening | null>(null);
  const isToggling = pendingOpening === opening;

  // Handle add to study with optimistic update for instant feedback
  const handleAddToStudy = () => {
    if (!isVisible || !selectedWord || !word || isStudyStateLoading || isToggling) return;

    if (onGuidedAdd) {
      // It leads to an account, not yet to a saved word.
      selectionFeedback();
      onGuidedAdd(word);
      return;
    }
    const newValue = !optimisticIsInStudyList;
    const generation = openingGeneration.current;
    const requestClose = () => {
      if (openingGeneration.current === generation) sheetRef.current?.close();
    };

    // A removal says nothing: the sheet stays, and its button turns back into
    // "Add to practice" under the finger.
    //
    // An ADD can be refused: the due-backlog gate declines it while the review
    // queue is at or above DUE_BACKLOG_ADD_THRESHOLD, and the daily limit can
    // decline it too. Both already explain themselves with their own toast, so
    // "Saved to practice" waits for the answer below.

    // Held for BOTH directions. An add can now leave the sheet open (a refused
    // one does), and `optimisticIsInStudyList` has already flipped by then — so
    // without this a second tap computes the OPPOSITE `newValue` and fires a
    // REMOVE for a word that was never saved. That is the same inversion the
    // remove path has always guarded against; only closing-on-every-add hid it
    // from the add path.
    setPendingOpening(opening);

    startTransition(async () => {
      setOptimisticIsInStudyList(newValue);
      try {
        // Explicit intent: the user acted on the button label they saw, so a
        // stale study-list cache can never invert this into the opposite action.
        //
        // Dismissing this sheet is the strongest "done" signal the app has, so
        // it waits for `onAllowed` — fired once the gates have passed and the
        // quota is reserved, still before the network write, so saving keeps its
        // one-tap feel. It used to fire unconditionally the instant the button
        // was pressed, so a refused save played out as: sheet vanishes, button
        // never visibly reverts, and the only correction is a toast the user is
        // now reading against the article they were returned to.
        //
        // Removal is a correction rather than an exit — keep the sheet open
        // there so a mistaken tap can be undone in place.
        //
        // The haptic waits for the same moment, for both, so one tap gives one:
        // this for a word saved or removed, the gate's own warning for a refusal.
        const succeeded = await onAddToStudy(word, newValue ? 'add' : 'remove', {
          method: 'sheet',
          onAllowed: () => {
            commitFeedback();
            if (newValue) requestClose();
          },
        });

        if (newValue) {
          if (succeeded) {
            showToast(STRINGS.WORD_ADDED_TO_PRACTICE, undefined, ToastType.SUCCESS);
          } else {
            // Refused by a gate that has already said why (toast + warning
            // haptic). Put the optimistic state back so the word does not read
            // as saved, and leave the sheet open on the word it refused —
            // the explanation and the thing it is about stay together.
            if (openingGeneration.current === generation) setOptimisticIsInStudyList(false);
          }
        }
      } catch (error) {
        if (newValue && openingGeneration.current === generation) setOptimisticIsInStudyList(false);
        void handleError(error, { toastMessage: STRINGS.ERROR_UPDATING_STUDY_LIST });
      } finally {
        setPendingOpening(current => (current === opening ? null : current));
      }
    });
  };

  const written = word?.word_form ?? '';
  // A mark that stands alone (؛) is all there is to show.
  const analysis = analyzeWord(cleanWordText(written) || written, cleanGloss(word?.english ?? ''));

  return (
    <BrandedBottomSheet
      ref={sheetRef}
      sizing="medium"
      isVisible={isVisible && !!selectedWord}
      onClose={onClose}
    >
      {/* Keep the opening target fixed as the previous word is replaced and
          the root explanation loads. Only the scrollable content grows. */}
      <BottomSheetScrollView
        // A new occurrence needs a fresh scroll position, Skia surface and
        // deferred translation. Reusing them flashes the last word over the
        // new word's practice action as the sheet slides in.
        key={word?.id}
        testID="reader-word-details-content"
        /* iOS hands a pageSheet's interactive dismissal to any scroll view it
           contains: at contentOffset 0, a downward drag stops being a scroll and
           becomes a drag on the presented view controller. The reader IS such a
           sheet (`presentation: 'modal'`), so pulling this card down closed the
           article behind it.

           `bounces={false}` removes the top rubber-band that UIKit reads as that
           drag, which also hands the gesture cleanly to the sheet's own
           pan-down-to-close instead of leaving two recognisers to fight.

           Latent until the card grew: with content that fits, the scroll view
           has nothing to overscroll and never offers UIKit a gesture. Nothing to
           do on Android — its modal has no drag-to-dismiss. */
        bounces={false}
        contentContainerStyle={[
          styles.container,
          { paddingBottom: insets.bottom + LAYOUT.SPACING.LARGE },
        ]}
      >
        <BottomSheetErrorBoundary sheetName="WordDetails">
          {!word ? null : (
            <>
              {/* Arabic Word Title */}
              <View style={styles.titleSection}>
                <SkiaColoredArabic
                  text={analysis.arabic}
                  segments={paintArabic(analysis, colors)}
                  fontSize={heroFontSize}
                  // A phrase shrinks to one line rather than run off both edges.
                  wordMaxWidth={windowWidth - LAYOUT.SCREEN_HORIZONTAL_PADDING * 2}
                />
                {word.english && (
                  <ColoredGloss
                    analysis={analysis}
                    type="heading3"
                    colorName="secondaryText"
                    style={styles.englishTranslation}
                  />
                )}
                <WordParts analysis={analysis} />
                {/* One line, and only for a word with a review behind it.
                    A word practised forty times and one never seen used to
                    render identically here.

                    Gated on `horizonDays`, i.e. `hasBeenPractised`: a saved but
                    unpractised word carries PLACEHOLDER FSRS values, so a
                    horizon drawn from them would be a claim about a review that
                    never happened. The button already says it is in practice.

                    Nothing more than this. No difficulty, no due date, no reps —
                    the sheet's job is to keep the learner reading, and the word
                    screen is where the full account lives. */}
                {memory?.horizonDays != null && (
                  <ThemedText type="caption" align="center">
                    {memory.summaryLabel}
                  </ThemedText>
                )}
              </View>

              {/* What can be done with the word, in one row: hear it, keep it,
                  share it. Stacked, the three took more of the sheet than the
                  word did and pushed its root under the fold. Only the middle
                  one is filled, so there is still one primary action. */}
              <View style={styles.actions}>
                {word.audio_url ? (
                  <IconButton
                    icon="volume-high"
                    size="large"
                    onPress={() => void handlePlayAudio()}
                    backgroundColor={colors.elevation2}
                    iconColor={colors.text}
                    accessibilityLabel={STRINGS.PLAY_AUDIO}
                  />
                ) : null}
                <View style={styles.practiceAction}>
                  <ThemedButton
                    title={
                      optimisticIsInStudyList
                        ? STRINGS.REMOVE_FROM_PRACTICE
                        : STRINGS.ADD_TO_PRACTICE
                    }
                    variant={optimisticIsInStudyList ? 'outlined' : 'filled'}
                    // handleAddToStudy gives the haptic, once it knows the answer.
                    hapticType="none"
                    onPress={handleAddToStudy}
                    loading={isStudyStateLoading || isToggling}
                    fullWidth
                    allowTitleWrap
                  />
                </View>
                {shareLink ? (
                  <IconButton
                    icon="share-outline"
                    size="large"
                    onPress={() => void sharePublicLink(shareLink)}
                    backgroundColor={colors.elevation2}
                    iconColor={colors.text}
                    accessibilityLabel={STRINGS.SHARE_WORD}
                  />
                ) : null}
              </View>

              <ToldKnown rootId={word.root_id} onTold={() => sheetRef.current?.close()} />

              <View style={styles.contentSection}>
                {word.grammar_note && <SentenceNote note={word.grammar_note} />}
                <RootSection rootId={word.root_id} />
              </View>
            </>
          )}
        </BottomSheetErrorBoundary>
      </BottomSheetScrollView>
    </BrandedBottomSheet>
  );
}

WordDetailsBottomSheet.displayName = 'WordDetailsBottomSheet';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
  titleSection: {
    alignItems: 'center',
    gap: LAYOUT.SPACING.MEDIUM,
  },
  englishTranslation: {
    textAlign: 'center',
    // Font size handled by ThemedText type="heading3"
  },
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.SMALL,
    justifyContent: 'center',
    marginTop: LAYOUT.SPACING.XLARGE,
  },
  practiceAction: { flex: 1 },
  contentSection: {
    gap: LAYOUT.SPACING.XXLARGE,
    marginTop: LAYOUT.SPACING.XXLARGE,
  },
  noteSection: { gap: LAYOUT.SPACING.TINY },
});
