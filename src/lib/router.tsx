import {
  useEffect,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

const NAV_EVENT = "tinyasr:navigate";
const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
const RAW_BASE = ENV?.BASE_URL || "/";
export const BASE_PATH = RAW_BASE.replace(/\/$/, "");
export const SITE_URL =
  typeof window !== "undefined"
    ? `${window.location.origin}${BASE_PATH}`
    : "https://tinyasr.ndjp.net";

export type Route = { path: string; hash: string };

function normalizePath(pathname: string) {
  let value = pathname;
  if (BASE_PATH && (value === BASE_PATH || value.startsWith(`${BASE_PATH}/`))) {
    value = value.slice(BASE_PATH.length) || "/";
  }
  value = value.replace(/\/+$/, "");
  return value === "" ? "/" : value;
}

let cachedKey = "";
let cached: Route = { path: "/", hash: "" };

function getSnapshot(): Route {
  const { pathname, search, hash } = window.location;
  const key = pathname + search + hash;
  if (key !== cachedKey) {
    cachedKey = key;
    let decoded = hash.replace(/^#/, "");
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      /* keep raw hash when it is not valid percent-encoding */
    }
    cached = { path: normalizePath(pathname), hash: decoded };
  }
  return cached;
}

function subscribe(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener(NAV_EVENT, callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(NAV_EVENT, callback);
  };
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, getSnapshot, () => ({ path: "/", hash: "" }));
}

export function withBase(to: string) {
  if (!to.startsWith("/")) return to;
  if (!BASE_PATH) return to;
  return `${BASE_PATH}${to === "/" ? "/" : to}`;
}

export function navigate(to: string, options: { replace?: boolean } = {}) {
  const resolved = to.startsWith("#") ? `${window.location.pathname}${to}` : to;
  const url = new URL(resolved, window.location.origin);
  if (url.origin !== window.location.origin) {
    window.location.href = to;
    return;
  }
  const next = url.pathname + url.search + url.hash;
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (next === current) {
    window.dispatchEvent(new Event(NAV_EVENT));
    return;
  }
  if (options.replace) window.history.replaceState(null, "", next);
  else window.history.pushState(null, "", next);
  window.dispatchEvent(new Event(NAV_EVENT));
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  to: string;
  children: ReactNode;
};

export function Link({ to, children, onClick, ...rest }: LinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    if (/^(https?:|mailto:|tel:)/.test(to)) return;
    event.preventDefault();
    navigate(to.startsWith("#") ? `${window.location.pathname}${to}` : withBase(to));
  };
  const href = /^(https?:|mailto:|tel:|#)/.test(to) ? to : withBase(to);
  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}

export function scrollToHash(
  hash: string,
  behavior: ScrollBehavior = "instant",
  cancelled?: () => boolean,
) {
  if (!hash) {
    if (!cancelled?.()) window.scrollTo({ top: 0, left: 0, behavior });
    return;
  }
  const id = hash.replace(/^#/, "");
  let attempts = 0;
  let timer = 0;
  const tryScroll = () => {
    if (cancelled?.()) return;
    const node = document.getElementById(id);
    if (node) {
      node.scrollIntoView({ behavior, block: "start" });
      return;
    }
    attempts += 1;
    // Lazy routes and freshly mounted pages can take a few frames to render the target.
    if (attempts < 180) timer = window.setTimeout(tryScroll, 16);
  };
  tryScroll();
  return () => window.clearTimeout(timer);
}

export function useScrollManager(route: Route) {
  useEffect(() => {
    if (route.hash) {
      let cancelled = false;
      let cancelScroll: (() => void) | undefined;
      cancelScroll = scrollToHash(route.hash, "instant", () => cancelled);
      return () => {
        cancelled = true;
        cancelScroll?.();
      };
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [route.path, route.hash]);
}

function setMeta(selector: string, attr: "content" | "href", value: string) {
  const node = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  if (node) node.setAttribute(attr, value);
}

export function usePageMeta(title: string, description: string, path: string) {
  const cleanPath =
    path === "/" ? "/" : path.startsWith("/docs/") ? `${path.replace(/\/+$/, "")}/` : path;
  const url = `${SITE_URL}${cleanPath}`;
  useEffect(() => {
    document.title = title;
    setMeta('meta[name="description"]', "content", description);
    setMeta('link[rel="canonical"]', "href", url);
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", url);
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", description);
  }, [title, description, url]);
}
