import { Link } from "../../lib/router";
import { DemoAnchor } from "../ui/Logo";
import { TranscriptTimeline } from "./TranscriptTimeline";

const SPECS = [
  { value: "30–38", unit: "MiB", label: "gzip 模型体积" },
  { value: "75", unit: "种", label: "语言与文字变体" },
  { value: "155×", unit: "", label: "M5 Pro 实时倍率" },
];

const RULER = ["00:00", "00:02", "00:04", "00:06", "00:08", "00:10", "00:12", "00:14"];

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__mesh" aria-hidden="true" />
      <span className="hero__glyph" aria-hidden="true">
        声
      </span>

      <div className="container hero__inner">
        <div className="hero__copy">
          <p className="eyebrow hero__eyebrow">Device-side speech · INT4 Zipformer</p>

          <h1 id="hero-title" className="hero__title">
            声音落下，
            <br />
            文字<span className="hero__title-signal">即刻</span>成形。
          </h1>

          <p className="hero__display">
            Thirty megabytes. Seventy-five languages. <em>Zero cloud.</em>
          </p>

          <p className="hero__update">
            <span className="hero__update-tag">2027.01</span>
            <span>
              英语专用模型 <code>en.tzf</code>：33.7 MiB，错误率下降约 25%。
            </span>
            <Link to="/docs/languages" className="hero__update-link">
              查看语言与口音
            </Link>
          </p>

          <p className="hero__lead">
            tinyasr 把一套零依赖 Rust 内核与 INT4 量化 Zipformer 模型，放进手机、桌面和浏览器。
            开口即流式转写，停顿处重写整句，标点、大小写与词级时间戳一并交付。
          </p>

          <div className="hero__actions">
            <DemoAnchor className="button button--signal hero__cta">打开实时演示</DemoAnchor>
            <Link to="/docs/quickstart" className="button button--ghost">
              阅读手册
            </Link>
            <Link to="/#benchmarks" className="hero__bench-link">
              查看实测基准
            </Link>
          </div>

          <dl className="hero__specs">
            {SPECS.map((spec) => (
              <div key={spec.label} className="hero__spec">
                <dt className="hero__spec-label">{spec.label}</dt>
                <dd className="hero__spec-value">
                  {spec.value}
                  {spec.unit ? <span>{spec.unit}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="hero__stage">
          <TranscriptTimeline />
        </div>
      </div>

      <div className="container hero__ruler" aria-hidden="true">
        <span className="hero__ruler-tag">Acoustic scale / 时间标尺</span>
        <div className="hero__ruler-track">
          {RULER.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
