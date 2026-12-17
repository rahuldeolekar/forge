"use client";

import * as React from "react";
import { Switch as RSwitch, Slider as RSlider, Label as RLabel } from "radix-ui";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-12 w-full rounded-2xl border border-line-strong bg-surface-2 px-4 text-[15px] text-fg placeholder:text-fg-3 focus-visible:border-transparent",
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          "min-h-24 w-full rounded-2xl border border-line-strong bg-surface-2 px-4 py-3 text-[15px] text-fg placeholder:text-fg-3",
          className,
        )}
        {...props}
      />
    );
  },
);

export function Label({ className, ...props }: React.ComponentProps<typeof RLabel.Root>) {
  return <RLabel.Root className={cn("mb-1.5 block text-sm font-medium text-fg-2", className)} {...props} />;
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="mt-1 text-xs text-fg-3">{hint}</p> : null}
    </div>
  );
}

export function NativeSelect({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cn(
          "h-12 w-full appearance-none rounded-2xl border border-line-strong bg-surface-2 pl-4 pr-10 text-[15px] text-fg",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <svg aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m6 9 6 6 6-6" /></svg>
    </div>
  );
}

export function Switch({ className, ...props }: React.ComponentProps<typeof RSwitch.Root>) {
  return (
    <RSwitch.Root
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full bg-surface-3 transition-colors data-[state=checked]:bg-accent",
        className,
      )}
      {...props}
    >
      <RSwitch.Thumb className="block size-5 translate-x-1 rounded-full bg-white shadow transition-transform duration-200 ease-[var(--ease-spring)] data-[state=checked]:translate-x-6 data-[state=checked]:bg-[#0a0b0d]" />
    </RSwitch.Root>
  );
}

export function SwitchRow({
  id, label, description, checked, onCheckedChange,
}: { id: string; label: string; description?: string; checked: boolean; onCheckedChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 py-2">
      <div>
        <label htmlFor={id} className="font-medium text-fg">{label}</label>
        {description ? <p className="text-sm text-fg-2">{description}</p> : null}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function Slider({ className, ...props }: React.ComponentProps<typeof RSlider.Root>) {
  return (
    <RSlider.Root className={cn("relative flex h-8 w-full touch-none select-none items-center", className)} {...props}>
      <RSlider.Track className="relative h-2 grow overflow-hidden rounded-full bg-surface-3">
        <RSlider.Range className="absolute h-full rounded-full bg-accent" />
      </RSlider.Track>
      {(props.value ?? props.defaultValue ?? [0]).map((_, i) => (
        <RSlider.Thumb
          key={i}
          aria-label={props["aria-label"]}
          className="block size-6 rounded-full border-2 border-accent bg-bg shadow-lg"
        />
      ))}
    </RSlider.Root>
  );
}

/** Radio-group style segmented control with a sliding pill. */
export function Segmented<T extends string>({
  value, onChange, options, label, className, size = "md", id,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  label: string;
  className?: string;
  size?: "sm" | "md";
  id?: string;
}) {
  const layoutId = React.useId();
  return (
    <div role="radiogroup" aria-label={label} id={id} className={cn("inline-flex rounded-2xl bg-surface-2 p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative flex-1 rounded-xl px-3 font-medium transition-colors",
              size === "sm" ? "h-9 text-sm" : "h-10 text-[15px]",
              active ? "text-accent-fg" : "text-fg-2 hover:text-fg",
            )}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-xl bg-accent"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            ) : null}
            <span className="relative z-10 whitespace-nowrap">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Chip({
  active, className, children, ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
        active ? "border-transparent bg-accent text-accent-fg" : "border-line-strong bg-surface-2 text-fg-2 hover:text-fg",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
