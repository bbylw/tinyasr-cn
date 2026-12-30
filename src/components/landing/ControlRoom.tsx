import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useMediaQuery } from "../../lib/hooks";
import { Reveal } from "../ui/Reveal";
import { SectionHead } from "../ui/SectionHead";

type ChannelId = "stream" | "file" | "lid" | "context";

const CHANNELS: Array<{ id: ChannelId; index: string; label: string; latin: string }> = [
  { id: "stream", index: "01", label: "流式会话", latin: "Stream" },
  { id: "file", index: "02", label: "整段文件", latin: "File" },
  { id: "lid", index: "03", label: "语种识别", latin: "LID" },
  { id: "context", index: "04", label: "上下文偏置", latin: "Context" },
];

const STREAM_EVENTS = [
  { t: "0.00", type: "session.new", body: "lang=zh-Hans · beam=4 · clock=48 kHz" },
  { t: "0.42", type: "partial.open", body: "「把三十兆的」" },
  { t: "1.68", type: "commit", body: "5 words · 0.20–1.68s" },
  { t: "1.72", type: "partial.open", body: "「放进任何一台」" },
  { t: "3.56", type: "commit", body: "4 words · 1.92–3.56s" },
];

const LID_BARS = [
  { lang: "中文（普通话）", code: "zh", p: 0.94 },
  { lang: "英语", code: "en", p: 0.03 },
  { lang: "日语", code: "ja", p: 0.02 },
  { lang: "其他", code: "other", p: 0.01 },
];

const CONTEXT_PRESETS = [
  {
    id: "podcast",
    label: "播客",
    title: "声学档案 · 第 12 期",
    description: "聊设备端语音识别、Zipformer 架构与端侧推理",
    caption: "本期嘉宾来自 TinyASR 团队",
    terms: ["TinyASR", "Zipformer", "设备端"],
  },
  {
    id: "medical",
    label: "医疗",
    title: "门诊病例讨论",
    description: "患者主诉与用药记录，关注阿莫西林与布洛芬",
    caption: "心内科随访",
    terms: ["阿莫西林", "布洛芬", "心内科"],
  },
  {
    id: "dev",
    label: "开发者",
    title: "SDK 接入会议",
    description: "讨论 libtinyasr.a、WASM 与 C API 的集成",
    caption: "cargo build --release --features c-api",
    terms: ["libtinyasr.a", "WASM", "C API"],
  },
];

function StreamPanel() {
  return (
    <div className="console__visual">
      <div className="console__trace" role="img" aria-label="流式事件序列示意">
        <div className="console__trace-head">
          <span>EVENT TRACE</span>
          <span className="console__live">
            <i aria-hidden="true" />
            session · live
          </span>
        </div>
        {STREAM_EVENTS.map((event) => (
          <div key={event.t} className="console__trace-row">
            <span className="console__trace-time">{event.t}</span>
            <span
              className={`console__trace-type console__trace-type--${event.type.split(".")[0]}`}
            >
              {event.type}
            </span>
            <span className="console__trace-body">{event.body}</span>
          </div>
        ))}
      </div>
      <div className="console__snippet">
        <code>tinyasr_session_push(s, pcm, n);</code>
        <span>PCM · f32 · mono · 16 kHz</span>
      </div>
    </div>
  );
}

function FilePanel() {
  return (
    <div className="console__visual">
      <div className="console__file" role="img" aria-label="文件转写分块示意">
        <div className="console__file-top">
          <span>meeting-2026-12-31.wav</span>
          <span className="console__file-status">second pass · 72%</span>
        </div>
        <div className="console__chunks" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, index) => (
            <span
              key={index}
              className={`console__chunk${index < 8 ? " is-done" : index === 8 ? " is-active" : ""}`}
            />
          ))}
        </div>
        <div className="console__file-meta">
          <span>滑动窗口 · 约 2–3 MiB 音频常驻</span>
          <span>无需整段载入内存</span>
        </div>
      </div>
      <div className="console__snippet">
        <code>tinyasr_file_next(f);</code>
        <span>progress() · position() · finish()</span>
      </div>
    </div>
  );
}

function LidPanel() {
  return (
    <div className="console__visual">
      <div className="console__lid" role="img" aria-label="语种识别概率分布示意">
        <div className="console__lid-head">
          <span>tinylid · 78 languages</span>
          <span>Speech only · VAD gated</span>
        </div>
        {LID_BARS.map((bar) => (
          <div key={bar.code} className="console__lid-row">
            <span className="console__lid-lang">{bar.lang}</span>
            <span className="console__lid-code">{bar.code}</span>
            <span className="console__lid-track">
              <span
                className="console__lid-bar"
                style={{ "--lid-p": Math.max(bar.p, 0.02) } as CSSProperties}
              />
            </span>
            <span className="console__lid-p">{bar.p.toFixed(2)}</span>
          </div>
        ))}
        <p className="console__caption">示例分布 · 4-bit Whisper-tiny 编码器 · 约 4 MiB</p>
      </div>
      <div className="console__snippet">
        <code>tinylid_detect(model, audio, n, candidates, …);</code>
        <span>tinylid_set_vad(lid, vad); tinylid_speech(lid);</span>
      </div>
    </div>
  );
}

