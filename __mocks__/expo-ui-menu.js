// Mock for @expo/ui/community/menu
//
// The real menu is drawn by SwiftUI and Compose, out of reach of a component
// test. This stand-in lays the actions out under their trigger, always open, so
// a test can read which one is marked and press one.
const React = require('react');
const { Pressable, Text, View } = require('react-native');

const MenuView = ({ actions, children, onPressAction }) =>
  React.createElement(
    View,
    null,
    children,
    actions.map(({ id, title, state }) =>
      React.createElement(
        Pressable,
        {
          key: id,
          accessible: true,
          accessibilityLabel: title,
          accessibilityRole: 'menuitem',
          accessibilityState: { checked: state === 'on' },
          onPress: () => onPressAction({ nativeEvent: { event: id } }),
        },
        React.createElement(Text, null, title),
      ),
    ),
  );

module.exports = { __esModule: true, MenuView, default: MenuView };
