import { simpleAudioService } from '@/services/audioPlayer';
import { trackInLanguage } from '@/services/audioPlaylist';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAudioLanguage, setAudioLanguagePreference } from '@/store/settingsSlice';
import type { AudioLanguage } from '@/types/enums';

/**
 * The audio language, and changing it from the player.
 *
 * What is playing changes with it, or the control would seem to do nothing until
 * the next article: the queue is rebuilt in the chosen language and the article
 * carries on from about the same place.
 */
export function useAudioLanguage(): {
  audioLanguage: AudioLanguage;
  setAudioLanguage: (language: AudioLanguage) => void;
} {
  const dispatch = useAppDispatch();
  const audioLanguage = useAppSelector(selectAudioLanguage);

  const setAudioLanguage = (language: AudioLanguage) => {
    if (language === audioLanguage) return;
    dispatch(setAudioLanguagePreference(language));
    void (async () => {
      const queue = simpleAudioService.getQueue();
      const tracks = await Promise.all(queue.map(track => trackInLanguage(track, language)));
      await simpleAudioService.replaceQueueSources(tracks);
    })();
  };

  return { audioLanguage, setAudioLanguage };
}
