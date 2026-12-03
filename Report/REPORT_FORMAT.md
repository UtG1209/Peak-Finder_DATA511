# Peak Finder report format

Source: `Report/latex/main.tex`. Build: `cd Report/latex && ./build.sh` -> `main.pdf`. Figures in `Report/latex/figures/`.

## The reference
The look to copy is `main.pdf` in the repo root (an 8 page paper from another project); `latex/main.tex` uses its preamble, title block and figure macro. Copy the layout, never its content.

## Page and typography
- A4, two columns, 10 pt `article`. Margins top 17, bottom 18, left and right 15 mm; column gap 6.5 mm.
- XCharter and TeX Gyre Cursor 0.9, both loaded by file name; XeLaTeX; `babel` english; `microtype`.
- No paragraph indent, `\parskip` 3.6 pt, line spread 1.02, `\sloppy`.
- Headings: section large bold small caps; subsection bold; subsubsection bold italic; tight `titlespacing`.
- **No page border, no running header, no contents page, no list of figures.** Only a centred page number.
- Title block spans both columns and is centred: 17 pt bold title, italic subtitle, authors, "DATA 511, University of Washington", abstract starting with bold "Abstract.", horizontal rule.

## Section order
1. Introduction (question in bold, roadmap)
2. Data Profile (bold run-in heads: provenance and size; variables and data types; cleaning; quality; what the data lacks)
3. Question Exploration: 3.1 Question and Hypothesis; 3.2 Process (workflow flowchart, advice check, first attempts, iterations, candidate designs table, models, cross-testing); 3.3 Final Visualization; 3.4 How the Visualization Answers the Question
4. Discussion/Conclusion: Reflection, Limitations, Tools: Description and Critique (with the AI-use statement)
5. References

## Figures and tables
- `\bfig{width}{file}`: thin grey (#666666) border, centred; `\bbox` for several images in one row.
- Wide figures `figure*[t]` at text width; small charts one column; the workflow flowchart is a `figure*[p]` page.
- Charts come from `python Report/figures.py`: light background, bold title top left, grey subtitle, source line bottom left. Screenshots from `node Report/capture.mjs`.
- Tables: `booktabs`, `tabularx`, `\footnotesize`, row height 1.18, chosen row `rowhi` and bold.
- Every figure has a caption (what is plotted, encodings, takeaway) and is referred to in the text.

## Writing
- Finished prose in the paper: **no highlighted TODO boxes and no empty sections.** Missing material is listed in `Report/REPORT_TODO.md` and added when it exists.
- First person plural, plain; `--` for ranges; `$-8.9$` for negatives.
- Aim for a long, full paper (about 25 pages or more) by adding real material, not padding.
- Every number traces to the app data or a repo file. Never invent user tests, quotes or results.
- AI-use statement stays accurate. No AI co-author lines in commits.
