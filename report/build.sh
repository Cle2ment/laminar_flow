#!/usr/bin/env bash
# 编译报告并清理辅助文件。
# latexindent 的备份与日志写入 .latexindent-cruft，编译结束后整目录删除，
# 因此 report/ 下不会残留 *.bak* 或 indent.log。
set -euo pipefail
cd "$(dirname "$0")"

cruft=.latexindent-cruft
latexindent -s -c "$cruft" -l=../latexindent.yaml main.tex
latexmk -xelatex -interaction=nonstopmode -halt-on-error main.tex
latexmk -c main.tex
rm -rf "$cruft"
