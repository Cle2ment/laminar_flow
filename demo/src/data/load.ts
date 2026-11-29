/**
 * 加载演示数据。
 *
 * 两种来源：
 * - 常规构建：并行 fetch `public/data/` 下的 9 个文件与 `manifest.json`；
 * - 单文件构建：数据在编译期内嵌（`@embedded` 指向 `.generated/embedded.ts`），
 *   直接解码 base64，不需要任何网络请求，因此双击 HTML 也能运行。
 */

import { EMBEDDED } from "@embedded";
import {
  decodeBase64,
  decodeFloat32,
  decodeUint8,
  fetchArrayBuffer,
  fetchJson,
  parseProfiles,
  parseWallFlux,
  validateManifest,
} from "./decode";
import type { EmbeddedBundle } from "./embedded.types";
import type { DemoData } from "./types";

/** `base: "./"` 下的相对数据目录。 */
export const DATA_BASE = "./data/";

/** 单文件构建：把内嵌的 base64 还原成与文件完全相同的字节。 */
function loadEmbedded(bundle: EmbeddedBundle): DemoData {
  const manifest = validateManifest(bundle.manifest);
  const { nx, ny } = manifest.grid;
  const cells = nx * ny;

  return {
    manifest,
    temperature: decodeFloat32(decodeBase64(bundle.temperature), cells, "embedded temperature"),
    fluid: decodeUint8(decodeBase64(bundle.fluid), cells, "embedded fluid"),
    speed: decodeFloat32(decodeBase64(bundle.speed), cells, "embedded speed"),
    uFace: decodeFloat32(decodeBase64(bundle.uFace), ny * (nx + 1), "embedded u_face"),
    vFace: decodeFloat32(decodeBase64(bundle.vFace), (ny + 1) * nx, "embedded v_face"),
    profiles: parseProfiles(bundle.profiles, ny),
    wallFlux: parseWallFlux(bundle.wallFlux),
    cividis: decodeUint8(decodeBase64(bundle.cividis), 256 * 4, "embedded cividis"),
    inferno: decodeUint8(decodeBase64(bundle.inferno), 256 * 4, "embedded inferno"),
  };
}

export async function loadDemoData(base: string = DATA_BASE): Promise<DemoData> {
  if (EMBEDDED !== null) {
    return loadEmbedded(EMBEDDED);
  }

  const [
    manifestRaw,
    temperatureBuffer,
    fluidBuffer,
    speedBuffer,
    uFaceBuffer,
    vFaceBuffer,
    profilesRaw,
    wallFluxRaw,
    cividisBuffer,
    infernoBuffer,
  ] = await Promise.all([
    fetchJson(`${base}manifest.json`),
    fetchArrayBuffer(`${base}temperature.f32`),
    fetchArrayBuffer(`${base}fluid.u8`),
    fetchArrayBuffer(`${base}speed.f32`),
    fetchArrayBuffer(`${base}u_face.f32`),
    fetchArrayBuffer(`${base}v_face.f32`),
    fetchJson(`${base}profiles.json`),
    fetchJson(`${base}wall_flux.json`),
    fetchArrayBuffer(`${base}colormap_cividis.rgba`),
    fetchArrayBuffer(`${base}colormap_inferno.rgba`),
  ]);

  const manifest = validateManifest(manifestRaw);
  const { nx, ny } = manifest.grid;
  const cells = nx * ny;

  return {
    manifest,
    temperature: decodeFloat32(temperatureBuffer, cells, "temperature.f32"),
    fluid: decodeUint8(fluidBuffer, cells, "fluid.u8"),
    speed: decodeFloat32(speedBuffer, cells, "speed.f32"),
    uFace: decodeFloat32(uFaceBuffer, ny * (nx + 1), "u_face.f32"),
    vFace: decodeFloat32(vFaceBuffer, (ny + 1) * nx, "v_face.f32"),
    profiles: parseProfiles(profilesRaw, ny),
    wallFlux: parseWallFlux(wallFluxRaw),
    cividis: decodeUint8(cividisBuffer, 256 * 4, "colormap_cividis.rgba"),
    inferno: decodeUint8(infernoBuffer, 256 * 4, "colormap_inferno.rgba"),
  };
}
