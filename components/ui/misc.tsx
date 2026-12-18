"use client";

import * as React from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  tone = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: "neutral" | "accent" | "cyan" | "heat" | "danger";
}) {
  const tones = {
    neutral: "bg-surface-3 text-fg-2",
    accent: "bg-accent-soft text-accent-ink",
    cyan: "bg-cyan-soft text-cyan-ink",
    heat: "bg-[color-mix(in_oklab,var(--heat-2),transparent_85%)] text-heat-2",
    danger: "bg-danger-soft text-danger",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-40 w-full rounded-[22px]" />
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="h-28 rounded-[22px]" />
        <Skeleton className="h-28 rounded-[22px]" />
      </div>
      <Skeleton className="h-56 w-full rounded-[22px]" />
    </div>
  );
}

/** Designed empty state with a small line illustration and one clear call to action. */
export function EmptyState({
  title,
  body,
  action,
  icon = "bar",
  className,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  icon?: "bar" | "chart" | "trophy" | "list" | "chat" | "image" | "timer";
  className?: string;
}) {
  const paths: Record<string, React.ReactNode> = {
    bar: (
      <>
        <rect x="8" y="27" width="48" height="6" rx="3" />
        <rect x="14" y="17" width="6" height="26" rx="2" />
        <rect x="44" y="17" width="6" height="26" rx="2" />
        <rect x="4" y="22" width="6" height="16" rx="2" />
        <rect x="54" y="22" width="6" height="16" rx="2" />
      </>
    ),
    chart: (
      <>
        <path d="M6 52h52" />
        <path d="M10 44l12-14 10 8 16-20 8 6" />
        <circle cx="48" cy="18" r="3" />
      </>
    ),
    trophy: (
      <>
        <path d="M20 10h24v12a12 12 0 0 1-24 0z" />
        <path d="M20 14H12a6 6 0 0 0 8 10M44 14h8a6 6 0 0 1-8 10M32 34v10M22 52h20M26 44h12v8H26z" />
      </>
    ),
    list: (
      <>
        <rect x="12" y="10" width="40" height="44" rx="6" />
        <path d="M20 22h24M20 32h24M20 42h14" />
      </>
    ),
    chat: (
      <>
        <path d="M10 14h44v28H30l-10 10V42H10z" />
        <path d="M20 26h24M20 33h14" />
      </>
    ),
    image: (
      <>
        <rect x="8" y="12" width="48" height="40" rx="6" />
        <circle cx="24" cy="26" r="5" />
        <path d="M8 46l14-12 10 8 10-10 14 14" />
      </>
    ),
    timer: (
      <>
        <circle cx="32" cy="36" r="18" />
        <path d="M32 36V26M26 10h12M32 10v8" />
      </>
    ),
  };
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      <svg
        aria-hidden
        viewBox="0 0 64 64"
        className="text-accent-ink mb-4 size-16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {paths[icon]}
      </svg>
      <p className="text-fg text-[17px] font-semibold">{title}</p>
      {body ? <p className="text-fg-2 mt-1 max-w-xs text-sm">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** Number that counts up when it scrolls into view. Respects reduced motion. */
export function CountUp({
  value,
  decimals = 0,
  className,
  format,
}: {
  value: number;
  decimals?: number;
  className?: string;
  format?: (n: number) => string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const fmt = React.useCallback(
    (n: number) =>
      format
        ? format(n)
        : n.toLocaleString(undefined, {
            maximumFractionDigits: decimals,
            minimumFractionDigits: decimals,
          }),
    [format, decimals],
  );
  const text = useTransform(mv, fmt);
  React.useEffect(() => {
    if (!inView) return;
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [inView, value, mv, reduce]);
  return (
    <motion.span ref={ref} className={cn("tabular", className)}>
      {text}
    </motion.span>
  );
}

/** Animated progress ring. */
export function Ring({
  value,
  size = 120,
  stroke = 12,
  color = "var(--accent)",
  track = "var(--surface-3)",
  children,
  label,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
  label?: string;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div
      className={cn("relative grid place-items-center", className)}
      style={{ width: size, height: size }}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: "spring", stiffness: 60, damping: 18 }}
          style={{
            filter:
              v > 0
                ? `drop-shadow(0 0 6px ${color === "var(--accent)" ? "var(--accent-glow)" : "transparent"})`
                : undefined,
          }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function Stat({
  label,
  value,
  unit,
  className,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  className?: string;
  sub?: React.ReactNode;
}) {
  return (
    <div className={className}>
      <p className="text-fg-2 text-xs font-medium tracking-wider uppercase">{label}</p>
      <p className="font-display tabular text-fg text-3xl font-bold">
        {value}
        {unit ? <span className="text-fg-2 ml-1 text-base font-semibold">{unit}</span> : null}
      </p>
      {sub ? <div className="text-fg-2 text-sm">{sub}</div> : null}
    </div>
  );
}

export function SectionTitle({
  children,
  action,
  id,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
}) {
  return (
    <div className="mt-8 mb-3 flex items-center justify-between first:mt-0">
      <h2 id={id} className="text-fg-2 text-[13px] font-semibold tracking-[0.12em] uppercase">
        {children}
      </h2>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
  eyebrow,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  eyebrow?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="text-accent-ink mb-1 text-sm font-medium">{eyebrow}</p> : null}
        <h1 className="font-display text-fg text-[34px] leading-none font-bold tracking-tight uppercase md:text-[44px]">
          {title}
        </h1>
        {subtitle ? <p className="text-fg-2 mt-2">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
