"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

import { AuthSplit } from "@/components/ui/auth-split";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { normalizePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

function localizeLoginError(message: string) {
  if (/[一-鿿]/.test(message)) return message;
  const lower = message.toLowerCase();
  if (
    lower.includes("invalid phone") ||
    lower.includes("invalid password") ||
    lower.includes("invalid credentials")
  ) {
    return "手机号或密码不正确，请重试。";
  }
  if (lower.includes("verif")) {
    return "邮箱尚未验证，请先完成邮箱验证后再登录。";
  }
  if (lower.includes("rate") || lower.includes("too many")) {
    return "尝试过于频繁，请稍后再试。";
  }
  return "登录失败，请稍后重试。";
}

export function SignIn6() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("verified") === "1") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- One-time message derived from the verification redirect.
      setMessage("邮箱验证完成，现在可以用手机号和密码登录。");
    } else if (params.get("reset") === "1") {
      setMessage("密码已更新，请使用新密码登录。");
    }
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError(false);

    const data = new FormData(event.currentTarget);
    const phone = String(data.get("phone") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const normalizedPhone = normalizePhone(phone);

    if (!normalizedPhone) {
      setError(true);
      setMessage("请输入有效手机号；中国大陆手机号可直接输入 11 位号码。");
      return;
    }

    setBusy(true);
    try {
      const result = await authClient.signIn.phoneNumber({
        phoneNumber: normalizedPhone,
        password,
      });
      if (result.error) {
        throw new Error(
          localizeLoginError(
            result.error.message ?? "登录失败，请检查手机号和密码。",
          ),
        );
      }
      router.replace("/");
      router.refresh();
    } catch (caught) {
      setError(true);
      setMessage(
        caught instanceof Error
          ? caught.message
          : "登录失败，请检查手机号和密码。",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthSplit
      eyebrow="欢迎回来"
      title={
        <>
          继续你的
          <br />
          下一次创作。
        </>
      }
      description="使用手机号和密码登录。手机号是登录标识，不做短信验证。"
    >
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="signin-phone" className="text-xs text-foreground">
            手机号
          </Label>
          <Input
            id="signin-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="中国大陆手机号可直接输入 11 位"
            className="h-11 rounded-xl border-input bg-background px-3.5 text-sm"
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="signin-password"
              className="text-xs text-foreground"
            >
              密码
            </Label>
            <Link href="/recover" className="auth-link-muted text-[11px]">
              忘记密码？
            </Link>
          </div>
          <Input
            id="signin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="8–128 个字符"
            className="h-11 rounded-xl border-input bg-background px-3.5 text-sm"
            minLength={8}
            maxLength={128}
            required
          />
        </div>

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
          {busy ? "正在登录…" : "登录"}
          {!busy ? <ArrowUpRight className="ml-1 size-4" /> : null}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        还没有账号？{" "}
        <Link href="/register" className="auth-link-strong">
          创建账号
        </Link>
      </p>

      <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-secondary/50 px-3.5 py-3 text-[11px] leading-5 text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <span>
          邮箱验证完成前无法登录。未收到验证邮件？{" "}
          <Link href="/resend-verification" className="auth-link-strong">
            重新发送
          </Link>
          。
        </span>
      </div>
    </AuthSplit>
  );
}

export default SignIn6;
