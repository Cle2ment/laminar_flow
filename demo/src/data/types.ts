/**
 * 数据类型：与 `demo/CONTRACT.md` 严格一致。
 *
 * 单位：长度 m，温度 K，热流密度 W/m²，单位深度热流 W/m。
 * 二维数组一律 `[j, i]`（y 外层，x 内层），二进制按 C 顺序写出。
 */

/** 渠道四壁，与 `wall_heat_W_per_m` / `wall_flux.json` 的 wall 字段同名。 */
export type WallSide = "west" | "east" | "bottom" | "top";

/** 计算网格（只读元数据，来自 manifest.json）。 */
export interface GridSpec {
  nx: number;
  ny: number;
  dx: number;
  dy: number;
  L: number;
  H: number;
}

/** 固体障碍物几何与壁温。 */
export interface ObstacleSpec {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  T_K: number;
}

/** 各标量在使用中的取值范围（来自 manifest.json）。 */
export interface ScalarRanges {
  /** 温度，K，固定 `[300, 310]`。 */
  T_K: [number, number];
  /** 速度模，m/s。 */
  speed_m_per_s: [number, number];
  /** 壁面热流密度，W/m²。 */
  q2_W_per_m2: [number, number];
}

/** 报告中的汇总标量，单位与报告一致。 */
export interface Scalars {
  Q_total_W_per_m: number;
  h_bar_W_per_m2K: number;
  Nu_B: number;
  Pe_max: number;
  T_min_K: number;
  T_max_K: number;
  energy_residual_W_per_m: number;
  energy_residual_relative: number;
  matrix_residual: number;
  fluid_cells: number;
  wall_heat_W_per_m: Record<WallSide, number>;
}

export interface Manifest {
  case: string;
  disclaimer: string;
  grid: GridSpec;
  /** 展示性挤出深度，m。非计算参数。 */
  depth_m: number;
  obstacle: ObstacleSpec;
  ranges: ScalarRanges;
  scalars: Scalars;
  colors: { solid: string; fluid: string };
}

/** 下游截面 `profiles.json` 的一项：x 位置及其 48 个 y 坐标与温度。 */
export interface Profile {
  x: number;
  y: number[];
  T: number[];
}

/** 壁面热流 64 条样本（每条按壁面坐标 coord 给出 q2 与 q1）。 */
export interface WallFluxSample {
  wall: WallSide;
  coord: number;
  q2: number;
  q1: number;
}

export interface WallFluxData {
  sides: WallSide[];
  samples: WallFluxSample[];
  totals: Record<string, number>;
  q2_min: number;
  q2_max: number;
}

/** 运行时加载完成的全部数据。 */
export interface DemoData {
  manifest: Manifest;
  /** 48*192，单元中心温度，固体单元填 T_wall。 */
  temperature: Float32Array;
  /** 48*192，1=流体，0=固体。 */
  fluid: Uint8Array;
  /** 48*192，面速度取平均后 hypot，固体为 0。 */
  speed: Float32Array;
  /** 48*193，原始面速度。 */
  uFace: Float32Array;
  /** 49*192，原始面速度。 */
  vFace: Float32Array;
  profiles: Profile[];
  wallFlux: WallFluxData;
  /** 256*4 sRGB 字节，matplotlib cividis。 */
  cividis: Uint8Array;
  /** 256*4 sRGB 字节，matplotlib inferno。 */
  inferno: Uint8Array;
}

/** 图层开关（不得改名）。 */
export type LayerKey = "temperature" | "velocity" | "wallFlux" | "sections";

/** 探针读数（不得改名）。 */
export interface Probe {
  /** 物理坐标，m。 */
  x: number;
  /** 物理坐标，m。 */
  y: number;
  /** 温度，K。 */
  T: number;
  solid: boolean;
}
