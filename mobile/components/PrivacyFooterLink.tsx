import * as WebBrowser from "expo-web-browser";
import { Pressable, Text } from "react-native";

// Single source of truth for the privacy policy URL across the app.
// Surfaced in: ProfileMenu, homepage footer, /try footer, login screen,
// the AI consent modal, and the persistent caption under Generate.
export const PRIVACY_URL = "https://www.visualbuild.ca/privacy";

export function openPrivacy() {
  return WebBrowser.openBrowserAsync(PRIVACY_URL);
}

type Props = {
  className?: string;
  label?: string;
};

export function PrivacyFooterLink({
  className,
  label = "Privacy policy",
}: Props) {
  return (
    <Pressable onPress={openPrivacy} hitSlop={8} className={className}>
      <Text className="text-xs text-muted-foreground underline">{label}</Text>
    </Pressable>
  );
}

// Persistent disclosure rendered under the Generate button on every
// generation surface (dashboard, /try). Names Google Gemini and links to
// the full privacy policy. Required by App Store guideline 5.1.2(i).
export function GenerateCaption() {
  return (
    <Pressable
      onPress={openPrivacy}
      hitSlop={8}
      className="px-4 pt-1 pb-2"
    >
      <Text className="text-[11px] text-muted-foreground text-center leading-4">
        Sends your photo to Google Gemini.{" "}
        <Text className="text-brand underline">Learn more</Text>
      </Text>
    </Pressable>
  );
}
