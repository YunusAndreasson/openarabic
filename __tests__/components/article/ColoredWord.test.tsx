/**
 * The three places that show a word's parts paint them from one analysis: the
 * gloss in the tooltip and the card, the parts under it, and the guide in Help.
 */
import { expect, jest, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { ArabicColoringExamples } from '@/components/account/ArabicColoringExamples';
import { WordParts } from '@/components/article/WordParts';
import { ColoredGloss } from '@/components/common/ColoredGloss';
import { Colors } from '@/constants/colors';
import { STRINGS } from '@/constants/strings';
import { analyzeWord } from '@/utils/arabicGrammar/analyzeWord';

jest.mock('@/hooks/theme/useColors', () => ({
  useColors: () =>
    jest.requireActual<typeof import('@/constants/colors')>('@/constants/colors').Colors.light,
}));

const { grammar, secondaryText } = Colors.light;
const inkOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props['style']).color;
const wrapper = () => createHookTestWrapper({ withRedux: true }).wrapper;

test('a gloss is one line of text, with each part in its colour', async () => {
  await render(
    <ColoredGloss analysis={analyzeWord('الْحَقِّ', 'of truth')} colorName="secondaryText" />,
    { wrapper: wrapper() },
  );
  expect(inkOf('the')).toBe(grammar.article);
  expect(inkOf('of [the] truth')).toBe(secondaryText);
});

test('the parts are read out in order, each with its meaning', async () => {
  await render(<WordParts analysis={analyzeWord('وَالْبَيْتِ', 'and the house')} />, {
    wrapper: wrapper(),
  });
  expect(screen.getByLabelText('وَ and, الْـ the, بَيْتِ house')).toBeTruthy();
  expect(inkOf('and')).toBe(grammar.conjunction);
  expect(inkOf('الْـ')).toBe(grammar.article);
});

test('a word with one part has no list of parts', async () => {
  await render(<WordParts analysis={analyzeWord('بَيْتٌ', 'a house')} />, { wrapper: wrapper() });
  expect(screen.queryByTestId('word-parts')).toBeNull();
});

test('the guide names every colour, and each example has its parts', async () => {
  await render(<ArabicColoringExamples />, { wrapper: wrapper() });
  for (const name of Object.values(STRINGS.GRAMMAR_LEGEND)) {
    expect(screen.getByText(name)).toBeTruthy();
  }
  expect(screen.getAllByTestId('word-parts')).toHaveLength(
    screen.getAllByTestId('coloring-example').length,
  );
});
