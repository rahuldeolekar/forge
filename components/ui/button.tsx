"use client";

import * as React from "react";
import Link from "next/link";
import { motion, type HTMLMotionProps } from "motion/react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-fg hover:brightness-105 accent-glow",
        secondary: "bg-surface-3 text-fg hover:bg-[color-mix(in_oklab,var(--surface-3),white_6%)]",
        outline: "border border-line-strong bg-transparent text-fg hover:bg-surface-2",
        ghost: "bg-transparent text-fg-2 hover:bg-surface-2 hover:text-fg",
        danger: "bg-danger-soft text-danger hover:bg-danger hover:text-white",
        cyan: "bg-cyan text-[#06222a] hover:brightness-105",
      },
      size: {
        sm: "h-10 rounded-xl px-3.5 text-sm [&_svg]:size-4",
        md: "h-12 rounded-2xl px-4 text-[15px] [&_svg]:size-[18px]",
        lg: "h-14 rounded-2xl px-6 text-base [&_svg]:size-5",
        xl: "h-16 rounded-3xl px-7 text-lg [&_svg]:size-6",
        icon: "size-12 rounded-2xl [&_svg]:size-5",
        "icon-sm": "size-10 rounded-xl [&_svg]:size-[18px]",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

type ButtonProps = Omit<HTMLMotionProps<"button">, "children"> &
  VariantProps<typeof buttonVariants> & { children?: React.ReactNode };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, type = "button", ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 600, damping: 30 }}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
});

const MotionLink = motion.create(Link);

type LinkButtonProps = React.ComponentProps<typeof MotionLink> &
  VariantProps<typeof buttonVariants>;

export function LinkButton({ className, variant, size, ...props }: LinkButtonProps) {
  return (
    <MotionLink
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 600, damping: 30 }}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
