"use client";

import { useState } from "react";
import { ImageUp, MapPin } from "lucide-react";
import AddressLookup from "@/components/AddressLookup";
import ImageUploader from "@/components/ImageUploader";
import { cn } from "@/lib/utils";

type Source = "upload" | "address";

type Props = {
  onFile: (file: File) => void;
  // Called when a Street View thumbnail is picked. Parent decides whether to
  // run cleanup (we surface a CleanupModal asking the user) — no auto-cleanup
  // here anymore.
  onAddressPicked: (file: File) => void;
  className?: string;
};

export default function PhotoSourcePanel({ onFile, onAddressPicked, className }: Props) {
  const [source, setSource] = useState<Source>("upload");

  return (
    <div className={cn("flex h-full w-full flex-col gap-3", className)}>
      <div
        role="tablist"
        aria-label="Choose photo source"
        className="inline-flex w-full max-w-sm self-start rounded-full border border-border bg-muted/40 p-0.5 text-sm"
      >
        <TabButton
          active={source === "upload"}
          onClick={() => setSource("upload")}
          icon={<ImageUp className="size-3.5" aria-hidden />}
          label="Upload photo"
        />
        <TabButton
          active={source === "address"}
          onClick={() => setSource("address")}
          icon={<MapPin className="size-3.5" aria-hidden />}
          label="Find by address"
        />
      </div>

      <div className="min-h-0 flex-1">
        {source === "upload" ? (
          <ImageUploader onFile={onFile} />
        ) : (
          <AddressLookup onPickedRaw={onAddressPicked} />
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition",
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {icon}
      {label}
    </button>
  );
}
