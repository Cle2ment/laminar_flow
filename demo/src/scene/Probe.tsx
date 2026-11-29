/**
 * 探针标记：`probe` 非空时在命中点画一个面向相机的圆环。
 *
 * 取点逻辑在 `TemperatureSlice` 的 `onPointerDown` 中完成：直接对 `z = 0` 的
 * 温度切片做射线求交，用 `uv` 换算回米制坐标，因此读数与屏幕像素一一对应，
 * 不受障碍物深度遮挡造成的视差影响。
 */

import { Billboard } from "@react-three/drei";
import * as THREE from "three";
import { useDemoStore } from "../state/store";

/** 圆环相对切片前移，避免与切片共面闪烁，m。 */
export const PROBE_RING_Z = 0.0008;
/** 探针圆环外半径，m。 */
export const PROBE_RING_RADIUS = 0.0004;
const PROBE_RING_INNER = 0.0003;

export function Probe() {
  const data = useDemoStore((state) => state.data);
  const probe = useDemoStore((state) => state.probe);

  const grid = data?.manifest.grid;

  if (data === null || grid === undefined || probe === null) {
    return null;
  }

  return (
    <Billboard
      position={[probe.x - grid.L / 2, probe.y - grid.H / 2, PROBE_RING_Z]}
    >
      <mesh>
        <ringGeometry args={[PROBE_RING_INNER, PROBE_RING_RADIUS, 40]} />
        <meshBasicMaterial
          color="#E7ECF3"
          side={THREE.DoubleSide}
          transparent
          opacity={0.95}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </Billboard>
  );
}
