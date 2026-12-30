import { useEffect } from "react";
import { BenchmarkLab } from "../components/landing/BenchmarkLab";
import { ClosingCta } from "../components/landing/ClosingCta";
import { ControlRoom } from "../components/landing/ControlRoom";
import { Hero } from "../components/landing/Hero";
import { Integrate } from "../components/landing/Integrate";
import { ModelAtlas } from "../components/landing/ModelAtlas";
import { TwoPass } from "../components/landing/TwoPass";
import { ChapterRail } from "../components/ChapterRail";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { useDocumentScrollProgress } from "../lib/hooks";
import { loadDocsPage } from "../lib/lazyPages";
import { usePageMeta } from "../lib/router";

export function LandingPage() {
  usePageMeta(
    "tinyasr — 声音落下，文字即刻成形",
    "tinyasr 是面向设备端的轻量语音识别库：30–38 MiB 的 INT4 量化 Zipformer 模型覆盖 75 种语言，在手机、桌面与浏览器里离线完成流式转写，支持标点、大小写、词级时间戳与语种识别。",
    "/",
  );
  useDocumentScrollProgress();

  useEffect(() => {
    document.body.classList.add("page-landing");
    return () => document.body.classList.remove("page-landing");
  }, []);

  // Warm the manual chunk once the landing page is idle, so opening it feels instant.
  useEffect(() => {
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (idleWindow.requestIdleCallback) {
      const handle = idleWindow.requestIdleCallback(() => void loadDocsPage(), { timeout: 3200 });
      return () => idleWindow.cancelIdleCallback?.(handle);
    }
    const timer = window.setTimeout(() => void loadDocsPage(), 2400);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="landing">
        <Hero />
        <TwoPass />
        <ControlRoom />
        <ModelAtlas />
        <BenchmarkLab />
        <Integrate />
        <ClosingCta />
      </main>
      <SiteFooter />
      <ChapterRail />
    </>
  );
}
