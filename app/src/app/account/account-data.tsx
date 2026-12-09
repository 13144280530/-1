"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";

import { SectionHeading } from "@/components/app/page-heading";
import { StatusMessage } from "@/components/app/status-message";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Stats = { total: number; published: number };

export function AccountData() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const response = await fetch("/api/history/stats", { cache: "no-store" });
      if (response.status === 401) throw new Error("登录状态已失效，请重新登录。");
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "暂时无法读取创作统计。");
      setStats(result as Stats);
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "暂时无法读取创作统计。");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load once on mount; state updates only after the request resolves.
    void loadStats();
  }, [loadStats]);

  async function deleteAll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const confirmation = String(new FormData(form).get("confirmation") ?? "").trim();
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch("/api/history", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "删除失败，请重试。");
      form.reset();
      setMessage(`已删除 ${result.deleted} 条创作记录。`);
      await loadStats();
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "删除失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card id="data" className="scroll-mt-24 rounded-[24px] border-border/80 bg-card p-6 shadow-[0_16px_44px_rgba(36,42,36,.05)]">
      <SectionHeading
        title="创作数据"
        description="导出只包含当前账号的创作记录，不包含其他用户数据和参考媒体二进制。"
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-secondary/50 p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            累计创作
          </p>
          <strong className="mt-1 block font-['Noto_Serif_SC',serif] text-3xl font-medium">
            {stats ? stats.total : "…"}
          </strong>
        </div>
        <div className="rounded-2xl bg-secondary/50 p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            已发布
          </p>
          <strong className="mt-1 block font-['Noto_Serif_SC',serif] text-3xl font-medium">
            {stats ? stats.published : "…"}
          </strong>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button
          asChild
          variant="outline"
          className="h-10 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
        >
          <a href="/api/history/export?format=md" download>
            <Download className="mr-1.5 size-3.5" />
            导出 Markdown
          </a>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-10 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
        >
          <a href="/api/history/export?format=json" download>
            <Download className="mr-1.5 size-3.5" />
            导出 JSON
          </a>
        </Button>
      </div>

      {stats && stats.total === 0 ? (
        <p className="mt-4 text-[11px] leading-5 text-muted-foreground">
          还没有创作记录；完成一次方案生成后即可在这里导出。
        </p>
      ) : null}

      {stats && stats.total > 0 ? (
        <form
          className="mt-6 flex flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-end"
          onSubmit={deleteAll}
        >
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="delete-all-confirmation" className="text-[11px] text-foreground">
              输入「删除全部」确认
            </Label>
            <Input
              id="delete-all-confirmation"
              name="confirmation"
              autoComplete="off"
              required
              placeholder="删除全部"
              className="h-11 rounded-xl border-input bg-background"
            />
          </div>
          <Button
            type="submit"
            disabled={busy}
            variant="destructive"
            className="h-11 rounded-full bg-destructive px-4 text-xs text-destructive-foreground hover:bg-destructive/90"
          >
            {busy ? "正在删除…" : "删除全部创作记录"}
          </Button>
        </form>
      ) : null}

      {message ? (
        <StatusMessage className="mt-4" tone={error ? "error" : "success"}>
          {message}
        </StatusMessage>
      ) : null}
    </Card>
  );
}
