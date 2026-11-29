/**
 * 二进制 / JSON 解码与运行时校验。
 *
 * 数据文件全部为 little-endian float32 / uint8（见 CONTRACT.md）。
 * 校验失败一律抛出明确错误，不静默补默认值。
 */

import type {
  GridSpec,
  Manifest,
  ObstacleSpec,
  Profile,
  Scalars,
  ScalarRanges,
  WallFluxData,
  WallFluxSample,
  WallSide,
} from "./types";

const WALL_SIDES: readonly WallSide[] = ["west", "east", "bottom", "top"];

function fail(path: string, expected: string): never {
  throw new Error(`manifest.json 字段 \`${path}\` 缺失或类型错误，期望 ${expected}`);
}

function asObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(path, "对象");
  }
  return value as Record<string, unknown>;
}

function num(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(path, "有限数值");
  }
  return value;
}

function str(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    fail(path, "非空字符串");
  }
  return value;
}

function numPair(value: unknown, path: string): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    fail(path, "长度为 2 的数值数组");
  }
  const [a, b] = value as [unknown, unknown];
  return [num(a, `${path}[0]`), num(b, `${path}[1]`)];
}

function positiveInt(value: unknown, path: string): number {
  const n = num(value, path);
  if (!Number.isInteger(n) || n <= 0) {
    fail(path, "正整数");
  }
  return n;
}

/** 拉取二进制资源，HTTP 失败时抛出带 URL 与状态码的错误。 */
export async function fetchArrayBuffer(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`无法加载 ${url}（HTTP ${response.status} ${response.statusText}）`);
  }
  return response.arrayBuffer();
}

/** 拉取 JSON 资源，HTTP 或解析失败时抛出带 URL 的错误。 */
export async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`无法加载 ${url}（HTTP ${response.status} ${response.statusText}）`);
  }
  try {
    return (await response.json()) as unknown;
  } catch (error) {
    throw new Error(`无法解析 ${url}：${error instanceof Error ? error.message : String(error)}`);
  }
}

/** float32 解码：字节数必须与期望元素数一致。 */
export function decodeFloat32(
  buffer: ArrayBuffer,
  expectedCount: number,
  label: string,
): Float32Array {
  const expectedBytes = expectedCount * Float32Array.BYTES_PER_ELEMENT;
  if (buffer.byteLength !== expectedBytes) {
    throw new Error(
      `${label} 字节数不符：得到 ${buffer.byteLength} 字节，期望 ${expectedBytes} 字节（${expectedCount} 个 float32）`,
    );
  }
  return new Float32Array(buffer);
}

/** uint8 解码：字节数必须与期望元素数一致。 */
export function decodeUint8(
  buffer: ArrayBuffer,
  expectedCount: number,
  label: string,
): Uint8Array {
  if (buffer.byteLength !== expectedCount) {
    throw new Error(
      `${label} 字节数不符：得到 ${buffer.byteLength} 字节，期望 ${expectedCount} 字节`,
    );
  }
  return new Uint8Array(buffer);
}

/** `manifest.json` 最小结构校验，缺字段直接报错。 */
export function validateManifest(raw: unknown): Manifest {
  const root = asObject(raw, "root");
  const grid = asObject(root["grid"], "grid");
  const obstacle = asObject(root["obstacle"], "obstacle");
  const ranges = asObject(root["ranges"], "ranges");
  const scalars = asObject(root["scalars"], "scalars");
  const wallHeat = asObject(scalars["wall_heat_W_per_m"], "scalars.wall_heat_W_per_m");
  const colors = asObject(root["colors"], "colors");

  const parsedGrid: GridSpec = {
    nx: positiveInt(grid["nx"], "grid.nx"),
    ny: positiveInt(grid["ny"], "grid.ny"),
    dx: num(grid["dx"], "grid.dx"),
    dy: num(grid["dy"], "grid.dy"),
    L: num(grid["L"], "grid.L"),
    H: num(grid["H"], "grid.H"),
  };
  const parsedObstacle: ObstacleSpec = {
    x0: num(obstacle["x0"], "obstacle.x0"),
    x1: num(obstacle["x1"], "obstacle.x1"),
    y0: num(obstacle["y0"], "obstacle.y0"),
    y1: num(obstacle["y1"], "obstacle.y1"),
    T_K: num(obstacle["T_K"], "obstacle.T_K"),
  };
  const parsedRanges: ScalarRanges = {
    T_K: numPair(ranges["T_K"], "ranges.T_K"),
    speed_m_per_s: numPair(ranges["speed_m_per_s"], "ranges.speed_m_per_s"),
    q2_W_per_m2: numPair(ranges["q2_W_per_m2"], "ranges.q2_W_per_m2"),
  };
  const parsedScalars: Scalars = {
    Q_total_W_per_m: num(scalars["Q_total_W_per_m"], "scalars.Q_total_W_per_m"),
    h_bar_W_per_m2K: num(scalars["h_bar_W_per_m2K"], "scalars.h_bar_W_per_m2K"),
    Nu_B: num(scalars["Nu_B"], "scalars.Nu_B"),
    Pe_max: num(scalars["Pe_max"], "scalars.Pe_max"),
    T_min_K: num(scalars["T_min_K"], "scalars.T_min_K"),
    T_max_K: num(scalars["T_max_K"], "scalars.T_max_K"),
    energy_residual_W_per_m: num(
      scalars["energy_residual_W_per_m"],
      "scalars.energy_residual_W_per_m",
    ),
    energy_residual_relative: num(
      scalars["energy_residual_relative"],
      "scalars.energy_residual_relative",
    ),
    matrix_residual: num(scalars["matrix_residual"], "scalars.matrix_residual"),
    fluid_cells: num(scalars["fluid_cells"], "scalars.fluid_cells"),
    wall_heat_W_per_m: {
      west: num(wallHeat["west"], "scalars.wall_heat_W_per_m.west"),
      east: num(wallHeat["east"], "scalars.wall_heat_W_per_m.east"),
      bottom: num(wallHeat["bottom"], "scalars.wall_heat_W_per_m.bottom"),
      top: num(wallHeat["top"], "scalars.wall_heat_W_per_m.top"),
    },
  };

  return {
    case: str(root["case"], "case"),
    disclaimer: str(root["disclaimer"], "disclaimer"),
    grid: parsedGrid,
    depth_m: num(root["depth_m"], "depth_m"),
    obstacle: parsedObstacle,
    ranges: parsedRanges,
    scalars: parsedScalars,
    colors: {
      solid: str(colors["solid"], "colors.solid"),
      fluid: str(colors["fluid"], "colors.fluid"),
    },
  };
}

