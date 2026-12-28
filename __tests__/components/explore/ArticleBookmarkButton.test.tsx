import { fireEvent, render } from '@testing-library/react-native';

import { ArticleBookmarkButton } from '@/components/explore/ArticleBookmarkButton';

import { articleId } from '../../helpers/ids';

const mockToggle = jest.fn<Promise<boolean>, unknown[]>();

jest.mock('@/components/providers', () => ({ useToast: () => ({ showToast: jest.fn() }) }));
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'u' } }) }));
jest.mock('@/hooks/playlist/useReadingList', () => ({ useReadingList: () => ({ data: [] }) }));
jest.mock('@/hooks/articles/useReadingListMutations', () => ({
  useReadingListMutations: () => ({ handleToggleReadingList: mockToggle }),
}));

describe('ArticleBookmarkButton', () => {
  test('stays lit and enabled while the save is on its way', async () => {
    mockToggle.mockReturnValue(new Promise(() => {}));
    const view = await render(<ArticleBookmarkButton articleId={articleId(1)} title="Patience" />);

    await fireEvent.press(view.getByLabelText(/Patience/));

    const saving = view.getByLabelText(/Patience/);
    expect(saving.props.accessibilityState).toMatchObject({ selected: true });
    expect(saving.props.accessibilityState.disabled).not.toBe(true);
  });
});
