"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Play,
  RefreshCw,
  Sparkles,
  Video,
} from "lucide-react";

import { StatusMessage } from "@/components/app/status-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CreationAngle } from "@/lib/creation";
import type { CreationReference } from "@/lib/references";
import { cn } from "@/lib/utils";
import { CreationResult } from "./creation-result";

type Clarification = { question: string; answer: string };
type Phase = "idea" | "clarifying" | "summary" | "confirmed" | "result";

type ClarifyResponse = {
  status: "question" | "summary";
  question?: string;
  summary?: string;
  message?: string;
  code?: string;
};

const MAX_CLARIFICATIONS = 4;

const phaseInfo: Record<
  Phase,
  { eyebrow: string; title: ReactNode; description: string }
> = {
  idea: {
    eyebrow: "第 01 步 / 共 04 步",
    title: (
      <>
        先把那个
        <br />
        模糊的念头说出来。
      </>
    ),
    description:
      "一句话也可以。我们会追问与你的创作真正相关的问题，而不是让你填一堆表单。",
  },
  clarifying: {
    eyebrow: "第 02 步 / 共 04 步 · 补充想法",
    title: (
      <>
        只问会改变
        <br />
        方案的问题。
      </>
    ),
    description:
      "最多两三问。你可以直接回答，也可以随时跳过，自己修改摘要。",
  },
  summary: {
    eyebrow: "第 03 步 / 共 04 步 · 确认需求",
    title: (
      <>
        这是我对
        <br />
        你想法的理解。
      </>
    ),
    description:
      "摘要里的每一句都可以改。确认之后，我们才会进入方向选择。",
  },
  confirmed: {
    eyebrow: "第 04 步 / 共 04 步 · 选择方向",
    title: (
      <>
        方向选好，
        <br />
        就可以准备内容了。
      </>
    ),
    description:
      "平台和形式会改变结构、开场和素材建议。选完就可以生成三个角度。",
  },
  result: {
    eyebrow: "生成结果 · 已自动保存",
    title: (
      <>
        方案已生成，
        <br />
        往下查看。
      </>
    ),
    description:
      "三个角度、素材建议和参考作品都已经保存到创作记录。",
  },
};

const stepLabels = ["想法", "澄清", "摘要", "方向"];

