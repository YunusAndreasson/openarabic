import { configureStore } from '@reduxjs/toolkit';
import { registerDevMenuItems } from 'expo-dev-client';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

import { SettingsCard } from '@/components/account/SettingsCard';
import { SettingsSection } from '@/components/account/SettingsSection';
import { MiniPlayer } from '@/components/audio/MiniPlayer';
import {
  BaseCard,
  EmptyState,
  ErrorState,
  ListRow,
  LoadingState,
  OptionCard,
  ProgressBar,
} from '@/components/common';
import { ArticleCardText, FEATURED_COVER_ASPECT } from '@/components/explore/ArticleCard';
import { ArticleTileText } from '@/components/explore/ArticleTile';
import { CoverCard } from '@/components/explore/CoverCard';
import { PlaylistItemCard } from '@/components/playlist/PlaylistItemCard';
import { PracticeStatCards } from '@/components/practice/PracticeStatCards';
import { SearchInput } from '@/components/primitives/SearchInput';
import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedInput } from '@/components/primitives/ThemedInput';
import { ThemedText } from '@/components/primitives/ThemedText';
import { PaintedThemeProvider } from '@/components/providers/PaintedTheme';
import { ReviewActionButton } from '@/components/review/ReviewActionButton';
import { ReviewGradeBar } from '@/components/review/ReviewGradeBar';
import { VoiceListeningIndicator } from '@/components/review/VoiceListeningIndicator';
import { WordDisplay } from '@/components/review/WordDisplay';
import { DisclosureChevron } from '@/components/ui/DisclosureChevron';
import { HeaderTextButton } from '@/components/ui/HeaderTextButton';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Spinner } from '@/components/ui/Spinner';
import { Toast } from '@/components/ui/Toast';
import { Theme } from '@/constants/colors';
import { LAYOUT } from '@/constants/layout';
import { THEME_MODE_LABELS } from '@/constants/themeOptions';
import { useArabicFontSelector } from '@/hooks/account/useArabicFontSelector';
import { useColors } from '@/hooks/theme/useColors';
import { useCurrentTheme } from '@/hooks/theme/useThemeDetection';
import type { MemoryHorizonDistribution } from '@/hooks/vocabulary/useMemoryHorizonDistribution';
import { loadFirstPage } from '@/services/firstPage';
import { useAppDispatch } from '@/store/hooks';
import settings from '@/store/settingsSlice';
import theme, { setTheme } from '@/store/themeSlice';
import type { RootId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import type { GrammarColorName } from '@/types/ui/theme.types';
import type { DueWordsForecast } from '@/utils/fsrsUtils';
import { BIN_COUNT, getHorizonBinIndex, getWordsPerDot } from '@/utils/horizonBandPath';
import { tallyBands } from '@/utils/list';
import {
  formatHorizon,
  getHorizonBand,
  getHorizonFraction,
  HORIZON_BAND_KEYS,
  HORIZON_BAND_LABELS,
} from '@/utils/memoryHorizon';

import { VoiceBenchmarkPanel } from './VoiceBenchmarkPanel';
import { showAlert } from '@/utils/showAlert';

const title = 'Design preview';
const passage = loadFirstPage();
const themes = Object.values(Theme).map(value => ({ value, label: THEME_MODE_LABELS[value] }));
const sections = ['Explore', 'Reader', 'Practice', 'Controls', 'States'] as const;
type Section = (typeof sections)[number];
const noop = () => undefined;

/** Made-up memory, spread over every band so each colour of the chart is drawn. */
const SAMPLE_HORIZONS = Array.from(
  { length: 210 },
  (_, i) => 1.5 ** ((i * 7) % 15) * (1 + i / 400),
);
const SAMPLE_BINS = SAMPLE_HORIZONS.reduce<number[]>((bins, days) => {
  const index = getHorizonBinIndex(days);
  bins[index] = (bins[index] ?? 0) + 1;
  return bins;
}, new Array<number>(BIN_COUNT).fill(0));
const SAMPLE_MEDIAN_DAYS = 17;
const SAMPLE_MEMORY: MemoryHorizonDistribution = {
  bins: SAMPLE_BINS,
  maxBinCount: Math.max(...SAMPLE_BINS),
  wordsPerDot: getWordsPerDot(Math.max(...SAMPLE_BINS)),
  bands: tallyBands(SAMPLE_HORIZONS, HORIZON_BAND_KEYS, HORIZON_BAND_LABELS, getHorizonBand),
  medianDays: SAMPLE_MEDIAN_DAYS,
  medianLabel: formatHorizon(SAMPLE_MEDIAN_DAYS),
  medianFraction: getHorizonFraction(SAMPLE_MEDIAN_DAYS),
  practisedCount: SAMPLE_HORIZONS.length,
  notStartedCount: 12,
  totalWords: SAMPLE_HORIZONS.length + 12,
  hasDistribution: true,
  horizonByRootId: new Map(SAMPLE_HORIZONS.map((days, i) => [i as RootId, days])),
};
const SAMPLE_FORECAST: DueWordsForecast[] = [24, 9, 14, 6, 11, 4, 8].map((newlyDue, day) => ({
  date: new Date(Date.now() + day * 86_400_000),
  dueWords: newlyDue,
  newlyDue,
  totalWords: SAMPLE_MEMORY.totalWords,
}));

/** Every grammar colour on a word of its own, so the twelve are judged together. */
const GRAMMAR_SAMPLES: Record<GrammarColorName, string> = {
  definiteArticle: 'ال',
  preposition: 'مِنْ',
  particle: 'إِنَّ',
  negation: 'لَمْ',
  plural: 'ونَ',
  possessive: 'هُمْ',
  verbConjugation: 'وا',
  interrogative: 'هَلْ',
  demonstrative: 'هَذَا',
  subjectPrefix: 'يَـ',
  conjunction: 'ثُمَّ',
  futureTense: 'سَوْفَ',
};

export function DesignPreview() {
  const [visible, setVisible] = useState(false);
  const [benchmark, setBenchmark] = useState(false);
  useEffect(() => {
    void registerDevMenuItems([
      { name: title, shouldCollapse: true, callback: () => setVisible(true) },
      { name: 'Voice benchmark', shouldCollapse: true, callback: () => setBenchmark(true) },
    ]);
    return () => {
      void registerDevMenuItems([]);
    };
  }, []);
  if (benchmark) return <VoiceBenchmarkPanel close={() => setBenchmark(false)} />;
  if (!visible) return null;
  const close = () => setVisible(false);
  return (
    <Modal onRequestClose={close}>
      <PreviewSession close={close} />
    </Modal>
  );
}

function PreviewSession({ close }: { close: () => void }) {
  // Keep the system bar insets in the host theme. Only the gallery changes colour.
  const colors = useColors();
  // Fresh per opening, with no persistence or account middleware.
  const [store] = useState(() => configureStore({ reducer: { theme, settings } }));
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Provider store={store}>
        <PaintedThemeProvider>
          <Gallery close={close} />
        </PaintedThemeProvider>
      </Provider>
    </SafeAreaView>
  );
}

