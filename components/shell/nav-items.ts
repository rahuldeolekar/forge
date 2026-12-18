import { Home, Compass, Dumbbell, LineChart, Sparkles, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  match: (path: string) => boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: Home, match: (p) => p === "/" },
  {
    href: "/explore",
    label: "Explore",
    icon: Compass,
    match: (p) => p.startsWith("/explore") || p.startsWith("/exercise"),
  },
  {
    href: "/train",
    label: "Train",
    icon: Dumbbell,
    match: (p) =>
      ["/train", "/routine", "/cardio", "/timer", "/hyrox", "/session"].some((x) =>
        p.startsWith(x),
      ),
  },
  {
    href: "/progress",
    label: "Progress",
    icon: LineChart,
    match: (p) => p.startsWith("/progress") || p.startsWith("/body"),
  },
  { href: "/coach", label: "Coach", icon: Sparkles, match: (p) => p.startsWith("/coach") },
];

/** Routes rendered full-screen without navigation chrome. */
export function isFullscreenRoute(path: string): boolean {
  return (
    path.startsWith("/workout") ||
    path.startsWith("/onboarding") ||
    path.startsWith("/timer/run") ||
    path.startsWith("/hyrox/race")
  );
}
