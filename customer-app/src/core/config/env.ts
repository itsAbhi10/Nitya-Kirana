const rawApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://10.0.2.2:3000';

export const env = {
  apiBaseUrl: `${rawApiUrl.replace(/\/+$/, '')}/api/v1`,
} as const;