function Gallery({ close }: { close: () => void }) {
  const colors = useColors();
  const current = useCurrentTheme();
  const dispatch = useAppDispatch();
  const [section, setSection] = useState<Section>('Explore');
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.toolbar}>
        <SegmentedControl
          style={styles.screen}
          accessibilityLabel="Preview theme"
          options={themes}
          value={current}
          onChange={value => dispatch(setTheme(value))}
        />
        <HeaderTextButton title="Done" onPress={close} testID="preview-close" />
      </View>
      <ScrollView
        key={section}
        testID={`preview-${section}-${current}`}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <SegmentedControl
          accessibilityLabel={title}
          options={sections.map(value => ({ value, label: value }))}
          value={section}
          onChange={setSection}
        />
        <View style={styles.samples}>
          {section === 'Explore' && <Explore />}
          {section === 'Reader' && <Reader />}
          {section === 'Practice' && <Practice />}
          {section === 'Controls' && <Controls />}
          {section === 'States' && <States />}
        </View>
      </ScrollView>
    </View>
  );
}

function Explore() {
  return (
    <>
      <CoverCard
        coverStyle={styles.featured}
        imageUrl={passage.cover}
        recyclingKey="preview-featured"
        onPress={noop}
      >
        <ArticleCardText
          title={passage.title}
          metadataText={passage.author}
          summary={passage.sentences[0]?.translation ?? passage.credit}
        />
      </CoverCard>
      <View style={styles.tile}>
        <CoverCard
          coverStyle={styles.tileCover}
          imageUrl={passage.cover}
          recyclingKey="preview-tile"
          onPress={noop}
        >
          <ArticleTileText title={passage.title} metadataText={passage.author} />
        </CoverCard>
      </View>
      <PlaylistItemCard
        title="How a lifetime of reading shaped the libraries of Baghdad"
        secondaryText={passage.author}
        imageUrl={passage.cover}
        progressPercentage={42}
        isNowPlaying
        onPress={noop}
      />
      <PlaylistItemCard
        title={passage.title}
        secondaryText={passage.category}
        imageUrl={passage.cover}
        onPress={noop}
      />
      {[true, false].map(isPlaying => (
        <View key={String(isPlaying)} style={styles.player}>
          <MiniPlayer
            placement="screen"
            article={{
              id: passage.articleId ?? 0,
              title: passage.title,
              author: passage.author,
              category: passage.category,
              image_url: '',
            }}
            isTimerActive={isPlaying}
            position={84}
            duration={240}
            queuePosition={{ current: 2, total: 5 }}
            isPlaying={isPlaying}
            onTogglePause={noop}
            onStop={noop}
            onTimerPress={noop}
          />
        </View>
      ))}
    </>
  );
}

