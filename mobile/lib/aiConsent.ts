import AsyncStorage from "@react-native-async-storage/async-storage";

// Versioned so we can re-prompt cleanly if our third-party AI disclosure
// materially changes (bump to _v2). Required by App Store guidelines
// 5.1.1(i) and 5.1.2(i): we must obtain the user's permission BEFORE
// sending any data to Google Gemini.
const KEY = "vb_ai_consent_v1";

export async function hasAcceptedAIConsent(): Promise<boolean> {
  const v = await AsyncStorage.getItem(KEY);
  return v != null && v !== "";
}

export async function recordAIConsent(): Promise<void> {
  await AsyncStorage.setItem(KEY, new Date().toISOString());
}
