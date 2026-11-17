# Data

Status: **no source chosen yet.**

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
