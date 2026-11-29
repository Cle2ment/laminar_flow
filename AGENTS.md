# AGENTS.md

## 项目与仓库边界

本仓库只求解教师给定速度场上的稳态能量方程，不实现流场、SIMPLE 或共轭传热。

- 发布分支为 `master`，上游为 `origin/master`；协作修改使用短生命周期功能分支和原子提交。
- `data/given_flow_distribution.npz` 是只读原始输入，不得修改。
- `outputs/` 是可重算生成目录，不提交，也不手工编辑。
- `../references/` 含任务书和模板，不得复制进仓库或提交。
- `../report/` 含正式 LaTeX 报告，位于本仓库之外；随作业交付，但不要擅自移动进 `code/`。
- 报告实际使用的图件、绘图源码快照和复现脚本统一保存在 `../report/figures/`；修改绘图后必须同步该目录。

## 开发环境与编辑器

在 `code/` 执行 `uv sync --extra dev` 创建环境。VS Code 应打开共享多根工作区：

```bash
code laminar_flow.code-workspace
```

工作区同时加载 `code/` 和 `../report/`，固定 Python 解释器、`src/` 导入路径、pytest、Ruff 和 LaTeX Workshop 配置。不要使用个人全局格式化器覆盖项目规则。

## 格式化与静态检查

规则文件：`ruff.toml`、`pyrightconfig.json`、`latexindent.yaml`、`.editorconfig`；换行约束见 `.gitattributes`。

```bash
# Python：统一格式与 import 顺序
uv run --extra dev ruff format src tests
uv run --extra dev ruff check --fix src tests

# 提交前只读检查
uv run --extra dev ruff format --check src tests
uv run --extra dev ruff check src tests
uv run --extra dev pyright

# TeX：两个空格缩进，不自动改写断行
cd ../report && latexindent -s -wd -l=../code/latexindent.yaml main.tex
```

- Python：Ruff，88 列、4 空格、双引号、LF；Pyright 使用 `pyrightconfig.json` 中的同一 `.venv` 和 `src/` 路径。
- TeX：latexindent，2 空格；不得启用自动换行或一句一行。
- 不要用 Black、Prettier 或其他格式化器处理 Python/TeX。
- 不要格式化 `outputs/report_values.tex` 等生成文件。
- 清理 latexindent 生成的 `.bak*` 和 `indent.log`，不要提交。

## 测试、计算与报告

```bash
uv run --extra dev pytest
uv run square-flow

# 重算并同步报告图件、源码快照和审计记录
uv run python ../report/figures/code/reproduce_figures.py

cd ../report && latexmk -xelatex -interaction=nonstopmode -halt-on-error main.tex
```

无 uv 时，先执行 `python -m pip install -e ".[dev]"`，再使用 `ruff`、`pytest` 和 `square-flow`。

1. 修改 Python 后必须运行 Ruff、Pyright 和 pytest，不能用忽略诊断或 `cast` 掩盖可空值/类型错误。
2. 修改离散、边界或后处理后，还必须完整重算并检查实际输出，不能只看退出码。
3. 修改 TeX 后必须重编译，检查 Overfull、Underfull、未解析引用及页面布局。
4. 报告数值只能来自 `outputs/report_values.tex`；重算后同步重建报告。
5. 修改 `plotting.py` 或 `figure_style.py` 后，运行图件复现脚本同步 `../report/figures/`，不得让报告继续引用旧图或临时输出路径。

## 数值约定

- 数组按 `[j, i]`；`u_face` 为 `(48, 193)`，`v_face` 为 `(49, 192)`，`fluid` 为 `(48, 192)`。
- 256 个固体单元不建立未知量，不用其显示填充值统计温度或热流。
- 扩散采用中心差分，对流采用逐面一阶迎风；内部面通量守恒。
- 入口定温包含对流和扩散；障碍壁采用半网格导热距离；上下壁绝热；出口零扩散但保留对流通量。
- 四壁向流体传热取正，按单位深度使用 `W/m`。
- 能量审计包含 `Q_in_diffusion`；相对残差分母为四个独立能量通量绝对值之和。
- 真实算例检查：8960 个未知量、流体温度位于 `[300, 310] K`（仅允许机器精度误差）、矩阵残差、四壁热量求和和全域能量残差。

## 提交与结果解释

- 提交前运行上述相关检查，保持功能、格式化、文档各自为清晰的原子改动。
- 不提交 `.venv/`、缓存、参考文件、生成结果或个人编辑器设置。
- 离散能量守恒不证明网格无关或高阶精度。当前只有一套网格，不得宣称网格无关解。
- 讨论精度时明确一阶迎风数值耗散、近壁半网格温差近似及固定二维流场的限制。
