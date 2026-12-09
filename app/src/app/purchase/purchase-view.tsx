"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Copy, ShieldCheck } from "lucide-react";

import { AppShell } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { PurchaseQr } from "./purchase-qr";

const packages = [5, 10, 20];

export function PurchaseView({
  qrPath,
  contact,
}: {
  qrPath: string;
  contact?: string;
}) {
  const { data: session } = authClient.useSession();
  const phoneNumber = (session?.user as { phoneNumber?: string | null } | undefined)
    ?.phoneNumber;
  const last4 = phoneNumber?.replace(/\D/g, "").slice(-4) ?? "";
  const [qty, setQty] = useState(10);
  const [copied, setCopied] = useState(false);
  const [qrMissing, setQrMissing] = useState(false);
  const markMissing = useCallback(() => setQrMissing(true), []);

  async function copyNote() {
    const note = `灵感工坊 ${qty} 次${last4 ? ` 付款备注 ${last4}` : ""}`;
    try {
      await navigator.clipboard.writeText(note);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <AppShell active="purchase">
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                购买次数 · 人工开通
              </p>
              <h1 className="mt-4 max-w-[14ch] font-['Noto_Serif_SC',serif] text-[clamp(36px,5vw,58px)] leading-[1.16] font-medium tracking-tight">
                1 元一次，
                <br />
                把想法变成方案。
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">
                {qrMissing
                  ? "当前收款码尚未配置完成。请联系管理员获取收款码后再付款；在线自动支付尚未开放。"
                  : "当前为人工开通：用支付宝收款码付款后联系管理员，确认到账后发放兑换码。在线自动支付尚未开放。"}
              </p>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/70 px-4 py-3.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="text-[11px] leading-5 text-muted-foreground">
                {qrMissing
                  ? "收款码配置完成后再付款。页面外的付款链接都不要相信。"
                  : "只信本页二维码。页面外的付款链接都不要相信。"}
              </p>
            </div>
          </div>

          <div className="mt-10 grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
            <Card className="rounded-[28px] border-border/80 bg-card p-6 shadow-[0_24px_70px_rgba(36,42,36,.08)] sm:p-8">
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                选择次数
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {packages.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setQty(item)}
                    className={cn(
                      "flex items-baseline justify-center gap-1 rounded-2xl border px-3 py-4 transition-colors",
                      qty === item
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-primary/40",
                    )}
                  >
                    <strong className="text-2xl font-semibold tracking-tight">
                      {item}
                    </strong>
                    <span
                      className={cn(
                        "text-xs",
                        qty === item
                          ? "text-primary-foreground/70"
                          : "text-muted-foreground",
                      )}
                    >
                      次
                    </span>
                    <em
                      className={cn(
                        "ml-2 text-[10px] not-italic",
                        qty === item
                          ? "text-primary-foreground/60"
                          : "text-muted-foreground",
                      )}
                    >
                      ¥{item}
                    </em>
                  </button>
                ))}
              </div>

              <div className="mt-6 flex items-baseline justify-between border-b border-border/70 pb-5">
                <span className="text-sm text-muted-foreground">合计</span>
                <strong className="text-4xl font-semibold tracking-tight">
                  ¥{qty}
                  <small className="ml-1 text-xs font-normal text-muted-foreground">
                    / {qty} 次
                  </small>
                </strong>
              </div>

              <ol className="mt-5 space-y-3">
                <li className="flex gap-3 text-[13px] leading-6">
                  <span className="pt-0.5 text-[10px] font-semibold text-primary">
                    01
                  </span>
                  <span>
                    {qrMissing
                      ? "收款码暂未配置，请先联系管理员获取，确认后再付款。"
                      : "扫描右侧二维码付款，金额 = 次数 × 1 元。"}
                  </span>
                </li>
                <li className="flex gap-3 text-[13px] leading-6">
                  <span className="pt-0.5 text-[10px] font-semibold text-primary">
                    02
                  </span>
                  <span>
                    {`付款备注填写手机号后四位${last4 ? `（${last4}）` : ""}或账号昵称。`}
                  </span>
                </li>
                <li className="flex gap-3 text-[13px] leading-6">
                  <span className="pt-0.5 text-[10px] font-semibold text-primary">
                    03
                  </span>
                  <span>付款后联系管理员，发送付款截图或订单号。</span>
                </li>
                <li className="flex gap-3 text-[13px] leading-6">
                  <span className="pt-0.5 text-[10px] font-semibold text-primary">
                    04
                  </span>
                  <span>
                    管理员确认后发放兑换码，在「次数与兑换」中使用。
                  </span>
                </li>
              </ol>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                {!qrMissing ? (
                  <Button
                    type="button"
                    onClick={copyNote}
                    className="h-11 rounded-full bg-primary px-5 text-primary-foreground hover:bg-primary/90"
                  >
                    {copied ? (
                      <Check className="mr-1.5 size-4" />
                    ) : (
                      <Copy className="mr-1.5 size-4" />
                    )}
                    {copied ? "已复制" : "复制付款备注"}
                  </Button>
                ) : null}
                <Button
                  asChild
                  variant="outline"
                  className="h-11 rounded-full border-border bg-background px-5 hover:bg-secondary"
                >
                  <Link href="/account#credits">
                    去兑换次数
                    <ArrowUpRight className="ml-1.5 size-4" />
                  </Link>
                </Button>
              </div>

              <p className="mt-5 text-[10px] leading-5 text-muted-foreground">
                响应时间：工作日 24 小时内。若超过 24 小时未收到兑换码，请再次联系管理员并提供付款截图。次数不过期。
              </p>
            </Card>

            <Card className="rounded-[28px] border-border/80 bg-card p-6 text-center shadow-[0_24px_70px_rgba(36,42,36,.08)] lg:sticky lg:top-8">
              <div className="mx-auto w-full max-w-[300px] rounded-2xl border border-border/70 bg-white p-4">
                <PurchaseQr src={qrPath} onMissing={markMissing} />
              </div>
              <p className="mt-4 text-sm font-semibold">
                {qrMissing ? "支付宝收款码 · 待配置" : "支付宝收款码"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {contact ? `付款后联系：${contact}` : "付款后请联系管理员开通。"}
              </p>
              <p className="mt-4 border-t border-border/70 pt-4 text-[10px] leading-5 text-muted-foreground">
                {qrMissing
                  ? "配置好收款码和联系方式后，再引导用户付款。"
                  : "正式经营请使用经营收款码。当前个人码仅建议小范围测试。"}
              </p>
            </Card>
          </div>

          <section className="mt-10 grid gap-6 border-t border-border/70 pt-8 sm:grid-cols-3">
            <div>
              <h2 className="text-sm font-semibold">退款与兑换规则</h2>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                兑换码只展示一次，请妥善保存。已兑换的次数不支持退款；未使用的兑换码可在作废前联系管理员。Phase 1 次数不过期。
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold">响应与核对</h2>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                人工确认到账后发放兑换码，不声称自动到账。若付款后超过页面说明的响应时间仍未收到兑换码，请提供付款截图人工核对。
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold">先免费试一次</h2>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                每个已激活账号首次完整方案免费。三个角度完整生成并保存后才计入；生成失败不扣次数。
              </p>
            </div>
          </section>

          <p className="mt-10 text-[10px] leading-5 text-muted-foreground">
            价格与规则如有调整，以管理员说明为准。灵感工坊不会通过页面外的链接收款。
          </p>
      </main>
    </AppShell>
  );
}
