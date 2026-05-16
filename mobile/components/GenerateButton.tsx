import { Pressable, Text } from "react-native";

type Props = {
  disabled: boolean;
  busy: boolean;
  elapsed: number;
  onPress: () => void;
};

// The bar at the bottom of the dashboard. While `busy`, the photo area
// shows the full overlay; the button here just shows a disabled
// "Generating… Ns" state so the user has confirmation the action is in
// flight even when scrolled past the photo.
export function GenerateButton({ disabled, busy, elapsed, onPress }: Props) {
  if (busy) {
    return (
      <Pressable
        disabled
        className="shrink-0 rounded-xl py-4 mx-3 mb-3 bg-brand opacity-90"
      >
        <Text className="text-brand-foreground text-center text-base font-semibold">
          Generating… {elapsed}s
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      className={`shrink-0 rounded-xl py-4 mx-3 mb-3 active:opacity-80 ${
        disabled ? "bg-neutral-300" : "bg-brand"
      }`}
    >
      <Text className="text-brand-foreground text-center text-base font-semibold">
        Generate
      </Text>
    </Pressable>
  );
}
