/**
 * 通道：四面薄玻璃壁 + 12 条金属边框梁。
 *
 * 内腔仍是 `manifest.grid` 的 `L × H`，深度为展示性挤出的 `depth_m`。
 * 玻璃壁厚 0.6 mm 只作视觉表达：板的内表面与内腔壁面齐平、向**外**生长，
 * 因此不改变任何数据坐标，也不改变内腔尺寸。前后（`z = ±depth/2`）保持开口，
 * 不遮挡中截面切片。
 *
 * 玻璃刻意不用 `transmission`：真实折射会把后面的温度切片颜色扭曲成
 * 非 LUT 的颜色。这里只用低透明度 + 清漆高光表达“有一层玻璃”。
 */

import * as THREE from "three";
import { useDemoStore } from "../state/store";

/** 玻璃壁厚，m。 */
export const GLASS_THICKNESS = 0.0006;
/** 边框梁截面边长，m。 */
export const FRAME_SIZE = 0.0006;
const FRAME_COLOR = "#C2C9D3";

/** 一块盒体：位置与三边尺寸，m（场景坐标）。 */
interface BoxPiece {
  key: string;
  position: [number, number, number];
  size: [number, number, number];
}

export function Channel() {
  const data = useDemoStore((state) => state.data);

  const grid = data?.manifest.grid;
  const depth = data?.manifest.depth_m;

  if (grid === undefined || depth === undefined) {
    return null;
  }

  const t = GLASS_THICKNESS;
  const halfX = grid.L / 2;
  const halfY = grid.H / 2;

  // 玻璃板中心退到内腔之外：内表面正好落在 x = ±L/2、y = ±H/2。
  // 默认相机在 +x/+z 一侧：顶板与近侧（east）板都会整片压在中截面数据上，
  // 即使 4% 透明度叠加清漆高光也会把 cividis 冲淡，因此只保留远侧（west）
  // 与底板，上缘、近侧由边框梁交代。
  const panes: BoxPiece[] = [
    { key: "west", position: [-halfX - t / 2, 0, 0], size: [t, grid.H, depth] },
    { key: "bottom", position: [0, -halfY - t / 2, 0], size: [grid.L, t, depth] },
  ];

  // 12 条边框梁落在玻璃壳的棱线上：4 × 纵向（Z）+ 4 × 竖梁（Y）+ 4 × 横梁（X）。
  // 梁的截面正好等于玻璃厚度，既补上四角的 0.6 mm 缝隙，也不侵占内腔。
  const cx = halfX + t / 2;
  const cy = halfY + t / 2;
  const cz = depth / 2 - FRAME_SIZE / 2;

  const beams: BoxPiece[] = [
    // 纵向：贯通整个深度，四条棱
    { key: "beam-z-1", position: [-cx, -cy, 0], size: [FRAME_SIZE, FRAME_SIZE, depth] },
    { key: "beam-z-2", position: [cx, -cy, 0], size: [FRAME_SIZE, FRAME_SIZE, depth] },
    { key: "beam-z-3", position: [-cx, cy, 0], size: [FRAME_SIZE, FRAME_SIZE, depth] },
    { key: "beam-z-4", position: [cx, cy, 0], size: [FRAME_SIZE, FRAME_SIZE, depth] },
    // 竖梁：前后开口的左右框
    { key: "beam-y-1", position: [-cx, 0, -cz], size: [FRAME_SIZE, grid.H + 2 * t, FRAME_SIZE] },
    { key: "beam-y-2", position: [cx, 0, -cz], size: [FRAME_SIZE, grid.H + 2 * t, FRAME_SIZE] },
    { key: "beam-y-3", position: [-cx, 0, cz], size: [FRAME_SIZE, grid.H + 2 * t, FRAME_SIZE] },
    { key: "beam-y-4", position: [cx, 0, cz], size: [FRAME_SIZE, grid.H + 2 * t, FRAME_SIZE] },
    // 横梁：前后开口的上下框
    { key: "beam-x-1", position: [0, -cy, -cz], size: [grid.L + 2 * t, FRAME_SIZE, FRAME_SIZE] },
    { key: "beam-x-2", position: [0, cy, -cz], size: [grid.L + 2 * t, FRAME_SIZE, FRAME_SIZE] },
    { key: "beam-x-3", position: [0, -cy, cz], size: [grid.L + 2 * t, FRAME_SIZE, FRAME_SIZE] },
    { key: "beam-x-4", position: [0, cy, cz], size: [grid.L + 2 * t, FRAME_SIZE, FRAME_SIZE] },
  ];

  return (
    <group>
      {panes.map((pane) => (
        <mesh
          key={pane.key}
          position={pane.position}
          castShadow={false}
          receiveShadow={false}
        >
          <boxGeometry args={pane.size} />
          <meshPhysicalMaterial
            color="#FFFFFF"
            transparent
            opacity={0.04}
            roughness={0.06}
            metalness={0}
            clearcoat={1}
            clearcoatRoughness={0.08}
            envMapIntensity={1}
            depthWrite={false}
            side={THREE.FrontSide}
          />
        </mesh>
      ))}

      {beams.map((beam) => (
        <mesh key={beam.key} position={beam.position} castShadow receiveShadow={false}>
          <boxGeometry args={beam.size} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}
