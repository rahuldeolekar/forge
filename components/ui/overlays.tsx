"use client";

import * as React from "react";
import { Dialog as RDialog } from "radix-ui";
import { Drawer } from "vaul";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { Button } from "./button";

/** Centered modal dialog. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  footer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
}) {
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-[80] bg-[var(--overlay)] backdrop-blur-sm data-[state=open]:animate-[fade-in_200ms]" />
        <RDialog.Content
          className={cn(
            "glass border-line-strong fixed top-1/2 left-1/2 z-[81] max-h-[88dvh] w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] border p-6 shadow-2xl data-[state=open]:animate-[pop-in_260ms_var(--ease-spring)]",
            className,
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <RDialog.Title className="text-fg text-lg font-semibold">{title}</RDialog.Title>
              {description ? (
                <RDialog.Description className="text-fg-2 mt-1 text-sm">
                  {description}
                </RDialog.Description>
              ) : (
                <RDialog.Description className="sr-only">{title}</RDialog.Description>
              )}
            </div>
            <RDialog.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <X />
              </Button>
            </RDialog.Close>
          </div>
          {children}
          {footer ? <div className="mt-6 flex justify-end gap-2">{footer}</div> : null}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  danger,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

/**
 * Responsive sheet: a draggable bottom sheet on phones, a side panel on desktop.
 * `modal={false}` keeps the page interactive behind it (used by the body map).
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  side = "auto",
  modal = true,
  className,
  headerAction,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: React.ReactNode;
  description?: string;
  children: React.ReactNode;
  side?: "auto" | "bottom" | "right";
  modal?: boolean;
  className?: string;
  headerAction?: React.ReactNode;
}) {
  const desktop = useMediaQuery("(min-width: 1024px)");
  const direction = side === "auto" ? (desktop ? "right" : "bottom") : side;
  const isRight = direction === "right";
  return (
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      direction={direction}
      modal={modal}
      shouldScaleBackground={false}
    >
      <Drawer.Portal>
        {modal ? <Drawer.Overlay className="fixed inset-0 z-[70] bg-[var(--overlay)]" /> : null}
        <Drawer.Content
          className={cn(
            "border-line-strong fixed z-[71] flex flex-col bg-[color-mix(in_oklab,var(--surface-1),transparent_3%)] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl outline-none",
            isRight
              ? "top-3 right-3 bottom-3 w-[420px] max-w-[calc(100vw-24px)] rounded-[24px] border"
              : "inset-x-0 bottom-0 max-h-[82dvh] rounded-t-[28px] border-t",
            className,
          )}
          aria-describedby={undefined}
        >
          {!isRight ? (
            <div
              aria-hidden
              className="mx-auto mt-3 h-1.5 w-11 shrink-0 rounded-full bg-[var(--border-strong)]"
            />
          ) : null}
          <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
            <div className="min-w-0">
              <Drawer.Title className="font-display text-fg text-2xl leading-tight font-bold uppercase">
                {title}
              </Drawer.Title>
              {description ? (
                <Drawer.Description className="text-fg-2 text-sm">{description}</Drawer.Description>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              {headerAction}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close panel"
                onClick={() => onOpenChange(false)}
              >
                <X />
              </Button>
            </div>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(20px,env(safe-area-inset-bottom))]"
            data-vaul-no-drag={isRight ? "" : undefined}
          >
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
