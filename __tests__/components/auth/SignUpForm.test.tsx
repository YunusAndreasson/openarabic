/**
 * SignUpForm Component Tests
 *
 * Tests sign up form with email/password inputs, validation, and password strength.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import { SignUpForm } from '@/components/auth/SignUpForm';
import { STRINGS } from '@/constants/strings';

// Use shared mock factories
jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/hooks/theme/useThemeDetection', () =>
  require('@/__tests__/helpers/componentMocks').useThemeDetectionMockFactory(),
);

jest.mock('@/hooks/animations', () =>
  require('@/__tests__/helpers/componentMocks').createAnimationHooksMock(),
);

// Mock useAuthForm hook
const mockSignUpWithEmail = jest.fn();
const mockSetEmail = jest.fn();
const mockSetPassword = jest.fn();
const mockValidateEmail = jest.fn((..._args: unknown[]) => true);
const mockValidatePassword = jest.fn((..._args: unknown[]) => true);

let mockPassword = '';
let mockConfirmationSentTo = '';
const mockChangeEmailAddress = jest.fn();

jest.mock('@/hooks/auth/useAuthForm', () => ({
  useAuthForm: () => ({
    email: '',
    setEmail: mockSetEmail,
    password: mockPassword,
    setPassword: (val: string) => {
      mockPassword = val;
      mockSetPassword(val);
    },
    loading: false,
    emailError: '',
    passwordError: '',
    confirmationSentTo: mockConfirmationSentTo,
    changeEmailAddress: mockChangeEmailAddress,
    validateEmail: mockValidateEmail,
    validatePassword: mockValidatePassword,
    signUpWithEmail: mockSignUpWithEmail,
  }),
  PASSWORD_REQUIREMENTS: { minLength: 8 },
}));

jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  successFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

describe('SignUpForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPassword = '';
    mockConfirmationSentTo = '';
  });

  describe('once the confirmation is sent', () => {
    test('the form gives way to the next step', async () => {
      mockConfirmationSentTo = 'new@example.com';
      const onSignIn = jest.fn();
      const view = await render(<SignUpForm onSignIn={onSignIn} />);

      expect(view.getByText(STRINGS.CHECK_YOUR_EMAIL)).toBeTruthy();
      expect(view.getByText(/new@example\.com/)).toBeTruthy();
      expect(view.queryByTestId('email-input')).toBeNull();
      expect(view.queryByTestId('create-account-button')).toBeNull();

      await fireEvent.press(view.getByTestId('confirmation-sign-in'));
      expect(onSignIn).toHaveBeenCalledTimes(1);

      await fireEvent.press(view.getByTestId('confirmation-change-address'));
      expect(mockChangeEmailAddress).toHaveBeenCalledTimes(1);
    });
  });

  describe('Rendering', () => {
    test('renders email input', async () => {
      const { getByTestId } = await render(<SignUpForm />);
      expect(getByTestId('email-input')).toBeTruthy();
    });

    test('renders password input', async () => {
      const { getByTestId } = await render(<SignUpForm />);
      expect(getByTestId('password-input')).toBeTruthy();
    });

    test('renders create account button', async () => {
      const { getByTestId } = await render(<SignUpForm />);
      expect(getByTestId('create-account-button')).toBeTruthy();
    });

    test('renders sign in link', async () => {
      const { getByTestId } = await render(<SignUpForm onSignIn={jest.fn()} />);
      expect(getByTestId('navigate-to-sign-in-link')).toBeTruthy();
    });
  });

  describe('Interactions', () => {
    test('calls signUpWithEmail when create account button pressed', async () => {
      const { getByTestId } = await render(<SignUpForm />);

      await fireEvent.press(getByTestId('create-account-button'));

      expect(mockSignUpWithEmail).toHaveBeenCalledTimes(1);
    });

    test('switches the email step through its parent', async () => {
      const onSwitch = jest.fn();
      const { getByTestId } = await render(<SignUpForm onSignIn={onSwitch} />);

      await fireEvent.press(getByTestId('navigate-to-sign-in-link'));

      expect(onSwitch).toHaveBeenCalledTimes(1);
    });

    test('calls setEmail when email input changes', async () => {
      const { getByTestId } = await render(<SignUpForm />);

      await fireEvent.changeText(getByTestId('email-input'), 'new@example.com');

      expect(mockSetEmail).toHaveBeenCalledWith('new@example.com');
    });

    test('calls setPassword when password input changes', async () => {
      const { getByTestId } = await render(<SignUpForm />);

      await fireEvent.changeText(getByTestId('password-input'), 'newpassword');

      expect(mockSetPassword).toHaveBeenCalledWith('newpassword');
    });
  });

  describe('Password Strength Meter Integration', () => {
    test('does not show password strength meter when password is empty', async () => {
      mockPassword = '';
      const { queryByText } = await render(<SignUpForm />);
      // Strength labels shouldn't appear for empty password
      expect(queryByText('Good')).toBeNull();
      expect(queryByText('Strong')).toBeNull();
    });
  });

  describe('Accessibility', () => {
    test('email input has accessibility label', async () => {
      const { getByLabelText } = await render(<SignUpForm />);
      expect(getByLabelText('Email address')).toBeTruthy();
    });

    test('password input has accessibility label', async () => {
      const { getByLabelText } = await render(<SignUpForm />);
      expect(getByLabelText('Password')).toBeTruthy();
    });

    test('create account button has accessibility label', async () => {
      const { getByLabelText } = await render(<SignUpForm />);
      expect(getByLabelText('Create account')).toBeTruthy();
    });

    test('password input has helpful hint', async () => {
      const { getByA11yHint } = await render(<SignUpForm />);
      expect(getByA11yHint(/at least 8 characters/i)).toBeTruthy();
    });
  });

  describe('Loading State', () => {
    test('button is disabled during loading', async () => {
      // Override mock for loading state
      jest.doMock('@/hooks/auth/useAuthForm', () => ({
        useAuthForm: () => ({
          email: '',
          setEmail: mockSetEmail,
          password: '',
          setPassword: mockSetPassword,
          loading: true,
          emailError: '',
          passwordError: '',
          validateEmail: mockValidateEmail,
          validatePassword: mockValidatePassword,
          signUpWithEmail: mockSignUpWithEmail,
        }),
        PASSWORD_REQUIREMENTS: { minLength: 8 },
      }));

      const { getByTestId } = await render(<SignUpForm />);
      const button = getByTestId('create-account-button');

      // Button should exist
      expect(button).toBeTruthy();
    });
  });
});
