import { useEffect, useRef, useState, type MouseEvent } from "react";
import { HEADER_NAV, SITE } from "../data/site";
import { Link, useRoute } from "../lib/router";
import { loadDocsPage } from "../lib/lazyPages";
import { useEscape, useScrolled } from "../lib/hooks";
import { DemoAnchor, Logo } from "./ui/Logo";

export function SiteHeader() {
  const route = useRoute();
  const scrolled = useScrolled(18);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEscape(open, () => setOpen(false));

  useEffect(() => {
    setOpen(false);
  }, [route.path, route.hash]);

  useEffect(() => {
    if (!open) return;
    const toggle = buttonRef.current;
    document.body.classList.add("menu-open");
    const timer = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    }, 40);
    const onResize = () => {
      if (window.innerWidth >= 960) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel || !toggle) return;
      const focusable = [
        toggle,
        ...Array.from(
          panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
        ).filter((node) => node.offsetParent !== null),
      ];
      const current = focusable.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && current <= 0) {
        event.preventDefault();
        focusable[focusable.length - 1]?.focus();
      } else if (!event.shiftKey && current === focusable.length - 1) {
        event.preventDefault();
        focusable[0]?.focus();
      }
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("menu-open");
      if (toggle && toggle.offsetParent !== null) {
        toggle.focus({ preventScroll: true });
      }
    };
  }, [open]);

  const dismiss = () => setOpen(false);

  const skipToMain = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const main = document.getElementById("main");
    if (!main) return;
    main.focus({ preventScroll: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    main.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const isDocs = route.path.startsWith("/docs");
  const preloadDocs = () => void loadDocsPage();

  return (
    <>
      <a className="skip-link" href="#main" onClick={skipToMain}>
        跳到主要内容
      </a>
      <header className={`site-header${scrolled ? " is-scrolled" : ""}${open ? " is-open" : ""}`}>
        <div className="site-header__inner">
          <Logo />

          <nav className="site-nav" aria-label="主导航">
            {HEADER_NAV.map((item) => {
              if (item.external) {
                return (
                  <DemoAnchor key={item.to} className="site-nav__link">
                    {item.label}
                  </DemoAnchor>
                );
              }
              const active =
                (item.to === "/docs/overview" && isDocs) ||
                (item.to.startsWith("/#") && route.path === "/" && route.hash === item.to.slice(2));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`site-nav__link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onMouseEnter={item.to.startsWith("/docs") ? preloadDocs : undefined}
                  onFocus={item.to.startsWith("/docs") ? preloadDocs : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="site-header__actions">
            <a className="site-header__github" href={SITE.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <DemoAnchor className="button button--small button--ink site-header__demo">
              打开演示
            </DemoAnchor>
            <button
              ref={buttonRef}
              type="button"
              className="menu-toggle"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "关闭菜单" : "打开菜单"}
              onClick={() => setOpen((value) => !value)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
        <div className="site-header__progress" aria-hidden="true" />
      </header>

      <div
        id="mobile-menu"
        ref={panelRef}
        className={`mobile-menu${open ? " is-open" : ""}`}
        aria-hidden={!open}
        inert={!open ? true : undefined}
      >
        <div className="mobile-menu__top">
          <span className="eyebrow">INDEX / 目录</span>
        </div>
        <nav className="mobile-menu__nav" aria-label="移动端导航">
          {HEADER_NAV.map((item, i) =>
            item.external ? (
              <DemoAnchor key={item.to} className="mobile-menu__link">
                <span className="mobile-menu__num">0{i + 1}</span>
                <span>{item.label}</span>
              </DemoAnchor>
            ) : (
              <Link key={item.to} to={item.to} className="mobile-menu__link" onClick={dismiss}>
                <span className="mobile-menu__num">0{i + 1}</span>
                <span>{item.label}</span>
              </Link>
            ),
          )}
        </nav>
        <div className="mobile-menu__foot">
          <a href={SITE.github} target="_blank" rel="noreferrer" className="text-link">
            GitHub
          </a>
          <span className="mono-note">APACHE-2.0 · 75 LANGUAGES</span>
        </div>
      </div>
    </>
  );
}
