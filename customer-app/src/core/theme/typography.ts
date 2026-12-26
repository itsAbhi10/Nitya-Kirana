import { TextStyle } from 'react-native';

export const typography = {
  h1: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
  } satisfies TextStyle,
  h2: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  } satisfies TextStyle,
  h3: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
  } satisfies TextStyle,
  body: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '400',
  } satisfies TextStyle,
  bodyMedium: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  } satisfies TextStyle,
  caption: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  } satisfies TextStyle,
  small: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  } satisfies TextStyle,
} as const;