function Reader() {
  const { fontOptions, selectedFont, selectFont, selectedFontSize, setFontSize, fontSizeRange } =
    useArabicFontSelector();
  const colors = useColors();
  return (
    <>
      <View style={styles.grammar}>
        {(Object.keys(GRAMMAR_SAMPLES) as GrammarColorName[]).map(role => (
          <ThemedText key={role} type="arabicCompact" style={{ color: colors.grammar[role] }}>
            {GRAMMAR_SAMPLES[role]}
          </ThemedText>
        ))}
      </View>
      <SegmentedControl
        accessibilityLabel="Arabic font"
        value={selectedFont}
        onChange={selectFont}
        options={fontOptions.map(({ name, displayName }) => ({ value: name, label: displayName }))}
      />
      <SegmentedControl
        accessibilityLabel="Arabic size"
        value={String(selectedFontSize)}
        onChange={value => setFontSize(Number(value))}
        options={[fontSizeRange.MIN, fontSizeRange.DEFAULT, fontSizeRange.MAX].map(size => ({
          value: String(size),
          label: String(size),
        }))}
      />
      <ThemedText type="heading1">{passage.title}</ThemedText>
      <ThemedText type="caption">{passage.credit}</ThemedText>
      {passage.sentences.map(sentence => (
        <View key={sentence.translation}>
          <ThemedText>{sentence.translation}</ThemedText>
          <ThemedText type="arabic">{sentence.words.map(word => word.form).join(' ')}</ThemedText>
        </View>
      ))}
    </>
  );
}

function Practice() {
  const colors = useColors();
  const level = useSharedValue(0.6);
  const [revealed, setRevealed] = useState(false);
  const word = passage.sentences[0]?.words.find(item => item.practice);
  if (!word) return null;
  return (
    <>
      <PracticeStatCards
        dueWords={24}
        reviewedToday={6}
        recallableWords={182}
        distribution={SAMPLE_MEMORY}
        forecast={SAMPLE_FORECAST}
        currentStreak={7}
        totalReviews={1240}
        onDuePress={noop}
        onMemoryPress={noop}
        onStreakPress={noop}
        onReviewsPress={noop}
      />
      <BaseCard contentStyle={styles.card}>
        <WordDisplay word={word.form} wordType="Particle" />
        <VoiceListeningIndicator state="live" level={level} />
        {revealed && (
          <ThemedText type="heading3" align="center">
            {word.gloss}
          </ThemedText>
        )}
        <ThemedButton
          title={revealed ? 'Hide answer' : 'Show answer'}
          onPress={() => setRevealed(!revealed)}
        />
      </BaseCard>
      <ReviewGradeBar intervals={{ unknown: '10m', vague: '2d', known: '9d' }} onGrade={noop} />
      <View style={styles.row}>
        <ReviewActionButton label="Show answer" color={colors.tint} onPress={noop} />
        <ReviewActionButton
          label="Speak to answer"
          color={colors.tint}
          variant="primary"
          standalone={false}
          onPress={noop}
        />
      </View>
    </>
  );
}

const LIST_WORDS = [
  ['library', 'مَكْتَبَة'],
  ['evening', 'مَسَاء'],
] as const;

