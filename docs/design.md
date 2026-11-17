# Design specification (working draft)

Status: only items marked **(decided)** come from the group. Everything else is a proposal to discuss. Sketches on the board use made-up data.

## Data abstraction (target, to be confirmed with the real dataset)
| Attribute | Type | Role |
|---|---|---|
| club | categorical (nominal) | item |
| season | ordinal / temporal | filter, time |
| league | categorical | colour (proposed) |
| squad value (M€) | quantitative | x position **(decided)** |
| league points | quantitative | y position **(decided)** |
| extra variables | quantitative, TBD | Chart 2 axes |

## Chart 1 — scatterplot **(decided)**
- Mark: point per club-season. Position: x squad value, y points.
- Interaction: season filter **(decided)**; "connected" mode joining seasons **(decided)**.
- Open: connected scatter vs bubble chart; 3rd variable (see `decisions.md`).
- Design considerations from the course: overplotting (alpha blending, outlines), area not diameter if size encodes a value, label only selected clubs, highlight on hover/selection.
- Connected scatterplot: the path encodes evolution over time; curves need not be straight. Lecture03: connect points in time order; works if the trajectory is not too random, if it looks like a random walk do not use it. Test with real data. Lecture09: Gapminder-style selection of items with trails is the interactive version and a good template for the "connected" mode.
- Scatterplot checklist from lecture03: zoom level, aspect ratio, tick marks, grid lines only if value reading is a task, trend line grey/dotted and only if trend matters, overplotting (transparency, tiny jitter) vs overcrowding (binning).

## Chart 2 — radar charts with layers **(decided at idea level)**
- One axis per extra variable; layers = entities compared (e.g. selected club vs league median).
- Constraints from reading03: common scales across axes, meaningful axis ordering, transparent fills, small multiples when comparing several items. Alternatives to evaluate: parallel coordinates, dot plot, bar chart.
- Open: variables, normalisation, which clubs.

## Linking between charts (proposal)
- Selecting a club (or brushing a region) in Chart 1 updates the layers in Chart 2 (linking and brushing, lecture08).

## Evaluation (to plan)
- Critique our own design with the course template (viscrit07): expressiveness, effectiveness, appropriateness.
- Check lie factor for any area encoding (outside 0.95–1.05 counts as substantial distortion).
- Report requires an example use case where the visualization supports a task: pick it early, it constrains the design.
