"use client";

import * as React from "react";
import { Switch as RSwitch, Slider as RSlider, Label as RLabel } from "radix-ui";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "border-line-strong bg-surface-2 text-fg placeholder:text-fg-3 h-12 w-full rounded-2xl border px-4 text-[15px] focus-visible:border-transparent",
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "border-line-strong bg-surface-2 text-fg placeholder:text-fg-3 min-h-24 w-full rounded-2xl border px-4 py-3 text-[15px]",
        className,
      )}
      {...props}
    />
  );
});

export function Label({ className, ...props }: React.ComponentProps<typeof RLabel.Root>) {
  return (
    <RLabel.Root
      className={cn("text-fg-2 mb-1.5 block text-sm font-medium", className)}
      {...props}
    />
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-fg-3 mt-1 text-xs">{hint}</p> : null}
    </div>
  );
}

export function NativeSelect({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cn(
          "border-line-strong bg-surface-2 text-fg h-12 w-full appearance-none rounded-2xl border pr-10 pl-4 text-[15px]",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden
        className="text-fg-2 pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  );
}

export function Switch({ className, ...props }: React.ComponentProps<typeof RSwitch.Root>) {
  return (
    <RSwitch.Root
      className={cn(
        "bg-surface-3 data-[state=checked]:bg-accent relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors",
        className,
      )}
      {...props}
    >
      <RSwitch.Thumb className="block size-5 translate-x-1 rounded-full bg-white shadow transition-transform duration-200 ease-[var(--ease-spring)] data-[state=checked]:translate-x-6 data-[state=checked]:bg-[#0a0b0d]" />
    </RSwitch.Root>
  );
}

export function SwitchRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 py-2">
      <div>
        <label htmlFor={id} className="text-fg font-medium">
          {label}
        </label>
        {description ? <p className="text-fg-2 text-sm">{description}</p> : null}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function Slider({ className, ...props }: React.ComponentProps<typeof RSlider.Root>) {
  return (
    <RSlider.Root
      className={cn("relative flex h-8 w-full touch-none items-center select-none", className)}
      {...props}
    >
      <RSlider.Track className="bg-surface-3 relative h-2 grow overflow-hidden rounded-full">
        <RSlider.Range className="bg-accent absolute h-full rounded-full" />
      </RSlider.Track>
      {(props.value ?? props.defaultValue ?? [0]).map((_, i) => (
        <RSlider.Thumb
          key={i}
          aria-label={props["aria-label"]}
          className="border-accent bg-bg block size-6 rounded-full border-2 shadow-lg"
        />
      ))}
    </RSlider.Root>
  );
}

/** Radio-group style segmented control with a sliding pill. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  size = "md",
  id,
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
    <div
      role="radiogroup"
      aria-label={label}
      id={id}
      className={cn("bg-surface-2 inline-flex rounded-2xl p-1", className)}
    >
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
                className="bg-accent absolute inset-0 rounded-xl"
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
  active,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
        active
          ? "bg-accent text-accent-fg border-transparent"
          : "border-line-strong bg-surface-2 text-fg-2 hover:text-fg",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
