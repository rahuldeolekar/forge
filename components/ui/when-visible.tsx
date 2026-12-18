"use client";

import * as React from "react";

/*
 * Charts and big SVGs are expensive to mount (Recharts measures itself in layout effects, which
 * can't be split up). Mounting them only as they approach the screen, and one per task, turns one
 * long main-thread block into short ones the browser can fit input and paint between.
 */

const queue: (() => void)[] = [];
let draining = false;

function drain() {
  const next = queue.shift();
  if (!next) {
    draining = false;
    return;
  }
  React.startTransition(next);
  // A macrotask per item: the browser gets to paint and handle input between reveals.
  setTimeout(drain, 0);
}

function enqueue(reveal: () => void) {
  queue.push(reveal);
  if (!draining) {
    draining = true;
    setTimeout(drain, 0);
  }
}

export function WhenVisible({
  minHeight,
  children,
  className,
  rootMargin = "320px 0px",
}: {
  /** Space to reserve until the content mounts, so nothing shifts when it does. */
  minHeight: number;
  children: React.ReactNode;
  className?: string;
  rootMargin?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [shown, setShown] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    let cancelled = false;
    const reveal = () => {
      if (!cancelled) setShown(true);
    };
    // Environments without IntersectionObserver (old browsers, test DOMs) just show everything.
    if (typeof IntersectionObserver === "undefined") {
      enqueue(reveal);
      return () => {
        cancelled = true;
      };
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          enqueue(reveal);
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [shown, rootMargin]);

  const placeholder = (
    <div aria-hidden className="skeleton rounded-2xl" style={{ height: minHeight }} />
  );
  return (
    <div ref={ref} className={className} style={shown ? undefined : { minHeight }}>
      {/* Children may be lazily loaded (chart drawings are); the same placeholder covers the wait. */}
      {shown ? <React.Suspense fallback={placeholder}>{children}</React.Suspense> : placeholder}
    </div>
  );
}
