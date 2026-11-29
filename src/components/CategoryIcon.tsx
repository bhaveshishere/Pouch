"use client";

import {
  ArrowDownLeft,
  CircleDot,
  Coffee,
  HeartPulse,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Tag,
  TrainFront,
  Utensils,
} from "lucide-react";
import { getCategoryMeta } from "@/lib/wallet";

const ICONS = {
  groceries: ShoppingBag,
  food: Utensils,
  coffee: Coffee,
  transport: TrainFront,
  shopping: Tag,
  bills: ReceiptText,
  health: HeartPulse,
  fun: Sparkles,
  other: CircleDot,
  topup: ArrowDownLeft,
} as const;

export function CategoryIcon({
  slug,
  size = "md",
}: {
  slug: string;
  size?: "sm" | "md" | "lg";
}) {
  const meta = getCategoryMeta(slug);
  const Icon = ICONS[slug as keyof typeof ICONS] ?? CircleDot;

  const boxClass =
    size === "sm"
      ? "h-9 w-9 rounded-xl"
      : size === "lg"
        ? "h-12 w-12 rounded-2xl"
        : "h-11 w-11 rounded-[15px]";

  const iconClass =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-5 w-5" : "h-[18px] w-[18px]";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${boxClass}`}
      style={{ backgroundColor: meta.bg, color: meta.fg }}
    >
      <Icon className={iconClass} strokeWidth={2} />
    </span>
  );
}
