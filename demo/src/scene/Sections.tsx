/**
 * 下游截面覆盖层：在 `x = 40 / 60 / 90 mm` 处画 `y ∈ [0, H]`、`z ∈ [-D/2, D/2]` 的矩形框。
 *
 * 每个截面上叠一块半透明薄片表示“切面”；薄片不接收点击，截面切换由右侧面板按钮完成，
 * 这样薄片不会挡住后面温度切片的取点。
 *
 * 标签用 Canvas 纹理精灵绘制，不用 drei 的 `<Html>`：
 * `<Html>` 会为每个标签创建嵌套 React root，热更新或 StrictMode 双次挂载时
 * 会在渲染期间同步卸载，React 19 会报 “synchronously unmount a root”。
 * 精灵是纯 WebGL 对象，没有这个生命周期问题，也不受 DOM 层叠上下文影响。
 */

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useDemoStore } from "../state/store";
import { FadeGroup } from "./FadeGroup";

/** 三个下游截面的物理 x 坐标，m。 */
export const SECTION_X = [0.04, 0.06, 0.09] as const;

const FRAME_COLOR = "#6F7B8C";
const ACTIVE_FRAME_COLOR = "#E7ECF3";
const SLAB_COLOR = "#8FA0B5";
/** 薄片不透明度，只作切面提示。 */
const SLAB_OPACITY = 0.045;
/** 标签精灵的世界尺寸，m：宽度 10 mm、高度 2.5 mm。 */
const LABEL_SIZE = [0.01, 0.0025] as const;
/** 标签相对截面上沿的抬升，m。 */
const LABEL_LIFT = 0.0035;

/** 把一行文字画进 512×128 的画布，返回可直接用于精灵的纹理。 */
function createLabelTexture(text: string, active: boolean): THREE.CanvasTexture {
  const width = 512;
  const height = 128;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx !== null) {
    ctx.clearRect(0, 0, width, height);
    const radius = 16;
    const inset = 2;
    const boxWidth = width - inset * 2;
    const boxHeight = height - inset * 2;
    ctx.beginPath();
    ctx.roundRect(inset, inset, boxWidth, boxHeight, radius);
    ctx.fillStyle = "rgba(21, 26, 34, 0.92)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = active ? "#6EA8FE" : "#3A4553";
    ctx.stroke();

    ctx.fillStyle = active ? "#E7ECF3" : "#C9D2DF";
    ctx.font =
      '600 52px "Source Han Sans SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width / 2, height / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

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

  // 标签纹理随选中状态重建；旧纹理在依赖变化时释放。
  const labels = useMemo(() => {
    return SECTION_X.map((x, index) =>
      createLabelTexture(
        `x = ${Math.round(x * 1000)} mm`,
        activeSection === index,
      ),
    );
  }, [activeSection]);

  useEffect(() => {
    return () => {
      for (const texture of labels) {
        texture.dispose();
      }
    };
  }, [labels]);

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
        const label = labels[index];
        if (geometry === undefined || frameMaterial === undefined || label === undefined) {
          return null;
        }
        return (
          <group key={x} position={[x - grid.L / 2, 0, 0]}>
            <lineSegments geometry={geometry} material={frameMaterial} renderOrder={2} />

            <mesh
              geometry={built.slabGeometry}
              material={built.slabMaterial}
              rotation={[0, Math.PI / 2, 0]}
              renderOrder={2}
              // 薄片只作视觉提示，不接收点击：它横跨整个 y–z 截面，
              // 会挡住后面的温度切片取点。
            />

            <sprite
              position={[0, grid.H / 2 + LABEL_LIFT, 0]}
              scale={[LABEL_SIZE[0], LABEL_SIZE[1], 1]}
              renderOrder={3}
            >
              <spriteMaterial
                map={label}
                transparent
                depthWrite={false}
                depthTest={false}
                toneMapped={false}
              />
            </sprite>
          </group>
        );
      })}
    </FadeGroup>
  );
}
