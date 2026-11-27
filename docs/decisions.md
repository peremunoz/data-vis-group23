# Decisions log

Keep **decided** and **open** strictly separate. Add a date and who decided when an item moves. Source of truth for the project.

## Decided (by the group)
- Topic: relationship between squad market value (M€) and points obtained in the national league.
- Chart 1: scatterplot, x = squad value, y = league points.
  - Filter by season.
  - Optional "connected" mode that joins seasons of the same club in one connected scatterplot.
- Chart 2: radar charts (layers) showing extra variables. **Under review**, see Open.
- Public open dataset (not data from a company).
- Group of 4.
- Repo is private; university material may be stored in it (no sharing with third parties).
- Data in use (Alvaro, 2026-11-17): `data/processed/chart1_dataset.csv`. LaLiga only, 2005/06–2025/26, 20 clubs × 21 seasons = 420 club-seasons, 41 clubs. Squad values from Transfermarkt, points from salimt/football-datasets (2025/26 from Transfermarkt).
- Tech stack in use (Pere, 2026-11-17): React + D3 + Vite in `src/`.
- Chart 1 x axis defaults to **share of league total squad value in that season (%)**; absolute M€ stays as a toggle (2026-11-27, PR #1).
  - Why: league total value grows ~3x from 2005/06 (1,865 M€) to 2024/25 (5,743 M€). In M€, early seasons are squeezed to the left and connected trajectories mostly show market inflation, not changes in clubs. Points are also a fixed "pie" per season (~1,030–1,060 in total), so resources relative to rivals vs points is a like-for-like comparison. Pooled Pearson r: 0.76 (M€) vs 0.85 (share).
  - Limitation: share also moves with concentration (top-2 clubs hold 33% of league value in 2005/06, 42% in 2024/25) and with which clubs are promoted/relegated.
  - Rejected: percentile (turns a quantitative variable into ordinal, loses distances); ratio to season median (robust to top clubs, but the median jumps with promotions, e.g. 187 → 142 M€ from 2023/24 to 2024/25).
- Connected mode draws a **dashed connector** across seasons when a club was not in LaLiga, explained in the legend (2026-11-27). Affects 24 of 41 clubs (e.g. Real Zaragoza, absent in 2008/09).
  - Why: those seasons are not missing values; the club was relegated, so no league value or points exist. A solid line would show an evolution that is not in the data (expressiveness). The dashed connector keeps the club's trajectory readable and marks explicitly that nothing was observed in between, without imputing any value (lecture06: if you bridge a gap, encode explicitly that it is not measured data).
  - Rejected: cutting the line (lecture06's "most expressive" option, but the club's return was hard to follow); imputation (interpolation, last observation carried forward) invents values for a competition the club did not play; Segunda data is a different competition (22 teams, 42 matches), not comparable.
  - Caveat: dashes are also used by the trend line (grey) and the mean lines (amber). Gap connectors differ by club colour, thinner stroke and their own dash pattern.
  - Note: clubs leave the dataset by relegation, so absences are not random. Any per-club average over seasons only covers its Primera seasons (lecture06: deletion is only safe when data is missing at random).
- Connected mode draws a **trail only for pinned or hovered clubs**; all other club-seasons stay as dots (2026-11-27).
  - Why: drawing every club's trail at once (up to 41 lines over 21 seasons) produced crossing lines where no single club could be followed. Lecture09 (Gapminder): all items are shown, only the selected ones leave a trail, the rest is backdrop. Hover gives a quick preview, pinning keeps the trail for comparison.
  - Rejected: all trails faded with the selected ones on top (still cluttered, and the faded lines suggest a pattern that is mostly noise).

## Open
| Topic | Options / notes | Owner | Deadline |
|---|---|---|---|
| Target user | Not discussed. Needed to justify every design choice | | |
| Task wording | Proposal: "Which factors distinguish clubs that get more points than their squad value predicts from those that get fewer?" Target = residual (actual − expected points within season). Goal: explore, no causal claims | | |
| Chart 1: trend line on by default | Only justified if the task is over/under-performance (lecture03) | | |
| Chart 1: point marks and colour | 41 club colours are not distinguishable. A teammate is replacing dots with club crests. Open: crests for all points or only for pinned/hovered clubs (crests are hard to read at dot size and overlap more); colour of trails; maximum number of pinned clubs | | |
| Chart 1: extra features | Lasso, minimap, crests, counters: keep only what serves the task | | |
| Chart 1: bubble view | Bubble view (season × points, area = value) is in the screenshots in `docs/` but not in `main`. Keep or drop? | | |
| Chart 2 technique | Radar under review: lecturer strongly against radar (lecture08). PCP would be very close to the example project. Sketch on branch `feat/chart2-sketch` with a toggle to compare: **Groups** (club-seasons split into thirds by points vs expected; per factor, dot plot per group + median), **Club × season** heatmap (points vs expected, ColorBrewer RdBu, all 21 seasons), **Scatter** (residual vs each factor), **Radar** (up to 4 pinned clubs vs league median, the radar use lecture08 accepts), **Parallel coords** (residual axis first, brushing on every axis; structure close to the example project). Groups and Parallel coords support brushing on factor ranges, linked to Chart 1. Pooled data: factors add little beyond squad value; strongest link is players used (r = −0.38), which may be a result of bad seasons | | |
| Chart 2 variables | Must pass 3 checks: (1) known at season start, not driven by that season's results; (2) not a component of points (no goals, goal difference); (3) low correlation with squad value. Candidates: average age, squad size, players used, continuity vs previous season, European matches. Candidate source: dcaribou/transfermarkt-datasets (same `club_id`, coverage not checked) | | |
| Chart 2 normalisation | Depends on the technique. Options: within season (percentile, share) vs global min-max | | |
| Chart 2: which clubs are shown | One club vs league median; or over/under-performers relative to Chart 1 | | |
| League scope | Data covers LaLiga only; README and topic say "leagues". Keep one league or add more? | | |
| Squad value timing | At what date in the season is the Transfermarkt value taken? If end of season, it is partly an outcome of points | Alvaro | |
| Data reproducibility | Raw files and the script producing `chart1_dataset.csv` are not in the repo. Up to 15 players per squad have no market value | Alvaro | |
| Roles per person | Needed for the report's responsibility section | | |

## Log
- 2026-11-17: Repo created from the board "Brainstorming DataVis" and the course brief.
- 2026-11-17: Dataset (Alvaro) and React + D3 app (Pere) added.
- 2026-11-27: Share-of-league x axis merged (PR #1). Connected mode bridges seasons outside the league with a dashed connector.
- 2026-11-27: Trails only for pinned or hovered clubs (merged into main).
