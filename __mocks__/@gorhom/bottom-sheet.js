import React from 'react';
import { ScrollView, View } from 'react-native';

// The imperative API both sheets expose through their ref. The ref goes here
// and not on to the View: the test renderer hands a host ref a real instance,
// which has none of these methods.
const useSheetMethods = ref =>
  React.useImperativeHandle(ref, () => ({
    present: jest.fn(),
    dismiss: jest.fn(),
    snapToIndex: jest.fn(),
    snapToPosition: jest.fn(),
    expand: jest.fn(),
    collapse: jest.fn(),
    close: jest.fn(),
    forceClose: jest.fn(),
  }));

// Mock BottomSheet component
const BottomSheet = React.forwardRef((props, ref) => {
  useSheetMethods(ref);
  return React.createElement(View, props);
});

// Mock BottomSheetModal component (same as BottomSheet for testing)
const BottomSheetModal = React.forwardRef((props, ref) => {
  useSheetMethods(ref);
  return React.createElement(View, props);
});

// Mock BottomSheetView component
const BottomSheetView = props => {
  return React.createElement(View, props);
};

// Mock BottomSheetScrollView component.
// Rendered as a ScrollView, not a View: the real one scrolls, and a View mock
// would let a test pass while the shipped sheet clipped its own action buttons.
const BottomSheetScrollView = props => {
  const { contentContainerStyle, children, ...rest } = props;
  return React.createElement(ScrollView, { ...rest, contentContainerStyle }, children);
};

// Mock BottomSheetBackdrop component
const BottomSheetBackdrop = props => {
  return React.createElement(View, props);
};

// Mock useBottomSheetDynamicSnapPoints hook
const useBottomSheetDynamicSnapPoints = () => ({
  animatedHandleHeight: { value: 0 },
  animatedSnapPoints: { value: [] },
  animatedContentHeight: { value: 0 },
  handleContentLayout: () => {},
});

// Mock constants
const SNAP_POINT_TYPE = {
  DYNAMIC: 'dynamic',
  FIXED: 'fixed',
};

module.exports = {
  __esModule: true,
  default: BottomSheet,
  BottomSheet,
  BottomSheetModal,
  BottomSheetView,
  BottomSheetScrollView,
  BottomSheetBackdrop,
  useBottomSheetDynamicSnapPoints,
  useBottomSheetTimingConfigs: configs => configs,
  useBottomSheetSpringConfigs: configs => configs,
  SNAP_POINT_TYPE,
};
