import { useEffect, useRef, useState } from 'react';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { analytics } from '@/services/analytics';
import { QWEN_MODEL_ID } from '@/constants/voiceModel';
import { openQwen, type LocalQwen } from '@/services/qwenVoice';
import { fallbackToParakeet } from '@/services/voiceModelStore';
import { voiceBreadcrumb } from '@/utils/errorHandling';
import type { SherpaStt } from './useSherpaStt';

export function useQwenStt(model: LocalQwen | null): SherpaStt {
  const active = useRef<ReturnType<typeof openQwen> | null>(null);
  const [ready, setReady] = useState<LocalQwen | null>(null);
  useEffect(() => {
    if (!model) return;
    const engine = openQwen(model);
    active.current = engine;
    void engine.ready
      .then(() => {
        if (active.current === engine) setReady(model);
      })
      .catch(() => {
        if (active.current !== engine) return;
        void analytics.track(ANALYTICS_EVENTS.VOICE_MODEL_FAILED, {
          modelId: QWEN_MODEL_ID,
          errorKind: 'load',
          trigger: 'session',
        });
        voiceBreadcrumb('voice.qwen.load.failed', { modelId: QWEN_MODEL_ID }, 'warning');
        void fallbackToParakeet(model);
      });
    return () => {
      active.current = null;
      setReady(null);
      engine.close();
    };
  }, [model]);
  const transcribe = async (audio: Float32Array) => {
    const engine = active.current;
    if (!model || !engine || model !== ready) return null;
    try {
      return await engine.transcribe(audio);
    } catch {
      if (active.current === engine) {
        void analytics.track(ANALYTICS_EVENTS.VOICE_MODEL_FAILED, {
          modelId: QWEN_MODEL_ID,
          errorKind: 'transcribe',
          trigger: 'session',
        });
        voiceBreadcrumb('voice.qwen.transcribe.failed', { modelId: QWEN_MODEL_ID }, 'warning');
        void fallbackToParakeet(model);
      }
      return null;
    }
  };
  return {
    isReady: !!model && ready === model,
    isWarming: !!model && ready !== model,
    hotwordCount: 0,
    transcribe,
    error: null,
  };
}
