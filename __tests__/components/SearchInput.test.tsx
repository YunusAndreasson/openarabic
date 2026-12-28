import { fireEvent, render } from '@testing-library/react-native';
import { describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import { SearchInput } from '@/components/primitives/SearchInput';

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

describe('SearchInput', () => {
  test('offers to clear only while there is something to clear', async () => {
    const onChangeText = jest.fn();
    const { getByLabelText, queryByLabelText, rerender } = await render(
      <SearchInput placeholder="Search" value="" onChangeText={onChangeText} />,
    );
    expect(queryByLabelText('Clear search')).toBeNull();

    await rerender(<SearchInput placeholder="Search" value="kitab" onChangeText={onChangeText} />);
    await fireEvent.press(getByLabelText('Clear search'));

    expect(onChangeText).toHaveBeenCalledWith('');
  });
});
