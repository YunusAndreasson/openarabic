import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether VoiceOver or TalkBack is on, for the few places a gesture has no spoken equal. */
export function useScreenReaderEnabled(): boolean {
  const [isEnabled, setIsEnabled] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setIsEnabled);
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setIsEnabled);
    return () => subscription.remove();
  }, []);

  return isEnabled;
}
