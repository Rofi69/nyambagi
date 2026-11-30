import {
  getSecureItem,
  SECURE_STORAGE_KEYS,
  setSecureItem,
  deleteSecureItem,
} from '@/services/secure-storage';
import type { AuthSession } from '@/types/auth';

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
  const storedSession = await getSecureItem(SECURE_STORAGE_KEYS.authSession);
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
  if (!isAuthSession(session)) {
    throw new TypeError('An authentication session with a non-empty access token is required.');
  }

  await setSecureItem(SECURE_STORAGE_KEYS.authSession, JSON.stringify(session));
}

export async function removeSecureSession(): Promise<void> {
  await deleteSecureItem(SECURE_STORAGE_KEYS.authSession);
}
