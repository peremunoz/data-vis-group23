# Course project brief

Source: course page "Course Project" (Brightspace), pasted by the group on 2026-11-17. Authoritative; update if the lecturer changes anything.

## What we must build
A semester-long project: an **interactive data visualization** for a dataset of our own choosing. Purposes listed by the course: connect lecture concepts to practice, get feedback from peers and lecturer, practise critical evaluation of our own work, build a portfolio piece, and prepare for a possible MSc thesis in visualization.

## Deliverables
| Item | Requirement |
|---|---|
| Report | PDF only, max. 6 pages main text, hand-in via Brightspace, deadline **11 Dec 2026 (end of day)** |
| Video | max. 5 minutes, English voice-over; MP4 upload or YouTube/Rumble/Bitchute (or both); if too large for Brightspace, compress with Handbrake |
| Appendix | Bibliography + AI declaration (declare "non-use" explicitly if no AI used). AU guidance: https://studerende.au.dk/en/gai |

## Tools and libraries
No restriction. Must allow **interactivity**; static charts (e.g. Excel) will not pass. Choose something with low technical overhead that allows quick design iterations. Options named by the lecturer:
- Language agnostic: Vega-Lite / Vega (bindings: Altair for Python, Vega-Lite API for JavaScript)
- JavaScript/TypeScript: D3.js
- Python: Bokeh (recommended by lecturer), Jupyter Scatter
- No-code: Tableau Public, KNIME
- Past students also used plotly, R-shiny, PowerBI
- Prototyping only (limited interactivity): RAWGraphs, DataWrapper
Tip from lecturer: do a quick Hello-World (scatterplot or line chart) in each candidate before committing.

## Suggested report structure (not mandatory; form follows function)
| Section | Approx. length |
|---|---|
| Introduction and motivation | 0.5 page |
| Visualization problem: data + task abstraction | 1 page |
| Related work / existing solutions | 0.5 page |
| Interactive solution; design decisions justified with first principles from the lectures | 1.5 pages |
| Example use case showing at least 1 instance of the visualization supporting the task | 1 page |
| Limitations | 0.5 page |
| Group work: who was responsible for what, what was joint | 0.5 page |
| Bibliography + AI declaration | appendix |

Adapt the structure to what we need to convey to the censors; if we spent a lot of effort on something (e.g. performance), write about it even without a dedicated section.

## Reference material
- Previous projects: https://vis-au.github.io/student_projects/ (Course Projects)
- Example project: "Jimmy's Ice Cream Truck" (report PDF + LaTeX template ZIP on Brightspace). Template goes in `report/`.

## Not known / to check with the lecturer
- Grading rubric and weights
- Whether intermediate checkpoints or presentations exist
- Group size or contribution rules beyond the report's responsibility section
