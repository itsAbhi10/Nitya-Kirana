import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { RegisterWizardScreen } from './RegisterWizardScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn() }),
}));

jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');

jest.mock('../../components/DocumentUploadCard', () => ({
  DocumentUploadCard: () => null,
}));

describe('RegisterWizardScreen', () => {
  it('validates step 1 fields and preserves entered values across Next and Back', async () => {
    await render(<RegisterWizardScreen />);

    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Name must be 2-60 characters')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('e.g. Ramesh Gupta'), 'Ramesh Gupta');
    await fireEvent.changeText(
      screen.getByPlaceholderText('10-digit number (e.g. 9876543211)'),
      '9876543211',
    );
    await fireEvent.changeText(screen.getByPlaceholderText('Enter your password'), 'ShopPass123');
    await fireEvent.changeText(
      screen.getByPlaceholderText('Re-enter your password'),
      'ShopPass123',
    );

    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Step 2 of 4')).toBeTruthy();

    await fireEvent.press(screen.getByText('Back'));
    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    expect(screen.getByDisplayValue('Ramesh Gupta')).toBeTruthy();
  });
});
