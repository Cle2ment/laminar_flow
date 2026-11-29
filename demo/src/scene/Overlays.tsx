/**
 * 覆盖层组合：壁面热流、流线、下游截面、探针。
 *
 * 所有子组件各自从 store 读取 `data` 与图层开关；`data` 未加载时整体不渲染。
 * 深度方向仅作展示性挤出，这里没有任何深度方向求解结果。
 */

import { useDemoStore } from "../state/store";
import { Probe } from "./Probe";
import { Sections } from "./Sections";
import { Streamlines } from "./StreamlinesLayer";
import { WallFlux } from "./WallFlux";

export function Overlays() {
  const data = useDemoStore((state) => state.data);

  if (data === null) {
    return null;
  }

  return (
    <group>
      <WallFlux />
      <Streamlines />
      <Sections />
      <Probe />
    </group>
  );
}
