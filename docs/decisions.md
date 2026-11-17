# Decisions log

Keep **decided** and **open** strictly separate. Add a date and who decided when an item moves. Source of truth for the project.

## Decided (by the group)
- Topic: relationship between squad market value (M€) and points obtained in the national league.
- Chart 1: scatterplot, x = squad value, y = league points.
  - Filter by season.
  - Optional "connected" mode that joins seasons of the same club in one connected scatterplot.
- Chart 2: radar charts (layers) showing extra variables, to show factors behind the relationship in Chart 1.
- Public open dataset (not data from a company).
- Group of 4.
- Repo is private; university material may be stored in it (no sharing with third parties).

## Open
| Topic | Options / notes | Owner | Deadline |
|---|---|---|---|
| Data source | Not chosen yet. Need squad value (M€), points, season, club, league, plus candidate extra variables | | |
| Tech stack | Unconstrained by the course. Compare in a quick hello-world (see `docs/brief.md`) | | |
| Target user | Not discussed. A concrete user is a selection criterion for the task | | |
| Task wording | Andrienko: goal + target + means. Avoid "causes"; use "factors that may help explain" | | |
| Chart 1: connected vs bubble | Connected scatter (x value, y points, time as path) vs bubble (x seasons, y points, area = squad value) | | |
| Candidate 3rd variable for Chart 1 | League (colour), season/time, wage bill/budget (size), squad age | | |
| Chart 2 variables | Not defined. Variables should be explanatory, not outcomes (goals/points are outcomes) | | |
| Chart 2 axis order and normalisation | Radar needs common scales; recommended option (general knowledge, not course): percentile within league and season. Alternatives: min-max global, min-max per season, relative to league mean | | |
| Chart 2: which clubs are shown | One club vs league median; or over/under-performers relative to Chart 1 | | |
| Roles per person | Needed for the report's responsibility section | | |

## Log
- 2026-11-17: Repo created from the board "Brainstorming DataVis" and the course brief.
