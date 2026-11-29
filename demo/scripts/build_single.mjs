/**
 * 单文件构建：先内嵌数据，再以 `EMBED_DATA=1` 调用 Vite，最后把内联脚本
 * 从 <head> 移到 </body> 前并去掉 `type="module"`。
 *
 * 这样做是为了兼容对 `file://` 下的 module 脚本有限制的浏览器：
 * IIFE 产物不依赖模块语义，经典脚本在 body 末尾执行时 DOM 已就绪。
 *
 * 产物：`dist-single/index.html`，可直接双击打开，也可整份上传到任意静态托管。
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.env.EMBED_DATA = "1";

execFileSync(
  process.execPath,
  [fileURLToPath(new URL("./embed_data.mjs", import.meta.url))],
  { stdio: "inherit" },
);

const { build } = await import("vite");
await build();

const htmlPath = fileURLToPath(new URL("../dist-single/index.html", import.meta.url));
let html = readFileSync(htmlPath, "utf8");

const moduleScript = /<script type="module" crossorigin>([\s\S]*?)<\/script>/;
const match = html.match(moduleScript);
if (match === null) {
  throw new Error("build_single: 未找到内联 module 脚本，产物结构可能已变化");
}

html = html.replace(match[0], "");
// 用函数形式替换：压缩代码里含有 `$&`、`$` 等序列，直接传字符串会被当成替换模式。
html = html.replace("</body>", () => `<script>${match[1]}</script>\n</body>`);
writeFileSync(htmlPath, html, "utf8");

console.log("build_single: 脚本已改为 body 末尾的经典脚本");
