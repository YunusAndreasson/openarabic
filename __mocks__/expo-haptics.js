// Mock haptic feedback.
//
// mockStable (jest.setup.js) keeps these promise-returning in every test, past
// `resetMocks`. Keep the shape in sync with the real expo-haptics module (every
// *Async export returns Promise<void>) so production code can chain .catch() on
// them.
const mockImpactAsync = mockStable(() => Promise.resolve());
const mockSelectionAsync = mockStable(() => Promise.resolve());
const mockNotificationAsync = mockStable(() => Promise.resolve());
const mockPerformAndroidHapticsAsync = mockStable(() => Promise.resolve());

module.exports = {
  __esModule: true,
  impactAsync: mockImpactAsync,
  selectionAsync: mockSelectionAsync,
  notificationAsync: mockNotificationAsync,
  performAndroidHapticsAsync: mockPerformAndroidHapticsAsync,
  // Keep these enums complete: a missing member resolves to `undefined` and
  // never throws, so any assertion on the argument passes vacuously.
  ImpactFeedbackStyle: {
    Light: 'Light',
    Medium: 'Medium',
    Heavy: 'Heavy',
    Rigid: 'Rigid',
    Soft: 'Soft',
  },
  NotificationFeedbackType: {
    Success: 'Success',
    Warning: 'Warning',
    Error: 'Error',
  },
  AndroidHaptics: {
    Confirm: 'Confirm',
    Reject: 'Reject',
    Gesture_Start: 'Gesture_Start',
    Gesture_End: 'Gesture_End',
    Toggle_On: 'Toggle_On',
    Toggle_Off: 'Toggle_Off',
    Clock_Tick: 'Clock_Tick',
    Context_Click: 'Context_Click',
    Drag_Start: 'Drag_Start',
    Keyboard_Tap: 'Keyboard_Tap',
    Keyboard_Press: 'Keyboard_Press',
    Keyboard_Release: 'Keyboard_Release',
    Long_Press: 'Long_Press',
    Virtual_Key: 'Virtual_Key',
    Virtual_Key_Release: 'Virtual_Key_Release',
    No_Haptics: 'No_Haptics',
    Segment_Tick: 'Segment_Tick',
    Segment_Frequent_Tick: 'Segment_Frequent_Tick',
    Text_Handle_Move: 'Text_Handle_Move',
  },
  // Expose mocks for test verification
  __mocks: {
    impactAsync: mockImpactAsync,
    selectionAsync: mockSelectionAsync,
    notificationAsync: mockNotificationAsync,
    performAndroidHapticsAsync: mockPerformAndroidHapticsAsync,
  },
};
