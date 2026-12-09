import type { ReactNode } from "react";
import Link from "next/link";
import { Asterisk } from "lucide-react";

import { AccountLink } from "@/components/app/account-link";
import { cn } from "@/lib/utils";

type ActiveNav = "create" | "history" | "purchase" | "account";

const navItems: Array<{ key: ActiveNav; href: string; label: string }> = [
  { key: "create", href: "/", label: "创作" },
  { key: "history", href: "/history", label: "创作记录" },
  { key: "purchase", href: "/purchase", label: "购买次数" },
];

export function AppHeader({ active }: { active: ActiveNav }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-[76px] w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Asterisk className="size-4" />
          </span>
          <span className="text-sm font-semibold tracking-tight">
            灵感工坊
          </span>
          <span className="hidden text-[11px] tracking-[0.08em] text-muted-foreground sm:inline">
            / 创作工作台
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active === item.key ? "page" : undefined}
              className={cn(
                "rounded-full px-3.5 py-2 text-[13px] transition-colors",
                active === item.key
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <AccountLink />
        </div>
      </div>

      <div className="flex w-full gap-4 overflow-x-auto border-t border-border/60 px-4 pb-2 md:hidden">
        {navItems.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active === item.key ? "page" : undefined}
            className={cn(
              "shrink-0 px-1 py-2 text-xs",
              active === item.key
                ? "font-medium text-foreground"
                : "text-muted-foreground",
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </header>
  );
}

export function AppFooter() {
  return (
    <footer className="border-t border-border/70">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <span>灵感工坊 · 创作由你决定，方案仅供参考。</span>
        <span>AI 生成内容发布前请自行核验平台规则、版权与事实。</span>
      </div>
    </footer>
  );
}

export function AppShell({
  active,
  children,
  hideFooter = false,
}: {
  active: ActiveNav;
  children: ReactNode;
  hideFooter?: boolean;
}) {
  return (
    <div className="app-v2 relative min-h-svh bg-background text-foreground">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(1000px 560px at 88% -8%, rgba(215,236,145,.18), transparent 60%), radial-gradient(800px 520px at -8% 18%, rgba(52,75,59,.07), transparent 60%)",
        }}
      />
      <div className="relative">
        <AppHeader active={active} />
        {children}
        {hideFooter ? null : <AppFooter />}
      </div>
    </div>
  );
}
