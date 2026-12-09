"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "确认",
  cancelLabel = "取消",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="w-full max-w-md rounded-[24px] border-border/80 bg-card p-6 shadow-[0_40px_100px_rgba(0,0,0,.24)]"
      >
        <div className="flex items-start justify-between gap-4">
          <span
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-full",
              danger ? "bg-destructive/10 text-destructive" : "bg-secondary text-primary",
            )}
          >
            <AlertTriangle className="size-5" />
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-secondary"
            aria-label="关闭"
          >
            <X className="size-3.5" />
          </button>
        </div>
        <h2
          id="confirm-dialog-title"
          className="mt-4 font-['Noto_Serif_SC',serif] text-2xl font-medium tracking-tight"
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={busy}
            className="h-10 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={cn(
              "h-10 rounded-full px-4 text-xs text-primary-foreground",
              danger
                ? "bg-destructive hover:bg-destructive/90"
                : "bg-primary hover:bg-primary/90",
            )}
          >
            {busy ? "处理中…" : confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  );
}
