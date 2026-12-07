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
- Chart 1 x axis is the **share of league total squad value in that season (%)** (2026-11-27, PR #1). The absolute M€ toggle was removed on 2026-12-01 (group): one measure, no option to explain.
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
  - Colour (group, 2026-12-01): **one colour per club**, the same in the chips, the trails and the radar (updated 2026-12-07, see below), with a semi-transparent fill so overlapping profiles stay readable. Above/below-expected colouring and counts were removed from the radar: over/under-performance is read in Chart 1 against the trend line. Hover highlights one club and fades the others.
  - Exam risk to prepare: the lecturer says radars do not scale with the number of items (lecture08: "if you have more than three data points, this is the garbage you get"). Defence: with a few pinned clubs it is the overlay case he accepts; with a region the reading is the blue-vs-red tendency, with hover to follow one club.
  - Limitations to state: area and shape depend on axis order (lecture08); end-of-season values (above); associations, not causes.
  - Caveat for the two xG axes: they are measured during the season and built from goals, so they describe *how* points were made (finishing, goalkeeping/defending vs chances), not structural reasons. Continuity, concentration and injuries are the structural axes.
  - Earlier versions (for the report's dead ends): radar of the selected club vs its 3 value peers; factors from Pau's `chart2_factors.csv` (2018/19+, kept in the repo with its script); Groups, Club × season heatmap, Scatter and Parallel-coordinates views (commit `384848c`).
- **Points vs expected over time** (group, 2026-12-07; the lecturer suggested "residuals of the squad over time"). Line chart: x = season, y = points minus that season's trend-line prediction (share of league value), line at 0 = as expected; one line per selected or hovered club, same colour as in the radar; dashed segment over seasons outside LaLiga, as in connected mode. Branch `feat/residual-timeline`.
  - Why: shows patterns the scatterplot hides, e.g. a club that stays above the line (Villarreal, mean +8.5 over 11 seasons) or one that changes (Sevilla above until 2021/22, below after). Time-oriented view of the same task (lecture09).
  - Caveat to state: points have a ceiling (~100) and squad value does not, so a linear fit places the richest clubs below 0 (Real Madrid mean −5.3, below in 8 of 11 seasons). Partly an artefact of the linear model, not only under-performance.
  - **Both views always visible** (group, 2026-12-07): radar above, this chart below, for the same selection and colours. An intermediate version showed the radar only without Connected mode and this chart only with it; the group kept both because with Connected mode the radar also compares a club's profile over a few seasons (one polygon per club-season, same colour). Caveat: with many clubs and seasons the radar gets crowded; hover isolates one polygon.
  - Also checked: R² of the per-season fit ranges 0.62 (2024/25) to 0.84 (2020/21) with no trend; the relation is strong every season.

- **Season selector without data bars** (group, 2026-12-07): the bars of mean squad value in M€ were removed. They did not match the share-of-league x axis, were hard to read, and a selector does not need to encode data. It is now one labelled cell per season (click = one season; Connected mode: drag = range).
- **Layout and type** (group, 2026-12-07): controls stay in the scatterplot panel; the right panel stretches to the same height; the radar and the over-time chart are drawn at their real pixel size (no viewBox scaling). Tried and reverted the same day: a 12/13/17 px type scale (text too big, especially on Mac) and a plot height that followed the window height (the plot changed size with browser zoom). The scatterplot is sized from its width again, original font sizes are back, and the page scrolls if it does not fit.
- **Club colours: distinct first, kit second** (group, 2026-12-07). The kit colours (`getClubStyle`) made many selections ambiguous: Atlético, Barcelona, Sevilla, Athletic, Girona and Granada are all red. Chips, trails, radar polygons and the points-vs-expected lines now use a ColorBrewer categorical palette (lecture02): Set1 without yellow and grey, plus teal and gold from Dark2 (9 colours). Each selected club, in selection order, gets the free colour closest to its kit colour (Real Madrid gold, Real Sociedad blue, Betis teal, Valencia orange); if that colour is taken, the next closest free one (Barcelona red, Atlético brown, Sevilla orange...). Two selected clubs never share a colour unless more than 9 are selected. A hovered club gets the colour it would get if selected, and a lasso preview uses the colours of the selection it will create. Crests keep the real club colours (they are identity, not an encoding). Caveat: a club's colour can change between selections; the chips are the legend.
- **Hover detail: points vs expected instead of points per M€** (group, 2026-12-07). "Eff: x pts/M€" used absolute M€ while the x axis is the share of league value, and it rewards cheap squads by construction. The hover now shows "vs expected: ±x pts" (points minus the prediction of that season's trend line, all 20 clubs), the same number as the points-vs-expected chart. The share of league is explained in the header ("5% = average of the 20 clubs"), in a tooltip on the x-axis label and on the "% of league" value.
- **Point marks: club crests for every club-season** (group, 2026-12-07), in single-season and Connected mode. Two alternatives were built on branch `feat/focus-context-marks` and not kept: (1) grey dots for every club-season, crests only for selected/hovered clubs; (2) in Connected mode with several seasons, a hexagonal 2D histogram of all club-seasons (lecture03: binning against overcrowding) with crests only for selected/hovered clubs. Clustering (k-means) was considered and dropped: no task asks for groups. Caveat for the report: crests (20 px) make exact positions harder to read and overlap below ~3% of league value (116 of 220 club-seasons, 2015/16-2025/26), especially in Connected mode over many seasons.
- **Trend line and mean lines always use every club of the visible season(s)** (group, 2026-12-07). Before, "Show only selected" also restricted the fit to the selected clubs (e.g. Real Madrid, Barcelona and Atlético 2021/22-2023/24: slope 1.46, intercept 60, instead of the league's ~3.2 and ~36), which is not a benchmark. "Show only selected" now only hides crests.
  - In connected mode the line is one fit pooled over the visible seasons. Checked: per-season slopes 2.36-3.37 and intercepts 34.7-40.4 (2015/16-2025/26); pooled 2021/22-2023/24 slope 3.20, intercept 35.9; only 1 of 60 club-seasons is above one line and below the other. Pooling is sound because the x axis is the share of league value (no inflation) and every season has 38 matchdays. The over-time chart uses each season's own line; state this in the report.
## Open
| Topic | Options / notes | Owner | Deadline |
|---|---|---|---|
| Target user | Not discussed. Needed to justify every design choice | | |
| Chart 1: trend line on by default | Only justified if the trend matters for the task (lecture03). The Chart 2 task now refers to the trend line, which argues for keeping it on | | |
| Chart 1: maximum number of selected clubs | No limit now; radar and over-time chart get crowded with many clubs | | |
| Chart 1: extra features | Lasso, minimap, crests, counters: keep only what serves the task | | |
| Chart 1: bubble view | Bubble view (season × points, area = value) is in the screenshots in `docs/` but not in `main`. Keep or drop? | | |
| League scope | Data covers LaLiga only; README and topic say "leagues". Keep one league or add more? | | |
| Squad value timing | Answered by the data: end of season (see Decided). Still ask Alvaro which date Transfermarkt uses on past-season squad pages, for the report | Alvaro | |
| Data reproducibility | Raw files and the script producing `chart1_dataset.csv` are not in the repo. Up to 15 players per squad have no market value | Alvaro | |
| Roles per person | Needed for the report's responsibility section | | |

## To fix later (from the final review, 2026-12-07)
Report (must):
- AI declaration as an appendix (after the bibliography, outside the 6 pages).
- Cover image is AI-generated and shows invented charts: add a note saying so, or replace it with a real screenshot of the app.
- Report text must describe the final app: points-vs-expected chart, season selector, share-of-league axis, trend line on all clubs, club colours; cite our own repo/app.
- Limitations section (~half a page): end-of-season squad value (partly a result of the season), the linear fit has a ceiling (top clubs cannot beat it by much), association is not cause, data licences and noise (unvalued players, injuries source, xG fill for two club-seasons).
- Task table: why / what / how (Munzner) next to the Andrienko task type, or say why only one framework.

Exam defence (prepare answers, change the app only if the group agrees):
- Radar: shape and area depend on axis order; defence axes are "how", not "why"; the lasso has no limit, so many polygons can overlap.
- Crests overlap in dense regions (mid-table clubs of similar value).
- Club colours: distinct ColorBrewer colours, related to the kit only when free (see Decided).
- Pattern or artefact: is "above the line" a real effect or the ceiling of the linear fit / end-of-season valuation?
- Feature count: lasso, minimap, connected mode, two right-panel charts. Be ready to justify each one by the task, or drop it.
- xG axes: goals − xG and xGA − goals conceded describe how a club got its points, not why; never phrase them as causes.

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
- 2026-12-01: x axis fixed to share of league (M€ toggle and Mean X removed); controls normalised (Connected mode = switch, Mean points and Trend line = checkboxes); radar coloured by club with transparent fills, no above/below information.
- 2026-12-07: Points-vs-expected-over-time chart added under the radar (branch `feat/residual-timeline`).
- 2026-12-07: Right panel switches with Connected mode: radar (one season) or points vs expected over time (several seasons).
- 2026-12-07: Season selector without bars; charts drawn at real size; type scale 12/13/17 px; panels aligned.
- 2026-12-07: Radar and points-vs-expected chart both always visible (the mode-dependent switch was reverted).
- 2026-12-07: Reverted the window-height plot sizing and the larger type scale; page scrolls when needed.
- 2026-12-07: Trend line and mean lines fitted to all clubs of the visible seasons, independent of Show only selected.
- 2026-12-07: Club colours from a ColorBrewer palette, distinct per selection and close to the kit when possible; hover shows points vs expected instead of pts/M€; share of league explained in the header and tooltips. To-fix list from the final review added.
- 2026-12-07: Kept crests for all club-seasons; grey-dot and hexbin alternatives (branch `feat/focus-context-marks`) not adopted.
