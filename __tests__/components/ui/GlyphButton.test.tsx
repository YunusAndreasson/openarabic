/**
 * GlyphButton: an icon with no surface, as a button — the close glyph on a
 * card, the eye in a password field. It replaced three hand-rolled copies, one
 * of which (the reader's word-tap hint) gave no press feedback at all.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import { GlyphButton } from '@/components/ui/GlyphButton';

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

describe('GlyphButton', () => {
  test('is a labelled button that runs its action', async () => {
    const onPress = jest.fn();
    await render(<GlyphButton accessibilityLabel="Dismiss" icon="close" onPress={onPress} />);

    const button = screen.getByLabelText('Dismiss');
    expect(button).toHaveProp('accessibilityRole', 'button');

    await fireEvent.press(button);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('announces the state it is given', async () => {
    await render(
      <GlyphButton
        accessibilityLabel="Remove bookmark"
        accessibilityState={{ selected: true }}
        icon="bookmark"
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByLabelText('Remove bookmark')).toHaveProp('accessibilityState', {
      selected: true,
    });
  });

  test('takes a target bigger than the glyph', async () => {
    await render(<GlyphButton accessibilityLabel="Dismiss" icon="close" onPress={jest.fn()} />);

    expect(screen.getByLabelText('Dismiss').props.hitSlop).toBeTruthy();
  });
});
