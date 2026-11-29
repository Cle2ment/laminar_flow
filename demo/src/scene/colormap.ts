/**
 * 色标与纹理辅助：把 `manifest` / `.rgba` 数据转成 Three.js 纹理。
 */

import * as THREE from "three";

/**
 * 256×1 RGBA8 色标纹理（matplotlib cividis / inferno 精确 LUT）。
 *
 * 按契约声明为 sRGB。着色器直接写入 sRGB 编码值，因此片段着色器里
 * 需要手动做 linear → sRGB（ShaderMaterial 不经过 three 的色彩管理链）。
 */
export function createColormapTexture(bytes: Uint8Array): THREE.DataTexture {
  const texture = new THREE.DataTexture(bytes, 256, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/**
 * RG32F 场纹理：R = 标量（K 或 m/s），G = 流固掩码（1=流体，0=固体）。
 *
 * 用 NearestFilter 避免浮点纹理线性过滤的兼容性问题；单元块状显示
 * 与报告 `pcolormesh` 一致，属预期效果。
 */
export function createFieldTexture(
  values: Float32Array,
  fluid: Uint8Array,
  nx: number,
  ny: number,
): THREE.DataTexture {
  const count = nx * ny;
  if (values.length !== count) {
    throw new Error(`场纹理数据长度不符：得到 ${values.length}，期望 ${count}（${nx} × ${ny}）`);
  }
  if (fluid.length !== count) {
    throw new Error(`流固掩码长度不符：得到 ${fluid.length}，期望 ${count}（${nx} × ${ny}）`);
  }

  const data = new Float32Array(count * 2);
  for (let k = 0; k < count; k += 1) {
    data[2 * k] = values[k] ?? 0;
    data[2 * k + 1] = fluid[k] === 1 ? 1 : 0;
  }

  const texture = new THREE.DataTexture(data, nx, ny, THREE.RGFormat, THREE.FloatType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 十六进制颜色 → 原始 sRGB 分量（不做线性化）。
 *
 * ShaderMaterial 直接输出 sRGB 字节，用 `THREE.Color` 会得到线性值，
 * 因此这里手工拆分 0xRRGGBB。
 */
export function hexToSRGB(hex: string): THREE.Vector3 {
  const match = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (match === null || match[1] === undefined) {
    throw new Error(`颜色格式非法：${hex}，期望 #RRGGBB`);
  }
  const value = Number.parseInt(match[1], 16);
  return new THREE.Vector3(
    ((value >> 16) & 0xff) / 255,
    ((value >> 8) & 0xff) / 255,
    (value & 0xff) / 255,
  );
}
