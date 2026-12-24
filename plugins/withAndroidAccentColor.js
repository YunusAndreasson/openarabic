const {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
} = require('expo/config-plugins');

// Android draws the header search cursor and the buttons of system dialogs in the
// theme's accent. Expo sets only colorPrimary, so both came out in AppCompat's
// stock teal. Day is the Light theme's tint and night is Dark's: the app picks
// between them by its own theme (see hooks/theme/useSystemUITheme.ts).
const NAME = 'colorAccent';

// The disc behind a notification's icon. expo-notifications writes the day value,
// the icon's own black; on a dark shade Android would lift that to a grey, so the
// night takes the ring's white instead.
const NOTIFICATION = 'notification_icon_color';

const withColor = (withResource, name, value) => config =>
  withResource(config, mod => {
    mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, { name, value });
    return mod;
  });

module.exports = function withAndroidAccentColor(config, { day, night }) {
  config = withColor(withAndroidColors, NAME, day)(config);
  config = withColor(withAndroidColorsNight, NAME, night)(config);
  config = withColor(withAndroidColorsNight, NOTIFICATION, night)(config);
  return withAndroidStyles(config, mod => {
    mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, {
      add: true,
      name: NAME,
      value: `@color/${NAME}`,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
    });
    return mod;
  });
};
