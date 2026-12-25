import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";

export type StoredAuthSession = {
  accessToken: string;
  userType: "child" | "parent";
};

const AUTH_STORAGE_KEYS = [
  "accessToken",
  "loginTime",
  "userType",
  "childId",
  "parentId",
  "userData",
  "parentData",
];

export async function clearStoredAuth(): Promise<void> {
  await AsyncStorage.multiRemove(AUTH_STORAGE_KEYS);
}

export function getTokenExpiry(token: string): number | null {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return null;

    const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: number };

    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function hasValidStoredSession(): Promise<StoredAuthSession | null> {
  const [accessToken, userType] = await Promise.all([
    AsyncStorage.getItem("accessToken"),
    AsyncStorage.getItem("userType"),
  ]);

  if (!accessToken || (userType !== "child" && userType !== "parent")) {
    await clearStoredAuth();
    return null;
  }

  const expiry = getTokenExpiry(accessToken);
  if (expiry !== null && Date.now() >= expiry) {
    await clearStoredAuth();
    return null;
  }

  return { accessToken, userType };
}

export async function getAuthToken(): Promise<string> {
  const accessToken = await AsyncStorage.getItem("accessToken");
  if (!accessToken) {
    throw new Error("Your session has expired. Please log in again.");
  }

  const expiry = getTokenExpiry(accessToken);
  if (expiry !== null && Date.now() >= expiry) {
    await clearStoredAuth();
    throw new Error("Your session has expired. Please log in again.");
  }

  return accessToken;
}

export async function authenticatedFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const accessToken = await getAuthToken();
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);

  const response = await fetch(url, { ...options, headers });

  if (response.status === 401) {
    await clearStoredAuth();
    router.replace("/(tabs)/auth/login");
    throw new Error("Your session has expired. Please log in again.");
  }

  return response;
}
