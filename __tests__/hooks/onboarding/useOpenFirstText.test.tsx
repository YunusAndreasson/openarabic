/**
 * The first visit to Explore opens the easiest text, once, in place of slides.
 */

import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { renderHook } from '@testing-library/react-native';

import { OnboardingStep } from '@/constants/onboarding';
import { TutorialId } from '@/constants/tutorials';
import type { OnboardingChecklistState } from '@/hooks/onboarding/useOnboardingChecklist';
import type { Article } from '@/types/articles.types';

const mockOpenStarter = jest.fn();
const mockCompleteTutorial = jest.fn();
let mockIsFocused = true;
let mockIsNew = true;

jest.mock('expo-router', () => ({ useIsFocused: () => mockIsFocused }));
jest.mock('@/components/providers', () => ({
  useTutorialContext: () => ({
    shouldShowTutorial: () => mockIsNew,
    completeTutorial: mockCompleteTutorial,
  }),
}));
jest.mock('@/hooks/onboarding/useOpenStarterArticle', () => ({
  useOpenStarterArticle: () => mockOpenStarter,
}));
jest.mock('@/services/metaEvents', () => ({ metaEvents: { logTutorialComplete: jest.fn() } }));

import { useOpenFirstText } from '@/hooks/onboarding/useOpenFirstText';
import { metaEvents } from '@/services/metaEvents';

const ARTICLES = [{ id: 7 }] as unknown as Article[];

const checklist = (
  overrides: Partial<OnboardingChecklistState> = {},
  hasRead = false,
): OnboardingChecklistState =>
  ({
    isEligible: true,
    isSettled: true,
    items: [{ step: OnboardingStep.READ_TEXT, label: 'Read', done: hasRead }],
    ...overrides,
  }) as OnboardingChecklistState;

const hideExplore = (): void => {
  mockIsFocused = false;
};
const finishBefore = (): void => {
  mockIsNew = false;
};

describe('useOpenFirstText', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsFocused = true;
    mockIsNew = true;
  });

  test('opens the first text and counts the start once', async () => {
    const { rerender } = await renderHook(() => useOpenFirstText(ARTICLES, checklist()));
    await rerender({});

    expect(mockOpenStarter).toHaveBeenCalledTimes(1);
    expect(mockCompleteTutorial).toHaveBeenCalledWith(TutorialId.WELCOME_INTRO);
    expect(metaEvents.logTutorialComplete).toHaveBeenCalledTimes(1);
  });

  test('opens nothing for someone who already read as a guest', async () => {
    await renderHook(() => useOpenFirstText(ARTICLES, checklist({}, true)));

    expect(mockOpenStarter).not.toHaveBeenCalled();
    expect(mockCompleteTutorial).toHaveBeenCalledWith(TutorialId.WELCOME_INTRO);
  });

  test.each([
    ['another screen is in front', hideExplore, checklist(), ARTICLES],
    ['it has been done before', finishBefore, checklist(), ARTICLES],
    ['the account is established', () => {}, checklist({ isEligible: false }), ARTICLES],
    ['the reading history is loading', () => {}, checklist({ isSettled: false }), ARTICLES],
    ['the texts are loading', () => {}, checklist(), []],
  ] as const)('waits while %s', async (_name, arrange, state, articles) => {
    arrange();
    await renderHook(() => useOpenFirstText([...articles], state));

    expect(mockOpenStarter).not.toHaveBeenCalled();
    expect(mockCompleteTutorial).not.toHaveBeenCalled();
  });
});