function numberArray(value: unknown, expectedLength: number, path: string): number[] {
  if (!Array.isArray(value)) {
    throw new Error(`${path} 缺失或类型错误，期望长度为 ${expectedLength} 的数值数组`);
  }
  if (value.length !== expectedLength) {
    throw new Error(`${path} 长度不符：得到 ${value.length}，期望 ${expectedLength}`);
  }
  return value.map((entry, index) => num(entry, `${path}[${index}]`));
}

/** `profiles.json` 校验：每个截面必须有 ny 个 y 与 T。 */
export function parseProfiles(raw: unknown, ny: number): Profile[] {
  if (!Array.isArray(raw)) {
    throw new Error("profiles.json 顶层应为数组");
  }
  return raw.map((entry, index) => {
    const path = `profiles[${index}]`;
    const item = asObject(entry, path);
    return {
      x: num(item["x"], `${path}.x`),
      y: numberArray(item["y"], ny, `${path}.y`),
      T: numberArray(item["T"], ny, `${path}.T`),
    };
  });
}

function wallSide(value: unknown, path: string): WallSide {
  const name = str(value, path);
  const match = WALL_SIDES.find((side) => side === name);
  if (match === undefined) {
    throw new Error(`${path} 取值非法：${name}，期望 ${WALL_SIDES.join(" / ")}`);
  }
  return match;
}

/** `wall_flux.json` 校验。 */
export function parseWallFlux(raw: unknown): WallFluxData {
  const root = asObject(raw, "wall_flux");
  const sidesRaw = root["sides"];
  if (!Array.isArray(sidesRaw)) {
    throw new Error("wall_flux.sides 缺失或类型错误，期望数组");
  }
  const sides = sidesRaw.map((entry, index) => wallSide(entry, `wall_flux.sides[${index}]`));

  const samplesRaw = root["samples"];
  if (!Array.isArray(samplesRaw)) {
    throw new Error("wall_flux.samples 缺失或类型错误，期望数组");
  }
  const samples: WallFluxSample[] = samplesRaw.map((entry, index) => {
    const path = `wall_flux.samples[${index}]`;
    const item = asObject(entry, path);
    return {
      wall: wallSide(item["wall"], `${path}.wall`),
      coord: num(item["coord"], `${path}.coord`),
      q2: num(item["q2"], `${path}.q2`),
      q1: num(item["q1"], `${path}.q1`),
    };
  });

  const totalsRaw = asObject(root["totals"], "wall_flux.totals");
  const totals: Record<string, number> = {};
  for (const [key, value] of Object.entries(totalsRaw)) {
    totals[key] = num(value, `wall_flux.totals.${key}`);
  }

  return {
    sides,
    samples,
    totals,
    q2_min: num(root["q2_min"], "wall_flux.q2_min"),
    q2_max: num(root["q2_max"], "wall_flux.q2_max"),
  };
}

/**
 * 把 base64 字符串还原为 ArrayBuffer（单文件构建用）。
 *
 * 浏览器与 Node 都提供 `atob`；二进制仍是导出时的 little-endian 顺序。
 */
export function decodeBase64(encoded: string): ArrayBuffer {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
