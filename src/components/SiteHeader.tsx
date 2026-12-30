import { useEffect, useRef, useState } from "react";
import { HEADER_NAV, SITE } from "../data/site";
import { Link, useRoute } from "../lib/router";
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
    document.body.classList.add("menu-open");
    const timer = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    }, 40);
    const onResize = () => {
      if (window.innerWidth >= 960) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      document.body.classList.remove("menu-open");
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    window.requestAnimationFrame(() => buttonRef.current?.focus());
  };

  const isDocs = route.path.startsWith("/docs");

  return (
    <>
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
          <button
            type="button"
            className="mobile-menu__close"
            onClick={close}
            aria-label="关闭菜单"
          >
            <span />
            <span />
          </button>
        </div>
        <nav className="mobile-menu__nav" aria-label="移动端导航">
          {HEADER_NAV.map((item, i) =>
            item.external ? (
              <DemoAnchor key={item.to} className="mobile-menu__link">
                <span className="mobile-menu__num">0{i + 1}</span>
                <span>{item.label}</span>
              </DemoAnchor>
            ) : (
              <Link key={item.to} to={item.to} className="mobile-menu__link" onClick={close}>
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