function Controls() {
  const [enabled, setEnabled] = useState(false);
  const [query, setQuery] = useState('');
  const toggle = () => setEnabled(!enabled);
  return (
    <>
      <SettingsSection title="Reading">
        <SettingsCard
          icon="notifications-outline"
          label="Daily reminder"
          subtitle="A nudge at the time you usually read"
          rightType="toggle"
          toggleValue={enabled}
          onToggleChange={setEnabled}
        />
        <SettingsCard
          icon="text"
          label="Arabic font"
          rightType="text-chevron"
          rightText="Amiri"
          onPress={toggle}
        />
      </SettingsSection>
      <View>
        {LIST_WORDS.map(([gloss, arabic], index) => (
          <ListRow
            key={gloss}
            density="compact"
            divider={index < LIST_WORDS.length - 1}
            onPress={toggle}
          >
            <ThemedText style={styles.fill}>{gloss}</ThemedText>
            <ThemedText type="arabicCompact">{arabic}</ThemedText>
            <DisclosureChevron />
          </ListRow>
        ))}
      </View>
      <SearchInput placeholder="Search texts" value={query} onChangeText={setQuery} />
      <ThemedInput
        defaultValue="reader@"
        error="Enter a complete email address."
        accessibilityLabel="Email"
      />
      {(['filled', 'tonal', 'outlined', 'ghost'] as const).map(variant => (
        <ThemedButton key={variant} variant={variant} title={variant} onPress={toggle} />
      ))}
      <ThemedButton title="Unavailable" disabled onPress={toggle} />
      <BaseCard contentStyle={styles.card}>
        <ThemedButton title="Unavailable on a card" disabled onPress={toggle} />
        <ThemedButton title="Delete" tone="destructive" onPress={toggle} />
        <ThemedButton title="Delete" tone="destructive" variant="tonal" onPress={toggle} />
        <ProgressBar progress={42} />
      </BaseCard>
      {[true, false].map(selected => (
        <OptionCard
          key={String(selected)}
          selected={selected === enabled}
          accessibilityLabel={selected ? 'On' : 'Off'}
          onPress={() => setEnabled(selected)}
        >
          <ThemedText>{selected ? 'On' : 'Off'}</ThemedText>
        </OptionCard>
      ))}
      <View style={styles.row}>
        <IconButton icon="play" accessibilityLabel="Play" onPress={toggle} />
        <IconButton icon="trash" tone="destructive" accessibilityLabel="Delete" onPress={toggle} />
        <IconButton icon="play" disabled accessibilityLabel="Play, unavailable" onPress={toggle} />
      </View>
      <ThemedButton
        title="Ask before deleting"
        variant="outlined"
        onPress={() =>
          showAlert(
            'Remove word?',
            'Your progress on it is deleted too.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive' },
            ],
            { cancelable: true },
          )
        }
      />
    </>
  );
}

function States() {
  const [loading, setLoading] = useState(false);
  return (
    <>
      <SettingsCard
        icon="play"
        label="Show loading animations"
        rightType="toggle"
        toggleValue={loading}
        onToggleChange={setLoading}
      />
      <EmptyState
        icon="bookmark-outline"
        title="No saved articles"
        hint="Save a text to read it later."
      />
      <ErrorState message="Couldn’t load your reading list." onRetry={noop} />
      {[ToastType.SUCCESS, ToastType.ERROR].map(type => (
        <View key={type} style={styles.toast}>
          <Toast
            visible
            type={type}
            position="bottom"
            duration={600_000}
            message={
              type === ToastType.SUCCESS
                ? 'Saved for later'
                : 'Couldn’t save this text. Check your connection and try again.'
            }
            onClose={noop}
          />
        </View>
      ))}
      {loading && (
        <>
          <ThemedButton title="Save word" loading onPress={noop} />
          <View style={styles.row}>
            <ThemedButton title="Add" icon="add" variant="tonal" loading onPress={noop} />
            <ThemedButton title="Add" icon="add" variant="tonal" onPress={noop} />
            <Spinner size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM} />
          </View>
          <LoadingState message="Loading articles…" />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  featured: {
    aspectRatio: FEATURED_COVER_ASPECT,
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
  },
  tile: { width: 156 },
  tileCover: { aspectRatio: 4 / 3, borderRadius: LAYOUT.BORDER_RADIUS.CONTROL },
  screen: LAYOUT.COMMON_STYLES.CONTAINER,
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  content: {
    ...LAYOUT.COMMON_STYLES.SCREEN_CONTENT,
    paddingBottom: LAYOUT.SPACING.XLARGE,
    gap: LAYOUT.SPACING.LARGE,
  },
  samples: { gap: LAYOUT.SPACING.MEDIUM },
  fill: { flex: 1 },
  row: { flexDirection: 'row', gap: LAYOUT.SPACING.MEDIUM },
  grammar: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: LAYOUT.SPACING.LARGE },
  // Both position themselves against the screen edge, so each gets a small one.
  player: { height: LAYOUT.CARD.HEIGHT.MINI_PLAYER + LAYOUT.SPACING.XXLARGE },
  toast: { height: LAYOUT.BUTTON.HEIGHT.LARGE + LAYOUT.SPACING.XXLARGE },
  card: { padding: LAYOUT.CARD.PADDING.COMFORTABLE, gap: LAYOUT.SPACING.MEDIUM },
});
