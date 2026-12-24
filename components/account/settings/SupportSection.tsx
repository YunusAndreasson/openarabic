import { Platform } from 'react-native';
import * as Application from 'expo-application';
import { router } from 'expo-router';
import * as StoreReview from 'expo-store-review';

import { SettingsCard, SettingsSection } from '@/components/account';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { openExternalUrl } from '@/utils/openExternalUrl';
import { fillTemplate } from '@/utils/fillTemplate';

/**
 * Where "Rate OpenArabic" goes: the App Store's write-a-review page on iOS (the
 * listing URL from app.json plus `action=write-review`), the Play listing on
 * Android, which opens in the Play Store app with its rating control. Null —
 * and no row — if neither is known, rather than a row that does nothing.
 */
function getWriteReviewUrl(): string | null {
  if (Platform.OS === 'ios') {
    const listingUrl = StoreReview.storeUrl();
    return listingUrl ? `${listingUrl}?action=write-review` : null;
  }
  const packageName = Application.applicationId;
  return packageName
    ? fillTemplate(STRINGS.PLAY_STORE_LISTING_URL, { package: packageName })
    : null;
}

const WRITE_REVIEW_URL = getWriteReviewUrl();

/** Help settings — everything a stuck user reaches for, and what the app is. */
export const SupportSection = () => {
  const handleRateApp = (url: string) =>
    openExternalUrl(url, {
      analyticsEventName: 'Store_Review_Request_Failed',
      sentryTags: { location: 'account', action: 'store_review' },
      showToast: true,
      sentrySeverity: 'warning',
    });

  return (
    <SettingsSection title={STRINGS.HELP_SECTION}>
      <SettingsCard
        icon="help-circle-outline"
        label={STRINGS.HELP_CENTER}
        rightType="chevron"
        onPress={() => router.push(ROUTE_PATHS.ACCOUNT_HELP)}
      />
      <SettingsCard
        icon="mail-outline"
        label={STRINGS.CONTACT_SUPPORT}
        rightType="chevron"
        onPress={() => router.push(ROUTE_PATHS.ACCOUNT_FEEDBACK)}
      />
      {/* Opens the store's review page, so the leaving-the-app glyph is true.
          It used to ask for the in-app review sheet, which iOS and Android
          both ration and may simply not show — Apple says not to call it from
          a button for exactly that reason — so a tap could do nothing at all. */}
      {WRITE_REVIEW_URL && (
        <SettingsCard
          icon="star-outline"
          label={STRINGS.RATE_APP}
          rightType="external"
          onPress={() => void handleRateApp(WRITE_REVIEW_URL)}
        />
      )}
      <SettingsCard
        icon="information-circle-outline"
        label={STRINGS.ABOUT_SECTION}
        rightType="chevron"
        onPress={() => router.push(ROUTE_PATHS.ACCOUNT_ABOUT)}
      />
    </SettingsSection>
  );
};

SupportSection.displayName = 'SupportSection';
