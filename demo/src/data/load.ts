/**
 * 并行加载 demo/public/data/ 下的全部数据文件，返回 `DemoData`。
 *
 * 9 个数据文件与 manifest.json 同时发起请求；字节长度在 manifest 校验后核对。
 * 数据缺失时抛出明确错误，由 App 显示。
 */

import {
  decodeFloat32,
  decodeUint8,
  fetchArrayBuffer,
  fetchJson,
  parseProfiles,
  parseWallFlux,
  validateManifest,
} from "./decode";
import type { DemoData } from "./types";

/** `base: "./"` 下的相对数据目录。 */
export const DATA_BASE = "./data/";

export async function loadDemoData(base: string = DATA_BASE): Promise<DemoData> {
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
