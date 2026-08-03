import * as Icons from "lucide-react";
import { Shapes } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export function categoryIcon(name?: string): LucideIcon {
  if (!name) return Shapes;
  const map = Icons as unknown as Record<string, LucideIcon>;
  return map[name] ?? Shapes;
}
