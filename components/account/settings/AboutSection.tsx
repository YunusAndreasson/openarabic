import { memo, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { SettingsCard, SettingsSection } from '@/components/account';
import { GlyphButton } from '@/components/ui';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { fillTemplate } from '@/utils/fillTemplate';
import { openExternalUrl } from '@/utils/openExternalUrl';

const openSocialLink = (url: string) =>
  openExternalUrl(url, {
    analyticsEventName: 'Social_Media_Link_Failed',
    sentryTags: { location: 'account_screen', action: 'social_media' },
    showToast: false,
    sentrySeverity: 'info',
  });

const SOCIAL_LINKS = [
  { icon: 'logo-x', label: STRINGS.TWITTER, url: STRINGS.TWITTER_URL },
  { icon: 'logo-instagram', label: STRINGS.INSTAGRAM, url: STRINGS.INSTAGRAM_URL },
  { icon: 'logo-facebook', label: STRINGS.FACEBOOK, url: STRINGS.FACEBOOK_URL },
] as const;

/**
 * About — the legal documents and the maker's credit.
 *
 * The credit used to be a section of its own holding a single row; it reads the
 * same here and costs one fewer heading. The three accounts to follow were one
 * more, with a row each; they are one act in three places, so they share a row.
 */
export const AboutSection = memo(() => {
  const colors = useColors();
  const handleTermsPress = useCallback(() => router.push(ROUTE_PATHS.TERMS), []);
  const handlePrivacyPress = useCallback(() => router.push(ROUTE_PATHS.PRIVACY), []);
  const handleLegalPress = useCallback(() => router.push(ROUTE_PATHS.LEGAL), []);

  return (
    <SettingsSection title={STRINGS.ABOUT_SECTION}>
      <SettingsCard
        icon="document-text-outline"
        label={STRINGS.TERMS_OF_SERVICE}
        rightType="chevron"
        onPress={handleTermsPress}
      />
      <SettingsCard
        icon="shield-checkmark-outline"
        label={STRINGS.PRIVACY_POLICY}
        rightType="chevron"
        onPress={handlePrivacyPress}
      />
      <SettingsCard
        icon="documents-outline"
        label={STRINGS.LEGAL_ATTRIBUTIONS}
        rightType="chevron"
        onPress={handleLegalPress}
      />
      <SettingsCard
        icon="person-circle-outline"
        label={STRINGS.MAKER_BYLINE}
        rightType="external"
        onPress={() => void openSocialLink(STRINGS.MAKER_PROJECTS_URL)}
      />
      <SettingsCard
        icon="language"
        label={STRINGS.FOLLOW_US}
        rightType="custom"
        rightComponent={
          <View style={styles.social}>
            {SOCIAL_LINKS.map(({ icon, label, url }) => (
              <GlyphButton
                key={icon}
                accessibilityLabel={fillTemplate(STRINGS.FOLLOW_ON_A11Y, { network: label })}
                color={colors.secondaryText}
                hitSlop={0}
                icon={icon}
                size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
                style={styles.socialLink}
                onPress={() => void openSocialLink(url)}
              />
            ))}
          </View>
        }
      />
    </SettingsSection>
  );
});

AboutSection.displayName = 'AboutSection';

/** A social link's empty margin around its glyph. */
const SOCIAL_LINK_INSET = (MIN_TOUCH_TARGET.MEDIUM - LAYOUT.BUTTON.ICON_SIZE.MEDIUM) / 2;

const styles = StyleSheet.create({
  // Off the row's padding by a target's empty margin, so the last glyph ends
  // where the chevrons above it do, and the targets do not make the row taller.
  social: {
    flexDirection: 'row',
    marginEnd: -SOCIAL_LINK_INSET,
    marginVertical: -SOCIAL_LINK_INSET,
  },
  socialLink: {
    alignItems: 'center',
    height: MIN_TOUCH_TARGET.MEDIUM,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET.MEDIUM,
  },
});
