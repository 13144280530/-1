"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { AuthSplit } from "@/components/ui/auth-split";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type AuthMode = "register" | "recover" | "resend" | "reset";

const copy: Record<
  AuthMode,
  {
    eyebrow: string;
    title: ReactNode;
    description: string;
    submit: string;
  }
> = {
  register: {
    eyebrow: "创建账号",
    title: (
      <>
        先验证邮箱，
        <br />
        再开始创作。
      </>
    ),
    description:
      "手机号用于登录；邮箱用于激活账号和找回密码，不能用于登录。",
    submit: "注册并验证邮箱",
  },
  recover: {
    eyebrow: "找回密码",
    title: (
      <>
        通过邮箱
        <br />
        重置密码。
      </>
    ),
    description:
      "输入已验证的恢复邮箱。邮箱只用于找回密码，不能用于登录。",
    submit: "发送重置链接",
  },
  resend: {
    eyebrow: "验证邮件",
    title: (
      <>
        重新发送
        <br />
        验证邮件。
      </>
    ),
    description:
      "填写注册邮箱，我们会在账号需要验证时发送邮件。",
    submit: "重新发送",
  },
  reset: {
    eyebrow: "设置新密码",
    title: (
      <>
        换一个
        <br />
        记得住的密码。
      </>
    ),
    description:
      "新密码为 8–128 个字符。更新后，其他设备上的会话会退出。",
    submit: "更新密码",
  },
};

const inputClass =
  "h-11 rounded-xl border-input bg-background px-3.5 text-sm";

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-xs text-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError(false);
    setBusy(true);

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");

    try {
      if (mode === "register") {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phoneNumber: String(data.get("phoneNumber") ?? "").trim(),
            email,
            password,
          }),
        });
        const result = await response.json();
        if (!response.ok) setError(true);
        setMessage(
          result.message ??
            (response.ok ? "请查收验证邮件。" : "注册失败，请重试。"),
        );
      } else if (mode === "recover") {
        const response = await fetch("/api/auth/request-recovery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const result = await response.json();
        if (!response.ok) setError(true);
        setMessage(
          result.message ??
            (response.ok
              ? "如果该邮箱对应已验证账号，密码重置链接会发送到该邮箱。"
              : "请求失败，请稍后重试。"),
        );
      } else if (mode === "resend") {
        const response = await fetch("/api/auth/resend-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const result = await response.json();
        if (!response.ok) setError(true);
        setMessage(
          result.message ??
            (response.ok
              ? "如果该邮箱对应未验证账号，验证邮件会发送到该邮箱。"
              : "发送失败，请稍后重试。"),
        );
      } else {
        const token = new URLSearchParams(window.location.search).get("token");
        if (!token) {
          throw new Error("重置链接无效或已过期，请重新申请。");
        }
        if (password !== String(data.get("confirmPassword") ?? "")) {
          throw new Error("两次输入的密码不一致。");
        }
        const result = await authClient.resetPassword({
          newPassword: password,
          token,
        });
        if (result.error) {
          throw new Error(
            result.error.message ?? "密码更新失败，请重新申请重置链接。",
          );
        }
        router.replace("/login?reset=1");
        router.refresh();
        return;
      }
    } catch (caught) {
      setError(true);
      setMessage(
        caught instanceof Error ? caught.message : "请求失败，请稍后重试。",
      );
    } finally {
      setBusy(false);
    }
  }

  const config = copy[mode];

  return (
    <AuthSplit
      eyebrow={config.eyebrow}
      title={config.title}
      description={config.description}
    >
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        {mode === "register" ? (
          <>
            <Field id="register-phone" label="手机号">
              <Input
                id="register-phone"
                name="phoneNumber"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="中国大陆手机号可直接输入 11 位"
                className={inputClass}
                required
              />
            </Field>
            <Field id="register-email" label="恢复邮箱">
              <Input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                className={inputClass}
                required
              />
            </Field>
            <p className="text-[11px] leading-5 text-muted-foreground">
              邮箱验证后仅用于找回密码，不能用来登录。注册不发送短信；邮箱验证完成后才可用手机号登录。
            </p>
            <Field id="register-password" label="密码">
              <Input
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="8–128 个字符"
                className={inputClass}
                minLength={8}
                maxLength={128}
                required
              />
            </Field>
          </>
        ) : null}

        {mode === "recover" || mode === "resend" ? (
          <Field id="auth-email" label="恢复邮箱">
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              className={inputClass}
              required
            />
          </Field>
        ) : null}

        {mode === "reset" ? (
          <>
            <Field id="reset-password" label="新密码">
              <Input
                id="reset-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="8–128 个字符"
                className={inputClass}
                minLength={8}
                maxLength={128}
                required
              />
            </Field>
            <Field id="reset-confirm" label="确认新密码">
              <Input
                id="reset-confirm"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="再次输入新密码"
                className={inputClass}
                minLength={8}
                maxLength={128}
                required
              />
            </Field>
          </>
        ) : null}

        {message ? (
          <p
            role="status"
            className={cn(
              "rounded-xl border px-3.5 py-2.5 text-xs leading-5",
              error
                ? "border-destructive/25 bg-destructive/10 text-destructive"
                : "border-primary/20 bg-secondary/70 text-foreground",
            )}
          >
            {message}
          </p>
        ) : null}

        <Button
          type="submit"
          className="mt-1 h-11 w-full rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
          disabled={busy}
        >
          {busy ? "处理中…" : config.submit}
        </Button>
      </form>

      {mode === "register" ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-secondary/50 px-3.5 py-3 text-[11px] leading-5 text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            手机号在 Phase 1 不做短信验证，不证明号码归属；管理员权限不会按手机号授予。
          </span>
        </div>
      ) : null}

      {mode === "resend" ? (
        <p className="text-[11px] leading-5 text-muted-foreground">
          新邮件发出后，旧的验证链接会失效。
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <Link href="/login" className="auth-link-muted">
          ← 返回登录
        </Link>
        {mode === "register" ? (
          <Link
            href="/resend-verification"
            className="auth-link-muted"
          >
            重新发送验证邮件
          </Link>
        ) : null}
      </div>
    </AuthSplit>
  );
}
