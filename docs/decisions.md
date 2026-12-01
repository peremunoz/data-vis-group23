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
- Repo is private; university material may be stored in it (no sharing with third parties).
- Data in use (Alvaro, 2026-11-17): `data/processed/chart1_dataset.csv`. LaLiga only, 2005/06–2025/26, 20 clubs × 21 seasons = 420 club-seasons, 41 clubs. Squad values from Transfermarkt, points from salimt/football-datasets (2025/26 from Transfermarkt).
- Tech stack in use (Pere, 2026-11-17): React + D3 + Vite in `src/`.
- **The app shows 2015/16–2025/26** (group, 2026-12-01): 11 seasons, 220 club-seasons, 31 clubs; the first season of Alvaro's radar dataset with all five factors. `chart1_dataset.csv` still holds 2005/06–2025/26; the filter is `FIRST_SEASON` in `src/src/utils/dataLoader.js`. Figures in entries dated before 2026-12-01 refer to the full 2005/06–2025/26 data.
  - Consequence for the share-of-league x axis: in 2015/16–2025/26 the league total goes from 3.5 to 6.2 bn€, and pooled r is 0.85 in share vs 0.82 in M€. The inflation argument is weaker than over 21 seasons but still present; points as a fixed pie per season remains the main argument.
  - In this range 14 of 31 clubs have a gap (dashed connector).
