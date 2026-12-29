// The app's entry point. The system can start this bundle without drawing a screen, to run
// the background task, and expo-router loads the files under app/ only when it draws one. So
// the task is defined here: from app/_layout.tsx it did not exist when the app was closed.
import { Platform, TurboModuleRegistry } from 'react-native';

import './services/backgroundTasks';

// On Android a released app loads a module when it is first used (metro.config.js). The native
// half of this one has to be there before a view of its own is drawn, or the app closes as it opens.
if (Platform.OS === 'android') TurboModuleRegistry.get('RNGestureHandlerModule');

import 'expo-router/entry';
