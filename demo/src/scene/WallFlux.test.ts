import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type {
  GridSpec,
  ObstacleSpec,
  WallFluxData,
  WallFluxSample,
  WallSide,
} from "../data/types";
import { WALL_OFFSET, infernoLinear, srgbToLinear, wallQuad } from "./WallFlux";

/** 与 manifest 一致的网格与障碍物。 */
const grid: GridSpec = {
  nx: 192,
  ny: 48,
  dx: 0.000625,
  dy: 0.000625,
  L: 0.12,
  H: 0.03,
};
const obstacle: ObstacleSpec = {
  x0: 0.025,
  x1: 0.035,
  y0: 0.01,
  y1: 0.02,
  T_K: 310,
};
const depth = 0.03;
const halfD = depth / 2;
const halfDx = grid.dx / 2;
const halfDy = grid.dy / 2;

/** JSON 里的 wall 字段是 string，这里显式收敛到 `WallSide`。 */
function asWallSide(value: string): WallSide {
  if (value === "west" || value === "east" || value === "bottom" || value === "top") {
    return value;
  }
  throw new Error(`未知壁面：${value}`);
}

const samples: WallFluxSample[] = (() => {
  const path = fileURLToPath(
    new URL("../../public/data/wall_flux.json", import.meta.url),
  );
  if (!existsSync(path)) {
    return [];
  }
  const parsed = JSON.parse(readFileSync(path, "utf8")) as WallFluxData;
  return parsed.samples.map((sample) => ({
    wall: asWallSide(sample.wall),
    coord: sample.coord,
    q2: sample.q2,
    q1: sample.q1,
  }));
})();
/** 生成数据缺失时跳过真实样本检查，避免在未导出数据的克隆上失败。 */
const hasSamples = samples.length > 0;

/** 场景坐标下的四个面位置（障碍物表面 + 外法向偏移）。 */
const faceX = {
  west: obstacle.x0 - WALL_OFFSET - grid.L / 2,
  east: obstacle.x1 + WALL_OFFSET - grid.L / 2,
};
const faceY = {
  bottom: obstacle.y0 - WALL_OFFSET - grid.H / 2,
  top: obstacle.y1 + WALL_OFFSET - grid.H / 2,
};

describe("wallQuad 贴附位置", () => {
  it("west / east 贴在障碍物 x 边界的**外法向**偏移处", () => {
    const west = wallQuad("west", 0.015, grid, obstacle, depth);
    for (const corner of west) {
      expect(corner[0]).toBeCloseTo(faceX.west, 12);
    }
    expect(faceX.west).toBeLessThan(obstacle.x0 - grid.L / 2);

    const east = wallQuad("east", 0.015, grid, obstacle, depth);
    for (const corner of east) {
      expect(corner[0]).toBeCloseTo(faceX.east, 12);
    }
    expect(faceX.east).toBeGreaterThan(obstacle.x1 - grid.L / 2);
  });

  it("bottom / top 贴在障碍物 y 边界的**外法向**偏移处", () => {
    const bottom = wallQuad("bottom", 0.03, grid, obstacle, depth);
    for (const corner of bottom) {
      expect(corner[1]).toBeCloseTo(faceY.bottom, 12);
    }
    expect(faceY.bottom).toBeLessThan(obstacle.y0 - grid.H / 2);

    const top = wallQuad("top", 0.03, grid, obstacle, depth);
    for (const corner of top) {
      expect(corner[1]).toBeCloseTo(faceY.top, 12);
    }
    expect(faceY.top).toBeGreaterThan(obstacle.y1 - grid.H / 2);
  });

  it("只有被贴附的分量偏移，展开方向与深度不受偏移影响", () => {
    const quad = wallQuad("west", 0.015, grid, obstacle, depth);
    // y 关于 coord 对称（无偏移），z 恰为 ±D/2。
    expect((quad[0][1] + quad[1][1]) / 2).toBeCloseTo(0.015 - grid.H / 2, 12);
    expect(quad[1][1] - quad[0][1]).toBeCloseTo(grid.dy, 12);
    expect(quad[0][2]).toBeCloseTo(-halfD, 12);
    expect(quad[2][2]).toBeCloseTo(halfD, 12);

    const bottom = wallQuad("bottom", 0.03, grid, obstacle, depth);
    expect((bottom[0][0] + bottom[1][0]) / 2).toBeCloseTo(0.03 - grid.L / 2, 12);
    expect(bottom[1][0] - bottom[0][0]).toBeCloseTo(grid.dx, 12);
    expect(bottom[0][2]).toBeCloseTo(-halfD, 12);
  });

  it("首尾样本夹在障碍物边长内", () => {
    const west = wallQuad("west", obstacle.y0, grid, obstacle, depth);
    expect(west[0][1]).toBeCloseTo(obstacle.y0 - grid.H / 2, 12);
    expect(west[1][1]).toBeCloseTo(obstacle.y0 + grid.dy / 2 - grid.H / 2, 12);

    const east = wallQuad("east", obstacle.y1, grid, obstacle, depth);
    expect(east[0][1]).toBeCloseTo(obstacle.y1 - grid.dy / 2 - grid.H / 2, 12);
    expect(east[1][1]).toBeCloseTo(obstacle.y1 - grid.H / 2, 12);

    const bottom = wallQuad("bottom", obstacle.x0, grid, obstacle, depth);
    expect(bottom[0][0]).toBeCloseTo(obstacle.x0 - grid.L / 2, 12);
    expect(bottom[1][0]).toBeCloseTo(obstacle.x0 + grid.dx / 2 - grid.L / 2, 12);

    const top = wallQuad("top", obstacle.x1, grid, obstacle, depth);
    expect(top[0][0]).toBeCloseTo(obstacle.x1 - grid.dx / 2 - grid.L / 2, 12);
    expect(top[1][0]).toBeCloseTo(obstacle.x1 - grid.L / 2, 12);
  });
});

