"use client";

import Link from "next/link";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { authClient } from "@/lib/auth-client";

export function AccountLink() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <span className="inline-flex h-9 items-center rounded-full border border-border/70 bg-card px-3 text-xs text-muted-foreground">
        账户
      </span>
    );
  }

  if (!session) {
    return (
      <Link
        href="/login"
        className="inline-flex h-9 items-center rounded-full border border-border/80 bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary"
      >
        登录 / 注册
      </Link>
    );
  }

  const name = session.user.name?.trim() ?? "";
  const displayName = name && !/^\+?\d{5,}$/.test(name) ? name : "我的账号";
  const initial = name && !/^\+?\d{5,}$/.test(name)
    ? Array.from(name)[0] ?? "我"
    : "我";

  return (
    <Link
      href="/account"
      className="inline-flex h-10 items-center gap-2 rounded-full border border-border/70 bg-card py-1 pl-1 pr-3 text-xs transition-colors hover:border-primary/40 hover:bg-secondary/60"
    >
      <Avatar className="size-8">
        <AvatarImage src={session.user.image ?? undefined} alt="" />
        <AvatarFallback className="bg-primary text-[11px] font-medium text-primary-foreground">
          {initial}
        </AvatarFallback>
      </Avatar>
      <span className="hidden max-w-[120px] truncate font-medium text-foreground sm:inline">
        {displayName}
      </span>
    </Link>
  );
}