function FlowStepper({ phase }: { phase: Phase }) {
  const current = {
    idea: 0,
    clarifying: 1,
    summary: 2,
    confirmed: 3,
    result: 4,
  }[phase];

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:gap-3">
      {stepLabels.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <div key={label} className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <span
              className={cn(
                "flex items-center gap-1.5 text-[11px]",
                done
                  ? "text-muted-foreground"
                  : active
                    ? "font-medium text-foreground"
                    : "text-muted-foreground/60",
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full border text-[10px]",
                  done
                    ? "border-primary bg-primary text-primary-foreground"
                    : active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground",
                )}
              >
                {done ? <Check className="size-2.5" /> : index + 1}
              </span>
              {label}
            </span>
            {index < stepLabels.length - 1 ? (
              <span
                className={cn(
                  "h-px w-4 sm:w-8",
                  index < current ? "bg-primary/40" : "bg-border",
                )}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function AddonLinks({
  needsLogin,
  needsCredits,
}: {
  needsLogin: boolean;
  needsCredits: boolean;
}) {
  if (!needsLogin && !needsCredits) return null;
  return (
    <span className="mt-1 block">
      {needsLogin ? (
        <Link
          href="/login"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-2"
        >
          去登录 / 注册（新标签页）
        </Link>
      ) : null}
      {needsCredits ? (
        <Link
          href="/account#credits"
          className="ml-2 font-medium text-primary underline underline-offset-2"
        >
          查看次数 / 兑换
        </Link>
      ) : null}
    </span>
  );
}

export function IdeationFlow() {
  const [idea, setIdea] = useState("");
  const [clarifications, setClarifications] = useState<Clarification[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [summary, setSummary] = useState("");
  const [phase, setPhase] = useState<Phase>("idea");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [needsCredits, setNeedsCredits] = useState(false);
  const [platform, setPlatform] = useState("");
  const [format, setFormat] = useState("");
  const [preferences, setPreferences] = useState({ tone: "", audience: "" });
  const [generating, setGenerating] = useState(false);
  const [angles, setAngles] = useState<CreationAngle[] | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [references, setReferences] = useState<CreationReference[]>([]);
  const [referencesLoading, setReferencesLoading] = useState(false);
  const [referencesNotice, setReferencesNotice] = useState("");

  async function requestClarification(
    answered: Clarification[],
    action: "continue" | "summary",
  ) {
    const response = await fetch("/api/ideation/clarify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idea: idea.trim(), clarifications: answered, action }),
    });
    const result = (await response.json().catch(() => ({}))) as ClarifyResponse;

    if (response.status === 401) {
      setNeedsLogin(true);
      throw new Error(
        "登录后才能开始梳理。创作过程会保存在你的账号里；建议在新标签页登录后回到本页继续。",
      );
    }
    if (!response.ok) {
      throw new Error(result.message ?? "暂时无法梳理创作想法，请稍后重试。");
    }
    if (result.status === "question" && !result.question?.trim()) {
      throw new Error("没有收到有效的追问，请重试。");
    }
    if (result.status === "summary" && !result.summary?.trim()) {
      throw new Error("没有收到有效的需求摘要，请重试。");
    }
    return result;
  }

  function applyResult(result: ClarifyResponse, answered: Clarification[]) {
    setClarifications(answered);
    setError("");
    if (result.status === "summary") {
      setSummary(result.summary?.trim() ?? "");
      setCurrentQuestion("");
      setAnswer("");
      setPhase("summary");
      return;
    }
    setCurrentQuestion(result.question?.trim() ?? "");
    setAnswer("");
    setPhase("clarifying");
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedIdea = idea.trim();
    if (!trimmedIdea) {
      setError("先写下你的创作想法，我们再一起梳理。");
      return;
    }
    if (trimmedIdea.length > 5000) {
      setError("想法最多 5000 字，请精简后再试。");
      return;
    }
    setBusy(true);
    setError("");
    setNeedsLogin(false);
    try {
      const result = await requestClarification([], "continue");
      applyResult(result, []);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "暂时无法梳理创作想法，请稍后重试。",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedAnswer = answer.trim();
    if (!trimmedAnswer) {
      setError("写下一句回答，或直接用「整理摘要」结束追问。");
      return;
    }
    if (trimmedAnswer.length > 2000) {
      setError("回答最多 2000 字，请精简后再试。");
      return;
    }
    const next = [...clarifications, { question: currentQuestion, answer: trimmedAnswer }];
    setBusy(true);
    setError("");
    try {
      const result = await requestClarification(next, "continue");
      applyResult(result, next);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "暂时无法继续追问，请稍后重试。",
      );
    } finally {
      setBusy(false);
    }
  }

  async function summarize() {
    setBusy(true);
    setError("");
    try {
      const result = await requestClarification(clarifications, "summary");
      applyResult(result, clarifications);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "暂时无法整理需求摘要，请稍后重试。",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmSummary() {
    if (!summary.trim()) {
      setError("需求摘要不能为空，请补充后再确认。");
      return;
    }
    setError("");
    setPhase("confirmed");
    try {
      const response = await fetch("/api/account/preferences", { cache: "no-store" });
      if (!response.ok) return;
      const result = (await response.json()) as {
        defaultPlatform?: string;
        defaultFormat?: string;
        tone?: string;
        audience?: string;
      };
      setPlatform((current) => current || result.defaultPlatform || "");
      setFormat((current) => current || result.defaultFormat || "");
      setPreferences({ tone: result.tone ?? "", audience: result.audience ?? "" });
    } catch {
      // Preferences are optional; the creation flow stays usable without them.
    }
  }

  async function loadReferences(id: string) {
    setReferencesLoading(true);
    setReferencesNotice("");
    try {
      const response = await fetch("/api/references", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordId: id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message ?? "参考作品检索失败。");
      setReferences(
        Array.isArray(result.references)
          ? (result.references as CreationReference[])
          : [],
      );
      setReferencesNotice(typeof result.notice === "string" ? result.notice : "");
    } catch (caught) {
      setReferences([]);
      setReferencesNotice(
        caught instanceof Error
          ? caught.message
          : "参考作品检索暂时不可用，方案仍可正常使用。",
      );
    } finally {
      setReferencesLoading(false);
    }
  }

  async function generate() {
    if (!platform || !format) {
      setError("请先选择平台和形式。");
      return;
    }
    setGenerating(true);
    setError("");
    setNeedsLogin(false);
    setNeedsCredits(false);
    try {
      const response = await fetch("/api/ideation/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalIdea: idea.trim(),
          clarifications,
          confirmedSummary: summary.trim(),
          platform,
          format,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setNeedsLogin(true);
        throw new Error("登录状态已失效，请重新登录后再生成方案。");
      }
      if (response.status === 402 || result.code === "PAYMENT_REQUIRED") {
        setNeedsCredits(true);
        throw new Error(result.message ?? "首次体验已用完，请兑换次数后继续。");
      }
      if (!response.ok) {
        throw new Error(result.message ?? "暂时无法生成方案，请稍后重试。");
      }
      if (
        !Array.isArray(result.angles) ||
        result.angles.length !== 3 ||
        typeof result.recordId !== "string"
      ) {
        throw new Error("生成结果不完整，请重试。");
      }
      setAngles(result.angles as CreationAngle[]);
      setRecordId(result.recordId);
      setPhase("result");
      void loadReferences(result.recordId);
      setTimeout(
        () =>
          document.getElementById("result")?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          }),
        120,
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "暂时无法生成方案，请稍后重试。",
      );
    } finally {
      setGenerating(false);
    }
  }

  function reset() {
    setPhase("idea");
    setClarifications([]);
    setCurrentQuestion("");
    setAnswer("");
    setSummary("");
    setError("");
    setNeedsLogin(false);
    setNeedsCredits(false);
    setPlatform("");
    setFormat("");
    setPreferences({ tone: "", audience: "" });
    setGenerating(false);
    setAngles(null);
    setRecordId(null);
    setReferences([]);
    setReferencesLoading(false);
    setReferencesNotice("");
  }

  const info = phaseInfo[phase];

  const errorBlock = error ? (
    <StatusMessage tone="error" className="mt-4">
      <span>
        {error}
        <AddonLinks needsLogin={needsLogin} needsCredits={needsCredits} />
      </span>
    </StatusMessage>
  ) : null;

  return (
    <>
      <section
        id="studio"
        className="mt-10 scroll-mt-24 rounded-[28px] border border-border/80 bg-card p-5 shadow-[0_24px_70px_rgba(36,42,36,.08)] sm:p-7 lg:p-9"
      >
        <FlowStepper phase={phase} />

        <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-10">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              {info.eyebrow}
            </p>
            <h2 className="mt-3 font-['Noto_Serif_SC',serif] text-[clamp(27px,3vw,36px)] leading-[1.16] font-medium tracking-tight">
              {info.title}
            </h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">
              {info.description}
            </p>

            {phase !== "idea" ? (
              <div className="mt-5 rounded-2xl border border-border/70 bg-secondary/40 p-4">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  你的想法
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-6 text-foreground">
                  {idea}
                </p>
                <button
                  type="button"
                  onClick={reset}
                  disabled={busy || generating}
                  className="mt-2 inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[11px] text-primary hover:underline disabled:opacity-50"
                >
                  <RefreshCw className="size-3" />
                  换一个想法
                </button>
              </div>
            ) : null}
          </div>

          <div>
            {phase === "idea" ? (
              <form onSubmit={start} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="idea" className="text-xs text-foreground">
                    你的想法
                  </Label>
                  <Textarea
                    id="idea"
                    value={idea}
                    onChange={(event) => setIdea(event.target.value)}
                    maxLength={5000}
                    disabled={busy}
                    placeholder="例如：我想分享第一次独自旅行的经验，但不知道从哪里讲起……"
                    className="min-h-[190px] border-input bg-background text-[15px] leading-7"
                  />
                  <p className="text-[11px] leading-5 text-muted-foreground">
                    不需要一次想完整，后面可以继续补充。
                  </p>
                </div>
                <div className="flex justify-end border-t border-border/70 pt-4">
                  <Button
                    type="submit"
                    disabled={busy}
                    className="h-10 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        正在梳理…
                      </>
                    ) : (
                      <>
                        开始梳理
                        <ArrowUpRight className="ml-1.5 size-3.5" />
                      </>
                    )}
                  </Button>
                </div>
                {errorBlock}
              </form>
            ) : null}

            {phase === "clarifying" ? (
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl border border-border/70 bg-secondary/30 p-4">
                  <div className="flex items-center justify-between gap-4 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1.5 text-foreground">
                      <MessageCircle className="size-3.5 text-primary" />
                      补充想法
                    </span>
                    <span>最多 {MAX_CLARIFICATIONS} 问</span>
                  </div>
                  <div className="mt-4 max-h-[360px] space-y-3 overflow-y-auto pr-1">
                    <div className="flex gap-2.5">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Sparkles className="size-3.5" />
                      </span>
                      <div className="rounded-2xl rounded-tl-md bg-card px-4 py-3 text-xs leading-6 text-foreground">
                        我会围绕你的想法问两三个问题。只问会影响方案的事。
                      </div>
                    </div>
                    {clarifications.map((item, index) => (
                      <div key={index} className="space-y-3">
                        <div className="flex justify-end">
                          <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-primary px-4 py-3 text-xs leading-6 text-primary-foreground">
                            {item.answer}
                          </div>
                        </div>
                        <div className="flex gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Sparkles className="size-3.5" />
                          </span>
                          <div className="rounded-2xl rounded-tl-md bg-card px-4 py-3 text-xs leading-6 text-foreground">
                            {item.question}
                          </div>
                        </div>
                      </div>
                    ))}
                    {currentQuestion ? (
                      <div className="flex gap-2.5">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Sparkles className="size-3.5" />
                        </span>
                        <div className="rounded-2xl rounded-tl-md bg-accent/40 px-4 py-3 text-xs leading-6 text-foreground">
                          {currentQuestion}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                <form onSubmit={submitAnswer} className="flex flex-col gap-3">
                  <Textarea
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    maxLength={2000}
                    rows={3}
                    disabled={busy}
                    placeholder="写一句就好；不想回答时可以直接整理摘要。"
                    className="min-h-[96px] border-input bg-background text-sm"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void summarize()}
                      disabled={busy}
                      className="h-9 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
                    >
                      整理摘要
                    </Button>
                    <Button
                      type="submit"
                      disabled={busy}
                      className="h-9 rounded-full bg-primary px-4 text-xs text-primary-foreground hover:bg-primary/90"
                    >
                      {busy ? "正在整理…" : "提交回答"}
                      <ArrowUpRight className="ml-1.5 size-3.5" />
                    </Button>
                  </div>
                </form>
                {errorBlock}
              </div>
            ) : null}

            {phase === "summary" ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-4 text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground">需求摘要 · 可修改</span>
                  <span>确认后进入下一步</span>
                </div>
                <Textarea
                  value={summary}
                  onChange={(event) => setSummary(event.target.value)}
                  rows={9}
                  className="min-h-[230px] border-input bg-background text-sm leading-7"
                />
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={reset}
                    disabled={busy}
                    className="h-9 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
                  >
                    重新开始
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void confirmSummary()}
                    disabled={busy}
                    className="h-9 rounded-full bg-primary px-4 text-xs text-primary-foreground hover:bg-primary/90"
                  >
                    确认并继续
                    <ArrowRight className="ml-1.5 size-3.5" />
                  </Button>
                </div>
                {errorBlock}
              </div>
            ) : null}

            {phase === "confirmed" ? (
              generating ? (
                <div className="rounded-2xl border border-border/70 bg-secondary/30 p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Loader2 className="size-5 animate-spin" />
                    </span>
                    <div>
                      <p className="text-sm font-medium">正在生成三个角度…</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        可以离开页面，生成会在后台继续。
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 space-y-2.5">
                    <div className="h-3 w-2/3 animate-pulse rounded-full bg-background" />
                    <div className="h-3 w-full animate-pulse rounded-full bg-background" />
                    <div className="h-3 w-4/5 animate-pulse rounded-full bg-background" />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-5">
                  <div className="rounded-2xl border border-border/70 bg-secondary/40 p-4 text-xs leading-6 text-muted-foreground">
                    {summary}
                  </div>

                  <div>
                    <p className="mb-2 text-[11px] font-medium text-foreground">平台</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {[
                        { value: "抖音", icon: Play, note: "沉浸式推荐，前 3 秒决定去留" },
                        { value: "小红书", icon: Bookmark, note: "搜索、收藏与发现流，适合清单" },
                      ].map((item) => {
                        const selected = platform === item.value;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => setPlatform(item.value)}
                            disabled={generating}
                            className={cn(
                              "flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors",
                              selected
                                ? "border-primary bg-secondary/70"
                                : "border-border bg-background hover:border-primary/40",
                            )}
                          >
                            <span
                              className={cn(
                                "flex size-9 shrink-0 items-center justify-center rounded-xl",
                                selected
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-secondary text-muted-foreground",
                              )}
                            >
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-medium">
                                {item.value}
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">
                                {item.note}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "ml-auto mt-0.5 flex size-4 items-center justify-center rounded-full border",
                                selected
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border",
                              )}
                            >
                              {selected ? <Check className="size-2.5" /> : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[11px] font-medium text-foreground">形式</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {[
                        { value: "图文", icon: ImageIcon, note: "封面 + 6–9 张内页" },
                        { value: "视频", icon: Video, note: "30–60 秒旁白或口播" },
                      ].map((item) => {
                        const selected = format === item.value;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => setFormat(item.value)}
                            disabled={generating}
                            className={cn(
                              "flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors",
                              selected
                                ? "border-primary bg-secondary/70"
                                : "border-border bg-background hover:border-primary/40",
                            )}
                          >
                            <span
                              className={cn(
                                "flex size-9 shrink-0 items-center justify-center rounded-xl",
                                selected
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-secondary text-muted-foreground",
                              )}
                            >
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-medium">
                                {item.value}
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">
                                {item.note}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "ml-auto mt-0.5 flex size-4 items-center justify-center rounded-full border",
                                selected
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border",
                              )}
                            >
                              {selected ? <Check className="size-2.5" /> : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-xl bg-secondary/50 px-3.5 py-2.5 text-[11px] leading-5 text-muted-foreground">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span>
                      平台与形式会随已确认的摘要一起用于方案生成；生成后会自动保存到创作记录。
                      {preferences.tone || preferences.audience
                        ? ` 创作偏好：${[preferences.tone, preferences.audience].filter(Boolean).join(" · ")}。`
                        : ""}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
                    <button
                      type="button"
                      onClick={() => setPhase("summary")}
                      disabled={generating}
                      className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
                    >
                      <ArrowLeft className="size-3.5" />
                      修改摘要
                    </button>
                    <Button
                      type="button"
                      onClick={() => void generate()}
                      disabled={!platform || !format || generating}
                      className="h-10 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
                    >
                      {generating ? (
                        <>
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                          正在生成…
                        </>
                      ) : (
                        <>
                          生成方案
                          <Sparkles className="ml-1.5 size-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                  {errorBlock}
                </div>
              )
            ) : null}

            {phase === "result" ? (
              <div className="rounded-2xl border border-primary/20 bg-secondary/40 p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-primary">
                  <Check className="size-4" />
                  方案已生成并自动保存
                </div>
                <p className="mt-3 text-sm leading-7 text-foreground">{summary}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="rounded-full bg-card px-2.5 py-1">{platform}</span>
                  <span className="rounded-full bg-card px-2.5 py-1">{format}</span>
                  <Link
                    href="/history"
                    className="ml-auto inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    查看创作记录
                    <ArrowUpRight className="size-3" />
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {phase === "result" && angles && recordId ? (
        <CreationResult
          angles={angles}
          recordId={recordId}
          platform={platform}
          format={format}
          references={references}
          referencesLoading={referencesLoading}
          referencesNotice={referencesNotice}
          onRestart={reset}
        />
      ) : null}
    </>
  );
}
