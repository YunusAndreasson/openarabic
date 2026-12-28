// The app's entry point. The system can start this bundle without drawing a screen, to run
// the background task, and expo-router loads the files under app/ only when it draws one. So
// the task is defined here: from app/_layout.tsx it did not exist when the app was closed.
import './services/backgroundTasks';

import 'expo-router/entry';
