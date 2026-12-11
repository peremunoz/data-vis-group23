# Report (LaTeX)

The report on the course template (`aureport.cls`, from the Data Visualization Brightspace page).

- `main.tex` — the report. Version 1 is the text of the ReportLab PDF in `../v1-reportlab/`, moved
  unchanged, with numbered, clickable citations `[1]`-`[12]` as in v1 (style set in `aureport.cls`,
  the only change made to the template class).
- `references.bib` — the same 12 references and links.
- `figures/` — the three screenshots from the v1 PDF (Figure 2 is also the cover photo) and the AU seal.
- `fonts/` — AU Passata for the headings (loaded by file).

## Compile

Prism or Overleaf: upload this folder, set **Compiler: XeLaTeX**; biber runs automatically.
Locally: `latexmk` (needs a TeX distribution with XeLaTeX and biber).

Template documentation: `TEMPLATE_README.md`.
