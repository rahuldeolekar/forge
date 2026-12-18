import { CalendarCheck, Dumbbell, Flame, Map, Medal, Target, Trophy, Zap } from "lucide-react";
import type { AchievementDef } from "@/lib/achievements";
import { cn } from "@/lib/utils";

const ICONS = {
  dumbbell: Dumbbell,
  trophy: Trophy,
  flame: Flame,
  zap: Zap,
  target: Target,
  map: Map,
  calendar: CalendarCheck,
  medal: Medal,
};
const TIER = {
  bronze: "from-[#d08b54] to-[#8a4f26]",
  silver: "from-[#e8ecf2] to-[#8f98a6]",
  gold: "from-[#ffe17a] to-[#d39a12]",
};

/** Original hexagonal badge medallion. Locked badges render as a muted outline. */
export function BadgeIcon({
  def,
  locked,
  size = 64,
  className,
}: {
  def: AchievementDef;
  locked?: boolean;
  size?: number;
  className?: string;
}) {
  const Icon = ICONS[def.icon];
  return (
    <div
      className={cn("relative grid place-items-center", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-br",
          locked ? "from-[var(--surface-3)] to-[var(--surface-2)]" : TIER[def.tier],
        )}
        style={{ clipPath: "polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)" }}
      />
      <div
        className={cn(
          "absolute inset-[7%] grid place-items-center",
          locked ? "bg-surface-1" : "bg-[#0d0f12]",
        )}
        style={{ clipPath: "polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)" }}
      >
        <Icon
          className={cn(locked ? "text-fg-3" : "text-white")}
          style={{ width: size * 0.4, height: size * 0.4 }}
        />
      </div>
    </div>
  );
}
