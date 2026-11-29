/**
 * 覆盖层显隐过渡：图层开关切换时用 150 ms 线性淡入淡出。
 *
 * 只改材质的 `opacity` 和整组可见性，不重建几何或材质，也不做缩放、
 * 弹跳或循环动画。被包裹的材质必须已经是 `transparent: true`。
 * 过渡时长与推进公式见 `./fade`。
 *
 * 数据颜色层（温度/速度切片、壁面热流四边形）不使用本组件：它们的颜色
 * 必须逐像素等于着色器输出或 inferno LUT，中途的任何透明度都会让颜色
 * 与背景混合成非色标值，因此这些图层保持瞬时切换。
 */

import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import type * as THREE from "three";
import { stepFade } from "./fade";

/** 收集组内所有已声明为透明的材质，跳过其余材质。 */
function transparentMaterialsIn(root: THREE.Object3D): THREE.Material[] {
  const found: THREE.Material[] = [];
  root.traverse((object) => {
    const material = (object as THREE.Mesh).material;
    if (material === undefined) {
      return;
    }
    for (const item of Array.isArray(material) ? material : [material]) {
      if (item.transparent) {
        found.push(item);
      }
    }
  });
  return found;
}

export interface FadeGroupProps {
  /** 目标可见性，来自图层开关。 */
  visible: boolean;
  children: ReactNode;
}

export function FadeGroup({ visible, children }: FadeGroupProps) {
  const groupRef = useRef<THREE.Group>(null);
  const alpha = useRef(visible ? 1 : 0);
  /** 过渡开始时的基准不透明度，过渡结束后复原，交回声明式控制。 */
  const bases = useRef(new Map<THREE.Material, number>());

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (group === null) {
      return;
    }
    const target = visible ? 1 : 0;

    if (alpha.current !== target) {
      if (bases.current.size === 0) {
        for (const material of transparentMaterialsIn(group)) {
          bases.current.set(material, material.opacity);
        }
      }
      alpha.current = stepFade(alpha.current, target, delta);
      for (const [material, base] of bases.current) {
        material.opacity = base * alpha.current;
      }
      if (alpha.current === target) {
        for (const [material, base] of bases.current) {
          material.opacity = base;
        }
        bases.current.clear();
      }
    }

    const shown = visible || alpha.current > 0.002;
    if (group.visible !== shown) {
      group.visible = shown;
    }
  });

  // 不传 `visible` 属性：整组显隐由上面的透明度过渡驱动，避免 React 每帧覆盖。
  return <group ref={groupRef}>{children}</group>;
}
