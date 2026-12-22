import { act, fireEvent, render } from '@testing-library/react-native';

import { ArticleBookmarkButton } from '@/components/explore/ArticleBookmarkButton';
import { ToastType } from '@/types/enums';

import { articleId } from '../../helpers/ids';

const mockToggle = jest.fn<Promise<boolean>, unknown[]>();
const mockShowToast = jest.fn();

jest.mock('@/components/providers', () => ({ useToast: () => ({ showToast: mockShowToast }) }));
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'u' } }) }));
jest.mock('@/hooks/playlist/useReadingList', () => ({ useReadingList: () => ({ data: [] }) }));
jest.mock('@/hooks/articles/useReadingListMutations', () => ({
  useReadingListMutations: () => ({ handleToggleReadingList: mockToggle }),
}));

describe('ArticleBookmarkButton', () => {
  test('stays lit and ignores a second tap while the save is on its way', async () => {
    let finish: (saved: boolean) => void = () => {};
    mockToggle.mockReturnValue(new Promise(resolve => (finish = resolve)));
    const view = await render(<ArticleBookmarkButton articleId={articleId(1)} title="Patience" />);

    await fireEvent.press(view.getByLabelText(/Patience/));
    const saving = view.getByLabelText(/Patience/);
    expect(saving.props.accessibilityState).toMatchObject({ selected: true });
    expect(saving.props.accessibilityState.disabled).not.toBe(true);

    await fireEvent.press(saving);
    expect(mockToggle).toHaveBeenCalledTimes(1);

    await act(async () => finish(true));
    expect(mockShowToast).toHaveBeenCalledWith(expect.any(String), undefined, ToastType.SUCCESS);
  });
});
