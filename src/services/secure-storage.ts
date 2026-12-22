import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const SECURE_STORAGE_KEYS = {
  authSession: 'nyambagi.auth.session',
  recipientNik: 'nyambagi.recipient.nik',
} as const;

export type SecureStorageKey =
  (typeof SECURE_STORAGE_KEYS)[keyof typeof SECURE_STORAGE_KEYS];

function assertNativeSecureStorage() {
  if (Platform.OS === 'web') {
    throw new Error('Secure storage is only supported on native platforms.');
  }
}

async function runSecureStoreOperation<T>(
  operation: string,
  key: SecureStorageKey,
  action: () => Promise<T>
): Promise<T> {
  assertNativeSecureStorage();

  try {
    return await action();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`SecureStore ${operation} failed for "${key}": ${reason}`);
  }
}

export async function getSecureItem(key: SecureStorageKey): Promise<string | null> {
  return runSecureStoreOperation('read', key, () => SecureStore.getItemAsync(key));
}

export async function setSecureItem(key: SecureStorageKey, value: string): Promise<void> {
  await runSecureStoreOperation('write', key, () => SecureStore.setItemAsync(key, value));
}

export async function deleteSecureItem(key: SecureStorageKey): Promise<void> {
  await runSecureStoreOperation('delete', key, () => SecureStore.deleteItemAsync(key));
}
