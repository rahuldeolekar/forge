import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div className="grid min-h-[70dvh] place-items-center text-center">
      <div>
        <p className="font-display text-4xl font-bold uppercase">You&apos;re offline</p>
        <p className="text-fg-2 mt-2">
          This page hasn&apos;t been saved for offline use yet. Everything you log is stored on your
          device and will sync later.
        </p>
        <Link
          href="/"
          className="bg-accent text-accent-fg mt-6 inline-flex h-12 items-center rounded-2xl px-5 font-semibold"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
