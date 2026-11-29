import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  // 5173 落在 Windows 的保留端口段 5130–5229（Hyper-V/WSL 动态排除）内，
  // 绑定会返回 EACCES。改用段外的 5273，并固定 IPv4 回环，避免 ::1 差异。
  server: {
    host: "127.0.0.1",
    port: 5273,
    strictPort: false,
  },
  preview: {
    host: "127.0.0.1",
    port: 5273,
    strictPort: false,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
