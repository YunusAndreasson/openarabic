import { configureStore } from '@reduxjs/toolkit';
import { registerDevMenuItems } from 'expo-dev-client';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

import { SettingsCard } from '@/components/account/SettingsCard';
import { BaseCard, EmptyState, ErrorState, LoadingState } from '@/components/common';
import { MetricCardGrid } from '@/components/common/MetricCardGrid';
import { ArticleCardContent } from '@/components/explore/ArticleCard';
import { PlaylistItemCard } from '@/components/playlist/PlaylistItemCard';
import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedInput } from '@/components/primitives/ThemedInput';
import { ThemedText } from '@/components/primitives/ThemedText';
import { HeaderTextButton } from '@/components/ui/HeaderTextButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Theme } from '@/constants/colors';
import { LAYOUT } from '@/constants/layout';
import { THEME_MODE_LABELS } from '@/constants/themeOptions';
import { useArabicFontSelector } from '@/hooks/account/useArabicFontSelector';
import { useColors } from '@/hooks/theme/useColors';
import { useCurrentTheme } from '@/hooks/theme/useThemeDetection';
import { loadFirstPage } from '@/services/firstPage';
import { useAppDispatch } from '@/store/hooks';
import settings from '@/store/settingsSlice';
import theme, { setTheme } from '@/store/themeSlice';

import { VoiceBenchmarkPanel } from './VoiceBenchmarkPanel';

const title = 'Design preview';
const passage = loadFirstPage();
const themes = Object.values(Theme).map(value => ({ value, label: THEME_MODE_LABELS[value] }));
const sections = ['Explore', 'Reader', 'Practice', 'Controls', 'States'] as const;
type Section = (typeof sections)[number];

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
        <Gallery close={close} />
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
      <BaseCard elevation="floating">
        <ArticleCardContent
          title={passage.title}
          imageUrl={passage.cover}
          articleId={passage.articleId ?? 0}
          metadataText={passage.author}
          summary={passage.sentences[0]?.translation ?? passage.credit}
        />
      </BaseCard>
      <PlaylistItemCard
        title="How a lifetime of reading shaped the libraries of Baghdad"
        secondaryText={passage.author}
        progressPercentage={42}
        isNowPlaying
      />
      <PlaylistItemCard title={passage.title} secondaryText={passage.category} compact />
    </>
  );
}

function Reader() {
  const { fontOptions, selectedFont, selectFont, selectedFontSize, setFontSize, fontSizeRange } =
    useArabicFontSelector();
  return (
    <>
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
  const [revealed, setRevealed] = useState(false);
  const word = passage.sentences[0]?.words.find(item => item.practice);
  if (!word) return null;
  return (
    <>
      <MetricCardGrid
        metrics={[
          { id: 'due', label: 'Due today', value: 128 },
          { id: 'streak', label: 'Day streak', value: 7 },
        ]}
      />
      <BaseCard contentStyle={styles.card}>
        <ThemedText type="arabic" align="center">
          {word.form}
        </ThemedText>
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
    </>
  );
}

function Controls() {
  const [enabled, setEnabled] = useState(false);
  const toggle = () => setEnabled(!enabled);
  return (
    <>
      <SettingsCard
        icon="notifications"
        label="Daily reminder"
        rightType="toggle"
        toggleValue={enabled}
        onToggleChange={setEnabled}
      />
      <ThemedInput icon="search" placeholder="Search texts" accessibilityLabel="Search texts" />
      <ThemedInput
        defaultValue="reader@"
        error="Enter a complete email address."
        accessibilityLabel="Email"
      />
      {(['filled', 'tonal', 'outlined', 'ghost'] as const).map(variant => (
        <ThemedButton key={variant} variant={variant} title={variant} onPress={toggle} />
      ))}
      <ThemedButton title="Unavailable" disabled onPress={toggle} />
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
      <EmptyState icon="bookmark" title="No saved articles" hint="Save a text to read it later." />
      <ErrorState message="Couldn’t load your reading list." />
      {loading && (
        <>
          <ThemedButton title="Saving" loading onPress={() => setLoading(false)} />
          <LoadingState message="Loading articles…" />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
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
  card: { padding: LAYOUT.CARD.PADDING.COMFORTABLE, gap: LAYOUT.SPACING.MEDIUM },
});
