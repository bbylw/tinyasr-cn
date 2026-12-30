import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite-plus";

/** GitHub Pages serves 404.html for unknown paths; copy the SPA shell to every docs deep link. */
function spaFallback(): Plugin {
  let outDir = "dist";
  return {
    name: "tinyasr-spa-fallback",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const indexFile = resolve(outDir, "index.html");
      copyFileSync(indexFile, resolve(outDir, "404.html"));
      const html = readFileSync(indexFile, "utf8");
      mkdirSync(resolve(outDir, "docs"), { recursive: true });
      writeFileSync(resolve(outDir, "docs", "index.html"), html);
      const docsDir = resolve(process.cwd(), "src/content/docs");
      for (const file of readdirSync(docsDir)) {
        if (!file.endsWith(".md")) continue;
        const routeDir = resolve(outDir, "docs", file.slice(0, -3));
        mkdirSync(routeDir, { recursive: true });
        writeFileSync(resolve(routeDir, "index.html"), html);
      }
    },
  };
}

export default defineConfig({
  base: process.env.PAGES_BASE ?? "/",
  plugins: [react(), spaFallback()],
  build: {
    target: "es2022",
    cssMinify: "lightningcss",
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("node_modules/react")) return "vendor-react";
          if (id.includes("node_modules/sugar-high")) return "vendor-highlight";
          if (id.includes("node_modules/marked")) return "vendor-markdown";
        },
      },
    },
  },
  lint: {
    ignorePatterns: ["node_modules/**", "dist/**", "public/**", "scripts/**"],
  },
  fmt: {
    ignorePatterns: [
      "README.md",
      "node_modules/**",
      "dist/**",
      "public/**",
      "src/content/**",
      "src/data/models.json",
      "src/data/benchmarks.json",
    ],
  },
});
