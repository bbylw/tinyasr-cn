import { useInView } from "../../lib/hooks";
import { DemoAnchor } from "../ui/Logo";
import { Reveal } from "../ui/Reveal";

const BARS = [
  26, 54, 38, 78, 48, 92, 64, 42, 86, 58, 34, 70, 96, 52, 36, 74, 46, 62, 30, 82, 56, 40, 68, 28,
];

export function ClosingCta() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.2 });
  return (
    <section id="demo" className="closing" aria-labelledby="demo-title">
      <div className="container">
        <Reveal>
          <div ref={ref} className="closing__panel" data-in-view={inView ? "true" : "false"}>
            <div className="closing__copy">
              <span className="eyebrow eyebrow--ivory closing__eyebrow">
                06 / Listen · 浏览器实时演示
              </span>
              <h2 id="demo-title" className="closing__title">
                现在就
                <br />
                开口。
              </h2>
              <p className="closing__latin">Let the browser listen.</p>
              <p className="closing__body">
                不用安装，也不用把音频发到任何服务器。模型在浏览器本地下载并解压，WASM
                内核直接转写你的麦克风或上传的音视频文件。
              </p>
              <div className="closing__actions">
                <DemoAnchor className="button button--ivory closing__cta">
                  进入浏览器演示
                </DemoAnchor>
                <span className="closing__note">
                  首次使用需下载约 36 MB 中文模型 · 支持麦克风与文件
                </span>
              </div>
            </div>

            <div className="closing__art" aria-hidden="true">
              <div className="closing__ring closing__ring--1" />
              <div className="closing__ring closing__ring--2" />
              <div className="closing__ring closing__ring--3" />
              <div className="closing__bars">
                {BARS.map((height, index) => (
                  <i
                    key={index}
                    style={{
                      height: `${height}%`,
                      animationDelay: `${(index % 8) * 0.11}s`,
                      animationDuration: `${1.8 + (index % 5) * 0.22}s`,
                    }}
                  />
                ))}
              </div>
              <span className="closing__art-tag">WASM · SIMD128 · 0 GPU</span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
