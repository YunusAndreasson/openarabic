import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { router } from 'expo-router';

import { ROUTE_PATHS } from '@/constants/routes';
import { dismissOrReplace, dismissSheetThenNavigate } from '@/utils/sheetNavigation';

jest.mock('expo-router', () => ({
  router: {
    dismissTo: jest.fn(),
    replace: jest.fn(),
    dismiss: jest.fn(),
    canDismiss: jest.fn(),
  },
}));

const mockRouter = jest.mocked(router);

describe('sheetNavigation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.canDismiss.mockReturnValue(true);
  });

  test('dismisses directly into Practice with Back available on first visit', () => {
    const destination = {
      pathname: ROUTE_PATHS.PRACTICE_DICTIONARY,
      params: { scope: 'struggling' },
    };
    dismissSheetThenNavigate(destination);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith(destination, { withAnchor: true });
    expect(mockRouter.dismissTo).toHaveBeenCalledTimes(1);
    expect(mockRouter.dismiss).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  describe('dismissOrReplace', () => {
    test('dismisses when there is a screen to go back to', () => {
      dismissOrReplace('/(tabs)/practice');

      expect(mockRouter.dismiss).toHaveBeenCalledTimes(1);
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    test('replaces itself with the fallback when it is the only screen', () => {
      // Opened cold from a notification or a link: `dismiss()` does nothing,
      // and a push would leave this screen in history under the fallback.
      mockRouter.canDismiss.mockReturnValue(false);

      dismissOrReplace('/(tabs)/practice');

      expect(mockRouter.dismiss).not.toHaveBeenCalled();
      expect(mockRouter.replace).toHaveBeenCalledWith('/(tabs)/practice');
    });
  });
});
