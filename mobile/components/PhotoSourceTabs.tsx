import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { AddressLookup, type AddressEndpoints } from "./AddressLookup";
import { HouseViewer } from "./HouseViewer";

type Props = {
  onChoosePhoto: () => void;
  onPickedFromAddress: (asset: {
    uri: string;
    mimeType: string;
    fileName: string;
  }) => void;
  // /try passes try-flavored endpoints; dashboard uses defaults.
  addressEndpoints?: AddressEndpoints;
};

// Empty-state replacement: tabs between Upload-photo (existing empty
// HouseViewer) and Find-by-address (AddressLookup). Mirrors web's
// PhotoSourcePanel component.
export function PhotoSourceTabs({
  onChoosePhoto,
  onPickedFromAddress,
  addressEndpoints,
}: Props) {
  const [tab, setTab] = useState<"upload" | "address">("upload");
  return (
    <View className="flex-1">
      <View className="flex-row border-b border-border bg-background">
        {(["upload", "address"] as const).map((t) => {
          const active = t === tab;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              className="flex-1 py-2.5"
            >
              <Text
                className={`text-center text-sm font-medium ${
                  active ? "text-brand" : "text-muted-foreground"
                }`}
              >
                {t === "upload" ? "Upload photo" : "Find by address"}
              </Text>
              <View
                className={`h-0.5 mt-2 mx-6 ${
                  active ? "bg-brand" : "bg-transparent"
                }`}
              />
            </Pressable>
          );
        })}
      </View>
      <View className="flex-1">
        {tab === "upload" ? (
          <HouseViewer
            originalUrl={null}
            outputUrl={null}
            onChoosePhoto={onChoosePhoto}
          />
        ) : (
          <AddressLookup
            onPicked={onPickedFromAddress}
            endpoints={addressEndpoints}
          />
        )}
      </View>
    </View>
  );
}
