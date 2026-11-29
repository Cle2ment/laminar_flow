/**
 * 固体障碍物：`0.01 × 0.01 × D_display` 长方体，灰色 + EdgesGeometry 描边。
 *
 * 场景坐标：X = x - L/2，Y = y - H/2，Z 居中。
 */

import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useDemoStore } from "../state/store";

const OBSTACLE_COLOR = "#8A8F98";
const EDGE_COLOR = "#5C6470";

export function Obstacle() {
  const data = useDemoStore((state) => state.data);
  const setProbe = useDemoStore((state) => state.setProbe);
  const grid = data?.manifest.grid;
  const obstacle = data?.manifest.obstacle;
  const depth = data?.manifest.depth_m;

  const width = obstacle === undefined ? 0 : obstacle.x1 - obstacle.x0;
  const height = obstacle === undefined ? 0 : obstacle.y1 - obstacle.y0;

  const geometry = useMemo(() => {
    if (depth === undefined || width <= 0 || height <= 0) {
      return null;
    }
    const box = new THREE.BoxGeometry(width, height, depth);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [width, height, depth]);

  useEffect(() => {
    if (geometry === null) {
      return undefined;
    }
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  if (grid === undefined || obstacle === undefined || depth === undefined || geometry === null) {
    return null;
  }

  const centerX = (obstacle.x0 + obstacle.x1) / 2 - grid.L / 2;
  const centerY = (obstacle.y0 + obstacle.y1) / 2 - grid.H / 2;

  return (
    <group position={[centerX, centerY, 0]}>
      <mesh
        onPointerDown={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          setProbe({
            x: event.point.x + grid.L / 2,
            y: event.point.y + grid.H / 2,
            T: obstacle.T_K,
            solid: true,
          });
        }}
      >
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color={OBSTACLE_COLOR} roughness={0.55} metalness={0.05} />
      </mesh>
      <lineSegments geometry={geometry}>
        <lineBasicMaterial color={EDGE_COLOR} />
      </lineSegments>
    </group>
  );
}
