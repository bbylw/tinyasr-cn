export type DocSectionId = "start" | "engine" | "interface" | "reference";

export type DocSection = {
  id: DocSectionId;
  label: string;
  latin: string;
};

export type DocEntry = {
  slug: string;
  title: string;
  nav: string;
  description: string;
  section: DocSectionId;
  eyebrow: string;
};

export const DOC_SECTIONS: DocSection[] = [
  { id: "start", label: "开始", latin: "Start" },
  { id: "engine", label: "引擎", latin: "Engine" },
  { id: "interface", label: "接口", latin: "Interfaces" },
  { id: "reference", label: "参考", latin: "Reference" },
];

export const DOCS: DocEntry[] = [
  {
    slug: "overview",
    title: "tinyasr 概览",
    nav: "概览",
    description: "轻量设备端语音识别库与 INT4 Zipformer 模型集合：能力边界、关键数字与阅读路径。",
    section: "start",
    eyebrow: "01 / Overview",
  },
  {
    slug: "quickstart",
    title: "快速开始",
    nav: "快速开始",
    description: "解压模型、构建静态库，用 C 或 Rust 完成第一段 16 kHz 音频的转写。",
    section: "start",
    eyebrow: "02 / Quickstart",
  },
  {
    slug: "models",
    title: "模型与格式",
    nav: "模型与格式",
    description: ".tzf.gz、Silero VAD、tinypar 与 tinylid：每种文件的作用、尺寸和加载顺序。",
    section: "start",
    eyebrow: "03 / Models & Formats",
  },
  {
    slug: "streaming",
    title: "流式会话",
    nav: "流式会话",
    description: "tinyasr_session_* 的生命周期、事件语义、停顿重写与上下文词偏置。",
    section: "engine",
    eyebrow: "04 / Streaming",
  },
  {
    slug: "files",
    title: "整段转写",
    nav: "整段转写",
    description: "tinyasr_file_* 如何用 2–3 MiB 滑动窗口转写长录音，并逐段返回结果。",
    section: "engine",
    eyebrow: "05 / Recorded Files",
  },
  {
    slug: "lid",
    title: "语种识别",
    nav: "语种识别",
    description: "tinylid 的 78 种语言识别、VAD 门控、候选约束与自动选语言流程。",
    section: "engine",
    eyebrow: "06 / Language ID",
  },
  {
    slug: "text",
    title: "文本与时间戳",
    nav: "文本与时间戳",
    description: "commit、replace、partial、eou 四种事件，tinypar 段落重建与词级时间格式。",
    section: "engine",
    eyebrow: "07 / Text & Timing",
  },
  {
    slug: "languages",
    title: "语言与文字",
    nav: "语言与文字",
    description: "75 种语言与文字变体、一次识别一个语言代码、版本 11 英语专用模型与中文简繁、日文假名输出。",
    section: "engine",
    eyebrow: "08 / Languages",
  },
  {
    slug: "integration",
    title: "应用接入指南",
    nav: "接入指南",
    description:
      "从构建静态库到事件消费：models.json 版本规则、语言列表、候选检测与录音/实时识别全流程。",
    section: "interface",
    eyebrow: "09 / Integration",
  },
  {
    slug: "c-api",
    title: "C 接口",
    nav: "C 接口",
    description: "tinyasr.h 与 tinylid.h 的函数地图、内存约定、错误处理与线程模型。",
    section: "interface",
    eyebrow: "10 / C API",
  },
  {
    slug: "wasm",
    title: "WebAssembly",
    nav: "WebAssembly",
    description: "SIMD128 与 Relaxed SIMD 内核、Worker 集成、模型下载与 gzip 解压。",
    section: "interface",
    eyebrow: "11 / WebAssembly",
  },
  {
    slug: "build",
    title: "构建与调优",
    nav: "构建与调优",
    description: "cargo 构建参数、c-api 特性、线程数与自定义并行池、移动端大核绑定。",
    section: "interface",
    eyebrow: "12 / Build & Tune",
  },
  {
    slug: "benchmark",
    title: "性能与基准",
    nav: "性能与基准",
    description: "端到端实时倍率、73 种语言 209 项基准新版均值（12.10 / 5.25）、25 套系统的对比数据与阅读方法。",
    section: "interface",
    eyebrow: "13 / Performance",
  },
  {
    slug: "license",
    title: "许可与致谢",
    nav: "许可与致谢",
    description: "Apache-2.0、YODAS v3、Silero VAD、kotib.ai 与模型训练数据署名。",
    section: "reference",
    eyebrow: "14 / License",
  },
];

export function getDoc(slug: string) {
  return DOCS.find((doc) => doc.slug === slug);
}

export function getDocIndex(slug: string) {
  return DOCS.findIndex((doc) => doc.slug === slug);
}

export function getDocNeighbours(slug: string) {
  const index = getDocIndex(slug);
  return {
    prev: index > 0 ? DOCS[index - 1] : null,
    next: index >= 0 && index < DOCS.length - 1 ? DOCS[index + 1] : null,
  };
}
