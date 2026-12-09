import type { ReactNode } from "react";
import { AlertCircle, Check } from "lucide-react";

import { cn } from "@/lib/utils";

export function StatusMessage({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "success" | "error";
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      className={cn(
        "flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs leading-5",
        tone === "error"
          ? "border-destructive/25 bg-destructive/10 text-destructive"
          : tone === "success"
            ? "border-primary/20 bg-secondary/70 text-foreground"
            : "border-border/70 bg-secondary/50 text-muted-foreground",
        className,
      )}
    >
      {tone === "error" ? (
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
      ) : tone === "success" ? (
        <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
      ) : null}
      <span>{children}</span>
    </p>
  );
}
