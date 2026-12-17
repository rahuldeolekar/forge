import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("card p-5", className)} {...props} />;
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
  as: Tag = "h2",
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {icon ? <span className="grid size-8 place-items-center rounded-xl bg-surface-3 text-accent-ink [&_svg]:size-4">{icon}</span> : null}
        <div className="min-w-0">
          <Tag className="truncate text-[15px] font-semibold text-fg">{title}</Tag>
          {subtitle ? <p className="truncate text-sm text-fg-2">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}
