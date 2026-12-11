# Squad value vs league points

Interactive visualization of how squad market value relates to league points in LaLiga (2015/16–2025/26; 220 club-seasons across 31 clubs).

## Views
- **Chart 1 (Scatterplot):** x = share of total LaLiga squad market value in that season (%), y = league points. Includes season selection, Connected mode for multi-season club trajectories, zoom/pan with minimap, excentric hover labels, optional league-wide trend line and mean-points reference line, and club selection via click, search, or lasso.
- **Chart 2 (Factor Radar):** five-axis comparison of selected clubs on squad continuity, top-3 value concentration, player availability, goals minus xG per match, and xGA minus goals conceded per match.
- **Points vs Expected Over Time:** residual line chart tracking each selected club's points above or below the season's trend-line prediction across all seasons from 2015/16 to 2025/26.

## Structure
```
data/
  raw/               downloaded external inputs (gitignored; reproduced by scripts)
  processed/         cleaned CSV datasets used by the application
docs/                data provenance, design specification, and decisions log
notebooks/           data preparation scripts
report/              LaTeX report and figures
src/                 React + D3 + Vite application
```

## Running the application
```bash
cd src
npm install
npm run dev
```

To build for production:
```bash
cd src
npm run build
```

## Documentation
- Data sources and provenance: [`docs/data.md`](docs/data.md)
- Design specification: [`docs/design.md`](docs/design.md)
- Design decisions log: [`docs/decisions.md`](docs/decisions.md)
