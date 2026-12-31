import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { DOC_SECTIONS, DOCS, getDoc, getDocNeighbours, type DocEntry } from "../data/docs";
import { getRawMarkdown, renderMarkdown, type TocItem } from "../data/docsContent";
import { writeClipboard } from "../lib/clipboard";
import { useDocumentScrollProgress, useEscape } from "../lib/hooks";
import { Link, navigate, usePageMeta, useRoute, withBase } from "../lib/router";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { NotFound } from "./NotFound";

const SEARCH_INDEX = new Map(
  DOCS.map((doc) => [
    doc.slug,
    {
      meta: [doc.title, doc.nav, doc.description, doc.eyebrow, doc.slug].join(" ").toLowerCase(),
      body: (getRawMarkdown(doc.slug) ?? "").toLowerCase(),
    },
  ]),
);

function filterDocs(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return DOCS;
  return DOCS.filter((doc) => {
    const entry = SEARCH_INDEX.get(doc.slug);
    if (!entry) return false;
    return entry.meta.includes(q) || entry.body.includes(q);
  });
}

function DocNavList({
  docs,
  activeSlug,
  onSelect,
}: {
  docs: DocEntry[];
  activeSlug: string;
  onSelect?: () => void;
}) {
  return (
    <nav className="docs-nav" aria-label="手册章节">
      {DOC_SECTIONS.map((section) => {
        const items = docs.filter((doc) => doc.section === section.id);
        if (items.length === 0) return null;
        return (
          <div key={section.id} className="docs-nav__group">
            <div className="docs-nav__group-head">
              <span>{section.label}</span>
              <em>{section.latin}</em>
            </div>
            <ul>
              {items.map((doc) => {
                const index = DOCS.findIndex((item) => item.slug === doc.slug);
                const active = doc.slug === activeSlug;
                return (
                  <li key={doc.slug}>
                    <Link
                      to={`/docs/${doc.slug}`}
                      className={`docs-nav__link${active ? " is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      onClick={onSelect}
                    >
                      <span className="docs-nav__num">{String(index + 1).padStart(2, "0")}</span>
                      <span>{doc.nav}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function PreviewBlocks() {
  return (
    <div className="docs-hero__preview" aria-hidden="true">
      <div className="docs-hero__preview-bar">
        <i />
        <i />
        <i />
        <span>session.push(pcm)</span>
      </div>
      <div className="docs-hero__preview-row">
        <span className="docs-hero__preview-t">0.42</span>
        <code>{`{"type":"partial","tail":["一台设备"]}`}</code>
      </div>
      <div className="docs-hero__preview-row is-accent">
        <span className="docs-hero__preview-t">1.68</span>
        <code>{`{"type":"commit","words":5}`}</code>
      </div>
      <div className="docs-hero__preview-row">
        <span className="docs-hero__preview-t">3.56</span>
        <code>{`{"type":"eou","at":3.1,"p":0.93}`}</code>
      </div>
    </div>
  );
}

export function DocsPage() {
  const route = useRoute();
  const slug = route.path === "/docs" ? "overview" : route.path.replace(/^\/docs\//, "");
  const doc = getDoc(slug);
  const raw = doc ? getRawMarkdown(doc.slug) : undefined;
  const rendered = useMemo(() => (raw ? renderMarkdown(raw) : null), [raw]);

  const [search, setSearch] = useState("");
  const [drawerSearch, setDrawerSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeId, setActiveId] = useState("");
  const articleRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const drawerToggleRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const drawerSearchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.innerWidth >= 960) {
          searchRef.current?.focus();
          searchRef.current?.select();
        } else {
          setDrawerOpen(true);
          window.setTimeout(() => drawerSearchRef.current?.focus(), 90);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useDocumentScrollProgress();
  useEscape(drawerOpen, () => setDrawerOpen(false));

  const title = doc ? `${doc.title} · tinyasr 手册` : "未找到页面 · tinyasr";
  const description = doc?.description ?? "未找到对应章节。";
  usePageMeta(title, description, `/docs/${slug}`);

  useEffect(() => {
    setDrawerOpen(false);
    setActiveId("");
  }, [slug]);

  useEffect(() => {
    if (!drawerOpen) return;
    document.body.classList.add("menu-open");
    const drawer = drawerRef.current;
    const timer = window.setTimeout(() => {
      drawer?.querySelector<HTMLButtonElement>(".docs-drawer__close")?.focus();
    }, 50);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !drawer) return;
      const focusable = Array.from(
        drawer.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
      ).filter((node) => node.offsetParent !== null);
      if (!focusable.length) return;
      const current = focusable.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && current <= 0) {
        event.preventDefault();
        focusable[focusable.length - 1]?.focus();
      } else if (!event.shiftKey && current === focusable.length - 1) {
        event.preventDefault();
        focusable[0]?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("menu-open");
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      drawerToggleRef.current?.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  // Scrollspy for right-hand table of contents
  const toc: TocItem[] = rendered?.toc ?? [];
  useEffect(() => {
    if (!toc.length || typeof IntersectionObserver === "undefined") return;
    const headings = toc
      .map((item) => document.getElementById(item.id))
      .filter((node): node is HTMLElement => Boolean(node));
    if (!headings.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-18% 0px -68% 0px", threshold: [0, 1] },
    );
    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [toc, slug]);

  // Clipboard + internal link delegation inside rendered markdown
  useEffect(() => {
    const root = articleRef.current;
    if (!root) return;

    const onClick = async (event: MouseEvent) => {
      const target = event.target as HTMLElement;

      const copyButton = target.closest<HTMLButtonElement>(".doc-code__copy");
      if (copyButton) {
        const encoded = copyButton.dataset.code ?? "";
        let code = "";
        try {
          code = decodeURIComponent(encoded);
        } catch {
          code = encoded;
        }
        try {
          await writeClipboard(code);
          copyButton.textContent = "已复制";
        } catch {
          copyButton.textContent = "复制失败";
        }
        window.setTimeout(() => {
          if (copyButton.isConnected) copyButton.textContent = "复制";
        }, 1600);
        return;
      }

      const anchor = target.closest<HTMLAnchorElement>("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";

      if (anchor.dataset.internal === "true") {
        event.preventDefault();
        navigate(href);
        return;
      }

      if (href.startsWith("#")) {
        const id = href.slice(1);
        const heading = document.getElementById(id);
        if (heading) {
          event.preventDefault();
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          heading.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
          window.history.replaceState(
            null,
            "",
            `${window.location.pathname}${window.location.search}${href}`,
          );
          setActiveId(id);
        }
      }
    };

    root.addEventListener("click", onClick as unknown as EventListener);
    return () => root.removeEventListener("click", onClick as unknown as EventListener);
  }, [slug, rendered]);

  if (!doc || !raw || !rendered) {
    return (
      <>
        <SiteHeader />
        <NotFound />
        <SiteFooter />
      </>
    );
  }

  const { prev, next } = getDocNeighbours(doc.slug);
  const docIndex = DOCS.findIndex((item) => item.slug === doc.slug);
  const readingMinutes = Math.max(2, Math.round(raw.length / 380));
  const filtered = filterDocs(search);
  const drawerFiltered = filterDocs(drawerSearch);

  const jumpTo = (id: string, event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const heading = document.getElementById(id);
    if (!heading) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    heading.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#${id}`,
    );
    setActiveId(id);
  };

  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="docs-page">
        <div className="container docs-mobile-bar">
          <button
            ref={drawerToggleRef}
            type="button"
            className="docs-mobile-bar__toggle"
            aria-expanded={drawerOpen}
            aria-controls="docs-drawer"
            onClick={() => setDrawerOpen((value) => !value)}
          >
            <span className="docs-mobile-bar__icon" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>手册目录</span>
            <em>{doc.nav}</em>
          </button>
        </div>

        <div
          id="docs-drawer"
          ref={drawerRef}
          className={`docs-drawer${drawerOpen ? " is-open" : ""}`}
          role="dialog"
          aria-modal={drawerOpen ? "true" : undefined}
          aria-label="手册目录"
          aria-hidden={!drawerOpen}
          inert={!drawerOpen ? true : undefined}
        >
          <div className="docs-drawer__top">
            <span className="eyebrow">MANUAL / 13 CHAPTERS</span>
            <button
              type="button"
              className="docs-drawer__close"
              aria-label="关闭手册目录"
              onClick={() => setDrawerOpen(false)}
            >
              <span />
              <span />
            </button>
          </div>
          <div className="docs-search" role="search">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <circle
                cx="8.6"
                cy="8.6"
                r="5.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M12.8 12.8 17 17"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <label className="sr-only" htmlFor="docs-drawer-search">
              筛选手册章节
            </label>
            <input
              ref={drawerSearchRef}
              id="docs-drawer-search"
              type="search"
              value={drawerSearch}
              onChange={(event) => setDrawerSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && drawerSearch) {
                  event.stopPropagation();
                  setDrawerSearch("");
                }
              }}
              placeholder="筛选章节名称"
              autoComplete="off"
              spellCheck={false}
            />
            {drawerSearch ? (
              <button
                type="button"
                className="docs-search__clear"
                onClick={() => {
                  setDrawerSearch("");
                  drawerSearchRef.current?.focus();
                }}
              >
                清除
              </button>
            ) : null}
          </div>
          {drawerFiltered.length > 0 ? (
            <DocNavList
              docs={drawerFiltered}
              activeSlug={doc.slug}
              onSelect={() => setDrawerOpen(false)}
            />
          ) : (
            <div className="docs-sidebar__empty">
              <p>没有匹配的章节。</p>
              <button type="button" className="text-link" onClick={() => setDrawerSearch("")}>
                清除筛选
              </button>
            </div>
          )}
        </div>
        {drawerOpen ? (
          <button
            type="button"
            className="docs-drawer__backdrop"
            aria-label="关闭手册目录"
            tabIndex={-1}
            onClick={() => setDrawerOpen(false)}
          />
        ) : null}

        <div className="container docs-layout">
          <aside className="docs-sidebar" aria-label="手册目录">
            <div className="docs-sidebar__head">
              <span className="eyebrow eyebrow--bare">TINYASR MANUAL</span>
              <p>
                从第一段音频到完整事件流，
                <br />共 {DOCS.length} 章。
              </p>
            </div>
            <div className="docs-search" role="search">
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <circle
                  cx="8.6"
                  cy="8.6"
                  r="5.4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M12.8 12.8 17 17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <label className="sr-only" htmlFor="docs-search-input">
                筛选手册章节
              </label>
              <input
                ref={searchRef}
                id="docs-search-input"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && search) {
                    event.stopPropagation();
                    setSearch("");
                  }
                }}
                placeholder="筛选章节…"
                autoComplete="off"
                spellCheck={false}
              />
              {search ? (
                <button
                  type="button"
                  className="docs-search__clear"
                  onClick={() => {
                    setSearch("");
                    searchRef.current?.focus();
                  }}
                  aria-label="清除章节筛选"
                >
                  清除
                </button>
              ) : (
                <kbd className="docs-search__kbd" aria-hidden="true">
                  Ctrl K
                </kbd>
              )}
            </div>
            {filtered.length > 0 ? (
              <DocNavList docs={filtered} activeSlug={doc.slug} />
            ) : (
              <div className="docs-sidebar__empty">
                <p>没有匹配的章节。</p>
                <button type="button" className="text-link" onClick={() => setSearch("")}>
                  清除筛选
                </button>
              </div>
            )}
            <div className="docs-sidebar__foot">
              <a href={withBase("/demo/")} className="text-link">
                打开实时演示
              </a>
              <span className="mono-note">APACHE-2.0</span>
            </div>
          </aside>

          <div className="docs-main">
            <article className="doc-article" aria-labelledby="doc-title">
              <header className="doc-header">
                <div className="doc-header__meta">
                  <span className="doc-header__index">{String(docIndex + 1).padStart(2, "0")}</span>
                  <span className="doc-header__rule" aria-hidden="true" />
                  <span className="doc-header__eyebrow">{doc.eyebrow}</span>
                  <span className="doc-header__read">约 {readingMinutes} 分钟</span>
                </div>
                <h1 id="doc-title" className="doc-header__title">
                  {doc.title}
                </h1>
                <p className="doc-header__desc">{doc.description}</p>
              </header>

              {doc.slug === "overview" ? (
                <div className="docs-map" aria-label="手册章节总览">
                  {DOC_SECTIONS.map((section) => (
                    <div key={section.id} className="docs-map__col">
                      <div className="docs-map__head">
                        <span>{section.label}</span>
                        <em>{section.latin}</em>
                      </div>
                      <ul>
                        {DOCS.filter((item) => item.section === section.id).map((item) => (
                          <li key={item.slug}>
                            <Link to={`/docs/${item.slug}`}>
                              <strong>{item.title}</strong>
                              <span>{item.description}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : null}

              <div
                ref={articleRef}
                className="doc-body"
                dangerouslySetInnerHTML={{ __html: rendered.html }}
              />
            </article>

            <nav className="doc-pager" aria-label="章节切换">
              {prev ? (
                <Link to={`/docs/${prev.slug}`} className="doc-pager__link doc-pager__link--prev">
                  <span className="mono-note">上一章</span>
                  <strong>{prev.title}</strong>
                </Link>
              ) : (
                <Link to="/" className="doc-pager__link doc-pager__link--prev">
                  <span className="mono-note">返回首页</span>
                  <strong>tinyasr</strong>
                </Link>
              )}
              {next ? (
                <Link to={`/docs/${next.slug}`} className="doc-pager__link doc-pager__link--next">
                  <span className="mono-note">下一章</span>
                  <strong>{next.title}</strong>
                </Link>
              ) : (
                <a href={withBase("/demo/")} className="doc-pager__link doc-pager__link--next">
                  <span className="mono-note">动手试试</span>
                  <strong>浏览器实时演示</strong>
                </a>
              )}
            </nav>
          </div>

          <aside className="docs-toc" aria-label="本页目录">
            <div className="docs-toc__sticky">
              <span className="eyebrow eyebrow--bare">ON THIS PAGE</span>
              <ol>
                {toc.map((item) => (
                  <li key={item.id} className={`docs-toc__item docs-toc__item--h${item.level}`}>
                    <a
                      href={`#${item.id}`}
                      className={activeId === item.id ? "is-active" : ""}
                      aria-current={activeId === item.id ? "location" : undefined}
                      onClick={(event) => jumpTo(item.id, event)}
                    >
                      {item.text}
                    </a>
                  </li>
                ))}
              </ol>
              <div className="docs-toc__preview">
                <PreviewBlocks />
              </div>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
