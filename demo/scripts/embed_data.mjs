/**
 * 把 `public/data/` 下的数据打包成 TypeScript 模块，供单文件构建内嵌。
 *
 * 二进制一律 base64，解码后与源文件逐字节一致；JSON 原样嵌入。
 * 输出到 `.generated/embedded.ts`，该目录不提交。
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const demoRoot = resolve(here, "..");
const dataDir = resolve(demoRoot, "public/data");
const outFile = resolve(demoRoot, ".generated/embedded.ts");

const readBinary = (name) => readFileSync(resolve(dataDir, name));
const base64 = (name) => readBinary(name).toString("base64");
const readJson = (name) => JSON.parse(readFileSync(resolve(dataDir, name), "utf8"));

const bundle = {
  manifest: readJson("manifest.json"),
  temperature: base64("temperature.f32"),
  fluid: base64("fluid.u8"),
  speed: base64("speed.f32"),
  uFace: base64("u_face.f32"),
  vFace: base64("v_face.f32"),
  profiles: readJson("profiles.json"),
  wallFlux: readJson("wall_flux.json"),
  cividis: base64("colormap_cividis.rgba"),
  inferno: base64("colormap_inferno.rgba"),
};

const source = `// 由 demo/scripts/embed_data.mjs 生成，请勿手工编辑。
import type { EmbeddedBundle } from "../src/data/embedded.types";

export const EMBEDDED: EmbeddedBundle = ${JSON.stringify(bundle)};
`;

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, source, "utf8");

const bytes = Buffer.byteLength(source, "utf8");
console.log(`embed_data: 写入 ${outFile}`);
console.log(`embed_data: ${(bytes / 1024).toFixed(0)} KB（base64 + JSON）`);
