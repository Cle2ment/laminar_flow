# 给定流场下方形障碍物绕流的稳态对流传热

本项目在教师给定的二维稳态层流速度场上，使用有限体积法求解方形障碍物绕流的稳态对流–扩散能量方程。程序只求解温度，不重新计算速度、压力，也不实现 SIMPLE 算法。

## 方法概述

- 网格：`48 × 192` 个单元中心流体/固体掩码，均匀网格尺度为 `0.000625 m`。
- 离散：扩散项中心差分，对流项一阶迎风，SciPy 稀疏直接求解。
- 边界：入口 `300 K`，障碍物四壁 `310 K`，通道上下壁绝热，出口零扩散通量。
- 固体：障碍物内部的 256 个单元不建立温度未知量。
- 后处理：温度场、三个下游截面、四壁局部及积分热流、平均换热系数、平均努塞尔数和全域能量平衡。

## 项目结构

```text
code/
├── data/given_flow_distribution.npz  # 原始输入，不应修改
├── src/square_flow/                 # 求解、后处理、绘图与 CLI
├── tests/                           # 聚焦单元测试和真实算例校验
├── outputs/                         # 运行后生成，已被 Git 忽略
├── laminar_flow.code-workspace      # Python + LaTeX 多根工作区
├── ruff.toml                        # Python 格式化与 lint 规则
├── pyrightconfig.json               # Pylance/Pyright 类型检查规则
├── latexindent.yaml                 # TeX 缩进规则
├── pyproject.toml
├── README.md
└── AGENTS.md
../report/                           # LaTeX 报告源文件与 PDF（不在本仓库内）
└── ../report/figures/               # 正式图件、绘图源码快照与复现脚本（不在本仓库内）
../references/                       # 任务书和模板（不上传 origin）
```

## 环境与运行

推荐 Python 3.12 或更新版本，并使用 [uv](https://docs.astral.sh/uv/)：

```bash
cd code
uv run --extra dev pytest
uv run square-flow
```

也可以使用常规 Python 环境：

```bash
cd code
python -m pip install -e ".[dev]"
pytest
square-flow
```

可用 `square-flow --help` 查看输入和输出路径参数。默认读取 `data/given_flow_distribution.npz`，并写入 `outputs/`。

## 编辑器与格式化

在完整作业目录的 `code/` 中执行 `code laminar_flow.code-workspace` 打开共享多根工作区。工作区同时加载代码和 `../report/`，并配置 Pylance、pytest、Ruff 与 LaTeX Workshop，避免 `src/` 导入解析和 TeX 根文件识别错误。单独克隆本仓库时，可直接将 `code/` 作为文件夹开发 Python；如需使用多根工作区编辑报告，应保持 `../report/` 存在。

项目统一使用 Ruff 格式化 Python，使用 latexindent 格式化 TeX；规则分别固定在 `ruff.toml` 和 `latexindent.yaml`，不要用其他格式化器覆盖：

```bash
uv run --extra dev ruff format src tests
uv run --extra dev ruff check src tests
uv run --extra dev pyright
cd ../report && latexindent -s -wd -l=../code/latexindent.yaml main.tex
```

通用编辑规则见 `.editorconfig`，Git 换行和二进制文件规则见 `.gitattributes`。更多协作约定见 `AGENTS.md`。

## 输出文件

| 文件 | 内容 |
| --- | --- |
| `outputs/temperature.npz` | 单元温度、流固掩码及坐标；固体温度为 `NaN` |
| `outputs/summary.json` | 网格、温度极值、四壁热流、平均 Nu 和能量收支 |
| `outputs/wall_heat_flux.csv` | 四壁局部热流及积分所需信息 |
| `outputs/report_values.tex` | 报告引用的统一数值宏，不应手工编辑 |
| `outputs/figures/*.{pdf,png}` | 七组图：几何、掩码、速度、温度、截面、壁面热流和 Pe 分布 |

所有换热量均按二维模型的单位深度给出，单位为 `W/m`。全域能量残差定义为

```text
R_E = Q_wall + Q_in_convection + Q_in_diffusion - Q_out_convection
```

其中入口扩散项不可省略；出口仅令扩散通量为零，对流通量仍保留。

## 正式图件归档

报告使用的七组 PDF/PNG、绘图源码快照和审计记录统一保存在 `../report/figures/`，LaTeX 直接引用其中的矢量 PDF。`outputs/figures/` 是工作输出目录，不是最终报告的图件路径。

修改绘图代码后，在 `code/` 运行：

```bash
uv run python ../report/figures/code/reproduce_figures.py
```

该命令会重算算例、同步全部图件与 QA 记录，并刷新 `report/figures/code/` 中的源码快照和哈希清单。绘图使用 Python/Matplotlib，PDF 保留可编辑文字，PNG 为 300 dpi 预览。

## 编译技术报告

先成功运行数值程序，再执行：

```bash
cd ../report
latexmk -xelatex main.tex
```

报告需要 XeLaTeX、TeX Live 常用宏包以及 Windows 的 SimSun/SimHei 字体。结果表和结论直接引用 `code/outputs/report_values.tex`，因此修改计算后应重新运行求解器并编译报告。

## 验证说明

测试覆盖输入形状、流固掩码、迎风系数、边界处理以及真实算例。真实算例必须同时满足温度区间、线性系统残差和离散能量守恒检查；通过能量守恒并不等同于达到网格无关性。当前仅提供一种网格，报告据此明确讨论一阶迎风数值耗散和网格分辨率限制。
