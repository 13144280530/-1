import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "灵感工坊 · 从一个想法开始创作",
  description: "把创作想法梳理成适合抖音或小红书的图文与视频方案。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
