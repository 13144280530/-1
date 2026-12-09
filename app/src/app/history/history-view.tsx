"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileText,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";

import { AppShell } from "@/components/app/app-shell";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { PageHeading } from "@/components/app/page-heading";
import { StatusMessage } from "@/components/app/status-message";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type HistoryRecord = {
  id: string;
  title: string;
  originalIdea: string;
  clarifications: unknown[];
  confirmedSummary: string;
  platform: string;
  format: string;
  angles: Array<{ title?: string; [key: string]: unknown }>;
  references: unknown[];
  isPublished: boolean;
  createdAt: string;
};

type Filter = "all" | "published" | "draft";

const filters: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "全部" },
  { value: "published", label: "已发布" },
  { value: "draft", label: "未发布" },
];

function dateLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function HistoryRecordCard({
  record,
  onDelete,
  onTogglePublished,
}: {
  record: HistoryRecord;
  onDelete: (record: HistoryRecord) => void;
  onTogglePublished: (record: HistoryRecord) => void;
}) {
  const angleTitles = record.angles
    .map((angle, index) => angle.title ?? `创作角度 ${index + 1}`)
    .slice(0, 4);

  return (
    <Card className="overflow-hidden rounded-[24px] border-border/80 bg-card p-0 shadow-[0_16px_44px_rgba(36,42,36,.05)]">
      <div className="grid sm:grid-cols-[164px_minmax(0,1fr)]">
        <div className="relative flex min-h-[150px] flex-col justify-between overflow-hidden bg-primary p-5 text-primary-foreground">
          <span
            aria-hidden
            className="absolute -right-8 -top-8 size-28 rounded-full border border-primary-foreground/15"
          />
          <span
            aria-hidden
            className="absolute -bottom-10 -left-6 size-24 rounded-full bg-accent/20 blur-2xl"
          />
          <div className="relative flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-primary-foreground/60">
            <span>{record.platform}</span>
            <span>{record.format}</span>
          </div>
          <div className="relative">
            <span className="font-['Noto_Serif_SC',serif] text-3xl">
              {String(record.angles.length).padStart(2, "0")}
            </span>
            <p className="mt-0.5 text-[11px] text-primary-foreground/60">
              个创作角度
            </p>
          </div>
        </div>

        <div className="p-5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span>{dateLabel(record.createdAt)}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px]",
                record.isPublished
                  ? "bg-primary/10 text-primary"
                  : "bg-secondary text-muted-foreground",
              )}
            >
              {record.isPublished ? "已发布" : "未发布"}
            </span>
            <span>{record.references.length} 条参考</span>
          </div>

          <h2 className="mt-2 font-['Noto_Serif_SC',serif] text-xl font-medium leading-7 tracking-tight">
            {record.title}
          </h2>
          <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-muted-foreground">
            {record.originalIdea}
          </p>
          {record.confirmedSummary ? (
            <p className="mt-3 line-clamp-2 rounded-xl bg-secondary/50 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
              {record.confirmedSummary}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-1.5">
            {angleTitles.map((title, index) => (
              <span
                key={`${record.id}-${index}`}
                className="rounded-full bg-secondary px-2.5 py-1 text-[11px] text-muted-foreground"
              >
                {title}
              </span>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
            <span className="text-[11px] text-muted-foreground">
              已自动保存完整过程
            </span>
            <div className="flex items-center gap-3 text-[11px]">
              <button
                type="button"
                onClick={() => onTogglePublished(record)}
                className="inline-flex min-h-8 items-center border-0 bg-transparent px-1.5 text-muted-foreground hover:text-primary"
              >
                {record.isPublished ? "取消发布" : "标记已发布"}
              </button>
              <button
                type="button"
                onClick={() => onDelete(record)}
                className="inline-flex min-h-8 items-center border-0 bg-transparent px-1.5 text-muted-foreground hover:text-destructive"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function HistorySkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2].map((item) => (
        <Card
          key={item}
          className="grid overflow-hidden rounded-[24px] border-border/80 bg-card p-0 sm:grid-cols-[164px_minmax(0,1fr)]"
        >
          <div className="min-h-[150px] animate-pulse bg-secondary" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-32 animate-pulse rounded-full bg-secondary" />
            <div className="h-5 w-2/3 animate-pulse rounded-full bg-secondary" />
            <div className="h-3 w-full animate-pulse rounded-full bg-secondary" />
            <div className="h-3 w-4/5 animate-pulse rounded-full bg-secondary" />
          </div>
        </Card>
      ))}
    </div>
  );
}

function EmptyHistory({ signedIn }: { signedIn: boolean }) {
  if (!signedIn) {
    return (
      <Card className="flex flex-col items-center rounded-[24px] border-border/80 bg-card px-6 py-14 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-primary">
          <FileText className="size-6" />
        </span>
        <h2 className="mt-5 font-['Noto_Serif_SC',serif] text-2xl font-medium">
          登录后查看创作记录
        </h2>
        <p className="mt-2 max-w-sm text-xs leading-6 text-muted-foreground">
          创作过程只对当前账号可见。登录后可以搜索、回看和管理自己的记录。
        </p>
        <Button asChild className="mt-5 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90">
          <Link href="/login">登录 / 注册</Link>
        </Button>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col items-center rounded-[24px] border-border/80 bg-card px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-primary">
        <Sparkles className="size-6" />
      </span>
      <h2 className="mt-5 font-['Noto_Serif_SC',serif] text-2xl font-medium">
        第一个想法，还在等你。
      </h2>
      <p className="mt-2 max-w-sm text-xs leading-6 text-muted-foreground">
        完成一次方案生成后，想法、摘要、三个角度和参考作品都会自动保存在这里。
      </p>
      <Button asChild className="mt-5 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90">
        <Link href="/">
          开始第一次创作
          <ArrowRight className="ml-1.5 size-3.5" />
        </Link>
      </Button>
    </Card>
  );
}

export function HistoryView() {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<HistoryRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadRecords = useCallback(async (search: string) => {
    setLoading(true);
    setMessage("");
    setMessageError(false);
    try {
      const response = await fetch(`/api/history?q=${encodeURIComponent(search)}`, {
        cache: "no-store",
      });
      if (response.status === 401) {
        setSignedIn(false);
        setRecords([]);
        setMessage("");
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "暂时无法加载记录。");
      setSignedIn(true);
      setRecords(result.records as HistoryRecord[]);
      setPage(1);
    } catch (caught) {
      setMessageError(true);
      setMessage(
        caught instanceof Error ? caught.message : "暂时无法加载记录。",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load records when the query changes; state updates happen after the request resolves.
    void loadRecords(submittedQuery);
  }, [loadRecords, submittedQuery]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittedQuery(query.trim());
  }

  function clearSearch() {
    setQuery("");
    setSubmittedQuery("");
  }

  async function removeRecord(record: HistoryRecord) {
    setDeleteBusy(true);
    const response = await fetch(`/api/history/${encodeURIComponent(record.id)}`, {
      method: "DELETE",
    });
    const result = await response.json();
    setDeleteBusy(false);
    if (!response.ok) {
      setMessageError(true);
      setMessage(result.message ?? "删除失败，请重试。");
      return;
    }
    setPendingDelete(null);
    await loadRecords(submittedQuery);
  }

  async function togglePublished(record: HistoryRecord) {
    const response = await fetch(`/api/history/${encodeURIComponent(record.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !record.isPublished }),
    });
    if (!response.ok) {
      setMessageError(true);
      setMessage("更新发布状态失败，请重试。");
      return;
    }
    await loadRecords(submittedQuery);
  }

  const filtered = useMemo(() => {
    return records.filter((record) => {
      if (filter === "published") return record.isPublished;
      if (filter === "draft") return !record.isPublished;
      return true;
    });
  }, [records, filter]);

  const pageSize = 5;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const publishedCount = records.filter((record) => record.isPublished).length;
  const referencesCount = records.reduce(
    (total, record) => total + record.references.length,
    0,
  );
  const isSearching = Boolean(submittedQuery);
  const noResults = !loading && filtered.length === 0;

  return (
    <AppShell active="history">
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
        <PageHeading
          eyebrow="个人空间 · 仅自己可见"
          title="创作记录"
          description="每一次想法、追问、摘要和参考作品，都完整留在这里。"
          aside={
            <div className="flex gap-6">
              {[
                { value: records.length, label: "累计创作" },
                { value: publishedCount, label: "已发布" },
                { value: referencesCount, label: "参考作品" },
              ].map((stat) => (
                <div key={stat.label}>
                  <strong className="font-['Noto_Serif_SC',serif] text-2xl font-medium">
                    {stat.value}
                  </strong>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          }
        />

        <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-3 sm:flex-row sm:items-center">
          <form onSubmit={search} className="flex min-w-0 flex-1 items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索主题、摘要或方案内容"
                aria-label="搜索创作记录"
                className="h-11 rounded-full border-border bg-background pl-9 text-sm"
              />
            </div>
            <Button
              type="submit"
              className="h-11 shrink-0 rounded-full bg-primary px-4 text-xs text-primary-foreground hover:bg-primary/90"
            >
              搜索
            </Button>
          </form>

          <div className="flex gap-1.5">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setFilter(item.value);
                  setPage(1);
                }}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[11px] transition-colors",
                  filter === item.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <Button
            asChild
            variant="outline"
            className="h-9 shrink-0 rounded-full border-border bg-background px-3.5 text-[11px] hover:bg-secondary"
          >
            <Link href="/">
              <Plus className="mr-1 size-3.5" />
              新的创作
            </Link>
          </Button>
        </div>

        {isSearching ? (
          <p className="mt-3 text-[11px] text-muted-foreground">
            「{submittedQuery}」找到 {filtered.length} 条记录 ·{" "}
            <button
              type="button"
              onClick={clearSearch}
              className="inline-flex min-h-6 items-center border-0 bg-transparent px-1 text-primary hover:underline"
            >
              清空搜索
            </button>
          </p>
        ) : null}

        {message ? (
          <StatusMessage
            tone={messageError ? "error" : "info"}
            className="mt-4"
          >
            {message}
          </StatusMessage>
        ) : null}

        <div className="mt-5">
          {loading ? (
            <HistorySkeleton />
          ) : noResults ? (
            isSearching ? (
              <Card className="flex flex-col items-center rounded-[24px] border-border/80 bg-card px-6 py-14 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-primary">
                  <Search className="size-6" />
                </span>
                <h2 className="mt-5 font-['Noto_Serif_SC',serif] text-2xl font-medium">
                  换个关键词，再试试。
                </h2>
                <p className="mt-2 max-w-sm text-xs leading-6 text-muted-foreground">
                  当前搜索没有匹配记录。可以清空搜索，或开始一个新的想法。
                </p>
                <Button
                  type="button"
                  onClick={clearSearch}
                  className="mt-5 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
                >
                  清空搜索
                </Button>
              </Card>
            ) : records.length > 0 ? (
              <Card className="flex flex-col items-center rounded-[24px] border-border/80 bg-card px-6 py-14 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-primary">
                  <FileText className="size-6" />
                </span>
                <h2 className="mt-5 font-['Noto_Serif_SC',serif] text-2xl font-medium">
                  没有{filter === "published" ? "已发布" : "未发布"}的记录。
                </h2>
                <p className="mt-2 max-w-sm text-xs leading-6 text-muted-foreground">
                  切换筛选条件，或查看全部创作记录。
                </p>
                <Button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="mt-5 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
                >
                  查看全部
                </Button>
              </Card>
            ) : (
              <EmptyHistory signedIn={signedIn} />
            )
          ) : (
            <>
              <div className="space-y-3">
                {pageItems.map((record) => (
                  <HistoryRecordCard
                    key={record.id}
                    record={record}
                    onDelete={setPendingDelete}
                    onTogglePublished={(item) => void togglePublished(item)}
                  />
                ))}
              </div>
              {pages > 1 ? (
                <div className="mt-6 flex items-center justify-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={safePage <= 1}
                    className="h-9 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
                  >
                    上一页
                  </Button>
                  <span className="text-[11px] text-muted-foreground">
                    {safePage} / {pages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPage((current) => Math.min(pages, current + 1))}
                    disabled={safePage >= pages}
                    className="h-9 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
                  >
                    下一页
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </main>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="删除这条创作记录？"
        description="记录及关联的参考作品会一并删除，无法恢复。"
        confirmLabel="删除记录"
        danger
        busy={deleteBusy}
        onConfirm={() => {
          if (pendingDelete) void removeRecord(pendingDelete);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </AppShell>
  );
}
