# 报告图件与绘图源码

本目录集中保存 `main.tex` 实际使用的全部图件、对应绘图代码和复现脚本。LaTeX 直接引用本目录的矢量 PDF；同名 PNG 是 300 dpi 预览，不作为报告中的缩放图源。

## 目录

```text
figures/
├── geometry.{pdf,png}
├── flow_mask.{pdf,png}
├── velocity_magnitude.{pdf,png}
├── temperature_field.{pdf,png}
├── temperature_profiles.{pdf,png}
├── wall_heat_flux.{pdf,png}
├── peclet_distribution.{pdf,png}
├── manifest.json                 # 输入、图件、源码哈希与关键数值
├── code/
│   ├── plotting.py               # 七组图的 Matplotlib 实现
│   ├── figure_style.py           # 共享出版样式与 PDF/PNG 导出
│   ├── pipeline.py               # 数值流程及图件调用入口
│   └── reproduce_figures.py      # 重算、归档图件并刷新源码快照
└── qa/                           # 对齐、碰撞、字号与源码审计记录
```

## 图件与证据

| 图件 | 内容与数据来源 |
|---|---|
| `geometry` | 通道、方形障碍物及热边界；只使用任务参数，不包含计算结果 |
| `flow_mask` | 原始 NPZ 的 8960 个流体和 256 个固体单元 |
| `velocity_magnitude` | 给定面速度插值到单元中心，仅用于显示 |
| `temperature_field` | (a) 全域温度；(b) x=15–60 mm、y=5–25 mm 的近尾迹放大；共享 300–310 K 色标 |
| `temperature_profiles` | x=40、60、90 mm 的温度剖面；每截面保留全部 48 个 y 点 |
| `wall_heat_flux` | 四壁全部 64 个面热流及分面积分，上下壁以线型和标记区分 |
| `peclet_distribution` | 全部 17,648 个内部面的 Pe 分布，按 x/y 朝向分组，无离群值删除 |

图件自然宽度为 159 mm，与 A4 报告版心一致。PDF 保留可编辑文字，PNG 用于快速预览。`qa/` 中的 JSON、SVG 和日志是质量审计产物，不是论文插图；对齐 overlay 只用于检查，不应替换正式图件。

## 复现

绘图和数值计算的权威实现位于 `code/src/square_flow/`。本目录的 `code/` 保存实际使用的绘图源码快照，复现脚本每次运行都会刷新快照。

在仓库根目录执行：

```bash
uv sync --project code --extra dev
uv run --project code python report/figures/code/reproduce_figures.py
```

脚本会从 `code/data/given_flow_distribution.npz` 重算温度场，生成 PDF/PNG，复制图件、`report_values.tex` 和 QA 记录到报告目录，并更新 `manifest.json`。它不依赖本机 Nature 工具路径；仅执行多面板对齐审计时，需要另行提供相应 QA 工具。

只编译报告时不需要重新绘图：

```bash
cd ../report
latexmk -xelatex -interaction=nonstopmode -halt-on-error main.tex
```

所有图由 Python/Matplotlib 生成，没有 AI 生图或外部版权图片。绘图代码不修改原始 NPZ，数值结果和图值均来自同一算例。
