import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { apiFetch } from "@/lib/api";
import { dataUrlToTempFile } from "@/lib/files";

type Prediction = {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
};

type Candidate = {
  id: "left" | "front" | "right";
  heading: number;
  dataUrl: string;
};

type StreetViewResponse = {
  formattedAddress: string;
  candidates: Candidate[];
  attribution: string;
};

type PredictionsResponse = { predictions: Prediction[] };

// Cheap pseudo-UUID for the autocomplete session token. Google bills
// autocomplete-with-session differently from autocomplete-without; this
// keeps it on the cheaper plan.
function sessionId() {
  return (
    Math.random().toString(36).slice(2, 14) +
    Date.now().toString(36)
  );
}

export type AddressEndpoints = {
  autocomplete: string; // POST endpoint that accepts { input, sessionToken? }
  streetView: string; // POST endpoint that accepts { placeId } | { address }
};

const DEFAULT_ENDPOINTS: AddressEndpoints = {
  autocomplete: "/api/places-autocomplete",
  streetView: "/api/street-view",
};

type Props = {
  onPicked: (asset: { uri: string; mimeType: string; fileName: string }) => void;
  // /try uses the unauthed try-flavored endpoints. Defaults to the authed
  // dashboard endpoints when not provided.
  endpoints?: AddressEndpoints;
};

export function AddressLookup({ onPicked, endpoints }: Props) {
  const eps = endpoints ?? DEFAULT_ENDPOINTS;
  const [query, setQuery] = useState("");
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [searching, setSearching] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [result, setResult] = useState<StreetViewResponse | null>(null);
  const [picking, setPicking] = useState<Candidate["id"] | null>(null);
  const sessionRef = useRef<string>(sessionId());
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 3) {
      setPredictions([]);
      setSearching(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await apiFetch<PredictionsResponse>(eps.autocomplete, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: q, sessionToken: sessionRef.current }),
        });
        setPredictions(res.predictions ?? []);
      } catch {
        // Don't surface autocomplete errors — too noisy. User can keep typing.
        setPredictions([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, eps.autocomplete]);

  async function selectPrediction(p: Prediction) {
    Keyboard.dismiss();
    setPredictions([]);
    setQuery(p.description);
    setLookingUp(true);
    setResult(null);
    try {
      const res = await apiFetch<StreetViewResponse>(eps.streetView, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId: p.placeId }),
      });
      setResult(res);
      // New session token after the search completes — Google's pricing model.
      sessionRef.current = sessionId();
    } catch (err) {
      const e = err as { error?: string };
      Alert.alert("Lookup failed", e.error ?? "Try a different address.");
    } finally {
      setLookingUp(false);
    }
  }

  async function pickCandidate(c: Candidate) {
    setPicking(c.id);
    try {
      const file = await dataUrlToTempFile(c.dataUrl, `streetview-${c.id}`);
      onPicked({
        uri: file.uri,
        mimeType: file.type,
        fileName: file.name,
      });
    } catch (err) {
      Alert.alert(
        "Couldn't use this view",
        err instanceof Error ? err.message : "Try another angle.",
      );
    } finally {
      setPicking(null);
    }
  }

  return (
    <View className="flex-1 m-3">
      <View className="border border-border rounded-2xl bg-card p-4">
        <Text className="text-sm font-semibold text-foreground mb-1">
          Find by address
        </Text>
        <Text className="text-xs text-muted-foreground mb-3 leading-5">
          No photo? Type the customer&apos;s address and we&apos;ll pull a
          Street View shot.
        </Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Start typing an address…"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          className="border border-border rounded-xl px-3 py-2.5 text-sm text-foreground"
        />

        {searching ? (
          <View className="flex-row items-center gap-2 mt-2 px-1">
            <ActivityIndicator size="small" color="#5558FF" />
            <Text className="text-xs text-muted-foreground">Searching…</Text>
          </View>
        ) : null}

        {predictions.length > 0 ? (
          <View className="mt-2 rounded-xl border border-border overflow-hidden">
            {predictions.map((p) => (
              <Pressable
                key={p.placeId}
                onPress={() => selectPrediction(p)}
                className="px-3 py-2 border-b border-border last:border-b-0 active:bg-muted"
              >
                <Text className="text-sm font-medium text-foreground" numberOfLines={1}>
                  {p.mainText}
                </Text>
                <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                  {p.secondaryText}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {lookingUp ? (
        <View className="items-center mt-6">
          <ActivityIndicator color="#5558FF" />
          <Text className="text-sm text-muted-foreground mt-2">
            Fetching Street View…
          </Text>
        </View>
      ) : null}

      {result ? (
        <ScrollView
          className="mt-4"
          contentContainerClassName="pb-4"
          keyboardShouldPersistTaps="handled"
        >
          <Text className="text-xs font-medium text-muted-foreground mb-2">
            Pick the angle that best shows the house
          </Text>
          <View className="flex-row gap-2">
            {result.candidates.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => pickCandidate(c)}
                disabled={picking !== null}
                className="flex-1 rounded-xl overflow-hidden border border-border bg-muted"
              >
                <View className="aspect-square bg-muted">
                  <Image
                    source={{ uri: c.dataUrl }}
                    contentFit="cover"
                    style={{ flex: 1 }}
                  />
                  {picking === c.id ? (
                    <View className="absolute inset-0 items-center justify-center bg-black/40">
                      <ActivityIndicator color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>
                <View className="py-1.5 items-center">
                  <Text className="text-xs font-medium capitalize text-foreground">
                    {c.id}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
          <Text className="text-[10px] text-muted-foreground mt-2 text-center">
            {result.attribution}
          </Text>
        </ScrollView>
      ) : null}
    </View>
  );
}
