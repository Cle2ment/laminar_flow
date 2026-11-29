import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { viteSingleFile } from "vite-plugin-singlefile";

/**
 * `EMBED_DATA=1` 时构建单文件版本：数据以 base64 内嵌、JS/CSS 全部内联，
 * 产物是一个可以直接双击打开的 HTML，不需要服务器。
 * 常规构建仍然从 `public/data/` 读取，保持产物轻量。
 */
const embed = process.env.EMBED_DATA === "1";

const embeddedModule = fileURLToPath(
  new URL(
    embed ? "./.generated/embedded.ts" : "./src/data/embedded.default.ts",
    import.meta.url,
  ),
);

export default defineConfig({
  base: "./",
  // 单文件构建不需要复制 public/：数据已经内嵌，避免产物里出现重复的 data 目录。
  publicDir: embed ? false : "public",
  plugins: [react(), ...(embed ? [viteSingleFile()] : [])],
  resolve: {
    alias: {
      "@embedded": embeddedModule,
    },
  },
  // 5173 落在 Windows 的保留端口段 5130–5229（Hyper-V/WSL 动态排除）内，
  // 绑定会返回 EACCES。改用段外的 5273，并固定 IPv4 回环，避免 ::1 差异。
  server: {
    host: "127.0.0.1",
    port: 5273,
    strictPort: false,
    // 构建产物不参与热更新，避免写 dist 时触发整页 reload
    watch: {
      ignored: ["**/dist/**", "**/dist-single/**", "**/.generated/**"],
    },
  },
  preview: {
    host: "127.0.0.1",
    port: 5273,
    strictPort: false,
  },
  build: {
    outDir: embed ? "dist-single" : "dist",
    emptyOutDir: true,
    // 单文件构建把字体以外的资源全部内联；常规构建保留外部资源与 sourcemap，
    // 便于在浏览器 DevTools 里定位到原始 TypeScript。
    assetsInlineLimit: embed ? 100_000_000 : 4096,
    sourcemap: !embed,
    // 单文件版输出 IIFE，而不是 ES module：部分浏览器在 file:// 下
    // 会以 CORS 为由拒绝执行 module 脚本，换成经典脚本后双击必然可运行。
    rollupOptions: embed
      ? {
          output: {
            format: "iife" as const,
            inlineDynamicImports: true,
          },
        }
      : undefined,
  },
});
