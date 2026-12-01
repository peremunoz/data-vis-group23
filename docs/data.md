# Data

Status: both charts in use. The app shows 2015/16–2025/26. Chart 2 reads Alvaro's combined radar dataset (section below); `chart2_factors.csv` and its script are the earlier version, used by the app only as the xG fallback described below.

## Sources in use
**Chart 1, `data/processed/chart1_dataset.csv`** (Alvaro). LaLiga 2005/06–2025/26, 420 club-seasons. Squad values from Transfermarkt squad pages, points from salimt/football-datasets (2025/26 from Transfermarkt). Raw files and script: to add (see Open in `decisions.md`).

**Chart 2, `data/processed/chart2_factors.csv`** (sketch). Built by `python notebooks/build_chart2_factors.py` from [dcaribou/transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0; tables games, players, appearances, club_games, player_valuations), downloaded 2026-11-27 (player_valuations 2026-12-01) to `data/raw/dcaribou/` (not committed; the script downloads it). Same `club_id` as Chart 1; all 280 rows match.
- Coverage: LaLiga from 2012/13 only. No Segunda data, so continuity is empty for promoted clubs.
- Known issue: lineups mostly missing for Atlético and Villarreal 2014/15, and below 90% for Valencia 2014/15 and Barça, Real Madrid, Valencia 2020/21. These rows have empty age, players used and continuity.
- Columns: `minute_weighted_age` (years at 1 Aug, weighted by league minutes), `players_used`, `continuity_pct` (% of league minutes by players who played league minutes for the club the season before), `european_matches` (CL, EL, UCOL incl. qualifiers), `value_top3_pct` (% of squad value held by the 3 most valuable players; squad = players with league minutes, value = last Transfermarkt valuation on or before 1 Aug; from table player_valuations), `valued_players`, `lineup_coverage_pct`.
- Injuries (`injured_pct`, % of squad player-matchdays injured, all competitions): [withqwerty/availability-data](https://github.com/withqwerty/availability-data) `cleaned/panel.csv`, pinned to commit `5c6286c`. Transfermarkt "periods of absence" pages; LaLiga 2015/16–2025/26; all 220 rows match our `club_id`. No formal licence ("provided for research and analysis purposes"); the author warns LaLiga injury reporting on Transfermarkt is noisier. Not committed (`data/raw/injuries/`), downloaded by the script.
- xG (`goals_minus_xg_pm`, `xga_minus_ga_pm`, per league match): [juanrules7/laliga-intelligence](https://github.com/juanrules7/laliga-intelligence) `laliga_xg.csv`, pinned to commit `f83cd82`. Match-level xG, LaLiga 2018/19–2025/26. No licence and the xG provider is not stated (values match Understat; Understat itself blocks automated downloads). Team names mapped to `club_id` in the script; goal totals match dcaribou for all 160 club-seasons. Not committed (`data/raw/xg/`).
- Pooled check (all seasons, share-of-league fit): correlation with share of league value: age −0.13, players used −0.18, continuity 0.41, value concentration 0.15, European matches 0.66 (largely redundant with squad value). Correlation with points above/below expected: players used −0.38, European matches 0.15, continuity 0.10, age 0.08, value concentration 0.08.

## Combined radar dataset

[`radar_laliga_conjunto_2015-16_a_2025-26.csv`](../data/processed/radar_laliga_conjunto_2015-16_a_2025-26.csv) has 220 LaLiga club-seasons from 2015/16 to 2025/26. It joins to the scatterplot on `club_id` and `season_start`.

- **Club, season, squad value and points.** The [Chart 1 CSV](../data/processed/chart1_dataset.csv) records the exact Transfermarkt squad page for each row in `squad_source_url` and its points source in `points_source_url`. Points come from [salimt's historical standings](https://github.com/salimt/football-datasets/blob/da9227e1f42baf74561324290dbf1ad2e3c00edd/datalake/transfermarkt/team_competitions_seasons/team_competitions_seasons.csv) through 2024/25 and [Transfermarkt's 2025/26 table](https://www.transfermarkt.com/laliga/tabelle/wettbewerb/ES1/saison_id/2025) for the final season.
- **Continuity (`continuity_pct`).** The inputs were the [11footy LaLiga database](https://github.com/fm-devlab/11footy-dataset/releases/download/11footy-2026-11-10/spain.la-liga.db.xz), [11footy player identifiers](https://github.com/fm-devlab/11footy-dataset/releases/download/11footy-2026-11-10/players.csv.zip), [salimt player profiles](https://github.com/salimt/football-datasets/blob/da9227e1f42baf74561324290dbf1ad2e3c00edd/datalake/transfermarkt/player_profiles/player_profiles.csv) and [salimt player appearances](https://media.githubusercontent.com/media/salimt/football-datasets/da9227e1f42baf74561324290dbf1ad2e3c00edd/datalake/transfermarkt/player_performances/player_performances.csv). The 26 promoted club-seasons filled in the final pass use current LaLiga minutes from [dcaribou's appearances](https://www.kaggle.com/api/v1/datasets/download/davidcariboo/player-scores/appearances.csv) and [match records](https://www.kaggle.com/api/v1/datasets/download/davidcariboo/player-scores/games.csv), joined to prior-season Segunda appearances in salimt by Transfermarkt player ID. See `continuity_source` for the source used in each row.
- **Concentration of squad value (`top3_value_share_pct`).** The inputs were [ewenme's historical squads](https://github.com/ewenme/squads/tree/c3b1a84df8ea74e14c7e757ad90eb4c4f4234808/data), [OpenFootballBase 1.37.0](https://github.com/florentfougeres/OpenFootballBase-Data/releases/tag/data-1.37.0) and [salimt's valuation history](https://github.com/salimt/football-datasets/blob/da9227e1f42baf74561324290dbf1ad2e3c00edd/datalake/transfermarkt/player_market_value/player_market_value.csv). The 2025/26 rows use [the UOC group's April 2026 Transfermarkt snapshot](https://github.com/dmorenoli/Tipolog-a-y-Ciclo-de-Vida-de-los-Datos/blob/main/dataset/laliga_jugadores_2025_26.csv). The Celta 2015/16 row also uses [availability-data player IDs](https://github.com/withqwerty/availability-data/tree/5c6286c24dd58b3c9a6b4f5ccbd0c6e6466cb7dd/raw/ES1/2015) and [dcaribou's valuation history](https://www.kaggle.com/api/v1/datasets/download/davidcariboo/player-scores/player_valuations.csv). The denominator is the sum of available individual valuations for the reconstructed roster. See `market_source`, `market_snapshot_date`, `market_players_valued` and `market_snapshot_squad_value_m_eur` for the basis of each row.
- **Matches missed through injury (`injury_missed_pct`).** The [availability-data LaLiga JSON files](https://github.com/withqwerty/availability-data/tree/5c6286c24dd58b3c9a6b4f5ccbd0c6e6466cb7dd/raw/ES1) provide player status by league matchday. The percentage uses eligible player-matchdays and excludes identified illnesses and other non-injury absences from the numerator.
- **Goals and expected goals.** The [Understat team-season CSV](https://raw.githubusercontent.com/vibedatascience/understat_teams_aggregated/main/understat_teams_aggregated_2014_td.csv) supplies goals, xG, goals conceded and xGA for 2015/16–2024/25. The 2025/26 totals use [the match-level Understat archive on xGTables](https://www.xgtables.io/history/la-liga/2025/fixtures.csv). One Oviedo–Villarreal match is flagged as unreliable, leaving both derived xG axes blank for those clubs that season.
- **Pau's factors.** Age weighted by minutes, players used, European matches, the two coverage fields and `continuity_pct_dcaribou` come from [the Chart 2 factors CSV at commit `66d4c94`](https://github.com/peremunoz/data-vis-group23/blob/66d4c94502d43e89effcac7609b97374024b42ad/data/processed/chart2_factors.csv). Its [source script](https://github.com/peremunoz/data-vis-group23/blob/66d4c94502d43e89effcac7609b97374024b42ad/notebooks/build_chart2_factors.py) lists the original [dcaribou downloads](https://github.com/dcaribou/transfermarkt-datasets) for `games`, `players`, `appearances` and `club_games`.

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
