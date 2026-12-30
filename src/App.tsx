import { lazy, Suspense } from "react";
import { loadDocsPage } from "./lib/lazyPages";
import { LandingPage } from "./pages/LandingPage";
import { NotFound } from "./pages/NotFound";
import { SiteFooter } from "./components/SiteFooter";
import { SiteHeader } from "./components/SiteHeader";
import { usePageMeta, useRoute, useScrollManager } from "./lib/router";

const DocsPage = lazy(async () => {
  const module = await loadDocsPage();
  return { default: module.DocsPage };
});

export function App() {
  const route = useRoute();
  useScrollManager(route);

  if (route.path === "/") return <LandingPage />;

  if (route.path === "/docs" || route.path.startsWith("/docs/")) {
    return (
      <Suspense fallback={<DocsLoading />}>
        <DocsPage />
      </Suspense>
    );
  }

  return <NotFoundShell />;
}

function DocsLoading() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="docs-page docs-loading" aria-busy="true">
        <div className="container docs-loading__inner" role="status">
          <span className="eyebrow eyebrow--bare">TINYASR MANUAL</span>
          <p>正在打开手册…</p>
        </div>
      </main>
    </>
  );
}

function NotFoundShell() {
  usePageMeta("未找到页面 · tinyasr", "这段频率里没有内容。", "/404");
  return (
    <>
      <SiteHeader />
      <NotFound />
      <SiteFooter />
    </>
  );
}
