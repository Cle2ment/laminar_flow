/**
 * 稳态流线积分（纯函数，不依赖 three / DOM）。
 *
 * 输入是给定的**二维定常**速度场（`u_face` / `v_face`）；这里只做弧长积分，
 * 得到流线几何，用于演示流向。它不是瞬态轨迹计算，也不代表深度方向速度。
 *
 * 坐标：
 * - 种子与积分在物理米制坐标中进行（`x ∈ [0, L]`，`y ∈ [0, H]`）。
 * - 输出顶点为场景坐标：`X = x - L/2`、`Y = y - H/2`、`Z = z`。深度方向仅作
 *   展示性挤出，所以整条流线落在同一 `z` 平面上（默认略高于温度切片，
 *   避免 z-fighting）。
 *
 * 积分：RK2（中点法），按弧长 `ds` 步进，速度方向归一化后前进。
 */

import { sampleStaggered } from "../data/sampler";
import type { GridSpec } from "../data/types";

/** 种子起点 x，m。 */
export const SEED_X = 0.002;
/** 种子 y 下限，m。 */
export const SEED_Y_MIN = 0.0015;
/** 种子 y 上限，m。 */
export const SEED_Y_MAX = 0.0285;
/** 种子条数。 */
export const SEED_COUNT = 21;
/** 弧长步长，m。 */
export const ARC_STEP = 0.00025;
/** 单条流线最大积分步数。 */
export const MAX_STEPS = 6000;
/** 低于该速率视为驻点并终止，m/s。 */
export const MIN_SPEED = 1e-6;
/** 流线所在 z 平面（场景坐标），略高于温度切片。 */
export const STREAMLINE_Z = 0.0008;

/** `computeStreamlines` 需要的字段（`DemoData` 可直接传入）。 */
export interface StreamlineInput {
  manifest: { grid: GridSpec };
  uFace: Float32Array;
  vFace: Float32Array;
  fluid: Uint8Array;
}

export interface StreamlineOptions {
  /** 种子起点 x，m，默认 {@link SEED_X}。 */
  seedX?: number;
  /** 种子 y 下限，m，默认 {@link SEED_Y_MIN}。 */
  seedYMin?: number;
  /** 种子 y 上限，m，默认 {@link SEED_Y_MAX}。 */
  seedYMax?: number;
  /** 种子条数，默认 {@link SEED_COUNT}。 */
  seedCount?: number;
  /** 弧长步长，m，默认 {@link ARC_STEP}。 */
  ds?: number;
  /** 单条流线最大步数，默认 {@link MAX_STEPS}。 */
  maxSteps?: number;
  /** 终止速率阈值，m/s，默认 {@link MIN_SPEED}。 */
  minSpeed?: number;
  /** 流线 z（场景坐标），默认 {@link STREAMLINE_Z}。 */
  z?: number;
}

export interface StreamlineResult {
  /** 每条线为 `[x, y, z, x, y, z, ...]` 的场景坐标；被固体/越界挡住的种子为空数组。 */
  lines: Float32Array[];
  /** 流线条数（= 种子数，含空线）。 */
  count: number;
}

type CellState = "fluid" | "solid" | "outside";

/** 按单元索引判断点落在流体、固体还是计算域之外。 */
function cellState(
  fluid: Uint8Array,
  nx: number,
  ny: number,
  dx: number,
  dy: number,
  x: number,
  y: number,
): CellState {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return "outside";
  }
  const i = Math.floor(x / dx);
  const j = Math.floor(y / dy);
  if (i < 0 || j < 0 || i >= nx || j >= ny) {
    return "outside";
  }
  return fluid[j * nx + i] === 1 ? "fluid" : "solid";
}

/** 生成种子（物理米制坐标）；`seedCount === 1` 时取 y 下限。 */
export function createSeeds(options: StreamlineOptions = {}): Array<{ x: number; y: number }> {
  const seedX = options.seedX ?? SEED_X;
  const yMin = options.seedYMin ?? SEED_Y_MIN;
  const yMax = options.seedYMax ?? SEED_Y_MAX;
  const count = Math.max(0, Math.floor(options.seedCount ?? SEED_COUNT));
  if (count === 0) {
    return [];
  }
  if (count === 1) {
    return [{ x: seedX, y: yMin }];
  }
  const seeds: Array<{ x: number; y: number }> = [];
  for (let k = 0; k < count; k += 1) {
    seeds.push({ x: seedX, y: yMin + ((yMax - yMin) * k) / (count - 1) });
  }
  return seeds;
}

/**
 * 从 `SEED_X` 处的均布种子出发，积分给定二维速度场得到流线。
 *
 * 终止条件：采样越界 / 返回 `null`、速率 < `minSpeed`、下一单元为固体、步数用尽。
 */
export function computeStreamlines(
  input: StreamlineInput,
  options: StreamlineOptions = {},
): StreamlineResult {
  const { uFace, vFace, fluid } = input;
  const { nx, ny, dx, dy, L, H } = input.manifest.grid;
  const ds = options.ds ?? ARC_STEP;
  if (!Number.isFinite(ds) || ds <= 0) {
    throw new RangeError(`流线弧长步长必须为正有限值：${ds}`);
  }
  const maxSteps = Math.max(0, Math.floor(options.maxSteps ?? MAX_STEPS));
  const minSpeed = options.minSpeed ?? MIN_SPEED;
  const z = options.z ?? STREAMLINE_Z;
  const seeds = createSeeds(options);

  const lines: Float32Array[] = [];
  for (const seed of seeds) {
    const points: number[] = [];
    let x = seed.x;
    let y = seed.y;

    if (cellState(fluid, nx, ny, dx, dy, x, y) !== "fluid") {
      lines.push(new Float32Array(0));
      continue;
    }
    points.push(x - L / 2, y - H / 2, z);

    for (let step = 0; step < maxSteps; step += 1) {
      const start = sampleStaggered(uFace, vFace, nx, ny, dx, dy, x, y);
      if (start === null) {
        break;
      }
      const speed = Math.hypot(start.u, start.v);
      if (speed < minSpeed) {
        break;
      }
      // RK2：先用起点速度走到中点，再用中点速度走完整步长。
      const midX = x + (0.5 * ds * start.u) / speed;
      const midY = y + (0.5 * ds * start.v) / speed;
      const mid = sampleStaggered(uFace, vFace, nx, ny, dx, dy, midX, midY);
      if (mid === null) {
        break;
      }
      const midSpeed = Math.hypot(mid.u, mid.v);
      if (midSpeed < minSpeed) {
        break;
      }
      const nextX = x + (ds * mid.u) / midSpeed;
      const nextY = y + (ds * mid.v) / midSpeed;
      if (cellState(fluid, nx, ny, dx, dy, nextX, nextY) === "solid") {
        break;
      }
      if (nextX <= 0 || nextX >= L || nextY <= 0 || nextY >= H) {
        break;
      }
      x = nextX;
      y = nextY;
      points.push(x - L / 2, y - H / 2, z);
    }

    lines.push(Float32Array.from(points));
  }

  return { lines, count: lines.length };
}
