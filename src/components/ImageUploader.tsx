"use client";

import { useId, useRef, useState } from "react";
import { ImageUp } from "lucide-react";
import { cn } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png"] as const;

type Props = {
  onFile: (file: File) => void;
  className?: string;
};

export default function ImageUploader({ onFile, className }: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!(ALLOWED as readonly string[]).includes(file.type)) {
      setError("Only JPEG or PNG images are supported.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Image must be under 10 MB.");
      return;
    }
    onFile(file);
  }

  return (
    <div className={cn("flex h-full w-full flex-col", className)}>
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex flex-1 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-muted/30 px-6 py-12 text-center transition",
          dragOver && "border-foreground bg-muted",
        )}
      >
        <ImageUp className="size-10 text-muted-foreground" aria-hidden />
        <div>
          <p className="text-base font-medium">Upload a house photo</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Drag &amp; drop or tap to choose · JPEG or PNG · max 10&nbsp;MB
          </p>
        </div>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png"
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </label>
      {error && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
