/**
 * 流线覆盖层：每条流线一个 `Line2`（屏幕空间恒定像素宽度）+ 沿流线运动的 `Points`。
 *
 * 几何来自 `computeStreamlines()`，是对给定**稳态**二维速度场的弧长积分。
 * 沿流线运动的点只是**稳态流线的展示动画**，用来指示流向；
 * 它不是瞬态模拟，也不代表深度方向的速度。
 *
 * 文件名为 `StreamlinesLayer.tsx`：TypeScript / Windows 不允许同目录存在
 * 仅大小写不同的 `Streamlines.tsx` 与纯函数模块 `streamlines.ts`（TS1261），
 * 因此组件文件名保留 `Streamlines` 词干并加 `Layer` 后缀。组件导出名仍为 `Streamlines`。
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { useDemoStore } from "../state/store";
import { FadeGroup } from "./FadeGroup";
import { ARC_STEP, computeStreamlines } from "./streamlines";

const LINE_COLOR = "#FFFFFF";
/** 线宽，屏幕像素。 */
const LINE_WIDTH = 1.6;
const LINE_OPACITY = 0.6;
const DOT_COLOR = "#FFFFFF";
/** 动画点半径，m（`PointsMaterial.size` 取直径）。 */
export const DOT_RADIUS = 0.00012;
/** 动画点总数（按各流线点数分配，实际约等于该值）。 */
export const DOT_COUNT = 400;
/** 动画沿流线的展示速度，m/s；仅用于观感，与真实速度尺度无关。 */
const DOT_ARC_SPEED = 0.008;
/** 动画点沿 +Z 微移，避免与流线共面闪烁。 */
const DOT_Z_OFFSET = 0.0001;
/** 逐帧导出时冻结示踪点，避免 GIF 内出现随机抖动。 */
const FROZEN =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).has("showcase");

type Vec3 = readonly [number, number, number];

function pointAt(line: Float32Array, index: number): Vec3 {
  return [line[3 * index] ?? 0, line[3 * index + 1] ?? 0, line[3 * index + 2] ?? 0];
}

/**
 * 把每条流线的参数 `t`（点索引，允许小数）推进 `advance` 个点并写入 `out`。
 * `t` 在 `[0, n - 1)` 内循环，点间线性插值。
 */
function advanceDots(
  paths: Float32Array[],
  dotLine: Int32Array,
  dotT: Float32Array,
  out: Float32Array,
  advance: number,
): void {
  for (let d = 0; d < dotLine.length; d += 1) {
    const path = paths[dotLine[d] ?? 0];
    if (path === undefined) {
      continue;
    }
    const n = path.length / 3;
    const limit = Math.max(n - 1, 1);
    let t = (dotT[d] ?? 0) + advance;
    if (!Number.isFinite(t)) {
      t = 0;
    }
    t %= limit;
    if (t < 0) {
      t += limit;
    }
    dotT[d] = t;

    const i0 = Math.min(Math.floor(t), n - 1);
    const i1 = Math.min(i0 + 1, n - 1);
    const f = t - i0;
    const a = pointAt(path, i0);
    const b = pointAt(path, i1);
    out[3 * d] = a[0] + (b[0] - a[0]) * f;
    out[3 * d + 1] = a[1] + (b[1] - a[1]) * f;
    out[3 * d + 2] = a[2] + (b[2] - a[2]) * f + DOT_Z_OFFSET;
  }
}

export function Streamlines() {
  const data = useDemoStore((state) => state.data);
  const visible = useDemoStore((state) => state.layers.velocity);
  const dotsRef = useRef<THREE.Points | null>(null);
  const size = useThree((state) => state.size);

  const built = useMemo(() => {
    if (data === null) {
      return null;
    }
    const result = computeStreamlines(data);
    const paths = result.lines.filter((line) => line.length >= 6);
    if (paths.length === 0) {
      return null;
    }

    // 所有流线共用一个 LineMaterial：线宽、透明度一致，分辨率只需更新一次。
    // toneMapped 关掉，白色流线不受 ACES 压暗，保持纯 #FFFFFF。
    const lineMaterial = new LineMaterial({
      color: LINE_COLOR,
      linewidth: LINE_WIDTH,
      transparent: true,
      opacity: LINE_OPACITY,
      depthWrite: false,
      toneMapped: false,
    });
    lineMaterial.worldUnits = false;

    const lineGeometries: LineGeometry[] = [];
    const lines: Line2[] = [];
    for (const path of paths) {
      const geometry = new LineGeometry();
      geometry.setPositions(path);
      lineGeometries.push(geometry);
      const line = new Line2(geometry, lineMaterial);
      line.renderOrder = 2;
      lines.push(line);
    }

    // 按各流线点数把 DOT_COUNT 个动画点分摊到所有线上。
    const totalPoints = paths.reduce((sum, path) => sum + path.length / 3, 0);
    const dotLineList: number[] = [];
    const dotTList: number[] = [];
    for (let li = 0; li < paths.length; li += 1) {
      const path = paths[li];
      if (path === undefined) {
        continue;
      }
      const n = path.length / 3;
      const perLine = Math.max(1, Math.round((DOT_COUNT * n) / totalPoints));
      for (let d = 0; d < perLine; d += 1) {
        dotLineList.push(li);
        dotTList.push(((d + 0.5) * n) / perLine);
      }
    }
    const dotLine = Int32Array.from(dotLineList);
    const dotT = Float32Array.from(dotTList);
    const dotPositions = new Float32Array(dotLine.length * 3);
    advanceDots(paths, dotLine, dotT, dotPositions, 0);

    const dotGeometry = new THREE.BufferGeometry();
    dotGeometry.setAttribute("position", new THREE.BufferAttribute(dotPositions, 3));

    return { paths, lines, lineGeometries, lineMaterial, dotGeometry, dotLine, dotT, dotPositions };
  }, [data]);

  // LineMaterial 的线宽按屏幕像素计算，必须跟随画布 CSS 尺寸更新分辨率。
  useEffect(() => {
    if (built === null || size.width <= 0 || size.height <= 0) {
      return;
    }
    built.lineMaterial.resolution.set(size.width, size.height);
  }, [built, size]);

  useEffect(() => {
    if (built === null) {
      return undefined;
    }
    return () => {
      for (const geometry of built.lineGeometries) {
        geometry.dispose();
      }
      built.lineMaterial.dispose();
      built.dotGeometry.dispose();
    };
  }, [built]);

  // 稳态流线的展示动画：按索引沿各条流线推进，与时间步进求解无关。
  useFrame((_, delta) => {
    if (FROZEN || !visible || built === null) {
      return;
    }
    const geometry = dotsRef.current?.geometry;
    if (geometry === undefined) {
      return;
    }
    const attribute = geometry.getAttribute("position");
    if (!(attribute instanceof THREE.BufferAttribute)) {
      return;
    }
    advanceDots(
      built.paths,
      built.dotLine,
      built.dotT,
      built.dotPositions,
      (DOT_ARC_SPEED * Math.min(delta, 0.5)) / ARC_STEP,
    );
    attribute.needsUpdate = true;
  });

  if (built === null) {
    return null;
  }

  return (
    <FadeGroup visible={visible}>
      {built.lines.map((line, index) => (
        <primitive key={index} object={line} />
      ))}
      <points ref={dotsRef} geometry={built.dotGeometry} renderOrder={3}>
        <pointsMaterial
          color={DOT_COLOR}
          size={DOT_RADIUS * 2}
          sizeAttenuation
          transparent
          opacity={0.9}
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </FadeGroup>
  );
}
