"use client";

import * as React from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import type { Exercise, Session } from "@/lib/schemas";
import { sessionTotals } from "@/lib/workout/engine";
import { formatDuration, formatDate } from "@/lib/calc/format";
import { formatWeight } from "@/lib/calc/units";
import { Button } from "@/components/ui/button";
import { MuscleMini } from "@/components/body-map/body-map";
import { LogoMark } from "@/components/shell/logo";

/** Renders an off-screen 1080×1350 card and shares it as a PNG (or downloads it). */
export function ShareWorkoutButton({
  session,
  exercises,
  units,
}: {
  session: Session;
  exercises: Record<string, Exercise>;
  units: "kg" | "lb";
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [busy, setBusy] = React.useState(false);
  const t = sessionTotals(session);
  const primary = [
    ...new Set(
      (session.live ?? [])
        .filter((l) => l.sets.some((s) => s.done))
        .flatMap((l) => exercises[l.exerciseId]?.primaryMuscles ?? []),
    ),
  ];
  const secondary = [
    ...new Set(
      (session.live ?? [])
        .filter((l) => l.sets.some((s) => s.done))
        .flatMap((l) => exercises[l.exerciseId]?.secondaryMuscles ?? []),
    ),
  ].filter((m) => !primary.includes(m));

  const share = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(ref.current, {
        pixelRatio: 1,
        cacheBust: true,
        backgroundColor: "#0A0B0D",
      });
      if (!blob) throw new Error("Couldn't draw the image");
      const file = new File(
        [blob],
        `forge-${new Date(session.startedAt).toISOString().slice(0, 10)}.png`,
        { type: "image/png" },
      );
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: session.name });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        toast("Image saved");
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast.error("Couldn't create the share image");
    } finally {
      setBusy(false);
    }
  };

  const stat = (label: string, value: string) => (
    <div style={{ background: "#1A1D23", borderRadius: 32, padding: "28px 32px" }}>
      <div
        style={{
          color: "#9BA1AC",
          fontSize: 26,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: 2,
        }}
      >
        {label}
      </div>
      <div
        style={{
          color: "#F4F5F7",
          fontSize: 64,
          fontWeight: 800,
          fontFamily: "var(--font-display)",
        }}
      >
        {value}
      </div>
    </div>
  );

  return (
    <>
      <Button size="lg" onClick={share} disabled={busy}>
        <Share2 /> {busy ? "Creating…" : "Share card"}
      </Button>
      <div aria-hidden style={{ position: "fixed", left: -10000, top: 0, pointerEvents: "none" }}>
        <div
          ref={ref}
          data-theme="dark"
          style={{
            width: 1080,
            height: 1350,
            padding: 80,
            boxSizing: "border-box",
            color: "#F4F5F7",
            fontFamily: "var(--font-inter)",
            background:
              "radial-gradient(900px 500px at 10% -10%, rgba(198,255,61,0.18), transparent 70%), radial-gradient(700px 400px at 100% 0%, rgba(61,224,255,0.14), transparent 70%), #0A0B0D",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <LogoMark className="size-16" />
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 44,
                fontWeight: 800,
                letterSpacing: 2,
              }}
            >
              FORGE
            </span>
          </div>
          <div style={{ marginTop: 60, color: "#C6FF3D", fontSize: 32, fontWeight: 600 }}>
            {formatDate(session.startedAt, { weekday: "long", day: "numeric", month: "long" })}
          </div>
          <div
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 110,
              fontWeight: 800,
              lineHeight: 1,
              textTransform: "uppercase",
              marginTop: 12,
            }}
          >
            {session.name}
          </div>
          <div style={{ display: "flex", gap: 40, marginTop: 60, flex: 1 }}>
            <div style={{ display: "grid", gap: 24, flex: 1, alignContent: "start" }}>
              {stat("Time", formatDuration(t.durationSec))}
              {stat("Volume", formatWeight(t.volume, units))}
              {stat("Sets", String(t.sets))}
              {t.prs.length ? stat("PRs", `★ ${t.prs.length}`) : null}
            </div>
            <div style={{ width: 380, height: 640 }}>
              <MuscleMini
                primary={primary}
                secondary={secondary}
                animated={false}
                className="h-full"
                label=""
              />
            </div>
          </div>
          <div style={{ color: "#9BA1AC", fontSize: 26 }}>Logged with Forge</div>
        </div>
      </div>
    </>
  );
}
