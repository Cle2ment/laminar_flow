/**
 * 壁面热流覆盖层：沿**障碍物四壁**贴壁四边形，颜色 = `inferno(q2 / q2_max)`。
 *
 * `wall_flux.json` 的 64 条样本按墙侧给出障碍物表面坐标（west/east 的 coord 是 y，
 * bottom/top 的 coord 是 x），每条样本一个四边形，沿障碍物外法向外移 `WALL_OFFSET`，
 * 因此不会与障碍物壁面 z-fighting。
 *
 * 颜色：LUT 字节是 sRGB，而 `MeshBasicMaterial` 的顶点色按线性空间参与渲染，
 * 所以写入前必须做标准 sRGB → linear 传递函数，否则显示会整体偏亮。
 */

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { GridSpec, ObstacleSpec, WallSide } from "../data/types";
import { useDemoStore } from "../state/store";

/** 贴壁四边形沿外法向的偏移，m。 */
export const WALL_OFFSET = 0.00025;

type Vec3 = readonly [number, number, number];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** 标准 sRGB → linear（IEC 61966-2-1）。 */
export function srgbToLinear(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

/**
 * `inferno` 采样：`t ∈ [0, 1]` 映射到 256 级 LUT，返回线性 RGB。
 */
export function infernoLinear(
  bytes: Uint8Array,
  t: number,
): [number, number, number] {
  const clamped = Number.isFinite(t) ? clamp(t, 0, 1) : 0;
  const index = clamp(Math.round(clamped * 255), 0, 255);
  const base = index * 4;
  return [
    srgbToLinear((bytes[base] ?? 0) / 255),
    srgbToLinear((bytes[base + 1] ?? 0) / 255),
    srgbToLinear((bytes[base + 2] ?? 0) / 255),
  ];
}

/**
 * 一条样本对应的障碍物贴壁四边形（场景坐标，逆时针）。
 *
 * west/east 贴在 `x = obstacle.x0 | x1`，沿 `y = coord ± dy/2` 展开；
 * bottom/top 贴在 `y = obstacle.y0 | y1`，沿 `x = coord ± dx/2` 展开；
 * 深度方向铺满 `z ∈ [-D/2, D/2]`。只有被贴附的坐标分量沿外法向偏移
 * `WALL_OFFSET`，另两个分量只做坐标中心化。展开范围夹在障碍物边长内，
 * 防止首尾样本伸出壁面。
 */
export function wallQuad(
  wall: WallSide,
  coord: number,
  grid: GridSpec,
  obstacle: ObstacleSpec,
  depth: number,
): [Vec3, Vec3, Vec3, Vec3] {
  const { L, H, dx, dy } = grid;
  const halfD = depth / 2;
  const halfX = dx / 2;
  const halfY = dy / 2;
  const off = WALL_OFFSET;

  if (wall === "west" || wall === "east") {
    const face = wall === "west" ? obstacle.x0 - off : obstacle.x1 + off;
    const x = face - L / 2;
    const y0 = clamp(coord - halfY, obstacle.y0, obstacle.y1) - H / 2;
    const y1 = clamp(coord + halfY, obstacle.y0, obstacle.y1) - H / 2;
    return [
      [x, y0, -halfD],
      [x, y1, -halfD],
      [x, y1, halfD],
      [x, y0, halfD],
    ];
  }

  const face = wall === "bottom" ? obstacle.y0 - off : obstacle.y1 + off;
  const y = face - H / 2;
  const x0 = clamp(coord - halfX, obstacle.x0, obstacle.x1) - L / 2;
  const x1 = clamp(coord + halfX, obstacle.x0, obstacle.x1) - L / 2;
  return [
    [x0, y, -halfD],
    [x1, y, -halfD],
    [x1, y, halfD],
    [x0, y, halfD],
  ];
}

export function WallFlux() {
  const data = useDemoStore((state) => state.data);
  const visible = useDemoStore((state) => state.layers.wallFlux);

  const built = useMemo(() => {
    if (data === null) {
      return null;
    }
    const { grid, depth_m: depth, obstacle } = data.manifest;
    const samples = data.wallFlux.samples;
    if (samples.length === 0) {
      return null;
    }
    const q2Max = data.wallFlux.q2_max > 0 ? data.wallFlux.q2_max : 1;

    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    let vertex = 0;

    for (const sample of samples) {
      const corners = wallQuad(sample.wall, sample.coord, grid, obstacle, depth);
      const [r, g, b] = infernoLinear(data.inferno, sample.q2 / q2Max);
      for (const corner of corners) {
        positions.push(corner[0], corner[1], corner[2]);
        colors.push(r, g, b);
      }
      indices.push(vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3);
      vertex += 4;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);

    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    return { geometry, material };
  }, [data]);

  useEffect(() => {
    if (built === null) {
      return undefined;
    }
    return () => {
      built.geometry.dispose();
      built.material.dispose();
    };
  }, [built]);

  if (built === null) {
    return null;
  }

  return (
    <mesh
      geometry={built.geometry}
      material={built.material}
      visible={visible}
      renderOrder={2}
    />
  );
}
