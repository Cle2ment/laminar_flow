# demo 数据与模块契约

本演示只展示课程项目真实输入与结果：给定的二维速度场、求解得到的二维温度场、四壁局部热流、三个下游截面与能量审计标量。深度方向仅作展示性挤出，不表示任何深度方向温度变化。

## 单位与坐标系

- 数据单位：长度 m，温度 K，热流密度 W/m²，单位深度热流 W/m。
- Three.js 场景单位即米。通道中心置于原点：
  - `X = x - L/2`，`Y = y - H/2`，`Z = z - D_display/2`
  - `L = 0.12`，`H = 0.03`，`D_display = 0.03`（展示用，非计算参数）
- 场景 `up = +Y`；深度轴为 `Z`。

## 坐标约定（与 code/ 一致）

- 单元中心：`x_i = (i + 0.5) * dx`，`y_j = (j + 0.5) * dy`，`i∈[0,192)`，`j∈[0,48)`。
- `u_face[j, i]` 位于 `x = i*dx`、`y = (j+0.5)*dy`，形状 `(48, 193)`。
- `v_face[j, i]` 位于 `x = (i+0.5)*dx`、`y = j*dy`，形状 `(49, 192)`。
- 二维数组一律 `[j, i]`（y 外层，x 内层），二进制按 C 顺序写出。
- 固体单元：`x∈[0.025,0.035]`、`y∈[0.010,0.020]`，共 256 个，`fluid=false`。

## 生成文件（demo/public/data/）

全部二进制为 little-endian float32 / uint8。

| 文件 | 形状 | 说明 |
| --- | --- | --- |
| `manifest.json` | — | 见下 |
| `temperature.f32` | 48×192 | 单元中心温度，固体单元填 `T_wall` |
| `fluid.u8` | 48×192 | 1=流体，0=固体 |
| `speed.f32` | 48×192 | 面速度取平均后 `hypot`，固体为 0 |
| `u_face.f32` | 48×193 | 原始面速度 |
| `v_face.f32` | 49×192 | 原始面速度 |
| `profiles.json` | — | `[{x, y:[48], T:[48]}]`，x=0.04/0.06/0.09 |
| `wall_flux.json` | — | `{sides:[...], samples:[{wall,coord,q2,q1}], totals:{...}, q2_min, q2_max}` |
| `colormap_cividis.rgba` | 256×4 | matplotlib `cividis` 精确 LUT，sRGB 字节 |
| `colormap_inferno.rgba` | 256×4 | matplotlib `inferno` 精确 LUT，sRGB 字节 |

### manifest.json 字段

```json
{
  "case": "给定流场下方形障碍物绕流的稳态对流传热",
  "disclaimer": "二维稳态场；深度方向为展示性挤出，未求解温度变化",
  "grid": {"nx": 192, "ny": 48, "dx": 0.000625, "dy": 0.000625, "L": 0.12, "H": 0.03},
  "depth_m": 0.03,
  "obstacle": {"x0": 0.025, "x1": 0.035, "y0": 0.01, "y1": 0.02, "T_K": 310.0},
  "ranges": {
    "T_K": [300.0, 310.0],
    "speed_m_per_s": [0.0, "<computed max>"],
    "q2_W_per_m2": [0.0, "<computed max>"]
  },
  "scalars": {
    "Q_total_W_per_m": 3.1724,
    "h_bar_W_per_m2K": 7.9311,
    "Nu_B": 3.0504,
    "Pe_max": 1.9157,
    "T_min_K": 300.0,
    "T_max_K": 309.7388,
    "energy_residual_W_per_m": -9.66e-12,
    "energy_residual_relative": -1.47e-14,
    "matrix_residual": 2.59e-16,
    "fluid_cells": 8960,
    "wall_heat_W_per_m": {"west": 1.2772, "east": 0.3059, "bottom": 0.7947, "top": 0.7947}
  },
  "colors": {"solid": "#B7B7B7", "fluid": "#DCE6F1"}
}
```

温度色标固定用 `[300, 310] K`，与报告图件一致；`T_max < 310`，色标上端留空是正常现象。

## 模块归属

| 路径 | 归属 | 职责 |
| --- | --- | --- |
| `scripts/export_data.py` | 数据 lane | 生成 `public/data/*`，附带自检 |
| `package.json`、`vite.config.ts`、`tsconfig.json`、`index.html` | 前端 lane | 构建脚手架 |
| `src/main.tsx`、`src/App.tsx`、`src/styles.css` | 前端 lane | 布局骨架 |
| `src/state/store.ts` | 前端 lane | 共享状态，接口固定 |
| `src/data/*` | 前端 lane | 解码、加载、速度采样 |
| `src/scene/Scene.tsx`、`Channel.tsx`、`Obstacle.tsx`、`TemperatureSlice.tsx`、`shaders.ts`、`colormap.ts` | 前端 lane | 核心场景 |
| `src/scene/Overlays.tsx`、`WallFlux.tsx`、`Streamlines.tsx`、`Sections.tsx`、`Probe.tsx` | 叠加 lane | 覆盖层 |
| `src/ui/*` | 叠加 lane | 面板、图例、剖面图 |

## 状态接口（src/state/store.ts，不得改名）

```ts
type LayerKey = "temperature" | "velocity" | "wallFlux" | "sections";
interface Probe { x: number; y: number; T: number; solid: boolean }
interface DemoState {
  data: DemoData | null;
  layers: Record<LayerKey, boolean>;
  probe: Probe | null;
  activeSection: number | null;
  loading: boolean;
  error: string | null;
  toggleLayer(k: LayerKey): void;
  setProbe(p: Probe | null): void;
  setActiveSection(i: number | null): void;
  setData(d: DemoData): void;
  setError(m: string): void;
}
```

`DemoData` 在 `src/data/types.ts`：

```ts
interface DemoData {
  manifest: Manifest;
  temperature: Float32Array;  // 48*192
  fluid: Uint8Array;          // 48*192
  speed: Float32Array;        // 48*192
  uFace: Float32Array;        // 48*193
  vFace: Float32Array;        // 49*192
  profiles: Profile[];
  wallFlux: WallFluxData;
  cividis: Uint8Array;        // 1024
  inferno: Uint8Array;        // 1024
}
```

## 视觉与文案要求

- 背景深色（`#0D1015`），面板深灰、细边框；不使用渐变光效或装饰性动画。
- 温度色标必须显示数值刻度与单位 K，范围 300–310。
- 壁面热流使用 `inferno`，并在图例中注明该色标仅用于区分变量。
- 底部固定声明：`二维稳态场｜深度方向为展示性挤出，未求解温度变化`。
- 数值面板显示 `Q'`、`h̄`、`Nu`、`Pe_max`、能量相对残差，单位与报告一致（W/m、W/(m²·K)、无量纲）。
- 不允许出现"三维 CFD""瞬态模拟""深度方向温度分布"等表述。

## 验收

1. `python demo/scripts/export_data.py` 退出码 0，打印每个文件的形状与校验值。
2. 壁面热流 64 条样本之和等于 `Q_total_W_per_m`（容差 1e-9）。
3. `npx tsc --noEmit`、`npm run build` 与 `npm run build:single` 通过。
4. 浏览器加载后无控制台错误，画布可见，交互可切换图层。
