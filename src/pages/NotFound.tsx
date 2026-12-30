import { Link } from "../lib/router";

export function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="not-found">
      <div className="container not-found__inner">
        <span className="eyebrow">404 / Signal lost</span>
        <p className="not-found__code" aria-hidden="true">
          4<span>0</span>4
        </p>
        <h1>这段频率里，没有内容。</h1>
        <p className="not-found__body">页面可能已经移动，或者地址里有一个听不清的音节。</p>
        <div className="not-found__actions">
          <Link to="/" className="button button--ink">
            回到首页
          </Link>
          <Link to="/docs/overview" className="button button--ghost">
            打开手册
          </Link>
        </div>
      </div>
    </main>
  );
}
