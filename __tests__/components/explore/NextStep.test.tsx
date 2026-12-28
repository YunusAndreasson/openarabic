/** NextStep: one thing a new learner has not tried, and where tapping it goes. */

import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';

import { OnboardingStep } from '@/constants/onboarding';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import type { Article } from '@/types/articles.types';

const mockPush = jest.fn();
const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
}));

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/hooks/articles/useReadingProgress', () => ({
  useBulkReadingProgress: () => ({ data: new Map() }),
}));

jest.mock('@/services/analytics', () => ({
  analytics: { track: jest.fn() },
}));

jest.mock('@/utils/haptics', () => ({
  selectionFeedback: jest.fn(),
}));

jest.mock('@/utils/articleUtils', () => ({
  pickStarterArticle: () => ({ id: 7, title: 'A Starter Text' }),
}));

import { NextStep } from '@/components/explore/NextStep';

const ARTICLES = [{ id: 7, title: 'A Starter Text' }] as unknown as Article[];

type ChecklistProp = React.ComponentProps<typeof NextStep>['checklist'];

const buildChecklist = (overrides: Partial<ChecklistProp> = {}): ChecklistProp =>
  ({
    isEligible: true,
    isChecklistVisible: true,
    doneCount: 0,
    allDone: false,
    finalizeCompletion: jest.fn(),
    dismiss: jest.fn(),
    trackShown: jest.fn(),
    items: [
      { step: OnboardingStep.READ_TEXT, label: 'Read your first text', done: false },
      { step: OnboardingStep.SAVE_WORD, label: 'Save a word to practice', done: false },
      { step: OnboardingStep.LISTEN_AUDIO, label: 'Listen to bilingual audio', done: false },
      { step: OnboardingStep.PRACTICE_WORD, label: 'Practice your first word', done: false },
    ],
    ...overrides,
  }) as ChecklistProp;

describe('NextStep', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockNavigate.mockReset();
  });

  const doneBefore = (step: OnboardingStep) => {
    const { items } = buildChecklist();
    const index = items.findIndex(item => item.step === step);
    return items.map((item, at) => ({ ...item, done: at < index }));
  };

  it('shows the first thing not done yet, and nothing else', async () => {
    const { getByText, queryByText } = await render(
      <NextStep
        articlesData={ARTICLES}
        checklist={buildChecklist({ doneCount: 1, items: doneBefore(OnboardingStep.SAVE_WORD) })}
      />,
    );

    expect(getByText('Save a word to practice')).toBeTruthy();
    expect(queryByText('Read your first text')).toBeNull();
    expect(queryByText('Listen to bilingual audio')).toBeNull();
  });

  it('sends practice to the Practice tab, not into a text', async () => {
    const { getByText } = await render(
      <NextStep
        articlesData={ARTICLES}
        checklist={buildChecklist({ items: doneBefore(OnboardingStep.PRACTICE_WORD) })}
      />,
    );

    await fireEvent.press(getByText('Practice your first word'));

    expect(mockNavigate).toHaveBeenCalledWith(ROUTE_PATHS.PRACTICE_TAB);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('sends the reading step into the starter text', async () => {
    const { getByText } = await render(
      <NextStep articlesData={ARTICLES} checklist={buildChecklist()} />,
    );

    await fireEvent.press(getByText('Read your first text'));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ id: 7, source: 'checklist' }) }),
    );
  });

  it('stays up with the last step ticked once all are done, and does not open anything', async () => {
    const items = buildChecklist().items.map(item => ({ ...item, done: true }));
    const { getByText, queryByLabelText } = await render(
      <NextStep articlesData={ARTICLES} checklist={buildChecklist({ items, allDone: true })} />,
    );

    await fireEvent.press(getByText('Practice your first word'));
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(queryByLabelText(STRINGS.CHECKLIST_DISMISS_A11Y)).toBeNull();
  });

  it('reports itself shown once it is on screen', async () => {
    const trackShown = jest.fn();
    const hidden = buildChecklist({ doneCount: 2, trackShown, isChecklistVisible: false });
    const { rerender } = await render(<NextStep articlesData={ARTICLES} checklist={hidden} />);

    expect(trackShown).not.toHaveBeenCalled();

    await rerender(
      <NextStep articlesData={ARTICLES} checklist={{ ...hidden, isChecklistVisible: true }} />,
    );

    expect(trackShown).toHaveBeenCalledWith(2);
  });

  it('is put away with its close glyph, without opening anything', async () => {
    const dismiss = jest.fn();
    const { getByLabelText } = await render(
      <NextStep articlesData={ARTICLES} checklist={buildChecklist({ dismiss })} />,
    );

    await fireEvent.press(getByLabelText(STRINGS.CHECKLIST_DISMISS_A11Y));

    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('renders nothing once the checklist has been completed', async () => {
    const { queryByText } = await render(
      <NextStep
        articlesData={ARTICLES}
        checklist={buildChecklist({ isChecklistVisible: false })}
      />,
    );

    expect(queryByText('Read your first text')).toBeNull();
  });
});
