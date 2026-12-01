# Data

Status: both charts in use. The app shows 2018/19–2025/26 only (first season with all five radar factors); the processed files cover more seasons.

## Sources in use
**Chart 1, `data/processed/chart1_dataset.csv`** (Alvaro). LaLiga 2005/06–2025/26, 420 club-seasons. Squad values from Transfermarkt squad pages, points from salimt/football-datasets (2025/26 from Transfermarkt). Raw files and script: to add (see Open in `decisions.md`).

**Chart 2, `data/processed/chart2_factors.csv`** (sketch). Built by `python notebooks/build_chart2_factors.py` from [dcaribou/transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0; tables games, players, appearances, club_games, player_valuations), downloaded 2026-11-27 (player_valuations 2026-12-01) to `data/raw/dcaribou/` (not committed; the script downloads it). Same `club_id` as Chart 1; all 280 rows match.
- Coverage: LaLiga from 2012/13 only. No Segunda data, so continuity is empty for promoted clubs.
- Known issue: lineups mostly missing for Atlético and Villarreal 2014/15, and below 90% for Valencia 2014/15 and Barça, Real Madrid, Valencia 2020/21. These rows have empty age, players used and continuity.
- Columns: `minute_weighted_age` (years at 1 Aug, weighted by league minutes), `players_used`, `continuity_pct` (% of league minutes by players who played league minutes for the club the season before), `european_matches` (CL, EL, UCOL incl. qualifiers), `value_top3_pct` (% of squad value held by the 3 most valuable players; squad = players with league minutes, value = last Transfermarkt valuation on or before 1 Aug; from table player_valuations), `valued_players`, `lineup_coverage_pct`.
- Injuries (`injured_pct`, % of squad player-matchdays injured, all competitions): [withqwerty/availability-data](https://github.com/withqwerty/availability-data) `cleaned/panel.csv`, pinned to commit `5c6286c`. Transfermarkt "periods of absence" pages; LaLiga 2015/16–2025/26; all 220 rows match our `club_id`. No formal licence ("provided for research and analysis purposes"); the author warns LaLiga injury reporting on Transfermarkt is noisier. Not committed (`data/raw/injuries/`), downloaded by the script.
- xG (`goals_minus_xg_pm`, `xga_minus_ga_pm`, per league match): [juanrules7/laliga-intelligence](https://github.com/juanrules7/laliga-intelligence) `laliga_xg.csv`, pinned to commit `f83cd82`. Match-level xG, LaLiga 2018/19–2025/26. No licence and the xG provider is not stated (values match Understat; Understat itself blocks automated downloads). Team names mapped to `club_id` in the script; goal totals match dcaribou for all 160 club-seasons. Not committed (`data/raw/xg/`).
- Pooled check (all seasons, share-of-league fit): correlation with share of league value: age −0.13, players used −0.18, continuity 0.41, value concentration 0.15, European matches 0.66 (largely redundant with squad value). Correlation with points above/below expected: players used −0.38, European matches 0.15, continuity 0.10, age 0.08, value concentration 0.08.

## Requirements (from our criteria)
- Public and open, with a licence we can cite.
- Mixed attribute types, enough clubs and seasons for an overview.
- Squad value (M€) and league points per club and season, several national leagues.
- Clean enough to use without weeks of preparation.
- A concrete user who would care about the question.

## Candidate sources
To fill in by the group (name, URL, licence, coverage, columns, how it was collected).

## Rules
- `data/raw/` keeps original downloads untouched; record URL and download date here.
- All cleaning is done by scripts in `src/` or `notebooks/` writing to `data/processed/`, so it is reproducible.
- Note any known issues: market values are estimates (not accounting figures) and are affected by market inflation over time, which matters for comparing seasons.
- Scraped data: check the site's terms before collecting.

## Schema (fill in once source is chosen)
| Column | Type | Unit | Notes |
|---|---|---|---|
