import { useState } from "react";
import { Reveal } from "../ui/Reveal";
import { SectionHead } from "../ui/SectionHead";
import { TabList } from "../ui/TabList";

type Mode = "stream" | "second";

const TABS = [
  { id: "stream", label: "流式 pass", meta: "causal · 只看过去" },
  { id: "second", label: "第二遍 · 全上下文", meta: "beam=4 · 停顿触发" },
];

const NOTES = [
  {
    index: "01",
    title: "开口就出字",
    body: "Zipformer2 transducer 以因果方式向前推进，开放句在说话时持续刷新，延迟感被压到几乎察觉不到。",
  },
  {
    index: "02",
    title: "停顿处重写",
    body: "每个句末或停顿点触发 full-context 二次解码，已经滚过的片段随时可以被更准确的整句替换。",
  },
  {
    index: "03",
    title: "整段文件也从容",
    body: "长录音按滑动窗口做 chunks + second pass，音频常驻内存仅约 2–3 MiB，不随录音时长线性膨胀。",
  },
];

export function TwoPass() {
  const [mode, setMode] = useState<Mode>("stream");
  const isSecond = mode === "second";

  return (
    <section id="mechanism" className="section twopass" aria-labelledby="mechanism-title">
      <div className="container">
        <Reveal>
          <SectionHead
            id="mechanism-title"
            index="01"
            latin="The Two-Pass Engine"
            title="一支口述，两次经过。"
            lead="多数设备端识别只做一遍：说过的话无法回头修改。tinyasr 在流式输出之外，还会在停顿处重新审视整句——速度与准确率不再互相牺牲。"
          />
        </Reveal>

        <Reveal className="twopass__stage" delay={80}>
          <div className="twopass__top">
            <span className="eyebrow eyebrow--bare">LIVE ENGINE / 对比演示</span>
            <TabList
              tabs={TABS}
              active={mode}
              onChange={(id) => setMode(id as Mode)}
              label="解码模式"
              idPrefix="twopass"
              panelId="twopass-panel"
              tone="ivory"
              className="twopass__tabs"
            />
          </div>

          <div
            className="twopass__body"
            id="twopass-panel"
            role="tabpanel"
            aria-labelledby={`twopass-tab-${mode}`}
          >
            <div className="twopass__visual" data-mode={mode}>
              <div className="twopass__visual-head">
                <span className="mono-chip">{isSecond ? "FULL CONTEXT" : "CAUSAL STREAM"}</span>
                <span className="twopass__visual-note">
                  {isSecond ? "整句可见 · 重解码已完成片段" : "只可见当前帧 · 每 80 ms 增量"}
                </span>
              </div>

              <div className="twopass__timeline" aria-hidden="true" data-mode={mode}>
                <div className="twopass__stage-tags">
                  {isSecond ? (
                    <div className="twopass__brackets">
                      <span className="twopass__bracket">第 1 句</span>
                      <span className="twopass__bracket is-b">第 2 句</span>
                      <span className="twopass__beam-chip">beam × 4</span>
                    </div>
                  ) : (
                    <span className="twopass__stream-cursor">now · 实时</span>
                  )}
                </div>

                <div className="twopass__track">
                  <div className="twopass__timeline-base" />
                  <div className="twopass__timeline-fill" />
                  {!isSecond ? <span className="twopass__cursor-line" /> : null}
                </div>

                <div className="twopass__ticks">
                  {[0, 20, 40, 60, 80, 100].map((pos) => (
                    <span
                      key={pos}
                      className="twopass__tick"
                      style={{
                        left: `${pos}%`,
                        transform:
                          pos === 0
                            ? "none"
                            : pos === 100
                              ? "translateX(-100%)"
                              : "translateX(-50%)",
                      }}
                    >
                      {(pos * 0.064).toFixed(1)}s
                    </span>
                  ))}
                </div>
              </div>

              <div className="twopass__compare">
                <div className="twopass__compare-label">
                  <span>{isSecond ? "第二遍输出" : "流式实时输出"}</span>
                  <span className="mono-note">
                    {isSecond ? "已提交 · 带标点与大小写" : "开放句 · 尚未定型"}
                  </span>
                </div>
                {isSecond ? (
                  <p className="twopass__text twopass__text--polished">
                    把三十兆的模型，放进任何一台设备。
                    <span className="twopass__latin">Seventy-five languages, offline.</span>
                  </p>
                ) : (
                  <p className="twopass__text twopass__text--raw">
                    把三十兆的模型 放进任何
                    <span className="twopass__open">一台设备</span>
                    <span className="twopass__caret" aria-hidden="true" />
                    <span className="twopass__raw-latin">seventy five languages</span>
                  </p>
                )}
              </div>

              <div className="twopass__events">
                {isSecond ? (
                  <>
                    <span className="event-chip event-chip--commit">commit</span>
                    <code>{`{"type":"commit","words":[{"text":"设备。","start":3.02,"end":3.56}]}`}</code>
                  </>
                ) : (
                  <>
                    <span className="event-chip">partial</span>
                    <code>{`{"type":"partial","tail":"一台设备"}`}</code>
                  </>
                )}
              </div>
            </div>

            <aside className="twopass__side">
              <div className="twopass__metric">
                <span className="twopass__metric-value">{isSecond ? "4" : "1"}</span>
                <span className="twopass__metric-label">
                  {isSecond ? "beam 宽度，句末整句重解码" : "单路贪心解码，逐帧输出开放句"}
                </span>
              </div>
              <ul className="twopass__facts">
                <li>
                  <span>开放句</span>
                  <strong>实时刷新，可被替换</strong>
                </li>
                <li>
                  <span>完成句</span>
                  <strong>停顿触发全上下文重写</strong>
                </li>
                <li>
                  <span>文件模式</span>
                  <strong>2–3 MiB 音频滑动窗口</strong>
                </li>
                <li>
                  <span>文本整形</span>
                  <strong>标点 · 大小写 · 词级时间戳</strong>
                </li>
              </ul>
            </aside>
          </div>
        </Reveal>

        <div className="twopass__notes">
          {NOTES.map((note, index) => (
            <Reveal key={note.index} className="twopass__note" delay={index * 70}>
              <span className="twopass__note-index">{note.index}</span>
              <h3>{note.title}</h3>
              <p>{note.body}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
