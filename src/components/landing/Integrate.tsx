import { useState } from "react";
import { highlightCode } from "../../lib/highlight";
import { Link } from "../../lib/router";
import { CopyButton } from "../CopyButton";
import { Reveal } from "../ui/Reveal";
import { SectionHead } from "../ui/SectionHead";
import { TabList } from "../ui/TabList";

type CodeId = "c" | "rust" | "wasm";

const TABS = [
  { id: "c", label: "C API", meta: "include/tinyasr.h" },
  { id: "rust", label: "Rust", meta: "crate tinyasr" },
  { id: "wasm", label: "WebAssembly", meta: "SIMD128" },
];

const SNIPPETS: Record<
  CodeId,
  { lang: string; file: string; code: string; note: string; doc: string; docLabel: string }
> = {
  c: {
    lang: "C",
    file: "main.c",
    code: `#include "tinyasr.h"

char err[256];
tinyasr_models *m = tinyasr_load_file(
    "zh.tzf", "silero_vad.onnx", err, sizeof err);
tinyasr_set_para_file(m, "tinypar.tpar", err, sizeof err);

// 一次识别只接受一个语言代码
tinyasr_session *s = tinyasr_session_new(
    m, "zh-Hans", NULL, 4, 0, err, sizeof err);

// 16 kHz · 单声道 · float32 · [-1, 1]
const char *events = tinyasr_session_push(s, pcm, n);
puts(events);  // JSON 数组：partial / commit / eou

events = tinyasr_session_finish(s);
tinyasr_session_free(s);
tinyasr_free(m);`,
    note: "零外部依赖的 C 接口，一次识别只接受一个语言代码；所有对象允许 NULL 安全调用。",
    doc: "/docs/c-api",
    docLabel: "阅读 C 接口手册",
  },
  rust: {
    lang: "Rust",
    file: "src/main.rs",
    code: `let (asr, vad) = (read("zh.tzf"), read("silero_vad.onnx"));
let models = tinyasr::Models::load(tinyasr::Files {
    asr: &asr,
    vad: &vad,
}).unwrap();

let mut session = tinyasr::Session::new(
    &models,
    "zh-Hans",
    Default::default(),
).unwrap();

for event in session.push(&pcm).into_iter().chain(session.finish()) {
    if let tinyasr::Event::Commit(words) = event {
        println!("{words:?}");
    }
}`,
    note: "Rust 库直接暴露 Session 与 Transcription 两种转写方式；支持 no_std，多线程输出逐位一致。",
    doc: "/docs/streaming",
    docLabel: "阅读流式会话手册",
  },
  wasm: {
    lang: "JavaScript",
    file: "worker.js",
    code: `// 浏览器里由 Web Worker 驱动同一套 C 接口
const { instance } = await WebAssembly.instantiateStreaming(
  fetch("tinyasr.wasm"),
  { env: { now: () => performance.now() / 1000 } },
);
const x = instance.exports;

const bytes = new Uint8Array(await gunzip(await fetchModel("zh.tzf.gz")));
const asr = x.tinyasr_alloc(bytes.length);
new Uint8Array(x.memory.buffer).set(bytes, asr);

const model = x.tinyasr_load(asr, bytes.length, vad, vadLen, err, 256);
const session = x.tinyasr_session_new(model, "zh-Hans", x.tinyasr_clock(), 1, 0, err, 512);`,
    note: "SIMD128 与 Relaxed SIMD 两套内核；模型在 Worker 中按需下载、gzip 解压后加载。",
    doc: "/docs/wasm",
    docLabel: "阅读 WebAssembly 手册",
  },
};

const HIGHLIGHTED: Record<CodeId, string> = {
  c: highlightCode(SNIPPETS.c.code, "c"),
  rust: highlightCode(SNIPPETS.rust.code, "rust"),
  wasm: highlightCode(SNIPPETS.wasm.code, "js"),
};

const STEPS = [
  {
    index: "01",
    title: "解压模型",
    body: "把 .tzf.gz 解压成未压缩的 .tzf 识别模型；VAD 使用 Silero ONNX v5 或 v6，另可加 tinypar 段落模型。",
  },
  {
    index: "02",
    title: "加载与线程",
    body: "调用 tinyasr_load 或 tinyasr_load_file，再按需设置线程数、自定义并行池或词偏置。",
  },
  {
    index: "03",
    title: "推入音频",
    body: "统一输入 16 kHz、单声道、float32、[-1, 1] 的 PCM；一次识别只传一个语言代码。",
  },
  {
    index: "04",
    title: "消费事件",
    body: "读取 UTF-8 JSON 事件：partial、commit、replace、eou，或文件模式的段落迭代器。",
  },
];

export function Integrate() {
  const [codeId, setCodeId] = useState<CodeId>("c");
  const snippet = SNIPPETS[codeId];

  return (
    <section id="integrate" className="section integrate" aria-labelledby="integrate-title">
      <div className="container">
        <Reveal>
          <SectionHead
            id="integrate-title"
            index="05"
            latin="Integrate"
            title="零依赖内核，接入只需四步。"
            lead="一套 Rust 内核，三种调用姿势。没有运行时、没有第三方依赖；每个 API 都围绕同一种音频格式和同一种事件流展开。"
          />
        </Reveal>

        <div className="integrate__grid">
          <Reveal className="integrate__flow" delay={60}>
            <ol className="integrate__steps">
              {STEPS.map((step) => (
                <li key={step.index} className="integrate__step">
                  <span className="integrate__step-index">{step.index}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="integrate__platforms">
              <span className="mono-note">SIMD KERNELS</span>
              <ul>
                <li>ARM · NEON / dotprod / i8mm</li>
                <li>x86_64 · AVX-512 VNNI / AVX2</li>
                <li>WASM · SIMD128 / Relaxed SIMD</li>
              </ul>
            </div>
          </Reveal>

          <Reveal className="integrate__code" delay={120}>
            <div className="codecard">
              <div className="codecard__head">
                <TabList
                  tabs={TABS}
                  active={codeId}
                  onChange={(id) => setCodeId(id as CodeId)}
                  label="接入语言"
                  idPrefix="code"
                  panelId="code-panel"
                  tone="ivory"
                  className="codecard__tabs"
                />
              </div>
              <div
                className="codecard__bar"
                id="code-panel"
                role="tabpanel"
                aria-labelledby={`code-tab-${codeId}`}
              >
                <span className="codecard__file">
                  {snippet.file}
                  <em>{snippet.lang}</em>
                </span>
                <CopyButton
                  key={codeId}
                  value={snippet.code}
                  label="复制代码"
                  copiedLabel="已复制"
                />
              </div>
              <pre className="codecard__pre">
                <code dangerouslySetInnerHTML={{ __html: HIGHLIGHTED[codeId] }} />
              </pre>
              <div className="codecard__foot">
                <p>{snippet.note}</p>
                <Link to={snippet.doc} className="text-link">
                  {snippet.docLabel}
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
