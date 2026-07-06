import AsyncStorage from "@react-native-async-storage/async-storage";
import type { User } from "@workspace/api-client-react";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * Persisted auth session.
 *
 * Tokens are kept in the OS secure enclave (expo-secure-store) on native and
 * fall back to AsyncStorage on web, where SecureStore is unavailable. The
 * non-sensitive `user` object always lives in AsyncStorage.
 */
export interface Session {
  accessToken: string;
  refreshToken: string;
  user: User;
}

const ACCESS_KEY = "kh_access_token";
const REFRESH_KEY = "kh_refresh_token";
const USER_KEY = "kh_user";

const useSecure = Platform.OS !== "web";

async function secureSet(key: string, value: string): Promise<void> {
  if (useSecure) await SecureStore.setItemAsync(key, value);
  else await AsyncStorage.setItem(key, value);
}

async function secureGet(key: string): Promise<string | null> {
  if (useSecure) return SecureStore.getItemAsync(key);
  return AsyncStorage.getItem(key);
}

async function secureDelete(key: string): Promise<void> {
  if (useSecure) await SecureStore.deleteItemAsync(key);
  else await AsyncStorage.removeItem(key);
}

export async function saveSession(session: Session): Promise<void> {
  await Promise.all([
    secureSet(ACCESS_KEY, session.accessToken),
    secureSet(REFRESH_KEY, session.refreshToken),
    AsyncStorage.setItem(USER_KEY, JSON.stringify(session.user)),
  ]);
}

export async function loadSession(): Promise<Session | null> {
  try {
    const [accessToken, refreshToken, userJson] = await Promise.all([
      secureGet(ACCESS_KEY),
      secureGet(REFRESH_KEY),
      AsyncStorage.getItem(USER_KEY),
    ]);
    if (!accessToken || !refreshToken || !userJson) return null;
    return { accessToken, refreshToken, user: JSON.parse(userJson) as User };
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await Promise.all([
    secureDelete(ACCESS_KEY),
    secureDelete(REFRESH_KEY),
    AsyncStorage.removeItem(USER_KEY),
  ]);
}
