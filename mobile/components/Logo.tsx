import { Image } from "expo-image";

const LOGO_SRC = require("../assets/images/logo.png");

// The web logo asset is 358×279 (aspect ~1.28:1). We use the same image
// across the mobile app at a few fixed sizes — `size="lg"` for the empty
// state and login hero, `size="sm"` for headers.
const SIZES = {
  sm: { width: 64, height: 50 },
  md: { width: 96, height: 75 },
  lg: { width: 144, height: 112 },
} as const;

type Props = {
  size?: keyof typeof SIZES;
};

export function Logo({ size = "md" }: Props) {
  const { width, height } = SIZES[size];
  return (
    <Image
      source={LOGO_SRC}
      contentFit="contain"
      style={{ width, height }}
      transition={120}
    />
  );
}
