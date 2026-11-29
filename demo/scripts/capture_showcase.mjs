/**
 * 逐帧导出展示动画。
 *
 * 启动一个常驻的无头 Edge，通过 CDP 设置 `?showcase` 模式下的相机参数 `t`，
 * 每帧调用 `Page.captureScreenshot` 保存 PNG。相机轨迹在页面内按 `t`
 * 计算，所以帧间完全可重复，不依赖实时动画的帧率。
 *
 * 用法：
 *   node scripts/capture_showcase.mjs --url http://127.0.0.1:5276/ \
 *     --out .frames --frames 120 --width 1280 --height 720
 */

import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};

const url = opt("url", "http://127.0.0.1:5276/");
const outDir = opt("out", ".frames");
const frameCount = Number(opt("frames", "120"));
const width = Number(opt("width", "1280"));
const height = Number(opt("height", "720"));
const port = Number(opt("port", "9333"));
const edge =
  process.env.EDGE_PATH ??
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const profile = join(outDir, "_profile");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const browser = spawn(
  edge,
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-extensions",
    "--no-first-run",
    "about:blank",
  ],
  { stdio: "ignore" },
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForVersion() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // 浏览器还没起来
    }
    await sleep(250);
  }
  throw new Error("CDP 端口未就绪");
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.waiters = [];
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== undefined && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(JSON.stringify(message.error)));
        else resolve(message.result);
        return;
      }
      const list = this.waiters.filter(
        (w) => w.method === message.method && w.sessionId === (message.sessionId ?? null),
      );
      for (const waiter of list) {
        this.waiters = this.waiters.filter((w) => w !== waiter);
        waiter.resolve(message.params);
      }
    });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  waitFor(method, sessionId, timeout = 30000) {
    return new Promise((resolve, reject) => {
      const waiter = { method, sessionId: sessionId ?? null, resolve };
      this.waiters.push(waiter);
      setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== waiter);
        reject(new Error(`等待 ${method} 超时`));
      }, timeout);
    });
  }
}

const version = await waitForVersion();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});
const cdp = new Cdp(ws);

const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await cdp.send("Target.attachToTarget", {
  targetId,
  flatten: true,
});
await cdp.send("Page.enable", {}, sessionId);
await cdp.send(
  "Emulation.setDeviceMetricsOverride",
  { width, height, deviceScaleFactor: 1, mobile: false },
  sessionId,
);

const loaded = cdp.waitFor("Page.loadEventFired", sessionId, 60000);
await cdp.send("Page.navigate", { url: `${url}?showcase=1&clean=1` }, sessionId);
await loaded;

// 等待 React 挂载与数据加载完成
for (let i = 0; i < 120; i += 1) {
  const { result } = await cdp.send(
    "Runtime.evaluate",
    {
      expression:
        "Boolean(window.__setShowcaseT) && Boolean(document.querySelector('canvas'))",
      returnByValue: true,
    },
    sessionId,
  );
  if (result.value === true) break;
  await sleep(250);
}
await sleep(800);

for (let i = 0; i < frameCount; i += 1) {
  // 末帧落在 t=1，与首帧的 t=0 姿态相同，GIF 循环无跳变
  const t = frameCount === 1 ? 0 : i / (frameCount - 1);
  await cdp.send(
    "Runtime.evaluate",
    {
      expression: `window.__setShowcaseT(${t}); new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 40))))`,
      awaitPromise: true,
    },
    sessionId,
  );
  const shot = await cdp.send(
    "Page.captureScreenshot",
    { format: "png", captureBeyondViewport: false },
    sessionId,
  );
  writeFileSync(
    join(outDir, `${String(i).padStart(4, "0")}.png`),
    Buffer.from(shot.data, "base64"),
  );
  if (i % 10 === 0) console.log(`capture ${i + 1}/${frameCount}`);
}

ws.close();
browser.kill();
// Edge 退出时可能仍占用 profile，清理失败不影响已导出的帧
try {
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
} catch {
  // 忽略
}
console.log(`done: ${frameCount} frames -> ${outDir}`);
