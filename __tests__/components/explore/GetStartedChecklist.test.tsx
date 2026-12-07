/**
 * GetStartedChecklist — per-step routing and the derived progress label.
 *
 * Every row used to push the same starter article, so "Practice your first word"
 * would have dropped the user back into a text. The denominator used to be
 * hardcoded to 3 while the item list was computed.
 */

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

import { GetStartedChecklist } from '@/components/explore/GetStartedChecklist';

const ARTICLES = [{ id: 7, title: 'A Starter Text' }] as unknown as Article[];

type ChecklistProp = React.ComponentProps<typeof GetStartedChecklist>['checklist'];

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

describe('GetStartedChecklist', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockNavigate.mockReset();
  });

  it('derives the progress denominator from the item list', async () => {
    const { getByText } = await render(
      <GetStartedChecklist articlesData={ARTICLES} checklist={buildChecklist({ doneCount: 1 })} />,
    );

    expect(getByText('1 of 4')).toBeTruthy();
  });

  it('sends the practice row to the Practice tab, not into an article', async () => {
    const { getByText } = await render(
      <GetStartedChecklist articlesData={ARTICLES} checklist={buildChecklist()} />,
    );

    await fireEvent.press(getByText('Practice your first word'));

    expect(mockNavigate).toHaveBeenCalledWith(ROUTE_PATHS.PRACTICE_TAB);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('sends the reading rows into the starter article', async () => {
    const { getByText } = await render(
      <GetStartedChecklist articlesData={ARTICLES} checklist={buildChecklist()} />,
    );

    await fireEvent.press(getByText('Read your first text'));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ id: 7, source: 'checklist' }) }),
    );
  });

  // Eligible is not on screen: the card waits behind the welcome intro, and
  // Onboarding Checklist Shown used to fire while it did.
  it('reports itself shown only once it is actually on screen', async () => {
    const trackShown = jest.fn();
    const checklist = buildChecklist({ doneCount: 2, trackShown });
    const { rerender } = await render(
      <GetStartedChecklist articlesData={ARTICLES} checklist={checklist} isSuppressedByIntro />,
    );

    expect(trackShown).not.toHaveBeenCalled();

    await rerender(<GetStartedChecklist articlesData={ARTICLES} checklist={checklist} />);

    expect(trackShown).toHaveBeenCalledWith(2);
  });

  it('puts the card away from the close glyph in its header, without opening anything', async () => {
    const dismiss = jest.fn();
    const { getByLabelText } = await render(
      <GetStartedChecklist articlesData={ARTICLES} checklist={buildChecklist({ dismiss })} />,
    );

    await fireEvent.press(getByLabelText(STRINGS.CHECKLIST_DISMISS_A11Y));

    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('renders nothing while the welcome intro is on screen', async () => {
    const { queryByText } = await render(
      <GetStartedChecklist
        articlesData={ARTICLES}
        checklist={buildChecklist()}
        isSuppressedByIntro={true}
      />,
    );

    expect(queryByText('Get started')).toBeNull();
  });

  it('renders nothing once the checklist has been completed', async () => {
    const { queryByText } = await render(
      <GetStartedChecklist
        articlesData={ARTICLES}
        checklist={buildChecklist({ isChecklistVisible: false })}
      />,
    );

    expect(queryByText('Get started')).toBeNull();
  });
});
