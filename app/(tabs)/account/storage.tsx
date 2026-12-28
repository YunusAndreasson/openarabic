import { SettingsCard, SettingsSection } from '@/components/account';
import { ScreenScaffold } from '@/components/common';
import { STRINGS } from '@/constants/strings';
import { useAccountActions, useStorageSettings } from '@/hooks/account';
import { useAuth } from '@/hooks/auth/useAuth';
import { formatBytes } from '@/utils/cacheUtils';

/** What the app keeps on this phone, by size, with the way to get it back. */
export default function StorageScreen() {
  const { user } = useAuth();
  const { cacheSize, voiceSize, handleClearCache, handleRemoveVoice } = useStorageSettings();
  const { handleDeleteReadingProgress } = useAccountActions();

  return (
    <ScreenScaffold>
      <SettingsSection>
        {/* With nothing kept the row is a statement, not a button. */}
        {cacheSize > 0 ? (
          <SettingsCard
            icon="library-outline"
            label={STRINGS.STORAGE_ARTICLES}
            subtitle={formatBytes(cacheSize, 0)}
            rightType="action"
            actionLabel={STRINGS.CLEAR}
            onPress={() => void handleClearCache()}
          />
        ) : (
          <SettingsCard
            icon="library-outline"
            label={STRINGS.STORAGE_ARTICLES}
            subtitle={STRINGS.NO_CACHED_FILES}
          />
        )}
        {voiceSize > 0 && (
          <SettingsCard
            icon="mic-outline"
            label={STRINGS.STORAGE_VOICE}
            subtitle={formatBytes(voiceSize, 0)}
            rightType="action"
            actionLabel={STRINGS.REMOVE}
            onPress={handleRemoveVoice}
          />
        )}
      </SettingsSection>
      {/* A guest's progress lives only on this phone; an account's is on its own screen. */}
      {!user && (
        <SettingsSection>
          <SettingsCard
            icon="trash-outline"
            label={STRINGS.RESET_READING_PROGRESS}
            onPress={handleDeleteReadingProgress}
          />
        </SettingsSection>
      )}
    </ScreenScaffold>
  );
}
