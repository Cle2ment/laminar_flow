/**
 * 下游截面覆盖层：在 `x = 40 / 60 / 90 mm` 处画 `y ∈ [0, H]`、`z ∈ [-D/2, D/2]` 的矩形框。
 *
 * 每帧由 drei `Html` 跟随标注截面位置；框内叠一块全透明平面接收点击，
 * 点击写入 `activeSection`，由面板（另一 lane）联动显示剖面曲线。
 * 选中截面线色加深，未选中为灰。
 */

import { Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useDemoStore } from "../state/store";

/** 三个下游截面的物理 x 坐标，m。 */
export const SECTION_X = [0.04, 0.06, 0.09] as const;

const FRAME_COLOR = "#6B7280";
const ACTIVE_FRAME_COLOR = "#1F2937";

export function Sections() {
  const data = useDemoStore((state) => state.data);
  const visible = useDemoStore((state) => state.layers.sections);
  const activeSection = useDemoStore((state) => state.activeSection);
  const setActiveSection = useDemoStore((state) => state.setActiveSection);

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
    const planeGeometry = new THREE.PlaneGeometry(depth, grid.H);

    return { lineGeometries, planeGeometry };
  }, [grid, depth]);

  useEffect(() => {
    if (built === null) {
      return undefined;
    }
    return () => {
      for (const geometry of built.lineGeometries) {
        geometry.dispose();
      }
      built.planeGeometry.dispose();
    };
  }, [built]);

  // 图层关闭时整组不渲染：drei `Html` 标注不跟随 `visible`，必须整体卸载。
  if (built === null || grid === undefined || !visible) {
    return null;
  }

  const handleSelect = (index: number) => (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setActiveSection(index);
  };

  return (
    <group>
      {SECTION_X.map((x, index) => {
        const geometry = built.lineGeometries[index];
        if (geometry === undefined) {
          return null;
        }
        const active = activeSection === index;
        return (
          <group key={x} position={[x - grid.L / 2, 0, 0]}>
            <lineSegments geometry={geometry} renderOrder={2}>
              <lineBasicMaterial
                color={active ? ACTIVE_FRAME_COLOR : FRAME_COLOR}
                transparent
                opacity={active ? 1 : 0.75}
                depthWrite={false}
                toneMapped={false}
              />
            </lineSegments>

            <mesh
              geometry={built.planeGeometry}
              rotation={[0, Math.PI / 2, 0]}
              onPointerDown={handleSelect(index)}
            >
              <meshBasicMaterial
                transparent
                opacity={0}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>

            <Html
              position={[0, grid.H / 2 + 0.0016, 0]}
              center
              style={{
                pointerEvents: "none",
                userSelect: "none",
                whiteSpace: "nowrap",
                fontSize: 10,
                lineHeight: 1.2,
                padding: "1px 4px",
                borderRadius: 2,
                border: "1px solid #D5DAE1",
                background: "rgba(255, 255, 255, 0.85)",
                color: active ? ACTIVE_FRAME_COLOR : FRAME_COLOR,
              }}
            >
              {`x = ${Math.round(x * 1000)} mm`}
            </Html>
          </group>
        );
      })}
    </group>
  );
}
