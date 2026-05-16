/** @type {import('tailwindcss').Config} */
//
// Mirrors web/src/app/globals.css. Web uses oklch() tokens; these are the
// sRGB approximations so RN + NativeWind get the same visual brand.
//
//   --brand: oklch(0.58 0.19 252)        ≈ #5558FF
//   --brand-foreground: oklch(0.985 0 0) ≈ #FAFAFA
//   --background: oklch(1 0 0)           = #FFFFFF
//   --foreground: oklch(0.145 0 0)       ≈ #252525
//   --muted: oklch(0.97 0 0)             ≈ #F7F7F7
//   --muted-foreground: oklch(0.556 0 0) ≈ #717171
//   --border: oklch(0.922 0 0)           ≈ #E5E5E5
//
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#5558FF",
          foreground: "#FAFAFA",
        },
        background: "#FFFFFF",
        foreground: "#252525",
        card: "#FFFFFF",
        "card-foreground": "#252525",
        muted: {
          DEFAULT: "#F7F7F7",
          foreground: "#717171",
        },
        border: "#E5E5E5",
      },
      fontFamily: {
        sans: ["Geist", "system-ui", "sans-serif"],
        semibold: ["Geist_600SemiBold", "system-ui", "sans-serif"],
        bold: ["Geist_700Bold", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
