# 给定流场下方形障碍物绕流的稳态对流传热

本仓库包含数值求解代码、论文级图件和完整 LaTeX 报告。计算在教师给定的二维稳态层流速度场上求解能量方程，不重新计算速度、压力，也不实现 SIMPLE 算法。

## 仓库结构

```text
.
├── code/
│   ├── data/given_flow_distribution.npz   # 原始输入，只读
│   ├── src/square_flow/                   # 求解、后处理、绘图与 CLI
│   ├── tests/                             # 单元测试和真实算例检查
│   └── pyproject.toml
├── report/
│   ├── main.tex                           # 正式报告源文件
│   ├── report_values.tex                  # 已归档的数值宏，编译所需
│   ├── sections/literature_review.tex
│   ├── research/                          # 文献证据与核验记录
│   └── figures/                           # 正式图件、绘图源码快照与复现脚本
├── demo/                                  # Three.js 交互演示，数据由脚本导出
├── githooks/                              # 提交与推送守卫（需手动启用）
├── ruff.toml                              # Python 格式与 lint
├── ty.toml                                # ty 类型检查配置
├── latexindent.yaml                       # TeX 格式规则
├── .editorconfig
├── .gitattributes
├── README.md
└── AGENTS.md
```

仓库直接提供运行所需的代码、输入数据、报告源文件、数值宏和全部矢量图件。数值输出与 PDF 均可由命令在本地重建，协作者不需要预先存在其他构建产物。

## 快速开始

推荐 Python 3.12 或更新版本和 [uv](https://docs.astral.sh/uv/)：

```bash
cd code
uv sync --extra dev
uv run square-flow
uv run --extra dev pytest
```

也可以使用常规 Python 环境：

```bash
cd code
python -m pip install -e ".[dev]"
square-flow
pytest
```

运行求解器会在本地生成 `code/outputs/`，其中包含温度 NPZ、汇总 JSON、四壁热流 CSV、报告数值宏和七幅图。该目录可由输入数据完全重建，不需要从其他协作者获取。所有换热量按单位深度计算，单位为 `W/m`。

## 开发环境

项目不绑定编辑器，所有检查都通过命令行完成：

- Python 3.12 或更新版本，依赖由 uv 管理；
- Node.js 20 或更新版本（仅 `demo/` 需要）；
- TeX Live：XeLaTeX、latexmk、latexindent。

## 格式化

Python 使用 Ruff，TeX 使用 latexindent：

```bash
cd code
uv run --extra dev ruff format src tests
uv run --extra dev ruff check src tests
uv run --project .. --extra dev ty check code/src code/tests

cd ../report
latexindent -s -wd -l=../latexindent.yaml main.tex
```

全局缩进、换行和字符集规则见 `.editorconfig` 与 `.gitattributes`。规则文件：

- `ruff.toml`
- `ty.toml`
- `latexindent.yaml`

## 隐私与推送守卫

封面成员信息放在 `report/members.tex`，该文件与编译出的 `report/main.pdf` 都不入库；缺少 `members.tex` 时封面显示占位行，报告仍可编译。`githooks/pre-commit` 与 `githooks/pre-push` 会在提交或推送阶段拒绝这些文件，以及 `githooks/local-forbidden.txt` 中列出的字符串。

## 报告与图件

报告用 XeLaTeX 编译，`build.sh` 会一并清理 latexindent 备份与日志：

```bash
cd report
bash build.sh
```

报告使用的图件、数值宏和绘图源码均在 `report/` 内，克隆后即可编译。绘图代码修改后，从 `code/` 运行：

```bash
uv run python ../report/figures/code/reproduce_figures.py
```

该脚本重算算例、同步 PDF/PNG、绘图源码快照、QA 记录和哈希清单。报告字体与编译依赖见 `report/README.md`。

## 报告预览

<p align="center">
  <img src="docs/report-page-7.png" width="32%" alt="第 7 页：流固掩码、速度场与温度场">
  <img src="docs/report-page-9.png" width="32%" alt="第 9 页：四壁局部热流与换热参数">
  <img src="docs/report-page-12.png" width="32%" alt="第 12 页：佩克莱数分布与结论">
</p>

<p align="center"><sub>第 7、9、12 页：图 2–7、壁面热流与误差讨论；页码按页脚，完整 PDF 由 <code>report/</code> 源码本地编译。</sub></p>

## 三维演示

![三维演示：给定速度场、稳态温度场与四壁热流的交互视图](docs/demo.gif)

`demo/` 是 Three.js 交互演示，把二维温度场、给定速度流线和四壁热流放在同一场景中，便于答辩查看。深度方向只是展示性挤出，没有求解温度变化。

需要 Node.js 20 或更新版本。数据由仓库内的真实计算结果导出：

```bash
uv run --project code python demo/scripts/export_data.py
cd demo
npm install
npm run dev        # http://127.0.0.1:5273/
```

构建产物有两种：

| 命令 | 产物 | 用途 |
| --- | --- | --- |
| `npm run build` | `demo/dist/` | 外部 JS/CSS 与 sourcemap，便于调试；用 `npm run preview` 经 HTTP 查看 |
| `npm run build:single` | `demo/dist-single/index.html` | 单文件，双击即开，可直接发给别人 |

`dist/index.html` 不能双击：`file://` 下外链脚本会被 CORS 拦掉，页面会是白屏。交互说明与已知限制见 `demo/README.md`。上方动画由 `demo/scripts/capture_showcase.mjs` 逐帧渲染后合成，不依赖录屏。

## 验证原则

测试覆盖输入形状、流固掩码、迎风系数、边界、求解和后处理。真实算例同时检查温度界、矩阵残差、四壁热量求和与全域能量闭合。离散能量闭合不证明网格无关、高阶精度或实验正确性；当前只有一套网格，报告据此明确讨论数值耗散和网格分辨率限制。
