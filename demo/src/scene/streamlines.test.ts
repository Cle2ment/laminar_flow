import { describe, expect, it } from "vitest";
import {
  ARC_STEP,
  MAX_STEPS,
  SEED_X,
  SEED_Y_MAX,
  SEED_Y_MIN,
  STREAMLINE_Z,
  computeStreamlines,
  createSeeds,
  type StreamlineInput,
} from "./streamlines";

/** 与 `demo/public/data/manifest.json` 一致的网格，避免测试依赖真实数据文件。 */
const nx = 192;
const ny = 48;
const dx = 0.000625;
const dy = 0.000625;
const L = 0.12;
const H = 0.03;

/** 均匀流 u = 1、v = 0、全流体。 */
function uniformSource(): StreamlineInput {
  return {
    manifest: { grid: { nx, ny, dx, dy, L, H } },
    uFace: new Float32Array(ny * (nx + 1)).fill(1),
    vFace: new Float32Array((ny + 1) * nx),
    fluid: new Uint8Array(nx * ny).fill(1),
  };
}

function requireLine(lines: Float32Array[], index: number): Float32Array {
  const line = lines[index];
  if (line === undefined) {
    throw new Error(`缺少第 ${index} 条流线`);
  }
  return line;
}

describe("createSeeds", () => {
  it("默认在 y ∈ [1.5, 28.5] mm 上均布 21 条", () => {
    const seeds = createSeeds();
    expect(seeds).toHaveLength(21);
    expect(seeds[0]?.x).toBe(SEED_X);
    expect(seeds[0]?.y).toBeCloseTo(SEED_Y_MIN, 12);
    expect(seeds[20]?.y).toBeCloseTo(SEED_Y_MAX, 12);
    expect(seeds[10]?.y).toBeCloseTo(0.015, 12);
  });

  it("自定义条数时端点保持不变", () => {
    const seeds = createSeeds({ seedCount: 3 });
    expect(seeds).toHaveLength(3);
    expect(seeds[0]?.y).toBeCloseTo(SEED_Y_MIN, 12);
    expect(seeds[1]?.y).toBeCloseTo(0.015, 12);
    expect(seeds[2]?.y).toBeCloseTo(SEED_Y_MAX, 12);
  });
});

describe("computeStreamlines", () => {
  it("均匀流中第一条线近似水平且 x 单调增加", () => {
    const result = computeStreamlines(uniformSource());
    expect(result.count).toBe(21);
    expect(result.lines).toHaveLength(21);

    const first = requireLine(result.lines, 0);
    const points = first.length / 3;
    expect(points).toBeGreaterThan(400);
    expect(points).toBeLessThanOrEqual(MAX_STEPS + 1);

    const startX = first[0];
    const startY = first[1];
    const startZ = first[2];
    expect(startX).toBeCloseTo(SEED_X - L / 2, 8);
    expect(startY).toBeCloseTo(SEED_Y_MIN - H / 2, 8);
    expect(startZ).toBeCloseTo(STREAMLINE_Z, 8);

    for (let k = 1; k < points; k += 1) {
      const x = first[3 * k];
      const y = first[3 * k + 1];
      if (x === undefined || y === undefined) {
        throw new Error(`流线顶点越界：k=${k}`);
      }
      // y 不变 → 水平；x 递增 → 顺流方向。
      expect(y).toBeCloseTo(SEED_Y_MIN - H / 2, 8);
      const previous = first[3 * (k - 1)];
      if (previous === undefined) {
        throw new Error(`流线顶点越界：k=${k - 1}`);
      }
      expect(x).toBeGreaterThan(previous);
      expect(x - previous).toBeCloseTo(ARC_STEP, 6);
    }

    const lastX = first[first.length - 3];
    expect(lastX).toBeDefined();
    // 末端应接近出口，但不超过 x = L。
    expect((lastX ?? 0) + L / 2).toBeLessThanOrEqual(L);
    expect((lastX ?? 0) + L / 2).toBeGreaterThan(L - 2 * ARC_STEP);
  });

  it("种子落在固体单元时该线不产生积分段", () => {
    const source = uniformSource();
    // 第 11 条种子 y = 0.015，x = SEED_X 所在单元 (i, j) = (3, 24)。
    const i = Math.floor(SEED_X / dx);
    const j = Math.floor(0.015 / dy);
    source.fluid[j * nx + i] = 0;

    const result = computeStreamlines(source);
    const blocked = requireLine(result.lines, 10);
    expect(blocked.length / 3).toBeLessThanOrEqual(2);
    // 相邻种子不受影响，仍走完整通道。
    expect(requireLine(result.lines, 9).length / 3).toBeGreaterThan(400);
    expect(requireLine(result.lines, 11).length / 3).toBeGreaterThan(400);
  });

  it("下游遇到固体单元时流线在到达前终止", () => {
    const source = uniformSource();
    // 第一条线 y = 0.0015（j = 2），在 x ≈ 0.05（i = 80）处放一个固体单元。
    const i = Math.floor(0.05 / dx);
    const j = Math.floor(0.0015 / dy);
    source.fluid[j * nx + i] = 0;

    const result = computeStreamlines(source);
    const first = requireLine(result.lines, 0);
    const lastX = first[first.length - 3] ?? 0;
    expect(lastX + L / 2).toBeLessThan(0.05 + dx);
    expect(lastX + L / 2).toBeGreaterThan(0.04);
  });

  it("步数与总点数上限生效", () => {
    const capped = computeStreamlines(uniformSource(), { ds: 1e-5, maxSteps: 10 });
    for (const line of capped.lines) {
      expect(line.length / 3).toBe(11);
    }

    const full = computeStreamlines(uniformSource(), { maxSteps: 50 });
    for (const line of full.lines) {
      expect(line.length / 3).toBeLessThanOrEqual(51);
    }
  });

  it("非法步长直接抛错", () => {
    expect(() => computeStreamlines(uniformSource(), { ds: 0 })).toThrow(RangeError);
    expect(() => computeStreamlines(uniformSource(), { ds: Number.NaN })).toThrow(RangeError);
  });
});
