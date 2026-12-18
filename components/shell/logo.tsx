export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <path d="M20 46V18h24v7H28v5h13v7H28v9z" fill="#0A0B0D" />
      <path d="M44 34l-6 12h6l6-12z" fill="#0A0B0D" opacity=".55" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-fg text-2xl font-extrabold tracking-wide uppercase">
        Forge
      </span>
    </span>
  );
}
