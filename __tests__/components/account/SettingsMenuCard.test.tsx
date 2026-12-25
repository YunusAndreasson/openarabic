import { describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { SettingsMenuCard } from '@/components/account/SettingsMenuCard';

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

const OPTIONS = [
  { id: 5, title: 'Five' },
  { id: 10, title: 'Ten' },
];

describe('SettingsMenuCard', () => {
  test('marks the current value and hands back the chosen one as it was given', async () => {
    const onSelect = jest.fn();
    await render(
      <SettingsMenuCard
        icon="book-outline"
        label="New words"
        options={OPTIONS}
        value={5}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByLabelText('Five').props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByLabelText('Ten').props.accessibilityState).toEqual({ checked: false });

    await fireEvent.press(screen.getByRole('menuitem', { name: 'Five' }));
    expect(onSelect).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Ten' }));
    expect(onSelect).toHaveBeenCalledWith(10);
  });

  test('asks the menu for the full width, so the value cannot slide over the icon', async () => {
    await render(
      <SettingsMenuCard
        icon="mic-outline"
        label="Voice answers"
        options={OPTIONS}
        value={5}
        onSelect={jest.fn()}
      />,
    );
    const [trigger] = screen.getByRole('menuitem', { name: 'Five' }).parent?.children ?? [];
    expect(trigger).toHaveStyle({ width: '100%' });
    expect(trigger).toHaveProp('collapsable', false);
  });
});
