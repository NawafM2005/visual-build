import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { apiFetch } from "@/lib/api";

// Mirror of the web EstimateModal — fetches an itemized materials + labor cost
// range for a built-in-category generation and renders the breakdown. The
// server caches the result per (generation, country), so re-opening is instant.

type Country = "US" | "CA";

type EstimateLineItem = {
  label: string;
  qty: number;
  unit: string;
  unitPrice: number;
  subtotal: number;
};

type Estimate = {
  currency: "USD" | "CAD";
  areaSqFt: number;
  materials: EstimateLineItem[];
  laborLow: number;
  laborHigh: number;
  totalLow: number;
  totalHigh: number;
  notes?: string;
};

type EstimateResponse = {
  estimate: Estimate;
  confidence: "normal" | "low";
  cached: boolean;
};

type Phase = "intro" | "running" | "result" | "error";

type Props = {
  visible: boolean;
  generationId: string;
  onClose: () => void;
};

function money(n: number): string {
  return `$${Math.round(n).toLocaleString()}`;
}

export function EstimateModal({ visible, generationId, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // Cap the sheet just below the top safe area so it never runs off-screen, but
  // otherwise let the body size itself to its content.
  const maxSheetHeight = windowHeight - insets.top - 16;
  const [country, setCountry] = useState<Country>("US");
  const [phase, setPhase] = useState<Phase>("intro");
  const [response, setResponse] = useState<EstimateResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // While the estimate is computing, block every dismissal path (backdrop tap,
  // Android back, Cancel) so the user can't accidentally leave mid-calculation.
  const locked = phase === "running";
  const requestClose = () => {
    if (!locked) onClose();
  };

  // Reset to the intro phase whenever the sheet is (re)opened or the underlying
  // generation changes, so a stale result never flashes for a new generation.
  useEffect(() => {
    if (!visible) return;
    setPhase("intro");
    setResponse(null);
    setErrorMsg(null);
    setCountry("US");
  }, [visible, generationId]);

  async function fetchEstimate(forCountry: Country) {
    setPhase("running");
    setErrorMsg(null);
    try {
      const data = await apiFetch<EstimateResponse>("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generationId, country: forCountry }),
      });
      setResponse(data);
      setPhase("result");
    } catch (err) {
      const e = err as { error?: string };
      setErrorMsg(e?.error ?? "Failed to compute estimate.");
      setPhase("error");
    }
  }

  const estimate = response?.estimate;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={requestClose}
    >
      <Pressable className="flex-1 bg-black/60" onPress={requestClose}>
        <View className="mt-auto">
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="bg-card rounded-t-2xl px-4 pt-4"
            style={{ maxHeight: maxSheetHeight, paddingBottom: insets.bottom + 16 }}
          >
            <View className="self-center w-10 h-1 rounded-full bg-border mb-4" />
            <Text className="text-base font-semibold text-foreground mb-1">
              {phase === "result" ? "Quote estimate" : "Get an estimate"}
            </Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flexShrink: 1 }}
            >
              {phase === "intro" ? (
                <>
                  <Text className="text-sm text-muted-foreground mt-1 leading-5">
                    We&apos;ll analyze the generated photo to estimate the
                    affected area, then apply typical 2026 materials + labor
                    ranges to produce a low–high quote for this material.
                  </Text>
                  <Text className="text-xs font-medium text-foreground mt-4 mb-2">
                    Region
                  </Text>
                  <View className="flex-row gap-2">
                    {(["US", "CA"] as const).map((c) => {
                      const active = c === country;
                      return (
                        <Pressable
                          key={c}
                          onPress={() => setCountry(c)}
                          className={`flex-1 py-2.5 rounded-xl border ${
                            active
                              ? "border-brand bg-brand/10"
                              : "border-border bg-card"
                          }`}
                        >
                          <Text
                            className={`text-center text-sm font-medium ${
                              active ? "text-brand" : "text-foreground"
                            }`}
                          >
                            {c === "US" ? "United States (USD)" : "Canada (CAD)"}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Pressable
                    onPress={() => fetchEstimate(country)}
                    className="mt-4 py-3 rounded-xl bg-brand active:opacity-90"
                  >
                    <Text className="text-center text-base font-semibold text-brand-foreground">
                      Estimate
                    </Text>
                  </Pressable>
                  <Text className="text-[11px] text-muted-foreground mt-3 leading-4">
                    Rough estimate based on photo analysis. Use a site visit for
                    a binding quote.
                  </Text>
                </>
              ) : null}

              {phase === "running" ? (
                <View className="items-center justify-center py-12 gap-3">
                  <ActivityIndicator color="#5558FF" />
                  <Text className="text-sm font-semibold text-foreground">
                    Calculating…
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    Analyzing photo and applying {country} pricing.
                  </Text>
                </View>
              ) : null}

              {phase === "error" ? (
                <>
                  <Text className="text-sm text-destructive mt-3">
                    {errorMsg ?? "Something went wrong."}
                  </Text>
                  <Pressable
                    onPress={() => setPhase("intro")}
                    className="mt-4 py-3 rounded-xl border border-border active:opacity-70"
                  >
                    <Text className="text-center text-base font-medium text-foreground">
                      Try again
                    </Text>
                  </Pressable>
                </>
              ) : null}

              {phase === "result" && estimate ? (
                <>
                  <View className="flex-row flex-wrap gap-2 mt-2 mb-3">
                    <View className="rounded-full border border-border bg-muted/40 px-2 py-0.5">
                      <Text className="text-[11px] font-medium text-foreground">
                        {estimate.currency}
                      </Text>
                    </View>
                    <View className="rounded-full border border-border bg-muted/40 px-2 py-0.5">
                      <Text className="text-[11px] font-medium text-foreground">
                        ~{Math.round(estimate.areaSqFt).toLocaleString()} sq ft
                      </Text>
                    </View>
                    {response?.confidence === "low" ? (
                      <View className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5">
                        <Text className="text-[11px] font-medium text-amber-800">
                          Low confidence
                        </Text>
                      </View>
                    ) : null}
                    {response?.cached ? (
                      <View className="rounded-full border border-border bg-muted/40 px-2 py-0.5">
                        <Text className="text-[11px] font-medium text-muted-foreground">
                          cached
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View className="rounded-xl border border-border overflow-hidden">
                    {estimate.materials.map((m, i) => (
                      <View
                        key={i}
                        className="flex-row items-center justify-between px-3 py-2.5 border-b border-border"
                      >
                        <View className="flex-1 pr-3">
                          <Text className="text-sm text-foreground">
                            {m.label}
                          </Text>
                          <Text className="text-[11px] text-muted-foreground mt-0.5">
                            {m.qty.toLocaleString(undefined, {
                              maximumFractionDigits: 0,
                            })}{" "}
                            × {money(m.unitPrice)}/{m.unit}
                          </Text>
                        </View>
                        <Text className="text-sm font-medium text-foreground">
                          {money(m.subtotal)}
                        </Text>
                      </View>
                    ))}
                    <View className="flex-row items-center justify-between px-3 py-2.5 border-b border-border bg-muted/20">
                      <Text className="text-sm font-medium text-foreground">
                        Labor (installed)
                      </Text>
                      <Text className="text-sm font-medium text-foreground">
                        {money(estimate.laborLow)} – {money(estimate.laborHigh)}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between px-3 py-3 bg-brand/5">
                      <Text className="text-sm font-semibold text-foreground">
                        Total range
                      </Text>
                      <Text className="text-base font-bold text-brand">
                        {money(estimate.totalLow)} – {money(estimate.totalHigh)}
                      </Text>
                    </View>
                  </View>

                  {estimate.notes ? (
                    <Text className="text-[11px] text-muted-foreground mt-3 leading-4">
                      {estimate.notes}
                    </Text>
                  ) : null}
                  <Text className="text-[11px] text-muted-foreground mt-3 leading-4">
                    Rough estimate from photo analysis. Use a site visit for a
                    binding quote.
                  </Text>
                </>
              ) : null}
            </ScrollView>

            {locked ? null : (
              <Pressable
                onPress={onClose}
                className="mt-3 py-3 rounded-xl active:opacity-60"
              >
                <Text className="text-center text-base text-muted-foreground">
                  {phase === "result" ? "Done" : "Cancel"}
                </Text>
              </Pressable>
            )}
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}
