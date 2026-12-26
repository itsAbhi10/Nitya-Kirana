import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoginForm } from '@/features/auth/components/LoginForm';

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

describe('LoginForm', () => {
  it('shows validation errors when submitted with invalid phone and empty password', async () => {
    await renderWithProviders(<LoginForm />);

    await fireEvent.changeText(screen.getByLabelText('Mobile Number'), '12345');
    await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => {
      expect(
        screen.getByText('Enter a valid 10-digit mobile number starting with 6-9'),
      ).toBeTruthy();
      expect(screen.getByText('Password is required')).toBeTruthy();
    });
  });
});
