"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  ListOrdered,
  PenLine,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import { StatusMessage } from "@/components/app/status-message";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CreationAngle } from "@/lib/creation";
import type { CreationReference } from "@/lib/references";

function SectionLabel({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
      {icon}
      {children}
    </p>
  );
}

function ReferenceCard({ reference }: { reference: CreationReference }) {
  return (
    <a
      href={reference.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group overflow-hidden rounded-2xl border border-border/80 bg-background transition-colors hover:border-primary/40"
    >
      <span className="block aspect-[16/10] overflow-hidden bg-secondary">
        {reference.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Reference covers come from public note pages; the image optimizer cannot proxy the source reliably.
          <img
            src={reference.imageUrl}
            alt={reference.title}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <span className="flex size-full items-center justify-center text-muted-foreground">
            <ImageIcon className="size-6" />
          </span>
        )}
      </span>
      <span className="block p-3.5">
        <span className="block text-[11px] font-medium text-primary">
          {reference.source}
        </span>
        <span className="mt-1 block line-clamp-2 text-xs font-medium leading-5 text-foreground">
          {reference.title}
        </span>
        <span className="mt-1 block line-clamp-2 text-[11px] leading-5 text-muted-foreground">
          {reference.takeaway}
        </span>
      </span>
    </a>
  );
}

