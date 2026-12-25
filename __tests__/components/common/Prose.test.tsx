import { render, screen } from '@testing-library/react-native';

import { Prose } from '@/components/common/Prose';

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);
jest.mock('@/store/hooks', () => ({ useAppSelector: () => 'Amiri-Regular' }));

test('sets the Arabic in the reader font and leaves every letter as it was written', async () => {
  const note = 'دِينَارٍ is a loanword; its plural is دَنَانِير (see دِينٌ آرَ).';
  await render(<Prose>{note}</Prose>);

  // The mark in front keeps a paragraph that opens with Arabic running left to right.
  expect(screen.getByText(`\u200E${note}`)).toBeOnTheScreen();
  for (const arabic of ['دِينَارٍ', 'دَنَانِير', 'دِينٌ آرَ']) {
    expect(screen.getByText(arabic)).toHaveStyle({ fontFamily: 'Amiri-Regular' });
  }
});
