import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RegisterForm } from '@/features/auth/components/RegisterForm';

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  router: {
    replace: jest.fn(),
  },
}));

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
    },
  });

  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );
}

describe('RegisterForm', () => {
  it('shows validation errors for short name, invalid phone, and mismatched passwords', async () => {
    await renderWithProviders(<RegisterForm />);

    await fireEvent.changeText(screen.getByLabelText('Full Name'), 'A');
    await fireEvent.changeText(screen.getByLabelText('Mobile Number'), '5123456789');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'Password1');
    await fireEvent.changeText(screen.getByLabelText('Confirm Password'), 'Password2');
    await fireEvent.press(screen.getByRole('button', { name: 'Register' }));

    await waitFor(() => {
      expect(screen.getByText('Full name must be at least 2 characters')).toBeTruthy();
      expect(
        screen.getByText('Enter a valid 10-digit mobile number starting with 6-9'),
      ).toBeTruthy();
      expect(screen.getByText('Passwords do not match')).toBeTruthy();
    });
  });
});