function AngleCard({
  angle,
  index,
  references,
  referencesLoading,
}: {
  angle: CreationAngle;
  index: number;
  references: CreationReference[];
  referencesLoading: boolean;
}) {
  return (
    <Card className="overflow-hidden rounded-[28px] border-border/80 bg-card p-0 shadow-[0_20px_56px_rgba(36,42,36,.07)]">
      <header className="flex flex-col gap-5 border-b border-border/70 bg-secondary/35 p-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex gap-4">
          <span className="shrink-0 font-['Noto_Serif_SC',serif] text-4xl font-medium leading-none text-primary/45">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              创作角度 {index + 1}
            </p>
            <h3 className="mt-2 font-['Noto_Serif_SC',serif] text-[clamp(22px,2.4vw,30px)] leading-[1.2] font-medium tracking-tight">
              {angle.title}
            </h3>
          </div>
        </div>
        <div className="flex max-w-xs flex-wrap gap-1.5 sm:justify-end">
          {angle.searchKeywords.slice(0, 3).map((keyword) => (
            <span
              key={keyword}
              className="rounded-full bg-card px-2.5 py-1 text-[11px] text-muted-foreground"
            >
              {keyword}
            </span>
          ))}
        </div>
      </header>

      <div className="grid gap-7 p-6 lg:grid-cols-2">
        <section>
          <SectionLabel icon={<ListOrdered className="size-3.5" />}>
            内容结构
          </SectionLabel>
          <ol className="space-y-2.5">
            {angle.structure.map((item, itemIndex) => (
              <li
                key={itemIndex}
                className="flex gap-3 text-sm leading-6 text-muted-foreground"
              >
                <span className="shrink-0 text-[11px] font-semibold text-primary">
                  {String(itemIndex + 1).padStart(2, "0")}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <SectionLabel icon={<Lightbulb className="size-3.5" />}>
            标题 / 开场
          </SectionLabel>
          <p className="text-sm leading-7 text-foreground">{angle.opening}</p>
        </section>

        <section>
          <SectionLabel icon={<ImageIcon className="size-3.5" />}>
            素材制作说明
          </SectionLabel>
          <ul className="space-y-2">
            {angle.materials.map((item, itemIndex) => (
              <li
                key={itemIndex}
                className="flex gap-2.5 text-sm leading-6 text-muted-foreground"
              >
                <Check className="mt-1 size-3.5 shrink-0 text-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionLabel icon={<PenLine className="size-3.5" />}>
            文案 / 脚本草稿
          </SectionLabel>
          <div className="whitespace-pre-wrap rounded-2xl bg-secondary/55 p-4 text-sm leading-7 text-foreground">
            {angle.draft}
          </div>
        </section>

        <section className="lg:col-span-2">
          <SectionLabel icon={<Layers className="size-3.5" />}>
            平台适配建议
          </SectionLabel>
          <p className="text-sm leading-7 text-muted-foreground">
            {angle.platformAdvice}
          </p>
        </section>

        <section className="border-t border-border/70 pt-6 lg:col-span-2">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <SectionLabel icon={<Sparkles className="size-3.5" />}>
                参考作品
              </SectionLabel>
              <p className="text-xs leading-5 text-muted-foreground">
                公开来源 · 仅供借鉴，不替代原创
              </p>
            </div>
            <span className="text-[11px] text-muted-foreground">
              {referencesLoading ? "正在检索" : `${references.length} 条`}
            </span>
          </div>

          {referencesLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="overflow-hidden rounded-2xl border border-border/70"
                >
                  <div className="aspect-[16/10] animate-pulse bg-secondary" />
                  <div className="space-y-2 p-3.5">
                    <div className="h-3 w-2/3 animate-pulse rounded-full bg-secondary" />
                    <div className="h-3 w-full animate-pulse rounded-full bg-secondary" />
                  </div>
                </div>
              ))}
            </div>
          ) : references.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border bg-secondary/30 px-4 py-6 text-center text-xs leading-5 text-muted-foreground">
              暂未找到可展示的参考作品，方案仍可正常使用。
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {references.map((reference) => (
                <ReferenceCard key={reference.id} reference={reference} />
              ))}
            </div>
          )}
        </section>
      </div>
    </Card>
  );
}

export function CreationResult({
  angles,
  recordId,
  platform,
  format,
  references,
  referencesLoading,
  referencesNotice,
  onRestart,
}: {
  angles: CreationAngle[];
  recordId: string;
  platform: string;
  format: string;
  references: CreationReference[];
  referencesLoading: boolean;
  referencesNotice: string;
  onRestart: () => void;
}) {
  const [published, setPublished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function markPublished() {
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch(`/api/history/${encodeURIComponent(recordId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "标记失败，请重试。");
      setPublished(true);
      setMessage("已标记为已发布。");
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "标记失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="result"
      className="mt-16 scroll-mt-28 border-t border-border/70 pt-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            生成结果 · {platform} · {format}
          </p>
          <h2 className="mt-2 font-['Noto_Serif_SC',serif] text-[clamp(30px,4vw,44px)] leading-[1.16] font-medium tracking-tight">
            三个方向，打开思路。
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-secondary/70 px-3 py-1.5 text-[11px] text-primary">
          <Check className="size-3.5" />
          已自动保存
        </span>
      </div>

      <div className="mt-7 space-y-5">
        {angles.map((angle, index) => (
          <AngleCard
            key={`${angle.title}-${index}`}
            angle={angle}
            index={index}
            references={references.filter(
              (reference) => reference.angleIndex === index,
            )}
            referencesLoading={referencesLoading}
          />
        ))}
      </div>

      {referencesNotice ? (
        <StatusMessage className="mt-4" tone="info">
          {referencesNotice}
        </StatusMessage>
      ) : null}

      <div className="mt-7 flex flex-col gap-4 border-t border-border/70 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/history"
            className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            查看创作记录
            <ArrowUpRight className="size-3.5" />
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={onRestart}
            className="h-10 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
          >
            <RefreshCw className="mr-1.5 size-3.5" />
            再创作一个
          </Button>
        </div>
        <div className="flex items-center gap-3">
          {published ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              <Check className="size-3.5" />
              已发布
            </span>
          ) : (
            <Button
              type="button"
              onClick={() => void markPublished()}
              disabled={busy}
              className="h-11 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
            >
              <Bookmark className="mr-1.5 size-3.5" />
              {busy ? "正在标记…" : "标记已发布"}
            </Button>
          )}
        </div>
      </div>

      {message ? (
        <StatusMessage className="mt-4" tone={error ? "error" : "success"}>
          {message}
        </StatusMessage>
      ) : null}
    </section>
  );
}
