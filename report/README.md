# 技术报告编译说明

主文件为 `main.tex`，版式按 `../references/报告模板.docx` 设置：Letter 页面、指定页边距、宋体与 Times New Roman、1.5 倍行距、一级标题格式、独立封面和目录，以及正文页脚居中页码。

## 数值与图件

正文引用的全部结果宏来自报告目录内的 `report_values.tex`，该文件由数值程序生成后归档，克隆仓库即可编译。修改计算后运行 `report/figures/code/reproduce_figures.py` 刷新该文件；正文只调整显示有效位，不手工改写结果数值。

报告实际使用的七幅图统一保存在 `report/figures/`，`main.tex` 只引用这里的本地图件：

- `geometry.pdf`：计算几何与热边界；
- `flow_mask.pdf`：流固掩码；
- `velocity_magnitude.pdf`：给定速度大小；
- `temperature_field.pdf`：全域温度场与近尾迹放大；
- `temperature_profiles.pdf`：三个下游截面温度剖面；
- `wall_heat_flux.pdf`：四壁局部热流；
- `peclet_distribution.pdf`：单元面佩克莱数分布。

最终交付图采用矢量 PDF，自然宽度约 164 mm；如同步保留 PNG 预览，应与正文 PDF 使用同一数据和版本。不要为了填充页面强制放大图件，也不要在该目录混入报告未使用的外部图片。

所有论文用图的绘图源码、样式配置和复现脚本必须一并保留在 `report/figures/code/`。复现时先由数值程序生成原始结果，再运行该目录中的复现脚本重建上述七幅图；脚本应使用项目内相对路径，不依赖个人临时目录或手工修图。`code/outputs/figures/` 只作为计算输出位置，不再是最终报告的图件引用路径。

## 编译依赖

报告使用 XeLaTeX，并需要 TeX Live 中常见的 `ctex`、`geometry`、`amsmath`、`booktabs`、`graphicx`、`float`、`needspace`、`siunitx`、`tocloft`、`fancyhdr`、`caption`、`hyperref` 宏包。

字体要求：

- 封面与目录大标题：方正小标宋简体；
- 一级、二级节标题：方正黑体；
- 中文正文：仿宋_GB2312；
- 西文字母与阿拉伯数字：Times New Roman。

三款中文字体通过 Windows 环境变量 `LOCALAPPDATA` 定位，不在源码中写入用户名或绝对目录。若目标机器没有安装这些字体，文档会自动回退到 TeX Live 自带的 Fandol 仿宋/宋体/黑体；若没有 Times New Roman，则回退到 TeX Gyre Termes。这样仍可编译，但外观会与指定字体不同。PDF 中的字体应全部嵌入。

## 编译命令

在项目根目录执行：

```bash
cd report && latexmk -xelatex -interaction=nonstopmode -halt-on-error main.tex
```

也可以先进入 `report/` 后执行同一命令。`latexmk` 会自动进行多次编译，以生成目录、交叉引用和参考文献引用。最终 PDF 为 `report/main.pdf`，该 PDF 是本地产物，不进入 Git；克隆后使用已归档的 `report_values.tex` 和本地图件即可从源码重建。

在数值结果或本地矢量图尚未生成时，完整编译会因缺少输入文件而停止；报告源文件不包含用于替代真实结果的虚构数值。编译后还需检查未解析引用、Overfull/Underfull、纯浮动页、页底孤立标题和图表分页，不用缩小正文或图题字体解决版面问题。

## VS Code 编译

本报告使用 `fontspec` 和 Windows 中文字体，必须使用 **XeLaTeX**，不能用 pdfLaTeX。`main.tex` 首行已加入 `% !LW recipe = latexmk (xelatex)`，仓库根目录 `.vscode/settings.json` 也固定了该 recipe。

若编译时报 `I can't write on file 'main.pdf'`，说明 PDF 正被 WPS、Acrobat 等外部阅读器占用。关闭该 PDF，或使用 VS Code 内置 PDF 标签页查看，再重新运行 `LaTeX Workshop: Build LaTeX project`。

编译成功后 LaTeX Workshop 会自动执行 `latexmk -c`，删除 `.aux`、`.log`、`.toc`、`.xdv` 等辅助文件，同时保留 `main.pdf`、`.tex`、`.bib` 和图件。构建失败时保留日志，便于定位错误。
