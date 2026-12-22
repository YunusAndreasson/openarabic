/**
 * Welcome intro — four-step first-run walkthrough of the loop the app is built
 * on (read a text → save the words you meet → they come back for review), and
 * then the best way to run that loop (say the answer instead of tapping).
 *
 * Deliberately NOT a repeat of the auth screen's Read/Tap/Listen value props:
 * the user has just read those. Spaced repetition is the thing nothing else in
 * the first run explains, so it keeps its slide; speaking follows it because it
 * is about HOW you review, which only makes sense once review does.
 *
 * The final CTA stays "Open your first text" regardless of which slide is
 * last: the intro always ends by sending you off to read.
 *
 * Shown once after first sign-in, gated by TutorialId.WELCOME_INTRO.
 */

import type { IconName } from '@/components/ui';
import { useCallback, useEffect } from 'react';

import { StyleSheet, View } from 'react-native';
import { SettingsCard } from '@/components/account/SettingsCard';
import { LAYOUT } from '@/constants/layout';
import { useAppDispatch, useAppSelectorShallow } from '@/store/hooks';
import { selectVoiceEnabled, setVoiceEnabled } from '@/store/settingsSlice';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { STRINGS } from '@/constants/strings';
import { useTutorialSteps } from '@/hooks/tutorials/useTutorialSteps';
import { analytics } from '@/services/analytics';
import { metaEvents } from '@/services/metaEvents';

import { TutorialCard } from './TutorialCard';
import { TutorialOverlay } from './TutorialOverlay';
import { TutorialStepLayout } from './TutorialStepLayout';

interface WelcomeIntroProps {
  visible: boolean;
  /** Completes the tutorial (marks seen) */
  onDismiss: () => void;
  /** Final CTA — navigate to the starter article */
  onOpenFirstText: () => void;
}

interface IntroStep {
  key: string;
  icon: IconName;
  title: string;
  body: string;
}

const INTRO_STEPS: IntroStep[] = [
  {
    key: 'read',
    icon: 'book-outline',
    title: STRINGS.ONBOARDING_STEP_READ_TITLE,
    body: STRINGS.ONBOARDING_STEP_READ_BODY,
  },
  {
    key: 'save',
    icon: 'bookmark-outline',
    title: STRINGS.ONBOARDING_STEP_SAVE_TITLE,
    body: STRINGS.ONBOARDING_STEP_SAVE_BODY,
  },
  {
    key: 'review',
    icon: 'sparkles-outline',
    title: STRINGS.ONBOARDING_STEP_REVIEW_TITLE,
    body: STRINGS.ONBOARDING_STEP_REVIEW_BODY,
  },
  {
    key: 'speak',
    icon: 'mic-outline',
    title: STRINGS.ONBOARDING_STEP_SPEAK_TITLE,
    body: STRINGS.ONBOARDING_STEP_SPEAK_BODY,
  },
];

const styles = StyleSheet.create({
  voiceChoice: { width: '100%', marginTop: LAYOUT.SPACING.LARGE },
});

function VoiceChoice() {
  const enabled = useAppSelectorShallow(selectVoiceEnabled);
  const dispatch = useAppDispatch();
  return (
    <View style={styles.voiceChoice}>
      <SettingsCard
        icon="mic-outline"
        label={STRINGS.SPEAK_ANSWER}
        subtitle={STRINGS.ONBOARDING_VOICE_DOWNLOAD}
        rightType="toggle"
        toggleValue={enabled}
        onToggleChange={value => {
          dispatch(setVoiceEnabled(value));
          void analytics.track(ANALYTICS_EVENTS.VOICE_PREFERENCE_CHANGED, {
            source: 'welcome',
            enabled: value,
          });
        }}
      />
    </View>
  );
}

export function WelcomeIntro({ visible, onDismiss, onOpenFirstText }: WelcomeIntroProps) {
  const {
    step: currentStep,
    isLast: isLastStep,
    next,
    finish,
  } = useTutorialSteps(INTRO_STEPS.length, visible);
  const step = INTRO_STEPS[currentStep] ?? INTRO_STEPS[0];

  useEffect(() => {
    if (visible) {
      void analytics.track(ANALYTICS_EVENTS.ONBOARDING_INTRO_VIEWED);
    }
  }, [visible]);

  useEffect(() => {
    if (visible && step) {
      void analytics.track(ANALYTICS_EVENTS.ONBOARDING_INTRO_STEP_VIEWED, {
        step_index: currentStep,
        step_name: step.key,
      });
    }
  }, [visible, currentStep, step]);

  // Skip (visible affordance or backdrop tap) still completes the tutorial (one-shot).
  // `method` tells the Skip button from the backdrop, which also takes the
  // Android back gesture and the accessibility escape, and can be hit by accident.
  const handleSkip = useCallback(
    (method: 'button' | 'backdrop') => {
      void analytics.track(ANALYTICS_EVENTS.ONBOARDING_INTRO_SKIPPED, {
        step_index: currentStep,
        method,
      });
      onDismiss();
    },
    [currentStep, onDismiss],
  );

  const handleNext = useCallback(() => {
    if (!isLastStep) {
      next();
      return;
    }
    // Once per showing: a double tap on the final CTA before the parent hides
    // the intro would otherwise push the starter article a second time.
    finish(() => {
      void analytics.track(ANALYTICS_EVENTS.ONBOARDING_INTRO_COMPLETED, { cta: 'open_first_text' });
      metaEvents.logTutorialComplete();
      onDismiss();
      onOpenFirstText();
    });
  }, [isLastStep, next, finish, onDismiss, onOpenFirstText]);

  if (!step) return null;

  return (
    <TutorialOverlay visible={visible} onDismiss={() => handleSkip('backdrop')}>
      <TutorialCard
        dismissText={isLastStep ? STRINGS.ONBOARDING_CTA : STRINGS.ONBOARDING_NEXT}
        onDismiss={handleNext}
        // On the last step the CTA is the way out, so a Skip beside it is noise.
        onSkip={isLastStep ? undefined : () => handleSkip('button')}
      >
        <TutorialStepLayout
          icon={step.icon}
          title={step.title}
          body={step.body}
          stepCount={INTRO_STEPS.length}
          currentStep={currentStep}
        >
          {step.key === 'speak' && <VoiceChoice />}
        </TutorialStepLayout>
      </TutorialCard>
    </TutorialOverlay>
  );
}

WelcomeIntro.displayName = 'WelcomeIntro';
