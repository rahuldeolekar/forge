"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { ChevronsLeft, Search, Settings, Timer, User, Flame } from "lucide-react";
import { NAV_ITEMS } from "./nav-items";
import { Wordmark, LogoMark } from "./logo";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { ActiveWorkoutPill } from "./active-workout-pill";
import { DemoBanner } from "./demo-banner";

function SidebarLink({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  collapsed: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? label : undefined}
      className={cn(
        "relative flex h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-medium transition-colors",
        active ? "text-accent-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
        collapsed && "justify-center px-0",
      )}
    >
      {active ? (
        <motion.span
          layoutId="sidebar-pill"
          className="bg-accent accent-glow absolute inset-0 rounded-2xl"
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
        />
      ) : null}
      <Icon className="relative z-10 size-5 shrink-0" />
      {!collapsed ? (
        <span className="relative z-10">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const collapsed = useUI((s) => s.sidebarCollapsed);
  const toggle = useUI((s) => s.toggleSidebar);
  const setCommandOpen = useUI((s) => s.setCommandOpen);
  const secondary = [
    { href: "/hyrox", label: "Hyrox", icon: Flame },
    { href: "/timer", label: "Interval timer", icon: Timer },
    { href: "/profile", label: "Profile", icon: User },
    { href: "/settings", label: "Settings", icon: Settings },
  ];
  const secondaryActive = secondary.some((n) => path.startsWith(n.href));

  return (
    <div className="relative z-[1] flex min-h-dvh">
      <a
        href="#main"
        className="focus:bg-accent focus:text-accent-fg sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "border-line sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-[color-mix(in_oklab,var(--bg),var(--surface-1)_50%)] px-3 py-5 transition-[width] duration-300 lg:flex",
          collapsed ? "w-[84px]" : "w-[260px]",
        )}
        aria-label="Main navigation"
      >
        <div
          className={cn(
            "mb-6 flex items-center px-2",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          <Link href="/" aria-label="Forge home">
            {collapsed ? <LogoMark /> : <Wordmark />}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className={cn(
            "border-line-strong bg-surface-2 text-fg-2 hover:text-fg mb-4 flex h-11 items-center gap-2.5 rounded-2xl border px-3 text-sm",
            collapsed && "justify-center px-0",
          )}
          aria-keyshortcuts="Control+K Meta+K"
          title="Search (Ctrl+K or ⌘K)"
        >
          <Search className="size-4" aria-hidden />
          {!collapsed ? (
            <>
              <span className="flex-1 text-left">Search</span>
              <kbd
                aria-hidden
                className="bg-surface-3 rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
              >
                ⌘K
              </kbd>
            </>
          ) : (
            <span className="sr-only">Search</span>
          )}
        </button>
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map((n) => (
            <SidebarLink
              key={n.href}
              href={n.href}
              label={n.label}
              icon={n.icon}
              active={!secondaryActive && n.match(path)}
              collapsed={collapsed}
            />
          ))}
        </nav>
        <div className="my-4 h-px bg-[var(--border)]" />
        <nav className="flex flex-col gap-1" aria-label="More">
          {secondary.map((n) => (
            <SidebarLink
              key={n.href}
              {...n}
              active={path.startsWith(n.href)}
              collapsed={collapsed}
            />
          ))}
        </nav>
        <div className="mt-auto">
          <ActiveWorkoutPill variant="sidebar" collapsed={collapsed} />
          <button
            type="button"
            onClick={toggle}
            className={cn(
              "text-fg-2 hover:bg-surface-2 hover:text-fg mt-3 flex h-11 w-full items-center gap-3 rounded-2xl px-3.5 text-sm",
              collapsed && "justify-center px-0",
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <ChevronsLeft
              className={cn("size-5 transition-transform", collapsed && "rotate-180")}
            />
            {!collapsed ? "Collapse" : null}
          </button>
        </div>
      </aside>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main
          id="main"
          className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-[max(20px,env(safe-area-inset-top))] pb-36 sm:px-6 lg:px-10 lg:pt-10 lg:pb-16"
        >
          <DemoBanner />
          {children}
        </main>
      </div>

      {/* Mobile tab bar */}
      <div className="fixed inset-x-0 bottom-0 z-50 lg:hidden">
        <ActiveWorkoutPill variant="floating" />
        <nav
          aria-label="Main navigation"
          className="glass border-line-strong mx-3 mb-[max(10px,env(safe-area-inset-bottom))] flex h-[68px] items-center justify-around rounded-[26px] border px-1.5 shadow-2xl"
        >
          {NAV_ITEMS.map((n) => {
            const active = n.match(path);
            const Icon = n.icon;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-[54px] min-w-[60px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-semibold transition-colors",
                  active ? "text-accent-fg" : "text-fg-2",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="tab-pill"
                    className="bg-accent accent-glow absolute inset-0 rounded-[20px]"
                    transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  />
                ) : null}
                <Icon className="relative z-10 size-[22px]" />
                <span className="relative z-10">{n.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
