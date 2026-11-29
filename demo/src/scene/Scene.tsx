/**
 * 核心场景：Canvas、相机、环境光照、通道、障碍物与温度切片。
 *
 * JSX 中的 OVERLAYS_SLOT 注释标记覆盖层（壁面热流、流线、剖面、探针）的插入点，
 * 覆盖层由 `<Overlays />` 提供。
 *
 * 渲染设置：
 * - `antialias` 打开，细边框梁与 1 px 截面对角线才不会锯齿。
 * - `toneMapping: ACESFilmic` 只作用于受光材质（玻璃、金属、地面）；
 *   温度/速度切片是自定义 `ShaderMaterial`（`toneMapped: false`，着色器自行输出
 *   sRGB），壁面热流、描边与数据边框也都是 `toneMapped: false`，像素值与色标一致。
 */

import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { Channel } from "./Channel";
import { Obstacle } from "./Obstacle";
import { TemperatureSlice } from "./TemperatureSlice";
import { Overlays } from "./Overlays";
import { Stage } from "./Stage";

/** 展示模式：用 `?showcase=1&t=0..1` 固定相机位置，供逐帧导出。 */
const PARAMS = new URLSearchParams(window.location.search);
const SHOWCASE = PARAMS.has("showcase");
const SHOWCASE_T = Math.min(1, Math.max(0, Number(PARAMS.get("t") ?? "0") || 0));

/**
 * 相机轨迹：绕通道缓慢环绕并推近到障碍物。
 * `t` 由外部给定而不是用时序动画，保证每一帧可重复渲染。
 */
function ShowcaseCamera({ t }: { t: number }) {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    // 三角往返：t=0 与 t=1 回到同一姿态，供 GIF 无缝循环
    const u = t < 0.5 ? t * 2 : (1 - t) * 2;
    const e = u * u * (3 - 2 * u);
    const radius = 0.215 + (0.115 - 0.215) * e;
    const yaw = 0.62 + (1.32 - 0.62) * e;
    const pitch = 0.4 + (0.26 - 0.4) * e;
    camera.position.set(
      radius * Math.cos(pitch) * Math.cos(yaw),
      radius * Math.sin(pitch),
      radius * Math.cos(pitch) * Math.sin(yaw),
    );
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, t]);
  return null;
}

export function Scene() {
  const [showcaseT, setShowcaseT] = useState(SHOWCASE_T);

  // 逐帧导出时由外部脚本设置 t，避免重新加载页面。
  useEffect(() => {
    if (!SHOWCASE) {
      return undefined;
    }
    const handler = (event: Event) => {
      setShowcaseT((event as CustomEvent<number>).detail);
    };
    window.addEventListener("showcase-t", handler);
    (window as unknown as { __setShowcaseT?: (value: number) => void }).__setShowcaseT =
      setShowcaseT;
    return () => window.removeEventListener("showcase-t", handler);
  }, []);

  return (
    <Canvas
      camera={{ position: [0.105, 0.07, 0.145], fov: 30, near: 0.001, far: 5 }}
      dpr={SHOWCASE ? 1 : [1, 2]}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
    >
      <color attach="background" args={["#0D1015"]} />

      <Stage />

      <Channel />
      <Obstacle />
      <TemperatureSlice probe />

      {/* OVERLAYS_SLOT */}
      <Overlays />

      {SHOWCASE ? (
        <ShowcaseCamera t={showcaseT} />
      ) : (
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        target={[0, 0, 0]}
        enablePan
        screenSpacePanning
        panSpeed={0.8}
        minDistance={0.02}
        maxDistance={1.2}
        minPolarAngle={0.02}
        maxPolarAngle={Math.PI - 0.02}
      />
      )}
    </Canvas>
  );
}
