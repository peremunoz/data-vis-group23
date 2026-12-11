# Design specification

## Data abstraction
| Attribute | Type | Role |
|---|---|---|
| club | categorical (nominal) | item |
| season | ordinal / temporal | filter, time |
| squad value (% of league total) | quantitative | x position |
| league points | quantitative | y position |
| five squad profile factors | quantitative | Chart 2 radar axes |
| points vs expected (residual) | quantitative | residual timeline y position |

## Chart 1 — Scatterplot & Connected mode
- **Mark:** club crest per club-season (with a selection-coloured ring when selected). Position encodes x = share of league squad value (%), y = league points.
- **Interaction:** single-season selection or multi-season range in Connected mode; zoom and pan with minimap; excentric hover labels for crowded regions; club selection via crest click, search, or lasso.
- **Design rationale:** linear position scales on both axes support accurate comparisons; a subtle dashed linear trend line acts as a league-wide benchmark; optional mean-points reference line aids quadrant scanning.
- **Connected scatterplot:** connects points in chronological order with a colour progression and directional arrow. Following the Gapminder-style focus+context pattern, only selected or hovered clubs draw trails while the remaining club-seasons stay as backdrop. Seasons outside LaLiga are bridged with a dashed segment so gaps are explicitly encoded without imputing values.

## Chart 2 — Linked Factor Radar
- **Axes:** five quantitative profile variables — squad continuity (%), top-3 value concentration (%), squad availability (100% − % matchdays missed through injury), goals − xG per match, and xGA − goals conceded per match.
- **Design rationale:** fixed linear scale per spoke (min at centre, max at edge across all seasons), straight grid lines, and semi-transparent fills so overlapping outlines remain legible. Designed for comparing a small number of clubs (2–3) selected from Chart 1.

## Points vs Expected Over Time
- **Design:** small-height time-oriented line chart below the radar showing each selected club's points minus the season's trend-line prediction across all seasons (2015/16–2025/26), with a horizontal zero line as the expected baseline and shading over the seasons currently visible in Chart 1.

## Linking and colour consistency
- Selecting clubs via click, search, or lasso updates all three views simultaneously.
- Each selected club receives a consistent qualitative colour from a ColorBrewer-derived palette (Set1 without yellow/grey, plus teal and gold from Dark2), matched as closely as possible to its kit colour while guaranteeing distinct colours across selected clubs.

## Evaluation considerations
- **Expressiveness & effectiveness:** quantitative variables use linear position encodings; relegated seasons are never interpolated; dashed segments distinguish non-observed intervals from continuous seasons.
- **Known trade-offs:** 20 px club crests can overlap in dense mid-table regions (mitigated by zoom/pan and excentric labels); radar area and shape depend on axis ordering and degrade when too many clubs are overlaid.
