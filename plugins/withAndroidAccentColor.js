const {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
} = require('expo/config-plugins');

// Android draws the header search cursor and the buttons of system dialogs in the
// theme's accent. Expo sets only colorPrimary, so both came
// out in AppCompat's stock teal. Dialogs follow the system's day/night setting,
// and the day value is only 2.3:1 on the night dialog, hence the pair.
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
