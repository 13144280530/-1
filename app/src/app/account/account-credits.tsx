"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";

import { SectionHeading } from "@/components/app/page-heading";
import { StatusMessage } from "@/components/app/status-message";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Entitlement = {
  isAdmin: boolean;
  freeTrialUsed: boolean;
  creditBalance: number;
};

export function AccountCredits() {
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [adminCredits, setAdminCredits] = useState("5");
  const [adminCount, setAdminCount] = useState("10");
  const [adminCodes, setAdminCodes] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/account/entitlements", { cache: "no-store" });
      if (!response.ok) throw new Error("暂时无法读取次数信息。");
      setEntitlement((await response.json()) as Entitlement);
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "暂时无法读取次数信息。");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load once on mount; state updates happen after the request resolves.
    void load();
  }, [load]);

  async function redeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch("/api/account/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "兑换失败，请重试。");
      setCode("");
      setMessage(`兑换成功，增加 ${result.credits} 次。`);
      await load();
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "兑换失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  async function createCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch("/api/admin/redemption-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credits: Number(adminCredits),
          count: Number(adminCount),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "生成兑换码失败。");
      setAdminCodes(Array.isArray(result.codes) ? result.codes : []);
      setMessage(`已生成 ${result.codes?.length ?? 0} 个兑换码。`);
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "生成兑换码失败。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      id="credits"
      className="scroll-mt-24 rounded-[24px] border-border/80 bg-card p-6 shadow-[0_16px_44px_rgba(36,42,36,.05)]"
    >
      <SectionHeading
        title="体验与次数"
        description="首次完整方案免费；之后按次使用，生成失败会退回。"
      />

      {!entitlement ? (
        <div className="mt-5 space-y-3">
          <div className="h-20 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-10 w-1/2 animate-pulse rounded-full bg-secondary" />
        </div>
      ) : entitlement.isAdmin ? (
        <>
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-secondary/60 px-4 py-3 text-xs leading-6 text-muted-foreground">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
            管理员账号不限生成次数，当前定价 1 元/次；线下收款后生成兑换码。
          </div>
          <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={createCodes}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="admin-credits" className="text-[11px] text-foreground">
                每码次数
              </Label>
              <Input
                id="admin-credits"
                type="number"
                min={1}
                max={1000}
                value={adminCredits}
                onChange={(event) => setAdminCredits(event.target.value)}
                className="h-11 rounded-xl border-input bg-background"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="admin-count" className="text-[11px] text-foreground">
                数量
              </Label>
              <Input
                id="admin-count"
                type="number"
                min={1}
                max={100}
                value={adminCount}
                onChange={(event) => setAdminCount(event.target.value)}
                className="h-11 rounded-xl border-input bg-background"
              />
            </div>
            <Button
              type="submit"
              disabled={busy}
              className="h-11 self-end rounded-full bg-primary px-4 text-xs text-primary-foreground hover:bg-primary/90"
            >
              {busy ? "正在生成…" : "生成兑换码"}
            </Button>
          </form>
          {adminCodes.length ? (
            <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-secondary/60 p-3 font-mono text-xs leading-6">
              {adminCodes.join("\n")}
            </pre>
          ) : null}
        </>
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-secondary/50 p-4">
              <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                首次免费体验
              </p>
              <strong className="mt-1 block font-['Noto_Serif_SC',serif] text-3xl font-medium">
                {entitlement.freeTrialUsed ? "已使用" : "1 次"}
              </strong>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                三个角度完整生成并保存后才计入。
              </p>
            </div>
            <div className="rounded-2xl bg-secondary/50 p-4">
              <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                剩余次数
              </p>
              <strong className="mt-1 block font-['Noto_Serif_SC',serif] text-3xl font-medium">
                {entitlement.creditBalance}
                <small className="ml-1 text-xs font-normal text-muted-foreground">
                  次
                </small>
              </strong>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                Phase 1 次数不过期，1 元 / 次。
              </p>
            </div>
          </div>

          {entitlement.freeTrialUsed && entitlement.creditBalance === 0 ? (
            <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
              免费体验已用完，兑换次数后可继续生成。
            </p>
          ) : null}

          <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={redeem}>
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor="redeem-code" className="text-[11px] text-foreground">
                兑换码
              </Label>
              <Input
                id="redeem-code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="LG-XXXX-XXXX-XXXX"
                autoComplete="off"
                maxLength={20}
                className="h-11 rounded-xl border-input bg-background uppercase"
              />
            </div>
            <Button
              type="submit"
              disabled={busy}
              className="h-11 rounded-full bg-primary px-4 text-xs text-primary-foreground hover:bg-primary/90"
            >
              {busy ? "正在兑换…" : "兑换次数"}
            </Button>
          </form>
          <p className="mt-3 text-[11px] text-muted-foreground">
            次数包：1 元/次。{" "}
            <Link
              href="/purchase"
              className="inline-flex items-center gap-0.5 text-primary hover:underline"
            >
              查看购买方式
              <ArrowUpRight className="size-3" />
            </Link>
          </p>
        </>
      )}

      {message ? (
        <StatusMessage className="mt-4" tone={error ? "error" : "success"}>
          {message}
        </StatusMessage>
      ) : null}
    </Card>
  );
}
