import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { toError } from '@/utils/toError';

import {
  benchmark,
  candidates,
  type Clip,
  generatedClips,
  prompts,
  recordClip,
} from './voiceBenchmark';

const title = 'Voice benchmark';
const intro =
  'Run outside a review. Recordings stay in memory until you close this screen. Model downloads may use substantial data. Use Wi-Fi.';
const legend =
  'FSMN shows detector / recorder minimums. Late answers wait for the timeout. Recognizers receive the full clip independently of FSMN.';

export function VoiceBenchmarkPanel({ close }: { close: () => void }) {
  const colors = useColors();
  const [clips, setClips] = useState<Clip[]>([]);
  const [generated, setGenerated] = useState(false);
  const [reports, setReports] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [canStop, setCanStop] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function run(label: string, task: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setStatus(label);
    try {
      await task(controller.signal);
      setStatus('');
    } catch (error) {
      setStatus(controller.signal.aborted ? 'Stopped' : toError(error).message);
    } finally {
      active.current = null;
      setBusy(false);
      setCanStop(false);
    }
  }
  function replace(next: Clip[], synthetic = false) {
    setReports({});
    setClips(next);
    setGenerated(synthetic);
  }
  const word = prompts[clips.filter(clip => clip.word).length % prompts.length] ?? '';
  function record(prompt: string) {
    void run('Opening microphone…', async () => {
      const clip = await recordClip(prompt, setStatus);
      replace([...clips, clip]);
    });
  }
  return (
    <Modal
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="heading2">{title}</ThemedText>
          <ThemedText>{intro}</ThemedText>
          <ThemedText type="bodyBold">
            {(generated ? 'Generated' : 'Microphone') + ' · ' + clips.length + ' clips'}
          </ThemedText>
          {status ? <ThemedText selectable>{status}</ThemedText> : null}
          {!generated && (
            <>
              <ThemedButton
                disabled={busy}
                title={'Record “' + word + '” · 3 s'}
                onPress={() => record(word)}
              />
              <ThemedButton
                disabled={busy}
                variant="tonal"
                title="Record room noise · 3 s"
                onPress={() => record('')}
              />
            </>
          )}
          {!clips.length && (
            <ThemedButton
              disabled={busy}
              variant="outlined"
              title="Load generated Android samples"
              onPress={() =>
                void run('Loading…', async () => replace(await generatedClips(), true))
              }
            />
          )}
          {clips.length > 0 && (
            <>
              <ThemedButton
                disabled={busy}
                variant="ghost"
                title="Clear samples and results"
                onPress={() => replace([])}
              />
              <ThemedText>{legend}</ThemedText>
              {candidates.map(name => (
                <ThemedButton
                  key={name}
                  disabled={busy}
                  variant="tonal"
                  title={'Run ' + name}
                  onPress={() =>
                    void run('Loading ' + name + '…', async signal => {
                      setCanStop(true);
                      const report = await benchmark(name, clips, signal, setStatus);
                      signal.throwIfAborted();
                      setReports(previous => ({ ...previous, [name]: report }));
                    })
                  }
                />
              ))}
            </>
          )}
          {canStop && (
            <ThemedButton
              title="Stop after current operation"
              onPress={() => active.current?.abort()}
            />
          )}
          <ThemedButton disabled={busy} variant="outlined" title="Done" onPress={close} />
          {Object.entries(reports).map(([name, report]) => (
            <ThemedText key={name} selectable>
              {name + '\n' + report}
            </ThemedText>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: LAYOUT.SPACING.LARGE, gap: LAYOUT.SPACING.MEDIUM },
});
