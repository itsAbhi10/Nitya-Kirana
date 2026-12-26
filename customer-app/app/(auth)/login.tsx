import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { LoginForm } from '@/features/auth/components/LoginForm';

export default function LoginRoute() {
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  return <LoginForm initialPhone={typeof phone === 'string' ? phone : undefined} />;
}
