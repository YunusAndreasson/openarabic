/**
 * An unmatched deep link lands where the app itself would open, never on
 * Expo Router's developer "Unmatched Route" page.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';

jest.mock('@/hooks/onboarding/useReaderSave', () => ({ usePendingReaderSave: () => null }));

jest.mock('@/components/common/ToExplore', () => ({ ToExplore: jest.fn(() => null) }));

jest.mock('@/hooks/auth/useAuth', () => ({
  useAuth: jest.fn(),
}));

import NotFoundScreen from '@/app/+not-found';
import { ToExplore } from '@/components/common/ToExplore';
import { useAuth } from '@/hooks/auth/useAuth';

describe('NotFoundScreen', () => {
  test('sends a signed-in learner to Explore', async () => {
    jest.mocked(useAuth).mockReturnValue({ session: {} } as ReturnType<typeof useAuth>);
    await render(<NotFoundScreen />);
    expect(ToExplore).toHaveBeenCalled();
  });

  test('sends a fresh signed-out visitor to Explore', async () => {
    jest.mocked(useAuth).mockReturnValue({ session: null } as ReturnType<typeof useAuth>);
    await render(<NotFoundScreen />);
    expect(ToExplore).toHaveBeenCalled();
  });
});
