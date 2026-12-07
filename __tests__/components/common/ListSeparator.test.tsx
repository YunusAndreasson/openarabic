/**
 * ListSeparator Component Tests
 *
 * Tests simple spacing component for lists.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { render } from '@testing-library/react-native';
import type { JsonElement } from 'test-renderer';
import { describe, expect, test } from '@jest/globals';
import React from 'react';

import { ListSeparator } from '@/components/common/ListSeparator';

/** `toJSON()` is typed as element | null; ListSeparator always renders one node. */
const rootNode = (tree: JsonElement | null) => {
  expect(tree).toBeTruthy();
  return tree as JsonElement;
};

describe('ListSeparator', () => {
  test('renders with default height', async () => {
    const { toJSON } = await render(<ListSeparator />);
    const tree = toJSON();

    expect(tree).toBeTruthy();
    expect(tree).toHaveProperty('type', 'View');
  });

  test('renders with custom height', async () => {
    const { toJSON } = await render(<ListSeparator height={24} />);
    const tree = toJSON();

    expect(tree).toBeTruthy();
    expect(rootNode(tree).props.style.height).toBe(24);
  });

  test('renders with zero height', async () => {
    const { toJSON } = await render(<ListSeparator height={0} />);
    const tree = toJSON();

    expect(rootNode(tree).props.style.height).toBe(0);
  });
});
