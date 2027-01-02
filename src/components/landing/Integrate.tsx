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

// 模型来自 models.json（version <= tinyasr_version()）
// 一次识别只接受一个语言代码
tinyasr_session *s = tinyasr_session_new(
    m, "zh-Hans", NULL, 4, 0, err, sizeof err);

// 16 kHz · 单声道 · float32 · [-1, 1] · 阻塞调用放后台线程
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
const session = x.tinyasr_session_new(model, "zh-Hans", x.tinyasr_clock(), 0, 0, err, 512);`,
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
    title: "构建静态库",
    body: "克隆源码，按目标平台用 --features c-api 构建 libtinyasr.a；链接 tinyasr.h 与 tinylid.h，Android 经 JNI 桥接，浏览器直接复用 web/。",
  },
  {
    index: "02",
    title: "读取模型清单",
    body: "从 HuggingFace 拉取 models.json，按基础语言选出不高于 tinyasr_version() 的最高版本（同版本优先更多变体）；语音模型之外，silero-vad 必需，tinylid 与 tinypar 可选。",
  },
  {
    index: "03",
    title: "选择语言",
    body: "一次识别只传一个代码。用户选过就用保存的变体，否则用 tinylid 在候选语言中检测；界面始终显示当前语言，并允许一键更改。",
  },
  {
    index: "04",
    title: "推入音频",
    body: "统一输入 16 kHz、单声道、float32、[-1, 1] 的 PCM；阻塞调用放在后台线程，流式会话逐块 push，换语言时新建会话并重推已录音频。",
  },
  {
    index: "05",
    title: "消费事件",
    body: "解析 UTF-8 JSON 事件：partial 只用于显示，commit 追加最终词，replace 替换全文，eou 判断句末；文件模式则迭代整段结果。",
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
            title="零依赖内核，接入只需五步。"
            lead="一套 Rust 内核，三种调用姿势。从静态库、模型清单到候选语言与事件流，每个 API 都围绕同一种音频格式展开；完整应用侧流程见应用接入指南。"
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
              <Link to="/docs/integration" className="text-link integrate__guide-link">
                阅读应用接入指南：模型版本、候选语言与事件语义
              </Link>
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
