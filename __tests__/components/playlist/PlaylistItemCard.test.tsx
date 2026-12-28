import { describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';

import { PlaylistItemCard } from '@/components/playlist/PlaylistItemCard';
import { STRINGS } from '@/constants/strings';
import { fillTemplate } from '@/utils/fillTemplate';

const row = {
  title: 'Adam and the Rebel',
  secondaryText: 'Ibn al-Jawzī · 4 min',
  imageUrl: 'https://example.com/cover.jpg',
};
const remove = fillTemplate(STRINGS.PLAYLIST_A11Y_REMOVE_ARTICLE, { title: row.title });
const reorder = fillTemplate(STRINGS.PLAYLIST_A11Y_REORDER_ARTICLE, { title: row.title });

describe('PlaylistItemCard', () => {
  test('the whole row opens the text', async () => {
    const onPress = jest.fn();
    const view = await render(<PlaylistItemCard {...row} onPress={onPress} />);

    await fireEvent.press(view.getByText(row.title));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(view.queryByLabelText(remove)).toBeNull();
  });

  test('edit mode offers removing and reordering', async () => {
    const onDelete = jest.fn();
    const view = await render(
      <PlaylistItemCard
        {...row}
        editMode
        onDelete={onDelete}
        dragHandleProps={{ onLongPress: jest.fn(), moveLater: jest.fn(), delayLongPress: 100 }}
      />,
    );

    await fireEvent.press(view.getByLabelText(remove));

    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(view.getByLabelText(reorder)).toBeTruthy();
  });

  test('the text being played is announced as selected', async () => {
    const view = await render(<PlaylistItemCard {...row} isNowPlaying onPress={jest.fn()} />);

    // The Pressable mock is a bare host node, which `getByRole` does not match.
    expect(JSON.stringify(view.toJSON())).toContain('"selected":true');
  });
});
