"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  LogOut,
  Mail,
  Monitor,
  ShieldCheck,
  Upload,
} from "lucide-react";

import { AppShell } from "@/components/app/app-shell";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { PageHeading } from "@/components/app/page-heading";
import { StatusMessage } from "@/components/app/status-message";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { AccountCredits } from "./account-credits";
import { AccountData } from "./account-data";
import { AccountPreferences } from "./account-preferences";

type BusyAction =
  | ""
  | "name"
  | "avatar"
  | "email"
  | "password"
  | "sessions"
  | "signout"
  | "delete";

type ConfirmAction = "" | "remove-avatar" | "revoke-all";

const inputClass = "h-11 rounded-xl border-input bg-background";

function initialOf(name?: string | null) {
  const trimmed = name?.trim();
  if (!trimmed || /^\+?\d{5,}$/.test(trimmed)) return "我";
  return Array.from(trimmed)[0] ?? "我";
}

const accountSections = [
  { id: "profile", label: "个人资料" },
  { id: "credits", label: "次数与兑换" },
  { id: "preferences", label: "创作偏好" },
  { id: "data", label: "创作数据" },
  { id: "security", label: "账号安全" },
  { id: "danger", label: "注销账号" },
];

export function AccountSettings() {
  const router = useRouter();
  const { data: session, isPending, refetch } = authClient.useSession();
  const [busyAction, setBusyAction] = useState<BusyAction>("");
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>("");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState(false);
  const [securityMessage, setSecurityMessage] = useState("");
  const [securityError, setSecurityError] = useState(false);
  const [emailMessage, setEmailMessage] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [signOutMessage, setSignOutMessage] = useState("");
  const [deleteMessage, setDeleteMessage] = useState("");

  const busy = busyAction !== "";
  const phoneNumber = session?.user
    ? (session.user as { phoneNumber?: string | null }).phoneNumber
    : undefined;

  async function updateName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    setProfileMessage("");
    setProfileError(false);
    if (!name) {
      setProfileError(true);
      setProfileMessage("昵称不能为空。");
      return;
    }
    setBusyAction("name");
    try {
      const response = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "保存昵称失败。");
      await refetch();
      setProfileMessage("昵称已保存。");
    } catch (caught) {
      setProfileError(true);
      setProfileMessage(
        caught instanceof Error ? caught.message : "保存昵称失败。",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setProfileMessage("");
    setProfileError(false);
    if (file.size > 2 * 1024 * 1024) {
      setProfileError(true);
      setProfileMessage("头像不能超过 2MB。");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setProfileError(true);
      setProfileMessage("仅支持 JPG、PNG 或 WebP 图片。");
      return;
    }
    setBusyAction("avatar");
    try {
      const form = new FormData();
      form.set("avatar", file);
      const response = await fetch("/api/account/avatar", {
        method: "POST",
        body: form,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "上传头像失败。");
      await refetch();
      setProfileMessage("头像已更新。");
    } catch (caught) {
      setProfileError(true);
      setProfileMessage(
        caught instanceof Error ? caught.message : "上传头像失败。",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function removeAvatar() {
    setConfirmAction("");
    setProfileMessage("");
    setProfileError(false);
    setBusyAction("avatar");
    try {
      const response = await fetch("/api/account/avatar", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "移除头像失败。");
      await refetch();
      setProfileMessage("头像已移除。");
    } catch (caught) {
      setProfileError(true);
      setProfileMessage(
        caught instanceof Error ? caught.message : "移除头像失败。",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function changeRecoveryEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const newEmail = String(new FormData(form).get("newEmail") ?? "")
      .trim()
      .toLowerCase();
    setEmailMessage("");
    setEmailError(false);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      setEmailError(true);
      setEmailMessage("请输入有效的邮箱地址。");
      return;
    }
    setBusyAction("email");
    try {
      const result = await authClient.changeEmail({
        newEmail,
        callbackURL: "/account",
      });
      if (result.error) {
        const message = result.error.message ?? "";
        if (message.toLowerCase().includes("same")) {
          throw new Error("新邮箱与当前恢复邮箱相同。");
        }
        if (message.toLowerCase().includes("disabled")) {
          throw new Error("邮箱更换功能尚未启用。");
        }
        throw new Error(message || "发送验证邮件失败。");
      }
      form.reset();
      setEmailMessage("验证邮件已发送。点击邮件中的链接后，恢复邮箱才会更新。");
    } catch (caught) {
      setEmailError(true);
      setEmailMessage(
        caught instanceof Error ? caught.message : "发送验证邮件失败。",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const currentPassword = String(values.get("currentPassword") ?? "");
    const newPassword = String(values.get("newPassword") ?? "");
    const confirmPassword = String(values.get("confirmPassword") ?? "");
    setSecurityMessage("");
    setSecurityError(false);
    if (newPassword.length < 8 || newPassword.length > 128) {
      setSecurityError(true);
      setSecurityMessage("新密码需为 8–128 个字符。");
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError(true);
      setSecurityMessage("两次输入的新密码不一致。");
      return;
    }
    setBusyAction("password");
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) {
        const code = (result.error as { code?: string }).code;
        throw new Error(
          code === "INVALID_PASSWORD"
            ? "当前密码不正确。"
            : result.error.message ?? "修改密码失败。",
        );
      }
      form.reset();
      setSecurityMessage("密码已更新，其他设备上的会话已退出。");
    } catch (caught) {
      setSecurityError(true);
      setSecurityMessage(
        caught instanceof Error ? caught.message : "修改密码失败。",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function revokeOtherDevices() {
    setSecurityMessage("");
    setSecurityError(false);
    setBusyAction("sessions");
    try {
      const result = await authClient.revokeOtherSessions();
      if (result.error) throw new Error(result.error.message ?? "退出其他设备失败。");
      setSecurityMessage("已退出其他设备，当前设备保持登录。");
    } catch (caught) {
      setSecurityError(true);
      setSecurityMessage(
        caught instanceof Error ? caught.message : "退出其他设备失败。",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function revokeAllDevices() {
    setConfirmAction("");
    setSecurityMessage("");
    setSecurityError(false);
    setBusyAction("sessions");
    try {
      const result = await authClient.revokeSessions();
      if (result.error) throw new Error(result.error.message ?? "退出所有设备失败。");
      router.replace("/login");
      router.refresh();
    } catch (caught) {
      setSecurityError(true);
      setSecurityMessage(
        caught instanceof Error ? caught.message : "退出所有设备失败。",
      );
      setBusyAction("");
    }
  }

  async function signOut() {
    setSignOutMessage("");
    setBusyAction("signout");
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message ?? "退出登录失败，请重试。");
      router.replace("/");
      router.refresh();
    } catch (caught) {
      setSignOutMessage(
        caught instanceof Error ? caught.message : "退出登录失败，请重试。",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteMessage("");
    setBusyAction("delete");
    const values = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: values.get("password"),
          confirmation: values.get("confirmation"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "注销失败，请重试。");
      router.replace("/");
      router.refresh();
    } catch (caught) {
      setDeleteMessage(caught instanceof Error ? caught.message : "注销失败，请重试。");
    } finally {
      setBusyAction("");
    }
  }

  return (
    <AppShell active="account">
      <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
        <PageHeading
          eyebrow="账号设置 · 仅自己可见"
          title="我的账号"
          description="把偏好留在这里，下次少说一点。你的记录只有你能看到。"
        />

        {isPending ? (
          <Card className="mt-8 space-y-4 rounded-[24px] border-border/80 bg-card p-6">
            <div className="h-20 w-20 animate-pulse rounded-full bg-secondary" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-secondary" />
            <div className="h-11 w-2/3 animate-pulse rounded-xl bg-secondary" />
          </Card>
        ) : session ? (
          <div className="mt-8 grid items-start gap-6 lg:grid-cols-[180px_minmax(0,1fr)]">
            <nav
              aria-label="账号设置分区"
              className="flex gap-1 overflow-x-auto pb-1 lg:sticky lg:top-24 lg:flex-col lg:overflow-visible lg:pb-0"
            >
              {accountSections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="shrink-0 rounded-full px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:px-3.5"
                >
                  {section.label}
                </a>
              ))}
            </nav>

            <div className="min-w-0 space-y-5">
              <Card
                id="profile"
                className="scroll-mt-24 rounded-[24px] border-border/80 bg-card p-6 shadow-[0_16px_44px_rgba(36,42,36,.05)]"
              >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <Avatar className="size-20 border border-border">
                  <AvatarImage src={session.user.image ?? undefined} alt="" />
                  <AvatarFallback className="bg-primary text-2xl font-medium text-primary-foreground">
                    {initialOf(session.user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {session.user.name?.trim() || "未设置昵称"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {phoneNumber || "未记录手机号"} · {session.user.email || "未绑定恢复邮箱"}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3.5 text-xs hover:bg-secondary">
                      <Upload className="size-3.5" />
                      更换头像
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => void uploadAvatar(event)}
                        disabled={busy}
                        className="sr-only"
                      />
                    </label>
                    {session.user.image ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setConfirmAction("remove-avatar")}
                        disabled={busy}
                        className="h-9 rounded-full border-border bg-background px-3.5 text-xs hover:bg-secondary"
                      >
                        移除头像
                      </Button>
                    ) : null}
                  </div>
                  <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                    头像支持 JPG、PNG、WebP，最大 2MB。未设置头像时显示昵称首字。
                  </p>
                </div>
              </div>

              <form
                className="mt-5 flex flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-end"
                onSubmit={updateName}
              >
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="account-name" className="text-[11px] text-foreground">
                    昵称
                  </Label>
                  <Input
                    key={session.user.name ?? "name"}
                    id="account-name"
                    name="name"
                    defaultValue={session.user.name ?? ""}
                    maxLength={40}
                    required
                    className={inputClass}
                  />
                </div>
                <Button
                  type="submit"
                  disabled={busy}
                  className="h-11 rounded-full bg-primary px-4 text-xs text-primary-foreground hover:bg-primary/90"
                >
                  {busyAction === "name" ? "正在保存…" : "保存昵称"}
                </Button>
              </form>

              {profileMessage ? (
                <StatusMessage className="mt-3" tone={profileError ? "error" : "success"}>
                  {profileMessage}
                </StatusMessage>
              ) : null}

              <div className="mt-5 grid gap-3 border-t border-border/70 pt-5 sm:grid-cols-2">
                <div className="rounded-2xl bg-secondary/50 p-4">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                    手机号
                  </p>
                  <p className="mt-1 text-sm font-medium">{phoneNumber || "未记录"}</p>
                </div>
                <div className="rounded-2xl bg-secondary/50 p-4">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                    恢复邮箱
                  </p>
                  <p className="mt-1 break-all text-sm font-medium">
                    {session.user.email || "未绑定"}
                  </p>
                </div>
              </div>

              <div className="mt-5 border-t border-border/70 pt-5">
                <div className="flex items-start gap-2 text-[11px] leading-5 text-muted-foreground">
                  <Mail className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  恢复邮箱仅用于找回密码，不能用于登录。更换邮箱需要先验证新地址。
                </div>
                <form
                  className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"
                  onSubmit={changeRecoveryEmail}
                >
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Label htmlFor="new-recovery-email" className="text-[11px] text-foreground">
                      新恢复邮箱
                    </Label>
                    <Input
                      id="new-recovery-email"
                      name="newEmail"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="name@example.com"
                      className={inputClass}
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={busy}
                    variant="outline"
                    className="h-11 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
                  >
                    {busyAction === "email" ? "正在发送…" : "发送验证邮件"}
                  </Button>
                </form>
                {emailMessage ? (
                  <StatusMessage className="mt-3" tone={emailError ? "error" : "success"}>
                    {emailMessage}
                  </StatusMessage>
                ) : null}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border/70 pt-5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void signOut()}
                  disabled={busy}
                  className="h-10 rounded-full border-border bg-background px-4 text-xs hover:bg-secondary"
                >
                  <LogOut className="mr-1.5 size-3.5" />
                  {busyAction === "signout" ? "正在退出…" : "退出登录"}
                </Button>
                {signOutMessage ? (
                  <StatusMessage tone="error">{signOutMessage}</StatusMessage>
                ) : null}
              </div>
            </Card>

            <AccountCredits />
            <AccountPreferences />
            <AccountData />

            <Card
              id="security"
              className="scroll-mt-24 rounded-[24px] border-border/80 bg-card p-6 shadow-[0_16px_44px_rgba(36,42,36,.05)]"
            >
              <div className="flex items-start gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
                  <ShieldCheck className="size-4" />
                </span>
                <div>
                  <h2 className="font-['Noto_Serif_SC',serif] text-2xl font-medium tracking-tight">
                    账号安全
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    修改密码会自动退出其他设备；当前设备保持登录。
                  </p>
                </div>
              </div>

              <form className="mt-5 grid gap-3" onSubmit={changePassword}>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="current-password" className="text-[11px] text-foreground">
                    当前密码
                  </Label>
                  <Input
                    id="current-password"
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    required
                    className={inputClass}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="new-password" className="text-[11px] text-foreground">
                      新密码
                    </Label>
                    <Input
                      id="new-password"
                      name="newPassword"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                      className={inputClass}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="confirm-password" className="text-[11px] text-foreground">
                      确认新密码
                    </Label>
                    <Input
                      id="confirm-password"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <Button
                    type="submit"
                    disabled={busy}
                    className="h-10 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
                  >
                    {busyAction === "password" ? "正在更新…" : "更新密码"}
                  </Button>
                </div>
              </form>

              {securityMessage ? (
                <StatusMessage className="mt-4" tone={securityError ? "error" : "success"}>
                  {securityMessage}
                </StatusMessage>
              ) : null}

              <div className="mt-5 border-t border-border/70 pt-5">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <Monitor className="size-3.5 text-primary" />
                  设备会话
                </div>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                  修改密码会自动退出其他设备；也可以在这里手动退出。
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void revokeOtherDevices()}
                    disabled={busy}
                    className="h-9 rounded-full border-border bg-background px-3.5 text-xs hover:bg-secondary"
                  >
                    {busyAction === "sessions" ? "正在处理…" : "退出其他设备"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirmAction("revoke-all")}
                    disabled={busy}
                    className="h-9 rounded-full border-destructive/30 bg-background px-3.5 text-xs text-destructive hover:bg-destructive/10"
                  >
                    退出所有设备
                  </Button>
                </div>
              </div>
            </Card>

            <Card
              id="danger"
              className="scroll-mt-24 rounded-[24px] border-destructive/20 bg-destructive/5 p-6"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertTriangle className="size-4" />
                </span>
                <div>
                  <h2 className="font-['Noto_Serif_SC',serif] text-2xl font-medium tracking-tight text-destructive">
                    注销账号
                  </h2>
                  <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
                    注销后，账号、创作记录及关联参考资料将被删除，且无法恢复。
                  </p>
                </div>
              </div>

              <form
                className="mt-5 grid gap-3 sm:grid-cols-2"
                onSubmit={deleteAccount}
              >
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="delete-password" className="text-[11px] text-foreground">
                    当前密码
                  </Label>
                  <Input
                    id="delete-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="delete-confirmation" className="text-[11px] text-foreground">
                    输入「注销」确认
                  </Label>
                  <Input
                    id="delete-confirmation"
                    name="confirmation"
                    autoComplete="off"
                    required
                    placeholder="注销"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="submit"
                    disabled={busy}
                    className="h-10 rounded-full bg-destructive px-5 text-xs text-destructive-foreground hover:bg-destructive/90"
                  >
                    {busyAction === "delete" ? "正在删除…" : "永久注销并删除数据"}
                  </Button>
                </div>
              </form>

              {deleteMessage ? (
                <StatusMessage className="mt-4" tone="error">
                  {deleteMessage}
                </StatusMessage>
              ) : null}
            </Card>
            </div>
          </div>
        ) : (
          <Card className="mt-8 flex flex-col items-center rounded-[24px] border-border/80 bg-card p-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-primary">
              <ShieldCheck className="size-6" />
            </span>
            <h2 className="mt-4 font-['Noto_Serif_SC',serif] text-2xl font-medium">
              登录后查看账号设置
            </h2>
            <Button asChild className="mt-5 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90">
              <Link href="/login">登录 / 注册</Link>
            </Button>
          </Card>
        )}
      </main>

      <ConfirmDialog
        open={confirmAction !== ""}
        title={
          confirmAction === "remove-avatar" ? "移除当前头像？" : "退出所有设备？"
        }
        description={
          confirmAction === "remove-avatar"
            ? "移除后将使用昵称首字作为头像，可以随时重新上传。"
            : "退出后需要重新登录，当前页面也会跳转到登录页。"
        }
        confirmLabel={
          confirmAction === "remove-avatar" ? "移除头像" : "退出所有设备"
        }
        danger={confirmAction === "revoke-all"}
        busy={busyAction === "avatar" || busyAction === "sessions"}
        onConfirm={() => {
          if (confirmAction === "remove-avatar") void removeAvatar();
          if (confirmAction === "revoke-all") void revokeAllDevices();
        }}
        onCancel={() => setConfirmAction("")}
      />
    </AppShell>
  );
}
