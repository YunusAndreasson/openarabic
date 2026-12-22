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

const withColor = (withResource, value) => config =>
  withResource(config, mod => {
    mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, { name: NAME, value });
    return mod;
  });

module.exports = function withAndroidAccentColor(config, { day, night }) {
  config = withColor(withAndroidColors, day)(config);
  config = withColor(withAndroidColorsNight, night)(config);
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
