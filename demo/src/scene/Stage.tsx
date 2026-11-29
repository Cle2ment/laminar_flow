/**
 * 展示环境：环境贴图、主光与轮廓光。
 *
 * 只影响受光材质（`MeshStandardMaterial` / `MeshPhysicalMaterial` 等）：
 * 温度与速度切片的 `ShaderMaterial` 自行输出 sRGB，不经过色调映射；
 * 壁面热流、描边与数据边框使用 `toneMapped: false`，同样不受影响。
 *
 * 深色场景不铺地面：没有地面遮挡，相机才能绕到通道下方观察；
 * 空间关系由玻璃高光、金属边框与轮廓光交代，不用阴影贴图。
 */

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/**
 * 环境光照强度。
 *
 * three r187 在使用 `scene.environment` 时以 `scene.environmentIntensity`
 * 覆盖材质的 `envMapIntensity`（见 `WebGLRenderer` 中的 envMap 分支），
 * 因此实际环境强度统一由这里控制；材质上的 `envMapIntensity` 只作记录。
 */
const ENV_INTENSITY = 0.5;
/** 环境贴图 PMREM 的模糊量，sigma。略大于 0 让反射更柔和。 */
const ENV_SIGMA = 0.04;

/** 主光：从右前上方压出通道的明暗面。 */
const KEY_POSITION: readonly [number, number, number] = [0.16, 0.22, 0.18];
/** 轮廓光：从左后方勾出边框与玻璃边缘，深色背景下才立得住。 */
const RIM_POSITION: readonly [number, number, number] = [-0.18, 0.08, -0.16];

export function Stage() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    const previousEnvironment = scene.environment;
    const previousIntensity = scene.environmentIntensity;

    const room = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(room, ENV_SIGMA);

    scene.environment = target.texture;
    scene.environmentIntensity = ENV_INTENSITY;

    // 环境场景只在生成 PMREM 时用一次，渲染完即可释放其几何与材质。
    room.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = previousEnvironment;
      scene.environmentIntensity = previousIntensity;
      target.dispose();
    };
  }, [gl, scene]);

  return (
    <>
      {/* 补光：天空/地面两色，给玻璃与金属一个中性的环境反射底色 */}
      <hemisphereLight intensity={0.22} color="#FFFFFF" groundColor="#0D1015" />

      {/* 主光：暖白，压出体积 */}
      <directionalLight
        position={[KEY_POSITION[0], KEY_POSITION[1], KEY_POSITION[2]]}
        intensity={2.2}
      />

      {/* 轮廓光：冷色，从背面勾边 */}
      <directionalLight
        position={[RIM_POSITION[0], RIM_POSITION[1], RIM_POSITION[2]]}
        color="#9FC4FF"
        intensity={1.2}
      />
    </>
  );
}
