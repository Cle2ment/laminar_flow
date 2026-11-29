/**
 * 单文件构建：先内嵌数据，再以 `EMBED_DATA=1` 调用 Vite。
 *
 * 产物：`dist-single/index.html`，可直接双击打开，也可整份上传到任意静态托管。
 */

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

process.env.EMBED_DATA = "1";

execFileSync(
  process.execPath,
  [fileURLToPath(new URL("./embed_data.mjs", import.meta.url))],
  { stdio: "inherit" },
);

const { build } = await import("vite");
await build();
