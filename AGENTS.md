# AGENTS.md

## 仓库边界

本仓库是一个包含代码与正式报告的可复现课程项目。协作所需内容都在 `code/`、`report/`、`demo/` 和根级配置中；数值输出与最终 PDF 可由仓库内源文件重建。

- 发布分支为 `master`，上游为 `origin/master`。
- `code/data/given_flow_distribution.npz` 是只读原始输入，不得修改。
- `code/outputs/` 是重算生成目录，不提交，也不手工编辑。
- `report/main.tex`、`report/report_values.tex`、`report/figures/` 和报告源码随仓库同步；`report/members.tex`（成员信息）与 `report/main.pdf` 是本地文件，不提交。封面在缺少 `members.tex` 时显示占位行。
- `report/figures/code/` 是绘图源码快照；修改绘图后必须运行复现脚本同步。
- `demo/` 是 Three.js 静态演示；`demo/public/data/`、`demo/node_modules/`、`demo/dist/`、`demo/dist-single/`、`demo/.generated/` 均为生成物，不提交，数据由 `demo/scripts/export_data.py` 重建。
- 不在源码、配置或文档中写入个人绝对目录。字体通过 `LOCALAPPDATA` 环境变量定位，并提供 Fandol 回退。

## 开发环境

在 `code/` 执行：

```bash
uv sync --extra dev
```

演示前端需要 Node.js 20 或更新版本；报告需要 XeLaTeX、latexmk 与 latexindent。仓库不绑定编辑器，全部检查均通过命令行运行。

克隆后启用提交守卫：

```bash
git config core.hooksPath githooks
cp report/members.example.tex report/members.tex  # 按需填写成员信息
```

`githooks/pre-commit` 与 `githooks/pre-push` 会拒绝成员信息、`report/main.pdf`、`report/members.tex`，以及 `githooks/local-forbidden.txt` 中列出的字符串（该文件同样不入库）。

## 格式化与静态检查

全局规则：`.editorconfig`、`.gitattributes`、`latexindent.yaml`。
Python 规则：`ruff.toml`、`ty.toml`。

```bash
cd code

# Python
uv run --extra dev ruff format src tests
uv run --extra dev ruff check --fix src tests
uv run --extra dev ruff format --check src tests
uv run --extra dev ruff check src tests
uv run --project .. --extra dev ty check code/src code/tests

# TeX
cd ../report
latexindent -s -c .latexindent-cruft -l=../latexindent.yaml main.tex
```

- Python：Ruff，88 列、4 空格、双引号、LF。
- TeX：latexindent，2 空格，不自动改写断行。
- 不使用 Black、Prettier 格式化 Python/TeX。
- 不格式化 `code/outputs/report_values.tex` 等生成文件。
- `latexindent` 的备份与日志统一写入 `report/.latexindent-cruft/`（不入库）；`report/build.sh` 在编译结束后删除该目录，`latexmk -c` 也会清理主文件的 `*.bak*`。

## 测试、计算与报告

```bash
cd code
uv run --extra dev pytest
uv run square-flow

# 重算并同步报告图件、源码快照和 QA 记录
uv run python ../report/figures/code/reproduce_figures.py

cd ../report
bash build.sh
```

无 uv 时，在 `code/` 执行 `python -m pip install -e ".[dev]"`，再使用 `ruff`、`pytest` 和 `square-flow`。

1. 修改 Python 后必须运行 Ruff、ty 和 pytest，不能用忽略诊断或 `cast` 掩盖可空值错误。
2. 修改离散、边界或后处理后，必须完整重算并检查实际输出，不能只看退出码。
3. 修改 TeX 后必须重编译，检查字体、Overfull、Underfull、未解析引用及页面布局。
4. 报告数值只能来自已归档的 `report/report_values.tex`；它由数值程序生成，重算后通过图件复现脚本刷新。
5. 修改 `plotting.py` 或 `figure_style.py` 后，运行图件复现脚本同步 `report/figures/`，不要让报告依赖 `code/outputs/figures/`。

## 演示前端（demo/）

需要 Node.js 20 或更新版本，包管理统一用 npm。

```bash
cd demo
npm install
npm run dev           # 5273，热更新
npm run build         # 多文件 + sourcemap → demo/dist/
npm run build:single  # 单文件 → demo/dist-single/index.html
npm run preview       # 通过 HTTP 预览 demo/dist
npm test
npx tsc --noEmit
```

1. 修改 `demo/src/` 后必须通过 `tsc --noEmit` 与 `npm test`（29 项）。
2. 两种构建都要通过；单文件版必须能在 `file://` 下直接打开，常规构建必须能经 `npm run preview` 打开。
3. 改数值、几何或色标后，先重跑 `demo/scripts/export_data.py`，再重建两种产物。
4. 演示只做展示性挤出，不得在文档或界面中把它说成三维计算。

## 数值约定

- 数组按 `[j, i]`；`u_face` 为 `(48, 193)`，`v_face` 为 `(49, 192)`，`fluid` 为 `(48, 192)`。
- 256 个固体单元不建立未知量，不用其显示填充值统计温度或热流。
- 扩散采用中心差分，对流采用逐面一阶迎风；内部面通量守恒。
- 入口定温包含对流和扩散；障碍壁采用半网格导热距离；上下壁绝热；出口零扩散但保留对流通量。
- 四壁向流体传热取正，按单位深度使用 `W/m`。
- 能量审计包含 `Q_in_diffusion`；相对残差分母为四个独立能量通量绝对值之和。
- 真实算例检查：8960 个未知量、流体温度位于 `[300, 310] K`（仅允许机器精度误差）、矩阵残差、四壁热量求和和全域能量残差。

## 提交与结果解释

- 提交前运行相关检查，功能、格式化、图件和文档保持清晰的原子改动。
- 不添加课程任务书/模板等外部参考文件；不提交 `code/outputs/`、`report/main.pdf`、`report/members.tex`、`githooks/local-forbidden.txt`、`.venv/`、缓存、临时文件或 LaTeX 辅助文件。
- 演示的 `node_modules/`、`public/data/`、`dist/`、`dist-single/`、`.generated/` 一律不提交。
- 离散能量守恒不证明网格无关或高阶精度。当前只有一套网格，不得宣称网格无关解。
- 讨论精度时明确一阶迎风数值耗散、近壁半网格温差近似及固定二维流场的限制。
