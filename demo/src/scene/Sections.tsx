/**
 * 下游截面覆盖层：在 `x = 40 / 60 / 90 mm` 处画 `y ∈ [0, H]`、`z ∈ [-D/2, D/2]` 的矩形框。
 *
 * 每个截面上叠一块半透明薄片表示“切面”，点击薄片写入 `activeSection`，
 * 由面板（另一 lane）联动显示剖面曲线。选中只改边框颜色，不填充色块、
 * 不加粗线宽（`lineBasicMaterial` 本身固定 1 px）。
 *
 * 这里的薄片只是取景提示，不含任何插值后的温度数据。
 */

import { Html } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useDemoStore } from "../state/store";
import { FadeGroup } from "./FadeGroup";

/** 三个下游截面的物理 x 坐标，m。 */
export const SECTION_X = [0.04, 0.06, 0.09] as const;

const FRAME_COLOR = "#7C8796";
const ACTIVE_FRAME_COLOR = "#1F2937";
const SLAB_COLOR = "#8FA0B5";
/** 薄片不透明度，只作切面提示。 */
const SLAB_OPACITY = 0.045;

export function Sections() {
  const data = useDemoStore((state) => state.data);
  const visible = useDemoStore((state) => state.layers.sections);
  const activeSection = useDemoStore((state) => state.activeSection);

  const grid = data?.manifest.grid;
  const depth = data?.manifest.depth_m;

  const built = useMemo(() => {
    if (grid === undefined || depth === undefined) {
      return null;
    }
    const halfH = grid.H / 2;
    const halfD = depth / 2;

    const lineGeometries = SECTION_X.map(() => {
      return new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -halfH, -halfD),
        new THREE.Vector3(0, halfH, -halfD),
        new THREE.Vector3(0, halfH, -halfD),
        new THREE.Vector3(0, halfH, halfD),
        new THREE.Vector3(0, halfH, halfD),
        new THREE.Vector3(0, -halfH, halfD),
        new THREE.Vector3(0, -halfH, halfD),
        new THREE.Vector3(0, -halfH, -halfD),
      ]);
    });
    // 旋转后铺满 y ∈ [-H/2, H/2]、z ∈ [-D/2, D/2]，法向沿 x。
    const slabGeometry = new THREE.PlaneGeometry(depth, grid.H);
    const frameMaterials = SECTION_X.map(
      () =>
        new THREE.LineBasicMaterial({
          color: FRAME_COLOR,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
    );
    const slabMaterial = new THREE.MeshBasicMaterial({
      color: SLAB_COLOR,
      transparent: true,
      opacity: SLAB_OPACITY,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });

    return { lineGeometries, slabGeometry, frameMaterials, slabMaterial };
  }, [grid, depth]);

  // 选中状态只改边框颜色：透明度保持常量，避免与图层淡入淡出互相覆盖。
  useEffect(() => {
    if (built === null) {
      return;
    }
    built.frameMaterials.forEach((material, index) => {
      material.color.set(activeSection === index ? ACTIVE_FRAME_COLOR : FRAME_COLOR);
    });
  }, [built, activeSection]);

  useEffect(() => {
    if (built === null) {
      return undefined;
    }
    return () => {
      for (const geometry of built.lineGeometries) {
        geometry.dispose();
      }
      built.slabGeometry.dispose();
      for (const material of built.frameMaterials) {
        material.dispose();
      }
      built.slabMaterial.dispose();
    };
  }, [built]);

  if (built === null || grid === undefined) {
    return null;
  }


  return (
    <FadeGroup visible={visible}>
      {SECTION_X.map((x, index) => {
        const geometry = built.lineGeometries[index];
        const frameMaterial = built.frameMaterials[index];
        if (geometry === undefined || frameMaterial === undefined) {
          return null;
        }
        const active = activeSection === index;
        return (
          <group key={x} position={[x - grid.L / 2, 0, 0]}>
            <lineSegments geometry={geometry} material={frameMaterial} renderOrder={2} />

            <mesh
              geometry={built.slabGeometry}
              material={built.slabMaterial}
              rotation={[0, Math.PI / 2, 0]}
              renderOrder={2}
              // 薄片只作视觉提示，不接收点击：它横跨整个 y–z 截面，
              // 会挡住后面的温度切片取点。截面切换由右侧面板按钮完成。
            />

            <Html
              position={[0, grid.H / 2 + 0.0016, 0]}
              center
              zIndexRange={[1, 0]}
              style={{
                pointerEvents: "none",
                userSelect: "none",
                opacity: visible ? 1 : 0,
                transition: "opacity 150ms linear",
              }}
            >
              <span
                className="section-label"
                data-active={active ? "true" : undefined}
              >{`x = ${Math.round(x * 1000)} mm`}</span>
            </Html>
          </group>
        );
      })}
    </FadeGroup>
  );
}