describe.skipIf(!hasSamples)("wall_flux.json 的 64 个四边形", () => {
  it("全部贴合障碍物表面且不越出边长", () => {
    expect(samples).toHaveLength(64);
    const counts: Record<WallSide, number> = { west: 0, east: 0, bottom: 0, top: 0 };
    type Bounds = { x: [number, number]; y: [number, number] };
    const bounds: Record<WallSide, Bounds> = {
      west: { x: [Infinity, -Infinity], y: [Infinity, -Infinity] },
      east: { x: [Infinity, -Infinity], y: [Infinity, -Infinity] },
      bottom: { x: [Infinity, -Infinity], y: [Infinity, -Infinity] },
      top: { x: [Infinity, -Infinity], y: [Infinity, -Infinity] },
    };

    for (const sample of samples) {
      const quad = wallQuad(sample.wall, sample.coord, grid, obstacle, depth);
      counts[sample.wall] += 1;
      const range = bounds[sample.wall];

      for (const corner of quad) {
        expect(Math.abs(corner[2])).toBeLessThanOrEqual(halfD + 1e-12);
        range.x[0] = Math.min(range.x[0], corner[0]);
        range.x[1] = Math.max(range.x[1], corner[0]);
        range.y[0] = Math.min(range.y[0], corner[1]);
        range.y[1] = Math.max(range.y[1], corner[1]);

        if (sample.wall === "west" || sample.wall === "east") {
          const xFace = sample.wall === "west" ? faceX.west : faceX.east;
          expect(Math.abs(corner[0] - xFace)).toBeLessThanOrEqual(1e-9);
          expect(corner[1]).toBeGreaterThanOrEqual(
            obstacle.y0 - halfDy - grid.H / 2 - 1e-12,
          );
          expect(corner[1]).toBeLessThanOrEqual(
            obstacle.y1 + halfDy - grid.H / 2 + 1e-12,
          );
        } else {
          const yFace = sample.wall === "bottom" ? faceY.bottom : faceY.top;
          expect(Math.abs(corner[1] - yFace)).toBeLessThanOrEqual(1e-9);
          expect(corner[0]).toBeGreaterThanOrEqual(
            obstacle.x0 - halfDx - grid.L / 2 - 1e-12,
          );
          expect(corner[0]).toBeLessThanOrEqual(
            obstacle.x1 + halfDx - grid.L / 2 + 1e-12,
          );
        }
      }
    }

    expect(counts).toEqual({ west: 16, east: 16, bottom: 16, top: 16 });
    // 16 条样本铺满每条边：展开范围恰好覆盖障碍物边长。
    expect(bounds.west.y[0]).toBeCloseTo(obstacle.y0 - grid.H / 2, 9);
    expect(bounds.west.y[1]).toBeCloseTo(obstacle.y1 - grid.H / 2, 9);
    expect(bounds.east.y[0]).toBeCloseTo(obstacle.y0 - grid.H / 2, 9);
    expect(bounds.east.y[1]).toBeCloseTo(obstacle.y1 - grid.H / 2, 9);
    expect(bounds.bottom.x[0]).toBeCloseTo(obstacle.x0 - grid.L / 2, 9);
    expect(bounds.bottom.x[1]).toBeCloseTo(obstacle.x1 - grid.L / 2, 9);
    expect(bounds.top.x[0]).toBeCloseTo(obstacle.x0 - grid.L / 2, 9);
    expect(bounds.top.x[1]).toBeCloseTo(obstacle.x1 - grid.L / 2, 9);
  });
});

describe("srgbToLinear", () => {
  it("端点与中点符合标准传递函数", () => {
    expect(srgbToLinear(0)).toBe(0);
    expect(srgbToLinear(1)).toBeCloseTo(1, 12);
    expect(srgbToLinear(0.5)).toBeCloseTo(0.21404114048223255, 12);
    expect(srgbToLinear(0.04)).toBeCloseTo(0.04 / 12.92, 12);
  });
});

describe("infernoLinear", () => {
  // 合成 LUT：R 通道存索引，G/B 通道存 255 - 索引。
  const lut = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i += 1) {
    lut[i * 4] = i;
    lut[i * 4 + 1] = 255 - i;
    lut[i * 4 + 2] = i;
    lut[i * 4 + 3] = 255;
  }

  it("按 t 取 LUT 并转线性空间", () => {
    const mid = infernoLinear(lut, 0.5);
    expect(mid[0]).toBeCloseTo(srgbToLinear(128 / 255), 12);
    expect(mid[1]).toBeCloseTo(srgbToLinear(127 / 255), 12);
    // 0.5 的 sRGB 约 0.214，线性值明显更暗；若漏做转换会退化成 0.502。
    expect(mid[0]).toBeLessThan(0.25);
  });

  it("超出 [0, 1] 时夹取，非法值按 0 处理", () => {
    expect(infernoLinear(lut, 2)[0]).toBeCloseTo(srgbToLinear(1), 12);
    expect(infernoLinear(lut, -1)[0]).toBe(0);
    expect(infernoLinear(lut, Number.NaN)[0]).toBe(0);
  });
});
