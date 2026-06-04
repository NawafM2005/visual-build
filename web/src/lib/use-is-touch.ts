"use client";

import { useEffect, useState } from "react";

// Returns true when the device has a touch screen (mobile/tablet). Used to
// gate touch-only UX like pinch-and-zoom so desktop click-to-enlarge stays
// untouched.
export function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsTouch(
      "ontouchstart" in window ||
        (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0),
    );
  }, []);
  return isTouch;
}