- Chart 1 x axis defaults to **share of league total squad value in that season (%)**; absolute M€ stays as a toggle (2026-11-27, PR #1).
  - Why: league total value grows ~3x from 2005/06 (1,865 M€) to 2024/25 (5,743 M€). In M€, early seasons are squeezed to the left and connected trajectories mostly show market inflation, not changes in clubs. Points are also a fixed "pie" per season (~1,030–1,060 in total), so resources relative to rivals vs points is a like-for-like comparison. Pooled Pearson r: 0.76 (M€) vs 0.85 (share).
  - Limitation: share also moves with concentration (top-2 clubs hold 33% of league value in 2005/06, 42% in 2024/25) and with which clubs are promoted/relegated.
  - Rejected: percentile (turns a quantitative variable into ordinal, loses distances); ratio to season median (robust to top clubs, but the median jumps with promotions, e.g. 187 → 142 M€ from 2023/24 to 2024/25).
- **Squad value is an end-of-season value; we keep it and state it as a limitation** (group, option A, 2026-12-01).
  - Evidence (2015/16–2025/26, 220 club-seasons; dcaribou player valuations for the players with league minutes): Chart 1's squad value correlates 0.998 with the same players' value on 30 June (end of season) and 0.985 with their value on 1 August (season start). Exact Transfermarkt date for past-season squad pages not confirmed (ask Alvaro).
  - Effect: r between share of league value and points is 0.849 with Chart 1's value, 0.851 with end-of-season values and 0.812 with season-start values. End-of-season values are partly an outcome of the season (players who do well are revalued), which inflates the relation slightly; the relation remains strong either way.
  - Why keep it: the conclusion does not change, and switching would move every point, change the radar's residuals and need a season-start roster we do not have (the check above counts winter signings at their August value). The same caveat applies to the radar's value concentration (30 June snapshot).
  - Rejected: recomputing squad value at season start (more correct conceptually, not worth the cost 10 days before the deadline).
- Connected mode draws a **dashed connector** across seasons when a club was not in LaLiga, explained in the legend (2026-11-27). Affects 24 of 41 clubs (e.g. Real Zaragoza, absent in 2008/09).
  - Why: those seasons are not missing values; the club was relegated, so no league value or points exist. A solid line would show an evolution that is not in the data (expressiveness). The dashed connector keeps the club's trajectory readable and marks explicitly that nothing was observed in between, without imputing any value (lecture06: if you bridge a gap, encode explicitly that it is not measured data).
  - Rejected: cutting the line (lecture06's "most expressive" option, but the club's return was hard to follow); imputation (interpolation, last observation carried forward) invents values for a competition the club did not play; Segunda data is a different competition (22 teams, 42 matches), not comparable.
  - Caveat: dashes are also used by the trend line (grey) and the mean lines (amber). Gap connectors differ by club colour, thinner stroke and their own dash pattern.
  - Note: clubs leave the dataset by relegation, so absences are not random. Any per-club average over seasons only covers its Primera seasons (lecture06: deletion is only safe when data is missing at random).
- Connected mode draws a **trail only for pinned or hovered clubs**; all other club-seasons stay as dots (2026-11-27).
  - Why: drawing every club's trail at once (up to 41 lines over 21 seasons) produced crossing lines where no single club could be followed. Lecture09 (Gapminder): all items are shown, only the selected ones leave a trail, the rest is backdrop. Hover gives a quick preview, pinning keeps the trail for comparison.
  - Rejected: all trails faded with the selected ones on top (still cluttered, and the faded lines suggest a pattern that is mostly noise).
- **Chart 2 task** (group, 2026-12-01): *"How do clubs above the Chart 1 trend line differ from clubs below it?"* The user picks the clubs; a vertical strip of Chart 1 (similar value) compares like with like.
- **Chart 2 = radar of the clubs selected in Chart 1, nothing else** (group, 2026-12-01). The automatic "3 clubs of most similar value" was removed. The radar shows the selected clubs plus the hovered one, no limit (medians rejected); while a lasso is being drawn it previews the club-seasons inside.
  - **One selection** (group, 2026-12-01): clicking a crest, the club search and the lasso all edit the same list of selected clubs (the lasso replaces it with the clubs inside on release). The rectangle tool was removed: the lasso covers it (a vertical strip is easy to draw). The same selection drives the radar, the trails in connected mode and "Show only selected". Replaces the earlier pins + separate region, which confused users. Caveat: in connected mode the lasso selects clubs, so the radar shows all their visible seasons, not only the encircled ones.
  - Data: Alvaro's `radar_laliga_conjunto_2015-16_a_2025-26.csv` (sources in `docs/data.md`). 220 club-seasons, all with five factors: xG for Real Oviedo and Villarreal 2025/26 (left empty in Alvaro's file) comes from the juanrules7-based `chart2_factors.csv`, identical to Alvaro's values on the 158 club-seasons both cover (group, 2026-12-01; details in `docs/data.md`). Checked against Chart 1: same `club_id`, squad value and points in all 220 rows; continuity, injuries and xG agree with Pau's earlier factors (r ≥ 0.997).
  - Axes: squad continuity, value concentration (% of squad value in the 3 most valuable players), availability (100 − % of eligible player-matchdays missed through injury; shown this way so outward = fewer injuries, 2026-12-01), goals − xG per match, xGA − goals conceded per match. Each axis min (centre) to max (edge) over all seasons, straight grid lines, transparent fills (reading03).
  - Value concentration uses a squad valuation snapshot on 30 June, i.e. at the end of the season. Chart 1's squad value is very close to that snapshot (r = 0.997, median difference 5%), so both are end-of-season values: partly an outcome of the season (players who did well are revalued). Pau's earlier version used values on 1 August (season start); it differs (r = 0.48 with Alvaro's). To state as a limitation, or to switch.
  - Axis direction (2026-12-01): outward = higher on every axis. Injuries are shown as availability so that outward = fewer injuries; with goals − xG and xGA − goals conceded, outward is better on three axes. Continuity and value concentration have no better side (a style of squad, not a quality), so they are not forced into one; the footnote says so.
  - Colour: blue = above that season's trend line, red = below (ColorBrewer Blues/Reds; lecture02). Up to 4 polygons: one shade each; more: one blue and one red, thin lines, no fill. Hover on a polygon, a legend row or the club in Chart 1 highlights one club. Legend gives each club-season's value and points vs expected.
  - Exam risk to prepare: the lecturer says radars do not scale with the number of items (lecture08: "if you have more than three data points, this is the garbage you get"). Defence: with a few pinned clubs it is the overlay case he accepts; with a region the reading is the blue-vs-red tendency, with hover to follow one club.
  - Limitations to state: area and shape depend on axis order (lecture08); end-of-season values (above); associations, not causes.
  - Caveat for the two xG axes: they are measured during the season and built from goals, so they describe *how* points were made (finishing, goalkeeping/defending vs chances), not structural reasons. Continuity, concentration and injuries are the structural axes.
  - Earlier versions (for the report's dead ends): radar of the selected club vs its 3 value peers; factors from Pau's `chart2_factors.csv` (2018/19+, kept in the repo with its script); Groups, Club × season heatmap, Scatter and Parallel-coordinates views (commit `384848c`).

## Open
| Topic | Options / notes | Owner | Deadline |
|---|---|---|---|
| Target user | Not discussed. Needed to justify every design choice | | |
| Chart 1: trend line on by default | Only justified if the trend matters for the task (lecture03). The Chart 2 task now refers to the trend line, which argues for keeping it on | | |
| Chart 1: point marks and colour | 41 club colours are not distinguishable. A teammate is replacing dots with club crests. Open: crests for all points or only for pinned/hovered clubs (crests are hard to read at dot size and overlap more); colour of trails; maximum number of pinned clubs | | |
| Chart 1: extra features | Lasso, minimap, crests, counters: keep only what serves the task | | |
| Chart 1: bubble view | Bubble view (season × points, area = value) is in the screenshots in `docs/` but not in `main`. Keep or drop? | | |
| League scope | Data covers LaLiga only; README and topic say "leagues". Keep one league or add more? | | |
| Squad value timing | Answered by the data: end of season (see Decided). Still ask Alvaro which date Transfermarkt uses on past-season squad pages, for the report | Alvaro | |
| Data reproducibility | Raw files and the script producing `chart1_dataset.csv` are not in the repo. Up to 15 players per squad have no market value | Alvaro | |
| Roles per person | Needed for the report's responsibility section | | |

## Log
- 2026-11-17: Repo created from the board "Brainstorming DataVis" and the course brief.
- 2026-11-17: Dataset (Alvaro) and React + D3 app (Pere) added.
- 2026-11-27: Share-of-league x axis merged (PR #1). Connected mode bridges seasons outside the league with a dashed connector.
- 2026-11-27: Trails only for pinned or hovered clubs (merged into main).
- 2026-12-01: Group chose the Chart 2 task and the radar with value peers.
- 2026-12-01: Radar axes set to the five proposed by the group; right panel reduced to the radar only.
- 2026-12-01: App limited to 2018/19–2025/26 (radar coverage). Header metric pills removed; selection count shown next to Chart 1.
- 2026-12-01: Radar switched to Alvaro's combined dataset, shows only selected clubs (no value peers); app extended to 2015/16–2025/26.
- 2026-12-01: Squad value confirmed as end-of-season; kept (option A) and documented with the season-start check.
- 2026-12-01: One club selection (click, search, lasso); rectangle tool removed. Sober UI pass: no panel eyebrow labels, no decorative dots in toggle buttons, no card/minimap shadows.
- 2026-12-01: xG for Villarreal and Real Oviedo 2025/26 filled from the juanrules7 source (option A); to confirm with Alvaro.
