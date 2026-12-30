import { highlight } from "sugar-high";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** Highlight a code snippet with sugar-high, falling back to escaped plain text. */
export function highlightCode(code: string, lang: string) {
  try {
    return highlight(code, { lang: lang as never });
  } catch {
    return escapeHtml(code);
  }
}
