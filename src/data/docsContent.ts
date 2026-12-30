import { highlight } from "sugar-high";
import { marked } from "marked";
import { withBase } from "../lib/router";

const modules = import.meta.glob("../content/docs/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export function getRawMarkdown(slug: string) {
  return modules[`../content/docs/${slug}.md`];
}

export type TocItem = { id: string; text: string; level: 2 | 3 };

const LANG_ALIASES: Record<
  string,
  "shell" | "c" | "cpp" | "rust" | "js" | "json" | "text" | "bash"
> = {
  sh: "shell",
  bash: "bash",
  shell: "shell",
  c: "c",
  h: "c",
  cpp: "cpp",
  "c++": "cpp",
  rust: "rust",
  rs: "rust",
  js: "js",
  javascript: "js",
  json: "json",
  text: "text",
  txt: "text",
  plaintext: "text",
  toml: "text",
  ini: "text",
  cmake: "text",
};

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function highlightCode(code: string, lang: string) {
  try {
    return highlight(code, { lang: lang as never });
  } catch {
    return escapeHtml(code);
  }
}

export function renderMarkdown(markdown: string): { html: string; toc: TocItem[] } {
  const rawHtml = marked.parse(markdown, { async: false, gfm: true }) as string;
  const doc = new DOMParser().parseFromString(rawHtml, "text/html");

  const toc: TocItem[] = [];
  doc.querySelectorAll("h2, h3").forEach((heading, index) => {
    const id = `section-${index + 1}`;
    const text = heading.textContent?.trim() ?? "";
    heading.id = id;
    const anchor = doc.createElement("a");
    anchor.className = "doc-anchor";
    anchor.href = `#${id}`;
    anchor.setAttribute("aria-label", `链接到 ${text}`);
    anchor.textContent = "#";
    heading.appendChild(anchor);
    toc.push({ id, text, level: heading.tagName === "H2" ? 2 : 3 });
  });

  doc.querySelectorAll("pre").forEach((pre) => {
    const codeEl = pre.querySelector("code");
    const rawCode = codeEl?.textContent ?? pre.textContent ?? "";
    const langClass = codeEl?.className.match(/language-([\w+-]+)/)?.[1] ?? "text";
    const lang = LANG_ALIASES[langClass.toLowerCase()] ?? "text";
    const wrapper = doc.createElement("div");
    wrapper.className = "doc-code";
    const bar = doc.createElement("div");
    bar.className = "doc-code__bar";
    const label = doc.createElement("span");
    label.textContent =
      lang === "text"
        ? langClass !== "text"
          ? langClass.toUpperCase()
          : "TEXT"
        : lang === "js"
          ? "JAVASCRIPT"
          : lang.toUpperCase();
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "doc-code__copy";
    button.textContent = "复制";
    button.dataset.code = encodeURIComponent(rawCode);
    bar.append(label, button);
    const newPre = doc.createElement("pre");
    newPre.tabIndex = 0;
    newPre.setAttribute("aria-label", `${label.textContent} 代码`);
    const newCode = doc.createElement("code");
    newCode.innerHTML = highlightCode(rawCode.replace(/\n$/, ""), lang);
    newPre.appendChild(newCode);
    wrapper.append(bar, newPre);
    pre.replaceWith(wrapper);
  });

  doc.querySelectorAll("a").forEach((anchor) => {
    const href = anchor.getAttribute("href") ?? "";
    if (!href) return;
    if (/^(https?:|mailto:)/i.test(href)) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noreferrer");
      return;
    }
    if (href.startsWith("#")) return;
    let target = href;
    if (/^(\.\/)?[a-z0-9-]+\.md(#.*)?$/i.test(target)) {
      target = `/docs/${target.replace(/^\.\//, "").replace(/\.md/, "")}`;
    }
    if (target.startsWith("/")) {
      anchor.setAttribute("href", withBase(target));
      if (target === "/" || target.startsWith("/docs")) {
        anchor.dataset.internal = "true";
      } else {
        anchor.setAttribute("target", "_blank");
        anchor.setAttribute("rel", "noreferrer");
      }
    }
  });

  doc.querySelectorAll("table").forEach((table) => {
    if (table.parentElement?.classList.contains("doc-table-wrap")) return;
    const wrap = doc.createElement("div");
    wrap.className = "doc-table-wrap";
    table.replaceWith(wrap);
    wrap.appendChild(table);
  });

  return { html: doc.body.innerHTML, toc };
}
