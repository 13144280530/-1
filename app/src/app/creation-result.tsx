"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Bookmark,
  Copy,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  ListOrdered,
  PenLine,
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
    <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
      {icon}
      {children}
    </p>
  );
}

function ReferenceCard({ reference }: { reference: CreationReference }) {
  return (
    <li className="border-t border-border/60 pt-3 first:border-t-0 first:pt-0">
      <a
        href={reference.url}
        target="_blank"
        rel="noopener noreferrer"
        className="grid grid-cols-[64px_minmax(0,1fr)] gap-3"
      >
        <span className="flex size-16 items-center justify-center overflow-hidden rounded-xl bg-secondary">
          {reference.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Reference covers come from public note pages; the image optimizer cannot proxy the source reliably.
            <img
              src={reference.imageUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <ImageIcon className="size-5 text-muted-foreground" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block line-clamp-2 text-xs font-medium leading-5 text-foreground">
            {reference.title}
          </span>
          <span className="mt-1 block line-clamp-3 text-[11px] leading-5 text-muted-foreground">
            {reference.takeaway}
          </span>
          <span className="mt-1 block text-[10px] text-primary">
            {reference.source}
          </span>
        </span>
      </a>
    </li>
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
    <Card className="flex flex-col rounded-[24px] border-border/80 bg-card p-5 shadow-[0_16px_44px_rgba(36,42,36,.06)]">
      <div className="flex items-start justify-between gap-3">
        <span className="font-['Noto_Serif_SC',serif] text-sm text-primary">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] text-muted-foreground">
          创作角度 {index + 1}
        </span>
      </div>
      <h3 className="mt-3 font-['Noto_Serif_SC',serif] text-xl font-medium leading-7 tracking-tight">
        {angle.title}
      </h3>

      <div className="mt-4 border-t border-border/60 pt-4">
        <SectionLabel icon={<Lightbulb className="size-3" />}>
          标题 / 开场
        </SectionLabel>
        <p className="text-sm leading-6 text-foreground">{angle.opening}</p>
      </div>

      <div className="mt-4 border-t border-border/60 pt-4">
        <SectionLabel icon={<ListOrdered className="size-3" />}>
          内容结构
        </SectionLabel>
        <ol className="space-y-2">
          {angle.structure.map((item, itemIndex) => (
            <li
              key={itemIndex}
              className="flex gap-2 text-xs leading-5 text-muted-foreground"
            >
              <span className="shrink-0 text-[10px] font-medium text-primary">
                {String(itemIndex + 1).padStart(2, "0")}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-4 border-t border-border/60 pt-4">
        <SectionLabel icon={<PenLine className="size-3" />}>
          文案 / 脚本草稿
        </SectionLabel>
        <div className="whitespace-pre-wrap rounded-xl bg-secondary/55 p-3.5 text-xs leading-6 text-foreground">
          {angle.draft}
        </div>
      </div>

      <div className="mt-4 border-t border-border/60 pt-4">
        <SectionLabel icon={<ImageIcon className="size-3" />}>
          素材制作说明
        </SectionLabel>
        <ul className="space-y-1.5">
          {angle.materials.map((item, itemIndex) => (
            <li
              key={itemIndex}
              className="flex gap-2 text-xs leading-5 text-muted-foreground"
            >
              <Check className="mt-0.5 size-3 shrink-0 text-primary" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 border-t border-border/60 pt-4">
        <SectionLabel icon={<Layers className="size-3" />}>
          平台适配建议
        </SectionLabel>
        <p className="text-xs leading-6 text-muted-foreground">
          {angle.platformAdvice}
        </p>
      </div>

      <div className="mt-4 flex-1 border-t border-border/60 pt-4">
        <SectionLabel icon={<Sparkles className="size-3" />}>参考作品</SectionLabel>
        {referencesLoading ? (
          <div className="space-y-2">
            <div className="h-16 animate-pulse rounded-xl bg-secondary" />
            <div className="h-16 animate-pulse rounded-xl bg-secondary" />
          </div>
        ) : references.length === 0 ? (
          <p className="text-xs leading-5 text-muted-foreground">
            暂未找到可展示的参考作品。
          </p>
        ) : (
          <ul className="space-y-3">
            {references.map((reference) => (
              <ReferenceCard key={reference.id} reference={reference} />
            ))}
          </ul>
        )}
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
    <section id="result" className="mt-14 border-t border-border/70 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
            生成结果 · {platform} · {format}
          </p>
          <h2 className="mt-2 font-['Noto_Serif_SC',serif] text-[clamp(28px,4vw,40px)] leading-[1.18] font-medium tracking-tight">
            三个方向，打开思路。
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-secondary/70 px-3 py-1.5 text-[10px] text-primary">
          <Check className="size-3" />
          已自动保存
        </span>
      </div>

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-3">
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

      <div className="mt-6 flex flex-col gap-4 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/history"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            查看创作记录
            <ArrowUpRight className="size-3.5" />
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={onRestart}
            className="h-9 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
          >
            <Copy className="mr-1.5 size-3.5" />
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
              className="h-10 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
            >
              <Bookmark className="mr-1.5 size-3.5" />
              {busy ? "正在标记…" : "标记已发布"}
            </Button>
          )}
        </div>
      </div>

      {message ? (
        <StatusMessage
          className="mt-4"
          tone={error ? "error" : "success"}
        >
          {message}
        </StatusMessage>
      ) : null}
    </section>
  );
}
