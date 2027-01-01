import { SITE } from "../data/site";
import { Link } from "../lib/router";
import { DemoAnchor } from "./ui/Logo";

const DOC_LINKS = [
  { to: "/docs/overview", label: "概览" },
  { to: "/docs/quickstart", label: "快速开始" },
  { to: "/docs/integration", label: "接入指南" },
  { to: "/docs/models", label: "模型与格式" },
  { to: "/docs/c-api", label: "C 接口" },
  { to: "/docs/wasm", label: "WebAssembly" },
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div className="site-footer__brand">
          <span className="eyebrow eyebrow--ivory">TINYASR / DEVICE-SIDE SPEECH</span>
          <p className="site-footer__statement">
            声音在设备里，
            <br />
            变成文字。
          </p>
          <p className="site-footer__note">
            轻量语音识别库与 INT4 量化 Zipformer 模型集合，面向每一块屏幕。
          </p>
        </div>

        <nav className="site-footer__col" aria-label="页面导航">
          <span className="site-footer__label">探索</span>
          <Link to="/#mechanism">两遍引擎</Link>
          <Link to="/#models">模型图谱</Link>
          <Link to="/#benchmarks">基准实验室</Link>
          <DemoAnchor>实时演示</DemoAnchor>
        </nav>

        <nav className="site-footer__col" aria-label="手册导航">
          <span className="site-footer__label">手册</span>
          {DOC_LINKS.map((item) => (
            <Link key={item.to} to={item.to}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="site-footer__col">
          <span className="site-footer__label">项目</span>
          <a href={SITE.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={SITE.huggingface} target="_blank" rel="noreferrer">
            HuggingFace
          </a>
          <a href={SITE.upstreamBenchmark} target="_blank" rel="noreferrer">
            完整基准页
          </a>
          <Link to="/docs/license">许可证</Link>
        </div>
      </div>
      <div className="container site-footer__base">
        <span>tinyasr · Apache-2.0</span>
        <span className="mono-note">30–38 MiB PER MODEL · 75 LANGUAGES · ZERO GPU</span>
      </div>
    </footer>
  );
}
