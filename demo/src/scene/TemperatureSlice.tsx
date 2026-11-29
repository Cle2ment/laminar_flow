/**
 * 温度（或速度）标量切片：`PlaneGeometry(L, H)` 置于 `z = 0`。
 *
 * 通道路几何已居中，切片位置即为原点；纹理按单元中心排布，
 * NearestFilter 保持块状单元显示，与报告 `pcolormesh` 一致。
 *
 * 默认渲染温度场（300–310 K）；传入 `values` / `range` / `colormap`
 * 即可复用为速度场（speed.f32，范围来自 manifest.ranges.speed_m_per_s）。
 *
 * 切片四周另有一圈 0.4 mm 深灰细边（画在数据矩形之外，不覆盖任何单元），
 * 只提示“数据到此为止”，不参与取点，也不改着色器与纹理。
 */

import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sampleCell } from "../data/sampler";
import { useDemoStore } from "../state/store";
import { createColormapTexture, createFieldTexture, hexToSRGB } from "./colormap";
import { SLICE_FRAGMENT_SHADER, SLICE_VERTEX_SHADER } from "./shaders";

/** 数据边框宽度，m；画在数据矩形之外，不侵占任何单元。 */
export const BORDER_WIDTH = 0.0004;
const BORDER_COLOR = "#8C95A3";

export interface TemperatureSliceProps {
  /** 标量场，48×192，默认 `data.temperature`。 */
  values?: Float32Array;
  /** 流固掩码，48×192，默认 `data.fluid`。 */
  fluid?: Uint8Array;
  /** 色标范围，默认 `manifest.ranges.T_K`。 */
  range?: [number, number];
  /** 256×4 sRGB 色标字节，默认 `data.cividis`。 */
  colormap?: Uint8Array;
  /** 是否把点击换算为探针读数；只有温度切片应开启。 */
  probe?: boolean;
}

export function TemperatureSlice(props: TemperatureSliceProps) {
  const data = useDemoStore((state) => state.data);
  const visible = useDemoStore((state) => state.layers.temperature);
  const setProbe = useDemoStore((state) => state.setProbe);

  const values = props.values ?? data?.temperature;
  const fluid = props.fluid ?? data?.fluid;
  const colormapBytes = props.colormap ?? data?.cividis;
  const grid = data?.manifest.grid;
  const solidHex = data?.manifest.colors.solid ?? "#B7B7B7";
  const range = props.range ?? data?.manifest.ranges.T_K;

  const min = range?.[0] ?? 300;
  const max = range?.[1] ?? 310;

  const material = useMemo(() => {
    if (values === undefined || fluid === undefined || colormapBytes === undefined || grid === undefined) {
      return null;
    }
    const fieldTexture = createFieldTexture(values, fluid, grid.nx, grid.ny);
    const colormapTexture = createColormapTexture(colormapBytes);
    const solid = hexToSRGB(solidHex);

    const shaderMaterial = new THREE.ShaderMaterial({
      vertexShader: SLICE_VERTEX_SHADER,
      fragmentShader: SLICE_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
      // 着色器自行把色标编码回 sRGB；显式关闭色调映射，保证 ACES 不介入像素值。
      toneMapped: false,
      uniforms: {
        uField: { value: fieldTexture },
        uColormap: { value: colormapTexture },
        uRange: { value: new THREE.Vector2(min, max) },
        uSolidColor: { value: solid },
      },
    });

    return { shaderMaterial, fieldTexture, colormapTexture };
  }, [values, fluid, colormapBytes, grid, solidHex, min, max]);

  useEffect(() => {
    if (material === null) {
      return undefined;
    }
    return () => {
      material.fieldTexture.dispose();
      material.colormapTexture.dispose();
      material.shaderMaterial.dispose();
    };
  }, [material]);

  if (material === null || grid === undefined || !visible) {
    return null;
  }

  const handleProbe = (event: ThreeEvent<PointerEvent>) => {
    if (props.probe !== true || event.uv === undefined) {
      return;
    }
    if (values === undefined || fluid === undefined) {
      return;
    }
    event.stopPropagation();
    const x = event.uv.x * grid.L;
    const y = event.uv.y * grid.H;
    const T = sampleCell(values, grid.nx, grid.ny, x / grid.dx, y / grid.dy);
    const mask = sampleCell(fluid, grid.nx, grid.ny, x / grid.dx, y / grid.dy);
    if (T === null || mask === null) {
      return;
    }
    setProbe({ x, y, T, solid: mask === 0 });
  };

  const bars: { key: string; size: [number, number]; at: [number, number] }[] = [
    {
      key: "top",
      size: [grid.L + 2 * BORDER_WIDTH, BORDER_WIDTH],
      at: [0, grid.H / 2 + BORDER_WIDTH / 2],
    },
    {
      key: "bottom",
      size: [grid.L + 2 * BORDER_WIDTH, BORDER_WIDTH],
      at: [0, -grid.H / 2 - BORDER_WIDTH / 2],
    },
    {
      key: "left",
      size: [BORDER_WIDTH, grid.H],
      at: [-grid.L / 2 - BORDER_WIDTH / 2, 0],
    },
    {
      key: "right",
      size: [BORDER_WIDTH, grid.H],
      at: [grid.L / 2 + BORDER_WIDTH / 2, 0],
    },
  ];

  return (
    <group>
      <mesh
        position={[0, 0, 0]}
        material={material.shaderMaterial}
        renderOrder={1}
        castShadow={false}
        receiveShadow={false}
        onPointerDown={props.probe === true ? handleProbe : undefined}
      >
        <planeGeometry args={[grid.L, grid.H]} />
      </mesh>

      {/* 数据边框：四条细带拼成外框，四角互不重叠，避免共面闪烁 */}
      {bars.map((bar) => (
        <mesh
          key={bar.key}
          position={[bar.at[0], bar.at[1], 0]}
          renderOrder={0}
          castShadow={false}
          receiveShadow={false}
        >
          <planeGeometry args={[bar.size[0], bar.size[1]]} />
          <meshBasicMaterial color={BORDER_COLOR} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
