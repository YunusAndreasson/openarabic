/**
 * Containers must not swallow the controls inside them.
 *
 * On iOS an element marked accessible becomes ONE VoiceOver stop and its
 * children stop being reachable. A Pressable is accessible by default, and so
 * is gorhom's bottom-sheet content wrapper — which made every app sheet and
 * every tutorial a single, unusable element for screen-reader users.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';
import { Text } from 'react-native';

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

import { BrandedBottomSheet } from '@/components/ui/BrandedBottomSheet';

describe('accessibility containers', () => {
  test('a branded bottom sheet does not group its content into one element', async () => {
    const { root } = await render(
      <BrandedBottomSheet isVisible onClose={jest.fn()}>
        <Text>Add to practice</Text>
      </BrandedBottomSheet>,
    );

    expect(
      root?.queryAll(node => node.props.accessible === false && node.props.index === 0, {
        includeSelf: true,
      }),
    ).toHaveLength(1);
  });
});
