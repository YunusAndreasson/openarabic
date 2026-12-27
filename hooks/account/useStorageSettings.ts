import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';

import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { STRINGS } from '@/constants/strings';
import { useAudioCache } from '@/hooks/audio/useAudioCache';
import { analytics } from '@/services/analytics';
import { publicArticleCache } from '@/services/publicArticleCache';
import { deleteVoiceModel, voiceModelBytes } from '@/services/voiceModelStore';
import { useAppDispatch } from '@/store/hooks';
import { setVoiceEnabled } from '@/store/settingsSlice';
import { formatBytes } from '@/utils/cacheUtils';
import { handleError } from '@/utils/errorHandling';
import { fillTemplate } from '@/utils/fillTemplate';
import { commitFeedback, warningFeedback } from '@/utils/haptics';
import { flushPersistedQueryCache } from '@/utils/queryPersistence';
import { showAlert } from '@/utils/showAlert';

/** What the app keeps on this phone, and getting the room back. */
export const useStorageSettings = () => {
  const dispatch = useAppDispatch();
  const { clearCache, getCacheSize } = useAudioCache();
  const queryClient = useQueryClient();
  const isFocused = useIsFocused();
  const [cacheSize, setCacheSize] = useState(0);
  const [voiceSize, setVoiceSize] = useState(0);

  // Read on every visit: reading and listening fill it while this tab waits.
  useEffect(() => {
    if (!isFocused) return;
    void getCacheSize()
      .then(audioSize => setCacheSize(audioSize + publicArticleCache.size()))
      .catch((error: unknown) => void handleError(error, { showToast: false }));
    void voiceModelBytes().then(setVoiceSize);
  }, [getCacheSize, isFocused]);

  // Clear all caches: audio files, query data, and persisted storage. With
  // nothing cached the row is not pressable at all (see the Storage screen), so
  // the guard only covers a stale caller.
  const handleClearCache = async () => {
    if (cacheSize === 0) return;

    showAlert(
      STRINGS.CLEAR_CACHE,
      fillTemplate(STRINGS.CLEAR_CACHE_CONFIRMATION, { size: formatBytes(cacheSize) }),
      [
        {
          text: STRINGS.CANCEL,
          style: 'cancel',
        },
        {
          text: STRINGS.CLEAR,
          style: 'destructive',
          onPress: () =>
            void (async () => {
              try {
                // Clear audio cache
                await clearCache();
                publicArticleCache.clear();
                setCacheSize(0);

                // Drop every cached query nothing on screen is using — but only
                // the queries. A paused mutation is a write the server has not
                // seen yet (an offline review grade, a word saved on the
                // train), and `clear()` empties the mutation cache too,
                // discarding it for good.
                //
                // The tabs stay mounted behind this one. Removing a query under
                // them cut them off from every later update, so theirs are
                // refreshed in place.
                queryClient.removeQueries({ type: 'inactive' });
                void queryClient.invalidateQueries({ type: 'active' });

                // Overwrite the persisted copy with what is left, including
                // those pending writes, so they still resume after a restart.
                await flushPersistedQueryCache(queryClient);

                // No success dialog: the row's own size line already turns
                // into "Nothing to clear", which is the confirmation.
                commitFeedback();
              } catch (error) {
                warningFeedback();
                showAlert(STRINGS.FAILED_TO_CLEAR_OFFLINE_CACHE, STRINGS.PLEASE_TRY_AGAIN);
                void handleError(error, { showToast: false });
              }
            })(),
        },
      ],
      { cancelable: true },
    );
  };

  // Removing also turns voice OFF, and that is the whole reason it works: the
  // prefetch is gated on `voiceEnabled`, so leaving it on would download the
  // model again within seconds and reclaim nothing.
  const handleRemoveVoice = () => {
    showAlert(
      STRINGS.STORAGE_VOICE_REMOVE_TITLE,
      fillTemplate(STRINGS.STORAGE_VOICE_REMOVE_BODY, { size: formatBytes(voiceSize, 0) }),
      [
        { text: STRINGS.CANCEL, style: 'cancel' },
        {
          text: STRINGS.REMOVE,
          style: 'destructive',
          onPress: () => {
            dispatch(setVoiceEnabled(false));
            void analytics.track(ANALYTICS_EVENTS.VOICE_PREFERENCE_CHANGED, {
              source: 'remove_model',
              enabled: false,
            });
            void deleteVoiceModel()
              .then(voiceModelBytes)
              .then(bytes => {
                setVoiceSize(bytes);
                commitFeedback();
              });
          },
        },
      ],
      { cancelable: true },
    );
  };

  return { cacheSize, voiceSize, handleClearCache, handleRemoveVoice };
};
