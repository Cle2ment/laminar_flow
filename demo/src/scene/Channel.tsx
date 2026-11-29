/**
 * 通道边界：`L × H × D_display` 线框盒 + 极淡透明面。
 *
 * 通道中心置于原点（X = x - L/2，Y = y - H/2，Z = z - D/2），
 * 深度方向仅为展示性挤出。
 */

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useDemoStore } from "../state/store";

const EDGE_COLOR = "#9AA6B4";

export function Channel() {
  const data = useDemoStore((state) => state.data);
  const grid = data?.manifest.grid;
  const depth = data?.manifest.depth_m;

  const geometry = useMemo(() => {
    if (grid === undefined || depth === undefined) {
      return null;
    }
    const box = new THREE.BoxGeometry(grid.L, grid.H, depth);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [grid, depth]);

  useEffect(() => {
    if (geometry === null) {
      return undefined;
    }
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  if (grid === undefined || depth === undefined || geometry === null) {
    return null;
  }

  return (
    <group>
      <lineSegments geometry={geometry}>
        <lineBasicMaterial color={EDGE_COLOR} transparent opacity={0.8} />
      </lineSegments>
      <mesh>
        <boxGeometry args={[grid.L, grid.H, depth]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0.05}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
