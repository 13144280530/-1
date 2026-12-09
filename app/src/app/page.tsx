import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";

import { AppShell } from "@/components/app/app-shell";
import { IdeationFlow } from "./ideation-flow";

const highlights = [
  "3 个差异化创作角度",
  "抖音 / 小红书参考作品",
  "全程自动保存到创作记录",
];

export default function Home() {
  return (
    <AppShell active="create">
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
        <section className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              从一个想法，开始一次创作
            </p>
            <h1 className="mt-4 max-w-[14ch] font-['Noto_Serif_SC',serif] text-[clamp(42px,6vw,72px)] leading-[1.12] font-medium tracking-tight">
              让灵感长出
              <br />
              <span className="text-primary">值得发布的内容。</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">
              说说你想做什么。我们先一起理清创作需求，再为抖音或小红书准备不同的内容方向。
            </p>
            <a
              href="#studio"
              className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              开始创作
              <ArrowUpRight className="ml-1.5 size-3.5" />
            </a>
          </div>

          <div className="rounded-[24px] border border-border/80 bg-card p-5 shadow-[0_18px_50px_rgba(36,42,36,.07)]">
            <div className="flex items-center gap-2 text-[11px] font-medium text-primary">
              <Sparkles className="size-3.5" />
              创作工作台
            </div>
            <ul className="mt-4 space-y-2.5">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"
                >
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent ring-2 ring-primary/10" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-border/70 pt-3 text-[11px] leading-5 text-muted-foreground">
              首次完整方案免费；生成失败不扣次数。
            </p>
          </div>
        </section>

        <IdeationFlow />

        <section className="mt-16 border-t border-border/70 pt-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                你的创作记录
              </p>
              <h2 className="mt-2 font-['Noto_Serif_SC',serif] text-[clamp(26px,4vw,38px)] leading-[1.2] font-medium tracking-tight">
                每一次灵感，都有迹可循。
              </h2>
            </div>
            <div className="sm:text-right">
              <p className="max-w-xs text-xs leading-6 text-muted-foreground">
                登录后自动保存创作过程，随时搜索、回看或删除。
              </p>
              <Link
                href="/history"
                className="mt-3 inline-flex min-h-8 items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                查看我的记录
                <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </AppShell>
  );
}
