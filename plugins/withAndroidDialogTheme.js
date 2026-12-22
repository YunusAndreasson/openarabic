const {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
} = require('expo/config-plugins');

// `Alert.alert` is an AppCompat dialog on Android: a square-cornered box with
// ALL-CAPS Roboto buttons, on AppCompat's own grey at night. This gives it the
// app's surface, corner and typeface. The day/night pair follows the app's theme,
// not the phone's (see hooks/theme/useSystemUITheme.ts).
//
// The fonts are the resources `expo-font` generates from app.json.
const DIALOG = 'AppDialog';
const TITLE = 'AppDialogTitle';
const BUTTON = 'AppDialogButton';

const STYLES = [
  {
    name: DIALOG,
    parent: 'ThemeOverlay.AppCompat.Dialog.Alert',
    items: {
      'android:colorBackground': '@color/dialogBackground',
      'android:textColorPrimary': '@color/dialogText',
      dialogCornerRadius: '20dp',
      buttonBarPositiveButtonStyle: `@style/${BUTTON}`,
      buttonBarNegativeButtonStyle: `@style/${BUTTON}`,
      buttonBarNeutralButtonStyle: `@style/${BUTTON}`,
    },
  },
  {
    name: TITLE,
    parent: 'RtlOverlay.DialogWindowTitle.AppCompat',
    items: {
      'android:textSize': '18sp',
      'android:textColor': '@color/dialogText',
      'android:fontFamily': '@font/inter_semi_bold',
    },
  },
  {
    // AppCompat's dialog layout names this style outright for the message, so it
    // can only be reached by redefining it.
    name: 'TextAppearance.AppCompat.Subhead',
    parent: 'Base.TextAppearance.AppCompat.Subhead',
    items: { 'android:fontFamily': '@font/inter_regular' },
  },
  {
    name: BUTTON,
    parent: 'Widget.AppCompat.Button.ButtonBar.AlertDialog',
    items: {
      'android:textAllCaps': 'false',
      textAllCaps: 'false',
      'android:letterSpacing': '0',
      'android:textSize': '15sp',
      'android:fontFamily': '@font/inter_semi_bold',
    },
  },
];

const withColors =
  (withResource, { background, text }) =>
  config =>
    withResource(config, mod => {
      const { assignColorValue } = AndroidConfig.Colors;
      mod.modResults = assignColorValue(mod.modResults, {
        name: 'dialogBackground',
        value: background,
      });
      mod.modResults = assignColorValue(mod.modResults, { name: 'dialogText', value: text });
      return mod;
    });

module.exports = function withAndroidDialogTheme(config, { day, night }) {
  config = withColors(withAndroidColors, day)(config);
  config = withColors(withAndroidColorsNight, night)(config);
  return withAndroidStyles(config, mod => {
    const assign = (group, name, value) => {
      mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, {
        add: true,
        name,
        value,
        parent: group,
      });
    };
    for (const { name, parent, items } of STYLES) {
      for (const [item, value] of Object.entries(items)) assign({ name, parent }, item, value);
    }
    const appTheme = AndroidConfig.Styles.getAppThemeGroup();
    assign(appTheme, 'alertDialogTheme', `@style/${DIALOG}`);
    // React Native builds the title with the activity's theme, not the dialog's.
    assign(appTheme, 'android:windowTitleStyle', `@style/${TITLE}`);
    return mod;
  });
};
