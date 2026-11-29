# 给定流场下方形障碍物绕流的稳态对流传热

本仓库包含数值求解代码、论文级图件和完整 LaTeX 报告。计算在教师给定的二维稳态层流速度场上求解能量方程，不重新计算速度、压力，也不实现 SIMPLE 算法。

## 仓库结构

```text
.
├── code/
│   ├── data/given_flow_distribution.npz  # 原始输入，只读
│   ├── src/square_flow/                  # 求解、后处理、绘图与 CLI
│   ├── tests/                            # 单元测试和真实算例检查
│   ├── outputs/                          # 重算生成，Git 忽略
│   └── pyproject.toml
├── report/
│   ├── main.tex                          # 正式报告源文件
│   ├── report_values.tex                 # 已归档的数值宏，编译所需
│   ├── main.pdf                          # 本地编译产物，Git 忽略
│   ├── sections/literature_review.tex
│   ├── research/                         # 文献证据与核验记录
│   └── figures/                          # 正式图件、绘图源码快照与复现脚本
├── references/                           # 任务书和模板，Git 忽略、不上传
├── .vscode/                              # 共享 VS Code 配置
├── ruff.toml                              # Python 格式与 lint
├── pyrightconfig.json                     # 跨 code/report 的类型检查
├── latexindent.yaml                      # TeX 格式规则
├── .editorconfig
├── .gitattributes
├── README.md
└── AGENTS.md
```

`references/` 不进入版本控制；`code/outputs/` 是可重算产物，同样不提交。报告使用的 PDF/PNG 图件、数值宏和绘图源码会随仓库同步；最终 `report/main.pdf` 只在本地生成，不上传 Git。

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

数值输出写入 `code/outputs/`，包括温度 NPZ、汇总 JSON、四壁热流 CSV、报告数值宏和七组图件。所有换热量按单位深度计算，单位为 `W/m`。

## VS Code

在仓库根目录执行 `code .`，使用根级 `.vscode/settings.json`。配置包含：

- Python 解释器：`code/.venv`
- Pylance 导入路径：`code/src`
- pytest 工作目录：`code/`
- Ruff 保存时格式化
- LaTeX Workshop 的 XeLaTeX recipe、latexindent 和成功构建后自动清理

不需要单独的多根 workspace 文件。

## 格式化

Python 使用 Ruff，TeX 使用 latexindent：

```bash
cd code
uv run --extra dev ruff format src tests
uv run --extra dev ruff check src tests
uv run --extra dev pyright

cd ../report
latexindent -s -wd -l=../latexindent.yaml main.tex
```

全局缩进、换行和字符集规则见 `.editorconfig` 与 `.gitattributes`。规则文件：

- `ruff.toml`
- `pyrightconfig.json`
- `latexindent.yaml`

## 报告与图件

报告用 XeLaTeX 编译：

```bash
cd report
latexmk -xelatex -interaction=nonstopmode -halt-on-error main.tex
```

图件全部保存在 `report/figures/`，LaTeX 不引用 `code/outputs/figures/`。绘图代码修改后，从 `code/` 运行：

```bash
uv run python ../report/figures/code/reproduce_figures.py
```

该脚本重算算例、同步 PDF/PNG、绘图源码快照、QA 记录和哈希清单。报告字体与编译依赖见 `report/README.md`。

## 验证原则

测试覆盖输入形状、流固掩码、迎风系数、边界、求解和后处理。真实算例同时检查温度界、矩阵残差、四壁热量求和与全域能量闭合。离散能量闭合不证明网格无关、高阶精度或实验正确性；当前只有一套网格，报告据此明确讨论数值耗散和网格分辨率限制。