function ContextPanel() {
  const [presetId, setPresetId] = useState(CONTEXT_PRESETS[0].id);
  const preset = CONTEXT_PRESETS.find((item) => item.id === presetId) ?? CONTEXT_PRESETS[0];
  return (
    <div className="console__visual">
      <div className="console__preset-row" role="group" aria-label="上下文场景">
        {CONTEXT_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`console__preset${item.id === presetId ? " is-active" : ""}`}
            aria-pressed={item.id === presetId}
            onClick={() => setPresetId(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="console__context" key={preset.id}>
        <dl className="console__context-fields">
          <div>
            <dt>title</dt>
            <dd>{preset.title}</dd>
          </div>
          <div>
            <dt>description</dt>
            <dd>{preset.description}</dd>
          </div>
          <div>
            <dt>caption</dt>
            <dd>{preset.caption}</dd>
          </div>
        </dl>
        <div className="console__terms">
          <span className="console__terms-label">词偏置 · score 1.5</span>
          <div className="console__term-list">
            {preset.terms.map((term) => (
              <span key={term} className="console__term">
                {term}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="console__snippet">
        <code>tinyasr_session_set_context(s, title, description, caption, 1.5);</code>
        <span>为术语、人名与专业名词提高解码概率</span>
      </div>
    </div>
  );
}

const PANEL_COPY: Record<ChannelId, { title: string; body: string; chips: string[] }> = {
  stream: {
    title: "一句话，边听边长出来。",
    body: "打开 tinyasr_session_new，持续推入 16 kHz 单声道 float32 PCM。开放句用 partial 事件刷新；停顿处收到 commit 与词级时间戳，还有 end-of-turn 概率。",
    chips: ["partial / commit", "词级时间戳", "EOU 检测", "上下文词偏置"],
  },
  file: {
    title: "长录音，也只占几兆音频内存。",
    body: "tinyasr_file_* 对已完成录音做两遍式整段转写：约 2–3 MiB 滑动窗口常驻内存，进度与位置可随时查询，事件流逐个交付段落与词语。",
    chips: ["chunked second pass", "2–3 MiB 音频窗口", "progress / position", "tinypar 分段"],
  },
  lid: {
    title: "先听出语言，再决定怎么转写。",
    body: "tinylid 内置 78 种语言识别：4-bit Whisper-tiny 编码器，约 4 MiB。配合 Silero VAD 时只分析真正有人声的片段，音乐、噪声与静音被过滤在外。",
    chips: ["78 种语言", "约 4 MiB", "VAD 门控", "独立 C 接口"],
  },
  context: {
    title: "给模型一页术语表，它会更懂行。",
    body: "通过 title、description 与 caption 三栏上下文，为专有名词、人名与行业术语加词偏置，默认分数 1.5。不用重训模型，也能让冷门词更常被听对。",
    chips: ["title / description / caption", "默认 score 1.5", "无需重训", "会话与文件模式均支持"],
  },
};

export function ControlRoom() {
  const [active, setActive] = useState<ChannelId>("stream");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isDesktop = useMediaQuery("(min-width: 901px)");
  const copy = PANEL_COPY[active];

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      next = (index + 1) % CHANNELS.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      next = (index - 1 + CHANNELS.length) % CHANNELS.length;
    } else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = CHANNELS.length - 1;
    else return;
    event.preventDefault();
    setActive(CHANNELS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section id="control" className="section control" aria-labelledby="control-title">
      <div className="container">
        <Reveal>
          <SectionHead
            id="control-title"
            index="02"
            latin="Control Room"
            title={"把噪声、方言和停顿，\n都当作输入。"}
            lead="一条语音进来，事件流出去。四个通道覆盖实时会话、整段文件、语种识别与上下文偏置——每一项都是可调用的真实接口，而不是宣传词。"
            tone="ivory"
          />
        </Reveal>

        <Reveal className="control__grid" delay={80}>
          <div className="control__channels">
            <div
              className="control__tabs"
              role="tablist"
              aria-label="能力通道"
              aria-orientation={isDesktop ? "vertical" : "horizontal"}
            >
              {CHANNELS.map((channel, index) => {
                const selected = channel.id === active;
                return (
                  <button
                    key={channel.id}
                    ref={(node) => {
                      tabRefs.current[index] = node;
                    }}
                    id={`channel-tab-${channel.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls="control-panel"
                    tabIndex={selected ? 0 : -1}
                    className={`control__channel${selected ? " is-active" : ""}`}
                    onClick={() => setActive(channel.id)}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                  >
                    <span className="control__channel-index">{channel.index}</span>
                    <span className="control__channel-copy">
                      <span className="control__channel-label">{channel.label}</span>
                      <span className="control__channel-latin">{channel.latin}</span>
                    </span>
                    <span className="control__channel-arrow" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
            <p className="control__channels-note">
              所有数值与调用均来自 tinyasr 的 C 接口与官方说明。
            </p>
          </div>

          <div
            className="control__panel"
            id="control-panel"
            role="tabpanel"
            aria-labelledby={`channel-tab-${active}`}
          >
            <div className="control__panel-head">
              <div>
                <span className="eyebrow eyebrow--ivory eyebrow--bare">
                  CHANNEL {CHANNELS.find((c) => c.id === active)?.index} /{" "}
                  {CHANNELS.find((c) => c.id === active)?.latin.toUpperCase()}
                </span>
                <h3 className="control__panel-title">{copy.title}</h3>
              </div>
            </div>
            <p className="control__panel-body">{copy.body}</p>

            <div className="control__panel-stage" key={active}>
              {active === "stream" && <StreamPanel />}
              {active === "file" && <FilePanel />}
              {active === "lid" && <LidPanel />}
              {active === "context" && <ContextPanel />}
            </div>

            <ul className="control__chips" aria-label="关键特性">
              {copy.chips.map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
