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

import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Channel } from "./Channel";
import { Obstacle } from "./Obstacle";
import { TemperatureSlice } from "./TemperatureSlice";
import { Overlays } from "./Overlays";
import { Stage } from "./Stage";

export function Scene() {
  return (
    <Canvas
      camera={{ position: [0.105, 0.07, 0.145], fov: 30, near: 0.001, far: 5 }}
      dpr={[1, 2]}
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
    </Canvas>
  );
}
