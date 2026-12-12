/**
 * The scaffold's scroll view keeps taps while the keyboard is up.
 *
 * With the ScrollView default ("never") the first tap on a button below a
 * focused input only dismissed the keyboard — and a parent ScrollView's
 * setting wins over a nested one's, so the forms inside could not opt out.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

import { ScreenScaffold } from '@/components/common/ScreenScaffold';
import { LAYOUT } from '@/constants/layout';

describe('ScreenScaffold', () => {
  test.each([true, false])('keeps the header gap with padded=%s', async padded => {
    const { root } = await render(
      <ScreenScaffold padded={padded}>
        <Text>Reading</Text>
      </ScreenScaffold>,
    );
    const scroll = root?.queryAll(node => node.type === 'ScrollView', { includeSelf: true })[0];
    const content = StyleSheet.flatten(scroll?.props.contentContainerStyle);
    expect(content?.paddingTop).toBe(LAYOUT.COMMON_STYLES.SCREEN_CONTENT.paddingTop);
    expect(content?.paddingHorizontal).toBe(padded ? LAYOUT.SCREEN_HORIZONTAL_PADDING : undefined);
  });

  test('lets taps through to its content while the keyboard is open', async () => {
    const { root } = await render(
      <ScreenScaffold>
        <Text>Form</Text>
      </ScreenScaffold>,
    );

    const scrollViews =
      root?.queryAll(node => node.type === 'ScrollView', { includeSelf: true }) ?? [];
    expect(scrollViews).toHaveLength(1);
    expect(scrollViews[0]).toHaveProp('keyboardShouldPersistTaps', 'handled');
  });
});
