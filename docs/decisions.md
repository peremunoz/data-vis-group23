# Decisions log

Keep **decided** and **open** strictly separate. Add a date and who decided when an item moves. Source of truth for the project.

## Decided (by the group)
- Topic: relationship between squad market value (M€) and points obtained in the national league.
- Chart 1: scatterplot, x = squad value, y = league points.
  - Filter by season.
  - Optional "connected" mode that joins seasons of the same club in one connected scatterplot.
- Chart 2: radar chart, see the 2026-12-01 entry below.
- Public open dataset (not data from a company).
- Group of 4.
- Data in use (Alvaro, 2026-11-17): `data/processed/chart1_dataset.csv`. LaLiga only, 2005/06–2025/26, 20 clubs × 21 seasons = 420 club-seasons, 41 clubs. Squad values from Transfermarkt, points from salimt/football-datasets (2025/26 from Transfermarkt).
- Tech stack in use (Pere, 2026-11-17): React + D3 + Vite in `src/`.
- **The app shows 2018/19–2025/26 only** (group, 2026-12-01): 8 seasons, 160 club-seasons, 28 clubs. The radar needs all five factors and xG starts in 2018/19 (injuries 2015/16, continuity 2013/14, concentration 2012/13). `chart1_dataset.csv` still holds 2005/06–2025/26; the filter is `FIRST_SEASON` in `src/src/utils/dataLoader.js`. Figures in the entries below dated before 2026-12-01 refer to the full 2005/06–2025/26 data.
  - Consequence for the share-of-league x axis: within 2018/19–2025/26 the league total moves only between 5.2 and 6.2 bn€, and pooled r is almost the same in share (0.86) and in M€ (0.85). The inflation argument is weak in this range; the share axis is still justified because points are a fixed pie per season (resources relative to rivals vs points). To discuss whether to keep share as default.
  - In this range 11 of 28 clubs have a gap (dashed connector), e.g. Real Valladolid, Rayo Vallecano, Espanyol.
- Chart 1 x axis defaults to **share of league total squad value in that season (%)**; absolute M€ stays as a toggle (2026-11-27, PR #1).
  - Why: league total value grows ~3x from 2005/06 (1,865 M€) to 2024/25 (5,743 M€). In M€, early seasons are squeezed to the left and connected trajectories mostly show market inflation, not changes in clubs. Points are also a fixed "pie" per season (~1,030–1,060 in total), so resources relative to rivals vs points is a like-for-like comparison. Pooled Pearson r: 0.76 (M€) vs 0.85 (share).
  - Limitation: share also moves with concentration (top-2 clubs hold 33% of league value in 2005/06, 42% in 2024/25) and with which clubs are promoted/relegated.
  - Rejected: percentile (turns a quantitative variable into ordinal, loses distances); ratio to season median (robust to top clubs, but the median jumps with promotions, e.g. 187 → 142 M€ from 2023/24 to 2024/25).
- Connected mode draws a **dashed connector** across seasons when a club was not in LaLiga, explained in the legend (2026-11-27). Affects 24 of 41 clubs (e.g. Real Zaragoza, absent in 2008/09).
  - Caveat: dashes are also used by the trend line (grey) and the mean lines (amber). Gap connectors differ by club colour, thinner stroke and their own dash pattern.
- Connected mode draws a **trail only for pinned or hovered clubs**; all other club-seasons stay as dots (2026-11-27).
  - Rejected: all trails faded with the selected ones on top (still cluttered, and the faded lines suggest a pattern that is mostly noise).
- **Chart 2 task** (group, 2026-12-01): *"How does a club above or below the Chart 1 trend line differ from clubs with a similar squad value in the same season?"*
- **Chart 2 = radar: the selected club vs the 3 clubs with the closest share of league squad value in the same season** (group, 2026-12-01). Focus club = last pinned club in Chart 1, or the hovered one.
  - Region mode (group, 2026-12-01): a rectangle or lasso selection in Chart 1 drives the radar and **every selected club-season is drawn, no limit** (medians were rejected by the group). Up to 4: one shade each; more than 4: one blue and one red, thin lines, no fill, and hovering a polygon, a legend row or the club in Chart 1 highlights one club. Selecting a vertical strip (similar value) compares like with like.
  - Why peers of similar value: squad value is held roughly constant, so differences in the factors are not just differences in money. This also removes the redundancy found in pooled data (European matches vs squad value: r = 0.66).
  - Example (real data): Las Palmas 2024/25 (2.0% of league value, −13.2 pts vs expected) vs Osasuna (2.0%, +7.0), Celta (2.3%, +9.3), Alavés (1.6%, −2.2). Las Palmas: continuity 51% vs 82% (Osasuna), top-3 concentration 38% vs 26–33%, goals − xG about 0, and it conceded fewer goals than its xGA (+0.34 per match), so its points gap is not explained by finishing or goalkeeping.
  - Caveat to state for the two xG axes: they are measured during the season and built from goals, so they describe *how* points were made (finishing, goalkeeping/defending vs chances), not structural reasons. Continuity, concentration and injuries are the structural axes. Injury and xG sources have no formal licence; injury reporting for LaLiga is noisier.
  - Replaced: minute-weighted age, European matches, players used (still computed in `chart2_factors.csv`).

## Open
| Topic | Options / notes | Owner | Deadline |
|---|---|---|---|
| Target user | Not discussed. Needed to justify every design choice | | |
| Chart 1: point marks and colour | 41 club colours are not distinguishable. A teammate is replacing dots with club crests. Open: crests for all points or only for pinned/hovered clubs (crests are hard to read at dot size and overlap more); colour of trails; maximum number of pinned clubs | | |
| Chart 1: extra features | Lasso, minimap, crests, counters: keep only what serves the task | | |
| League scope | Data covers LaLiga only; README and topic say "leagues". Keep one league or add more? | | |
| Squad value timing | At what date in the season is the Transfermarkt value taken? If end of season, it is partly an outcome of points | Alvaro | |
| Data reproducibility | Raw files and the script producing `chart1_dataset.csv` are not in the repo. Up to 15 players per squad have no market value | Alvaro | |

## Log
- 2026-11-17: Repo created from the board "Brainstorming DataVis" and the course brief.
- 2026-11-17: Dataset (Alvaro) and React + D3 app (Pere) added.
- 2026-11-27: Share-of-league x axis merged (PR #1). Connected mode bridges seasons outside the league with a dashed connector.
- 2026-11-27: Trails only for pinned or hovered clubs (merged into main).
- 2026-12-01: Group chose the Chart 2 task and the radar with value peers.
- 2026-12-01: Radar axes set to the five proposed by the group; right panel reduced to the radar only.
- 2026-12-01: App limited to 2018/19–2025/26 (radar coverage). Header metric pills removed; selection count shown next to Chart 1.
