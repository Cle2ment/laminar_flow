/**
 * 核心场景：Canvas、相机、光照、通道、障碍物与温度切片。
 *
 * JSX 中的 OVERLAYS_SLOT 注释标记覆盖层（壁面热流、流线、剖面、探针）的插入点，
 * 覆盖层由 `<Overlays />` 提供。
 */

import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Channel } from "./Channel";
import { Obstacle } from "./Obstacle";
import { TemperatureSlice } from "./TemperatureSlice";
import { Overlays } from "./Overlays";

export function Scene() {
  return (
    <Canvas
      camera={{ position: [0.13, 0.09, 0.19], fov: 35, near: 0.001, far: 10 }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
    >
      <color attach="background" args={["#F2F4F7"]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[0.25, 0.4, 0.32]} intensity={1.1} />

      <Channel />
      <Obstacle />
      <TemperatureSlice probe />

      {/* OVERLAYS_SLOT */}
      <Overlays />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={0.02}
        maxDistance={1.2}
      />
    </Canvas>
  );
}
