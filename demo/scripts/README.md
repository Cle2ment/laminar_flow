# demo 数据导出

把课程项目的真实计算结果导出为 Three.js 演示使用的二进制与 JSON 文件。

## 运行

在仓库根目录执行：

```bash
uv run --project code python demo/scripts/export_data.py
```

脚本只依赖标准库、`numpy` 与 `matplotlib`，不导入 `square_flow` 包；构建脚本、`code/` 与 `report/` 不会被修改。输出目录 `demo/public/data/` 不存在时自动创建。所有自检失败都会打印实际值并以非零退出码结束。

格式化与静态检查：

```bash
uv run --project code --extra dev ruff format demo/scripts/export_data.py
uv run --project code --extra dev ruff check demo/scripts/export_data.py
```

## 输入依赖（只读）

| 文件 | 用途 |
| --- | --- |
| `code/data/given_flow_distribution.npz` | `u_face (48,193)`、`v_face (49,192)`、`fluid (48,192)`、`x`、`y`、`dx`、`dy`、`L`、`H`、`T_in`、`T_wall` |
| `code/outputs/temperature.npz` | `temperature (48,192)`（固体单元为 NaN）、`fluid`、`x`、`y` |
| `code/outputs/summary.json` | 能量审计、`h̄`、`Nu`、`Pe_max`、残差等标量 |
| `code/outputs/wall_heat_flux.csv` | 64 条障碍壁面样本：`wall,x_m,y_m,area_m,q_W_per_m2,q_W_per_m` |

产物可由上述输入完整重建；脚本不改动输入。

## 输出清单（`demo/public/data/`）

| 文件 | 形状 / 长度 | 字节 | 说明 |
| --- | --- | --- | --- |
| `manifest.json` | — | 1247 | 网格、量程、标量、配色，字段见 `demo/CONTRACT.md` |
| `temperature.f32` | 48×192 | 36864 | 单元中心温度，固体单元填 `T_wall` |
| `fluid.u8` | 48×192 | 9216 | 1=流体，0=固体 |
| `speed.f32` | 48×192 | 36864 | 面速度取平均后 `hypot`，固体为 0 |
| `u_face.f32` | 48×193 | 37056 | 原始面速度 |
| `v_face.f32` | 49×192 | 37632 | 原始面速度 |
| `profiles.json` | 3×48 点 | 6496 | `x = 0.04/0.06/0.09 m` 的下游温度剖面 |
| `wall_flux.json` | 64 样本 | 7431 | 按壁面分组、沿壁排序的 `q2`/`q1` 与每侧积分 |
| `colormap_cividis.rgba` | 256×4 | 1024 | matplotlib `cividis` LUT，sRGB 字节，alpha=255 |
| `colormap_inferno.rgba` | 256×4 | 1024 | matplotlib `inferno` LUT，sRGB 字节，alpha=255 |

二进制一律 little-endian，数组按 `[j, i]`（y 外层、x 内层）以 C 顺序写出。

## 约定与自检

- 速度：`hypot(0.5*(u_face[:, :-1]+u_face[:, 1:]), 0.5*(v_face[:-1, :]+v_face[1:, :]))`，与 `code/src/square_flow/plotting.py` 的 `plot_velocity_magnitude` 一致；固体单元置 0。
- 温度色标固定 `[T_in, T_wall] = [300, 310] K`，不使用实测 `T_max`（`T_max < 310`，色标上端留空是正常现象）。
- 剖面：`pos = x/dx - 0.5`，对相邻两列按小数部分线性插值，索引裁剪到 `[0, nx-2]`，与 `temperature_profile` 相同；`y` 取单元中心 `(j+0.5)*dy`。
- 壁面热流：`totals` 为每侧 `sum(q_W_per_m)`，`q2_min`/`q2_max` 取自 `q_W_per_m2`；`manifest.ranges.q2_W_per_m2 = [0, q2_max]`。
- 色标直接来自 `matplotlib.colormaps["cividis"]` 与 `["inferno"]`，取 256 级并以 `bytes=True` 量化为 sRGB 字节（与 matplotlib 出图一致），不做手工近似。
- 脚本内置断言：四侧 `totals` 之和与 `summary.json` 的 `Q_total_W_per_m` 相差 < 1e-9（`wall_heat_flux.csv` 只保留 10 位有效数字，差值约 8e-11）；流体单元温度在 `[300 - 1e-9, 310 + 1e-9] K`；`fluid` 单元 8960、固体 256；两个 LUT 各 1024 字节；每条剖面 48 点且 `x` 为 0.04/0.06/0.09 m。

## 数据来源声明

数据来自课程项目的真实计算：`code/` 中数值程序对给定二维速度场求解稳态能量方程得到的温度场，以及配套的四壁局部热流与能量审计标量。**深度方向无数据**——演示在 `Z` 方向的挤出仅用于展示几何厚度（`depth_m = 0.03`），不表示任何深度方向的温度或流场变化；它不是三维 CFD，也不是瞬态模拟。
