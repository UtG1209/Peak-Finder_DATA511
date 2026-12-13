#!/bin/sh
cd "$(dirname "$0")" && latexmk -g -pdf -interaction=nonstopmode -halt-on-error main.tex
