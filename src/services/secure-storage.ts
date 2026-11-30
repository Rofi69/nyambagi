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

export async function getSecureItem(key: SecureStorageKey): Promise<string | null> {
  assertNativeSecureStorage();
  return SecureStore.getItemAsync(key);
}

export async function setSecureItem(key: SecureStorageKey, value: string): Promise<void> {
  assertNativeSecureStorage();
  await SecureStore.setItemAsync(key, value);
}

export async function deleteSecureItem(key: SecureStorageKey): Promise<void> {
  assertNativeSecureStorage();
  await SecureStore.deleteItemAsync(key);
}
