import { expect, jest, test } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';
import { GuidedVoiceChoice } from '@/components/review/GuidedVoiceChoice';
import { STRINGS } from '@/constants/strings';
import { setVoiceEnabled } from '@/store/settingsSlice';

let mockDismissed = false;
const mockDispatch = jest.fn();
jest.mock('@/store/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelectorShallow: (select: (state: unknown) => unknown) =>
    select({
      settings: { voiceEnabled: false, voiceOfferDismissed: mockDismissed },
      firstPage: { guided: true },
    }),
}));
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/services/voiceModelStore', () => ({ voiceDownloadMegabytes: () => 720 }));
jest.mock('@/services/analytics', () => ({ analytics: { track: jest.fn() } }));

test('guided learners can set up voice on their first recall, knowing what it costs', async () => {
  mockDismissed = false;
  const view = await render(<GuidedVoiceChoice />);
  expect(view.getByText('720 MB on Wi-Fi')).toBeTruthy();
  expect(mockDispatch).not.toHaveBeenCalled();
  await fireEvent.press(view.getByLabelText(STRINGS.VOICE_SETUP));
  expect(mockDispatch).toHaveBeenCalledWith(setVoiceEnabled(true));
});

test('turning off voice suppresses the setup action', async () => {
  mockDismissed = true;
  const view = await render(<GuidedVoiceChoice />);
  expect(view.queryByText(STRINGS.VOICE_SETUP)).toBeNull();
});
