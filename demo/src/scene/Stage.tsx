/**
 * 展示环境：环境贴图、主光、补光、拍摄台地面与接触阴影。
 *
 * 只影响受光材质（`MeshStandardMaterial` / `MeshPhysicalMaterial` 等）：
 * 温度与速度切片的 `ShaderMaterial` 自行输出 sRGB，不经过色调映射；
 * 壁面热流、描边与数据边框使用 `toneMapped: false`，同样不受影响。
 *
 * 地面是 0.6 × 0.6 m 的哑光拍摄台，仅用来承接阴影、交代空间关系，
 * **不代表任何物理边界**；通道内腔与障碍物尺寸仍然只由 `manifest` 决定。
 *
 * 不使用 shadow map：本场景只有一束平行光，而实时阴影在 WebGL 下会带来
 * 额外的深度 pass 与自阴影瑕疵。这里改用一张径向渐变的接触阴影贴片，
 * 成本固定、不会随光源或模型数量增长，也不会碰数据图层的颜色。
 */

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { useDemoStore } from "../state/store";

/**
 * 环境光照强度。
 *
 * three r187 在使用 `scene.environment` 时以 `scene.environmentIntensity`
 * 覆盖材质的 `envMapIntensity`（见 `WebGLRenderer` 中的 envMap 分支），
 * 因此实际环境强度统一由这里控制；材质上的 `envMapIntensity` 只作记录。
 */
const ENV_INTENSITY = 0.55;
/** 环境贴图 PMREM 的模糊量，sigma。略大于 0 让反射更柔和。 */
const ENV_SIGMA = 0.04;

/** 主光位置，m。 */
const KEY_POSITION: readonly [number, number, number] = [0.16, 0.24, 0.2];

/** 地面边长，m。 */
const FLOOR_SIZE = 0.6;
/** 地面与通道下壁的间距，m。 */
const FLOOR_GAP = 0.004;
/** 接触阴影贴片尺寸，m，略大于通道投影。 */
const CONTACT_SIZE: readonly [number, number] = [0.2, 0.09];

/** 生成一张中心黑、边缘透明的径向渐变贴图，用作接触阴影。 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx !== null) {
    const gradient = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, "rgba(32, 39, 52, 0.55)");
    gradient.addColorStop(0.55, "rgba(32, 39, 52, 0.22)");
    gradient.addColorStop(1, "rgba(32, 39, 52, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function Stage() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const height = useDemoStore((state) => state.data?.manifest.grid.H);

  const contactTexture = useMemo(createContactShadowTexture, []);

  useEffect(() => {
    return () => {
      contactTexture.dispose();
    };
  }, [contactTexture]);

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

  if (height === undefined) {
    return null;
  }

  const floorY = -height / 2 - FLOOR_GAP;

  return (
    <>
      {/* 补光：天空/地面两色，给玻璃与金属一个中性的环境反射底色 */}
      <hemisphereLight intensity={0.35} color="#FFFFFF" groundColor="#C9CDD4" />

      {/* 主光：定向光，不投影；明暗关系由环境反射与接触阴影承担 */}
      <directionalLight
        position={[KEY_POSITION[0], KEY_POSITION[1], KEY_POSITION[2]]}
        intensity={1.6}
      />

      {/* 拍摄台：哑光平面，不是物理边界 */}
      <mesh position={[0, floorY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
        <meshStandardMaterial color="#F3F5F8" roughness={0.95} metalness={0} />
      </mesh>

      {/* 接触阴影：一张渐变贴片，贴在拍摄台上方 0.2 mm */}
      <mesh
        position={[0, floorY + 0.0002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={-1}
      >
        <planeGeometry args={[CONTACT_SIZE[0], CONTACT_SIZE[1]]} />
        <meshBasicMaterial
          map={contactTexture}
          transparent
          opacity={0.6}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}
