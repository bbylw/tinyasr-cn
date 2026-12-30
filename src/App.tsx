import { DocsPage } from "./pages/DocsPage";
import { LandingPage } from "./pages/LandingPage";
import { NotFound } from "./pages/NotFound";
import { SiteFooter } from "./components/SiteFooter";
import { SiteHeader } from "./components/SiteHeader";
import { usePageMeta, useRoute, useScrollManager } from "./lib/router";

export function App() {
  const route = useRoute();
  useScrollManager(route);

  if (route.path === "/") return <LandingPage />;

  if (route.path === "/docs" || route.path.startsWith("/docs/")) {
    return <DocsPage />;
  }

  return <NotFoundShell />;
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
