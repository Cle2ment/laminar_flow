/**
 * 单文件构建时内嵌的数据包结构。
 *
 * 二进制字段以 base64 保存，解码后仍是 little-endian float32 / uint8，
 * 与 `public/data/` 下的文件逐字节一致。
 */
export interface EmbeddedBundle {
  manifest: unknown;
  temperature: string;
  fluid: string;
  speed: string;
  uFace: string;
  vFace: string;
  profiles: unknown;
  wallFlux: unknown;
  cividis: string;
  inferno: string;
}
