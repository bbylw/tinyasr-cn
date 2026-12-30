export const SITE = {
  name: "tinyasr",
  domain: "tinyasr.ndjp.net",
  github: "https://github.com/dkaraush/tinyasr",
  demo: "/demo/",
  huggingface: "https://huggingface.co/TelegramMessenger/TinyASR",
  upstreamDemo: "https://dkaraush.github.io/tinyasr/web/",
  upstreamBenchmark: "https://dkaraush.github.io/tinyasr/benchmark.html",
} as const;

export type LandingSection = {
  id: string;
  index: string;
  label: string;
  latin: string;
};

export const LANDING_SECTIONS: LandingSection[] = [
  { id: "mechanism", index: "01", label: "两遍引擎", latin: "Mechanism" },
  { id: "control", index: "02", label: "能力控制台", latin: "Control Room" },
  { id: "models", index: "03", label: "模型图谱", latin: "Model Atlas" },
  { id: "benchmarks", index: "04", label: "基准实验室", latin: "Measured" },
  { id: "integrate", index: "05", label: "接入", latin: "Integrate" },
  { id: "demo", index: "06", label: "实时演示", latin: "Listen" },
];

export const HEADER_NAV = [
  { to: "/#mechanism", label: "机制" },
  { to: "/#models", label: "模型" },
  { to: "/#benchmarks", label: "基准" },
  { to: "/docs/overview", label: "手册" },
  { to: "/demo/", label: "演示", external: true },
];
