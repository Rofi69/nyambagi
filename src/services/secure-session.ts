import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthSession } from '@/types/auth';

const SESSION_STORAGE_KEY = 'nyambagi.auth.session';

function assertSecureStorageSupported() {
  if (Platform.OS === 'web') {
    throw new Error('Secure session storage is only supported on native platforms.');
  }
}

function isAuthSession(value: unknown): value is AuthSession {
  if (typeof value !== 'object' || value === null || !('accessToken' in value)) {
    return false;
  }

  return (
    typeof value.accessToken === 'string' &&
    value.accessToken.length > 0 &&
    (!('refreshToken' in value) ||
      value.refreshToken === undefined ||
      typeof value.refreshToken === 'string')
  );
}

export async function readSecureSession(): Promise<AuthSession | null> {
  assertSecureStorageSupported();

  const storedSession = await SecureStore.getItemAsync(SESSION_STORAGE_KEY);
  if (storedSession === null) {
    return null;
  }

  let parsedSession: unknown;
  try {
    parsedSession = JSON.parse(storedSession);
  } catch {
    throw new Error('The saved authentication session is not valid JSON.');
  }

  if (!isAuthSession(parsedSession)) {
    throw new Error('The saved authentication session has an invalid format.');
  }

  return parsedSession;
}

export async function writeSecureSession(session: AuthSession): Promise<void> {
  assertSecureStorageSupported();

  if (!isAuthSession(session)) {
    throw new TypeError('An authentication session with a non-empty access token is required.');
  }

  await SecureStore.setItemAsync(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export async function removeSecureSession(): Promise<void> {
  assertSecureStorageSupported();
  await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
}
