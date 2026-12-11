"use client";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

export function LikeButton({ liked, count, onToggle, label = "Curtir" }: { liked: boolean; count: number; onToggle: () => void; label?: string }) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={liked}
      aria-label={`${label} (${count})`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition",
        liked ? "border-gold/60 bg-gold/15 text-gold-light" : "border-white/10 text-silver hover:border-gold/40",
      )}
    >
      <Heart size={14} className={liked ? "fill-current" : ""} /> {count}
    </button>
  );
}
