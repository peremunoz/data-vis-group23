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

## Chart 2 — radar charts with layers **(decided at idea level)**
- One axis per extra variable; layers = entities compared (e.g. selected club vs league median).
- Open: variables, normalisation, which clubs.

## Linking between charts (proposal)

## Evaluation (to plan)
- Check lie factor for any area encoding (outside 0.95–1.05 counts as substantial distortion).
- Report requires an example use case where the visualization supports a task: pick it early, it constrains the design.
