import type { ReactNode } from "react";
import { Asterisk } from "lucide-react";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";

const proof = [
  { initials: "林", src: "/proof/avatar-1.jpg" },
  { initials: "周", src: "/proof/avatar-2.jpg" },
  { initials: "陈", src: "/proof/avatar-3.jpg" },
];

export function AuthSplit({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="app-v2 relative min-h-svh w-full overflow-hidden p-4 sm:p-6 md:p-10">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(900px 520px at 12% 0%, rgba(52,75,59,.08), transparent 62%), radial-gradient(780px 480px at 100% 100%, rgba(215,236,145,.22), transparent 60%)",
        }}
      />

      <div className="relative mx-auto flex min-h-[calc(100svh-2rem)] w-full max-w-5xl items-center justify-center sm:min-h-[calc(100svh-3rem)] md:min-h-[calc(100svh-5rem)]">
        <Card className="grid w-full overflow-hidden rounded-[28px] border-border/80 bg-card p-0 shadow-[0_30px_90px_rgba(36,42,36,.12)] md:grid-cols-2">
          <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-primary to-primary/80 p-10 text-primary-foreground md:flex">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-accent/20 blur-3xl"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-24 -left-20 size-64 rounded-full bg-primary-foreground/10 blur-3xl"
            />

            <div className="relative flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground ring-1 ring-primary-foreground/25">
                <Asterisk className="size-4" />
              </div>
              <span className="text-sm font-semibold tracking-tight">
                灵感工坊
              </span>
              <span className="ml-1 rounded-full border border-primary-foreground/20 px-2 py-0.5 text-[10px] tracking-[0.08em] text-primary-foreground/55">
                创作工作台
              </span>
            </div>

            <div className="relative mt-auto">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-primary-foreground/45">
                From a thought, to a plan
              </p>
              <h2 className="mt-3 max-w-[12ch] font-['Noto_Serif_SC',serif] text-[32px] leading-[1.16] font-medium tracking-tight text-balance">
                先理清，
                <br />
                再开拍。
              </h2>
              <p className="mt-4 max-w-[28ch] text-xs leading-6 text-primary-foreground/65">
                从一个还没成形的想法，到三个能拍的角度。结构、脚本、素材和参考作品，一次给全。
              </p>
            </div>

            <div className="relative mt-8 flex items-center gap-3">
              <div className="flex -space-x-2.5">
                {proof.map((p) => (
                  <Avatar
                    key={p.initials}
                    className="size-7 ring-2 ring-primary-foreground/35"
                  >
                    <AvatarImage src={p.src} alt="" className="object-cover" />
                    <AvatarFallback className="bg-primary-foreground text-primary text-[11px] font-medium">
                      {p.initials}
                    </AvatarFallback>
                  </Avatar>
                ))}
              </div>
              <span className="text-xs text-primary-foreground/70">
                第一次完整方案免费
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-6 p-8 text-[15px] sm:p-10">
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                {eyebrow}
              </span>
              <h1 className="font-['Noto_Serif_SC',serif] text-[30px] leading-[1.18] font-medium tracking-tight">
                {title}
              </h1>
              <p className="text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            </div>
            {children}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default AuthSplit;
