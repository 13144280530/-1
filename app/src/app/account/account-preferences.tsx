"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

import { SectionHeading } from "@/components/app/page-heading";
import { StatusMessage } from "@/components/app/status-message";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Preferences = {
  defaultPlatform: string;
  defaultFormat: string;
  tone: string;
  audience: string;
};

const empty: Preferences = {
  defaultPlatform: "",
  defaultFormat: "",
  tone: "",
  audience: "",
};

const selectClass =
  "h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-primary";

export function AccountPreferences() {
  const [preferences, setPreferences] = useState<Preferences>(empty);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/account/preferences", { cache: "no-store" });
      if (!response.ok) throw new Error("暂时无法读取创作偏好。");
      const result = await response.json();
      setPreferences({ ...empty, ...result });
      setLoaded(true);
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "暂时无法读取创作偏好。");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load once on mount; state updates only after the request resolves.
    void load();
  }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const next: Preferences = {
      defaultPlatform: String(values.get("defaultPlatform") ?? ""),
      defaultFormat: String(values.get("defaultFormat") ?? ""),
      tone: String(values.get("tone") ?? "").trim(),
      audience: String(values.get("audience") ?? "").trim(),
    };
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch("/api/account/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "保存偏好失败。");
      setPreferences({ ...empty, ...result });
      setMessage("创作偏好已保存。");
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "保存偏好失败。");
    } finally {
      setBusy(false);
    }
  }

  const formKey = `${preferences.defaultPlatform}|${preferences.defaultFormat}|${preferences.tone}|${preferences.audience}|${loaded ? "loaded" : "loading"}`;

  return (
    <Card id="preferences" className="scroll-mt-24 rounded-[24px] border-border/80 bg-card p-6 shadow-[0_16px_44px_rgba(36,42,36,.05)]">
      <SectionHeading
        title="创作偏好"
        description="这些是创作时的默认值，每次仍可修改。"
      />

      <form key={formKey} className="mt-5 grid gap-4" onSubmit={save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="default-platform" className="text-[11px] text-foreground">
              默认平台
            </Label>
            <select
              id="default-platform"
              name="defaultPlatform"
              defaultValue={preferences.defaultPlatform}
              disabled={!loaded || busy}
              className={selectClass}
            >
              <option value="">不预选</option>
              <option value="抖音">抖音</option>
              <option value="小红书">小红书</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="default-format" className="text-[11px] text-foreground">
              默认形式
            </Label>
            <select
              id="default-format"
              name="defaultFormat"
              defaultValue={preferences.defaultFormat}
              disabled={!loaded || busy}
              className={selectClass}
            >
              <option value="">不预选</option>
              <option value="图文">图文</option>
              <option value="视频">视频</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="preference-tone" className="text-[11px] text-foreground">
            常用语气
          </Label>
          <Input
            id="preference-tone"
            name="tone"
            defaultValue={preferences.tone}
            maxLength={40}
            placeholder="例如：温暖纪实、轻松幽默、实用干货"
            disabled={!loaded || busy}
            className="h-11 rounded-xl border-input bg-background"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="preference-audience" className="text-[11px] text-foreground">
            目标受众
          </Label>
          <Input
            id="preference-audience"
            name="audience"
            defaultValue={preferences.audience}
            maxLength={80}
            placeholder="例如：想独自旅行但有些害怕的年轻人"
            disabled={!loaded || busy}
            className="h-11 rounded-xl border-input bg-background"
          />
        </div>

        <div>
          <Button
            type="submit"
            disabled={!loaded || busy}
            className="h-10 rounded-full bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
          >
            {busy ? "正在保存…" : "保存创作偏好"}
          </Button>
        </div>
      </form>

      {message ? (
        <StatusMessage className="mt-4" tone={error ? "error" : "success"}>
          {message}
        </StatusMessage>
      ) : null}
    </Card>
  );
}
