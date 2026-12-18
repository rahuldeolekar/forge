"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { ensureSeeded } from "@/lib/db/seed";
import { useSettings } from "@/lib/hooks/data";
import { setFeedbackPrefs } from "@/lib/feedback";
import { AppShell } from "./app-shell";
import { isFullscreenRoute } from "./nav-items";
import { OfflineBanner } from "./offline-banner";
import { LogoMark } from "./logo";
import { DEMO_FLAG_KEY, setOnboardedHint } from "@/lib/db/db";

function useAppearance() {
  const s = useSettings();
  useEffect(() => {
    if (!s.loaded) return;
    const root = document.documentElement;
    const apply = () => {
      const theme =
        s.theme === "system"
          ? matchMedia("(prefers-color-scheme: light)").matches
            ? "light"
            : "dark"
          : s.theme;
      root.dataset.theme = theme;
      root.dataset.accent = s.accent;
      if (s.reducedMotion === "on") root.dataset.motion = "reduced";
      else delete root.dataset.motion;
    };
    apply();
    localStorage.setItem(
      "forge:appearance",
      JSON.stringify({ theme: s.theme, accent: s.accent, motion: s.reducedMotion }),
    );
    setFeedbackPrefs({ haptics: s.haptics, sounds: s.sounds });
    if (s.theme !== "system") return;
    const mql = matchMedia("(prefers-color-scheme: light)");
    mql.addEventListener("change", apply);
    return () => mql.removeEventListener("change", apply);
  }, [s.loaded, s.theme, s.accent, s.reducedMotion, s.haptics, s.sounds]);
  return s;
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" aria-busy="true" aria-label="Loading Forge">
      <div className="animate-pulse">
        <LogoMark className="size-14" />
      </div>
    </div>
  );
}

// Overlays (coach dock with markdown, command palette, celebrations) aren't needed for the first
// paint, so they load in their own chunk once the app is ready.
const GlobalLayer = dynamic(() => import("./global-layer").then((m) => m.GlobalLayer), {
  ssr: false,
});

let bootOnce: Promise<boolean> | undefined;

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    // React may run this effect twice in development; the boot itself must run once.
    bootOnce ??= (async () => {
      // ?demo=1 switches into demo mode (separate database) and loads sample history.
      const params = new URLSearchParams(window.location.search);
      const demo = params.get("demo");
      if (demo === "1" && localStorage.getItem(DEMO_FLAG_KEY) !== "1") {
        const { enterDemoMode } = await import("@/lib/demo");
        await enterDemoMode();
        window.location.replace(window.location.pathname);
        return false;
      }
      if (demo === "0" && localStorage.getItem(DEMO_FLAG_KEY) === "1") {
        const { exitDemoMode } = await import("@/lib/demo");
        exitDemoMode();
        window.location.replace(window.location.pathname);
        return false;
      }
      await ensureSeeded();
      return true;
    })();
    bootOnce
      .then((ok) => {
        if (ok && !cancelled) setReady(true);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
    };
  }, []);

  const settings = useAppearance();

  useEffect(() => {
    if (!ready || !settings.loaded) return;
    // Keep the pre-paint hint in step with the database (it also covers installs from before it existed).
    setOnboardedHint(settings.onboarded);
    if (!settings.onboarded && !path.startsWith("/onboarding")) router.replace("/onboarding");
  }, [ready, settings.loaded, settings.onboarded, path, router]);

  const motionPref =
    settings.reducedMotion === "on"
      ? "always"
      : settings.reducedMotion === "off"
        ? "never"
        : "user";

  if (error) {
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <p className="text-lg font-semibold">Forge couldn&apos;t open its local database.</p>
          <p className="text-fg-2 mt-1">
            {error}. Private browsing can block storage — try a normal window.
          </p>
          <button
            className="bg-accent text-accent-fg mt-4 rounded-2xl px-5 py-3 font-semibold"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion={motionPref}>
      <OfflineBanner />
      {/* Onboarding needs nothing from the database to paint, so it renders straight from the HTML. */}
      {path.startsWith("/onboarding") ? (
        children
      ) : !ready || !settings.loaded ? (
        <Splash />
      ) : isFullscreenRoute(path) ? (
        children
      ) : (
        <AppShell>{children}</AppShell>
      )}
      {ready && settings.loaded ? <GlobalLayer /> : null}
      <Toaster
        position="top-center"
        theme={settings.theme === "light" ? "light" : "dark"}
        toastOptions={{
          className:
            "!rounded-2xl !border-[var(--border-strong)] !bg-[var(--surface-2)] !text-[var(--text)]",
        }}
        offset={{ top: 16 }}
        mobileOffset={{ top: 12 }}
      />
    </MotionConfig>
  );
}
