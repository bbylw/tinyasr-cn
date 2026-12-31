#!/usr/bin/env node
/**
 * 生成站点与手册使用的中文子集字体。
 * 修改 src/、index.html 或 README.md 的文案后重新执行 `pnpm fonts`。
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(root, "src/assets/fonts");
mkdirSync(outDir, { recursive: true });

const extensions = new Set([".tsx", ".ts", ".html", ".css", ".md", ".json"]);
const chars = new Set();

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path);
    else if (extensions.has(entry.slice(entry.lastIndexOf(".")))) {
      for (const char of readFileSync(path, "utf8")) chars.add(char);
    }
  }
}

walk(join(root, "src"));
for (const char of readFileSync(join(root, "index.html"), "utf8")) chars.add(char);
for (const extra of ["README.md", "public/demo/index.html"]) {
  const path = join(root, extra);
  if (existsSync(path)) {
    for (const char of readFileSync(path, "utf8")) chars.add(char);
  }
}

for (let code = 0x20; code <= 0x7e; code += 1) chars.add(String.fromCodePoint(code));
for (const char of "·—…“”‘’「」『』《》〈〉【】、，。；：！？（）≥≤×÷±°•") chars.add(char);

const text = [...chars].join("");
const charsetFile = "/tmp/tinyasr-charset.txt";
writeFileSync(charsetFile, text);

const faces = [
  { family: "sans", weight: 400, file: "NotoSansCJK-Regular.ttc" },
  { family: "sans", weight: 500, file: "NotoSansCJK-Medium.ttc" },
  { family: "sans", weight: 700, file: "NotoSansCJK-Bold.ttc" },
  { family: "serif", weight: 600, file: "NotoSerifCJK-SemiBold.ttc" },
  { family: "serif", weight: 900, file: "NotoSerifCJK-Black.ttc" },
];

const FALLBACK_FONTS = {
  sans: {
    400: "NotoSansCJK-Regular.ttc",
    500: "NotoSansCJK-Regular.ttc",
    700: "NotoSansCJK-Bold.ttc",
  },
  serif: {
    600: "NotoSerifCJK-Bold.ttc",
    900: "NotoSerifCJK-Bold.ttc",
  },
};

for (const face of faces) {
  const preferred = `/usr/share/fonts/opentype/noto/${face.file}`;
  const fallback = `/usr/share/fonts/opentype/noto/${FALLBACK_FONTS[face.family][face.weight]}`;
  const source = existsSync(preferred) ? preferred : fallback;
  if (!existsSync(source)) {
    throw new Error(`找不到 Noto CJK 源字体：${preferred} 或 ${fallback}`);
  }
  const target = join(outDir, `tinyasr-${face.family}-sc-${face.weight}.woff2`);
  execFileSync("python3", [
    "-m",
    "fontTools.subset",
    source,
    "--font-number=2",
    `--text-file=${charsetFile}`,
    "--flavor=woff2",
    "--layout-features=*",
    "--no-hinting",
    "--desubroutinize",
    `--output-file=${target}`,
  ]);
  const demoDir = join(root, "public/demo/fonts");
  if (existsSync(join(root, "public/demo"))) {
    mkdirSync(demoDir, { recursive: true });
    copyFileSync(target, join(demoDir, `tinyasr-${face.family}-sc-${face.weight}.woff2`));
  }
  console.log(
    `tinyasr-${face.family}-sc-${face.weight}.woff2`,
    `${Math.round(statSync(target).size / 1024)} KB`,
  );
}

console.log(`charset: ${chars.size} characters`);
