#!/bin/sh
# Build the report with XeLaTeX (needs XCharter and TeX Gyre Cursor, both in TeX Live).
cd "$(dirname "$0")" && latexmk -g -xelatex -interaction=nonstopmode -halt-on-error main.tex
