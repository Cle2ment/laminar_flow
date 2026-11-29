# 三维演示（Three.js）

把本项目的二维计算结果做成可旋转、可剖切、可取点的交互演示。

**定位**：答辩与展示用。温度场是 `48×192` 的二维稳态解，沿通道深度方向做等值挤出，只用于呈现空间关系。深度方向没有速度分量、没有热边界条件，也没有求解过温度变化，因此本演示不表示三维 CFD 结果，也不替代报告中的二维矢量图。

## 快速开始

数据由仓库内的真实计算产物导出，先运行：

```bash
uv run --project code python demo/scripts/export_data.py
```

然后在 `demo/` 下：

```bash
npm install
npm run dev      # 开发服务器，http://127.0.0.1:5273/
npm run build    # 类型检查 + 单文件构建，产物 demo/dist/index.html
npm run preview  # 预览构建结果，同一端口
npm test         # Vitest
```

Windows 的 Hyper-V/WSL 会保留 `5130–5229` 端口段，Vite 默认的 5173 正好落在其中，绑定会报 `EACCES`。因此 `vite.config.ts` 固定使用段外的 `5273` 与 IPv4 回环；端口被占用时 Vite 会自动换到下一个可用端口，以终端输出为准。

默认构建就是单文件版，`dist/index.html` 可以直接双击打开；需要多文件版本（按文件缓存）时用 `npm run build:multi`，产物在 `dist-multi/`，须通过 HTTP 访问。

## 单文件版（无需服务器、无需安装）

```bash
npm run build
```

产物是 `demo/dist/index.html`，约 1.4 MB：JS、CSS 与全部场数据都已内嵌，双击就能在浏览器里打开，断网也能用。发给别人时只需要这一个文件。

脚本以 IIFE 形式内联在 `</body>` 前、不使用 ES module，避免部分浏览器在 `file://` 下以跨域为由拒绝执行模块脚本。

要一个固定网址，把这个文件放进空文件夹并改名为 `index.html`，然后：

- **Netlify Drop**：打开 <https://app.netlify.com/drop>，把文件夹拖进去，几秒后得到 `https://xxx.netlify.app`；注册后可改名与保留。
- **Cloudflare Pages**：控制台 → Workers & Pages → Create → Pages → Upload assets，拖入同一个文件夹。
- **GitHub Pages**：本仓库是私有仓库，免费账户不能发布私有仓库的 Pages，除非升级或把仓库转为公开。

单文件版与开发版使用同一份数据；重新计算后要再次执行 `npm run build`。多文件版本用 `npm run build:multi` 生成，适合需要长期缓存静态资源的托管。

## 数据

导出脚本读取：

- `code/data/given_flow_distribution.npz`：面速度、流固掩码、几何与物性
- `code/outputs/temperature.npz`：单元中心温度
- `code/outputs/summary.json`：换热量、平均换热系数、Nu、Pe、能量残差
- `code/outputs/wall_heat_flux.csv`：64 条壁面局部热流

输出到 `demo/public/data/`，格式见 `CONTRACT.md`。该目录是生成物，不进入 Git；重新运行导出即可重建。

色标 `cividis` 与 `inferno` 由 matplotlib 直接导出 256 级 sRGB 字节，与报告图件一致，不是手工近似。

## 界面

| 元素 | 行为 |
| --- | --- |
| 左键拖动 | 旋转（可绕到通道下方） |
| 右键拖动 | 平移 |
| 滚轮 | 缩放 |
| 温度场 | 中截面温度云图，色标 300–310 K |
| 速度流线 | 由给定面速度积分得到的稳态流线，白色点沿流线运动；动画只表示流动方向，不是瞬态模拟 |
| 壁面热流 | 障碍物四壁的 64 个局部热流四边形，色标 `inferno` |
| 下游截面 | `x = 40 / 60 / 90 mm` 三个截面框，在右侧面板选择后显示温度剖面 |
| 点击温度场 | 取点显示 `x`、`y` 与温度；点在障碍物上显示“固体单元” |

面板中的 `Q'`、`h̄`、`Nu_B`、`Pe_max`、能量相对残差与四壁热量全部来自 `summary.json`，未在界面中重新计算。

## 目录

```
demo/
  CONTRACT.md          数据与模块契约
  index.html
  package.json
  public/data/         生成的数据（忽略）
  scripts/export_data.py
  src/
    data/              解码、加载、速度采样
    scene/             通道、障碍物、温度切片、覆盖层
    state/             zustand 状态
    ui/                面板、图例、剖面图、声明条
```

## 限制

- 深度方向为展示性挤出，通道深度取 `30 mm` 仅为视觉比例，不是计算参数。
- 温度切片按单元显示，未做插值平滑，与报告 `pcolormesh` 的块状边界一致。
- 只展示已有结果，不包含流场求解、固体导热、共轭传热或网格无关性分析。
