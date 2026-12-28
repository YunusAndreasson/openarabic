import { expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { OptionCard } from '@/components/common/OptionCard';
import { selectionFeedback } from '@/utils/haptics';

jest.mock('@/utils/haptics', () => ({ selectionFeedback: jest.fn() }));

test.each([
  [false, 1],
  [true, 0],
])('ticks when the choice changes (already chosen: %s)', async (selected, ticks) => {
  const onPress = jest.fn();
  await render(
    <OptionCard accessibilityLabel="Naskh" selected={selected} onPress={onPress}>
      <Text>Naskh</Text>
    </OptionCard>,
  );

  await fireEvent.press(screen.getByLabelText('Naskh'));

  expect(onPress).toHaveBeenCalledTimes(1);
  expect(selectionFeedback).toHaveBeenCalledTimes(ticks);
});
