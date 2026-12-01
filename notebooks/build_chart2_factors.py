"""Build data/processed/chart2_factors.csv from the dcaribou/transfermarkt-datasets tables.

Source: https://github.com/dcaribou/transfermarkt-datasets (CC0), files downloaded from
https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/<table>.csv.gz into data/raw/dcaribou/
(games, appearances, players, club_games). LaLiga (ES1) is covered from 2012/13.

One row per LaLiga club-season (club_id = Transfermarkt id, same as chart1_dataset.csv):
  minute_weighted_age   mean age at 1 August of the season start, weighted by league minutes
  players_used          players with league minutes > 0
  continuity_pct        % of league minutes played by players who also played league minutes
                        for the club in the previous season. Empty when the club was not in
                        LaLiga the previous season (Segunda is not in the source) or for 2012/13.
  european_matches      matches in UEFA club competitions that season (CL, EL, UCOL + qualifiers)
  value_top3_pct        % of the squad's market value held by its 3 most valuable players.
                        Squad = players with league minutes for the club that season; value =
                        each player's last Transfermarkt valuation on or before 1 August of the
                        season start (or the first one during the season if there is none before).
                        Empty when fewer than MIN_VALUED players have a valuation.
  valued_players        players of that squad with a valuation
  injured_pct           % of squad player-matchdays (all competitions) with status "injured".
                        Source: withqwerty/availability-data, cleaned/panel.csv (Transfermarkt
                        "periods of absence"; LaLiga from 2015/16; no formal licence, "for research
                        and analysis"; the author warns LaLiga injury reporting is noisier).
  goals_minus_xg_pm     (goals scored - xG) per league match
  xga_minus_ga_pm       (xG against - goals conceded) per league match; > 0 = conceded fewer than expected
                        Source for both: juanrules7/laliga-intelligence, laliga_xg.csv (match-level xG,
                        LaLiga 2018/19-2025/26; no licence; xG provider not stated, values match Understat).
  lineup_coverage_pct   recorded league minutes / (league games x 11 x 90). The source is
                        missing most lineups for a few club-seasons (e.g. Atletico and Villarreal
                        2014/15). Below MIN_COVERAGE, age, players used and continuity are left
                        empty (and so is the next season's continuity) instead of showing wrong values.

Run from the repo root:  python notebooks/build_chart2_factors.py
Only the standard library is used.
"""

import csv
import gzip
import urllib.request
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "dcaribou"  # not committed (~57 MB); downloaded on first run
OUT = ROOT / "data" / "processed" / "chart2_factors.csv"
BASE_URL = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data"
TABLES = ["games", "players", "appearances", "club_games", "player_valuations"]

# Pinned to a commit so the output is reproducible
INJURY_URL = (
    "https://raw.githubusercontent.com/withqwerty/availability-data/"
    "5c6286c24dd58b3c9a6b4f5ccbd0c6e6466cb7dd/cleaned/panel.csv"
)
INJURY_FILE = ROOT / "data" / "raw" / "injuries" / "withqwerty_panel.csv"
XG_URL = (
    "https://raw.githubusercontent.com/juanrules7/laliga-intelligence/"
    "f83cd827642a2418f11166fe792ad6c9b3cc0a04/laliga_xg.csv"
)
XG_FILE = ROOT / "data" / "raw" / "xg" / "laliga_xg.csv"

# Team names in laliga_xg.csv -> Transfermarkt club_id (same ids as chart1_dataset.csv)
XG_TEAM_IDS = {
    "Alaves": "1108", "Almeria": "3302", "Athletic Club": "621", "Atletico Madrid": "13",
    "Barcelona": "131", "Cadiz": "2687", "Celta Vigo": "940", "Eibar": "1533",
    "Elche": "1531", "Espanyol": "714", "Getafe": "3709", "Girona": "12321",
    "Granada": "16795", "Las Palmas": "472", "Leganes": "1244", "Levante": "3368",
    "Mallorca": "237", "Osasuna": "331", "Rayo Vallecano": "367", "Real Betis": "150",
    "Real Madrid": "418", "Real Oviedo": "2497", "Real Sociedad": "681",
    "Real Valladolid": "366", "SD Huesca": "5358", "Sevilla": "368", "Valencia": "1049",
    "Villarreal": "1050",
}

LEAGUE = "ES1"
EUROPEAN = {"CL", "CLQ", "EL", "ELQ", "UCOL", "ECLQ"}
MIN_COVERAGE = 90.0  # % of expected league minutes that must be present in the lineups
MIN_VALUED = 15  # players with a market value needed to compute value concentration


def download_missing():
    RAW.mkdir(parents=True, exist_ok=True)
    for table in TABLES:
        path = RAW / f"{table}.csv.gz"
        if not path.exists():
            print(f"Downloading {table}.csv.gz ...")
            urllib.request.urlretrieve(f"{BASE_URL}/{table}.csv.gz", path)
    for url, path in [(INJURY_URL, INJURY_FILE), (XG_URL, XG_FILE)]:
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            print(f"Downloading {path.name} ...")
            urllib.request.urlretrieve(url, path)


def read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)


def load_injuries():
    """(club_id, season) -> % of squad player-matchdays injured (LaLiga rows only)."""
    out = {}
    for r in read_csv(INJURY_FILE):
        if r["league"] != LEAGUE:
            continue
        total = float(r["total_in_squad"] or 0)
        if total > 0:
            out[(r["tm_id"], int(r["season"]))] = 100 * float(r["injured_matchdays"]) / total
    return out


def load_xg():
    """(club_id, season) -> (goals - xG per match, xGA - goals conceded per match)."""
    acc = defaultdict(lambda: {"g": 0.0, "xg": 0.0, "ga": 0.0, "xga": 0.0, "n": 0})
    for r in read_csv(XG_FILE):
        season = int(r["season"])
        home, away = XG_TEAM_IDS[r["home_team"]], XG_TEAM_IDS[r["away_team"]]
        hg, ag = float(r["home_goals"]), float(r["away_goals"])
        hxg, axg = float(r["home_xg"]), float(r["away_xg"])
        for club, g, xg, ga, xga in [(home, hg, hxg, ag, axg), (away, ag, axg, hg, hxg)]:
            a = acc[(club, season)]
            a["g"] += g; a["xg"] += xg; a["ga"] += ga; a["xga"] += xga; a["n"] += 1
    return {k: ((a["g"] - a["xg"]) / a["n"], (a["xga"] - a["ga"]) / a["n"]) for k, a in acc.items()}


def read(table):
    with gzip.open(RAW / f"{table}.csv.gz", "rt", encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)


def main():
    download_missing()

    # game_id -> (competition_id, season_start); league games per (club, season)
    games = {}
    league_games = defaultdict(int)
    for g in read("games"):
        season = int(g["season"])
        games[g["game_id"]] = (g["competition_id"], season)
        if g["competition_id"] == LEAGUE:
            league_games[(g["home_club_id"], season)] += 1
            league_games[(g["away_club_id"], season)] += 1

    birth = {}
    for p in read("players"):
        if p["date_of_birth"]:
            birth[p["player_id"]] = date.fromisoformat(p["date_of_birth"][:10])

    # League minutes per (club, season, player)
    minutes = defaultdict(lambda: defaultdict(int))
    for a in read("appearances"):
        comp_season = games.get(a["game_id"])
        if not comp_season or comp_season[0] != LEAGUE:
            continue
        mins = int(a["minutes_played"] or 0)
        if mins > 0:
            minutes[(a["player_club_id"], comp_season[1])][a["player_id"]] += mins

    # Market value history per player, sorted by date
    valuations = defaultdict(list)
    for v in read("player_valuations"):
        if v["market_value_in_eur"]:
            valuations[v["player_id"]].append(
                (date.fromisoformat(v["date"][:10]), float(v["market_value_in_eur"]))
            )
    for history in valuations.values():
        history.sort()

    def value_at_season_start(player_id, season):
        history = valuations.get(player_id)
        if not history:
            return None
        start, end = date(season, 8, 1), date(season + 1, 8, 1)
        before = [val for d, val in history if d <= start]
        if before:
            return before[-1]
        during = [val for d, val in history if start < d < end]
        return during[0] if during else None

    injuries = load_injuries()
    xg = load_xg()

    # European matches per (club, season)
    european = defaultdict(int)
    for cg in read("club_games"):
        comp_season = games.get(cg["game_id"])
        if comp_season and comp_season[0] in EUROPEAN:
            european[(cg["club_id"], comp_season[1])] += 1

    def coverage(key):
        n_games = league_games.get(key, 0)
        if not n_games or key not in minutes:
            return 0.0
        return 100 * sum(minutes[key].values()) / (n_games * 11 * 90)

    rows = []
    for key in sorted(league_games, key=lambda k: (k[1], int(k[0]))):
        club_id, season = key
        by_player = minutes.get(key, {})
        total = sum(by_player.values())
        cov = coverage(key)
        reliable = cov >= MIN_COVERAGE
        season_start_day = date(season, 8, 1)

        age = None
        aged_pct = None
        if reliable:
            aged = [(birth[p], m) for p, m in by_player.items() if p in birth]
            aged_minutes = sum(m for _, m in aged)
            aged_pct = 100 * aged_minutes / total
            if aged_minutes:
                age = sum(((season_start_day - b).days / 365.25) * m for b, m in aged) / aged_minutes

        prev_key = (club_id, season - 1)
        continuity = None
        if reliable and prev_key in minutes and coverage(prev_key) >= MIN_COVERAGE:
            prev = minutes[prev_key]
            continuity = 100 * sum(m for p, m in by_player.items() if p in prev) / total

        top3 = None
        valued = 0
        if reliable:
            values = [v for v in (value_at_season_start(p, season) for p in by_player) if v]
            valued = len(values)
            if valued >= MIN_VALUED:
                values.sort(reverse=True)
                top3 = 100 * sum(values[:3]) / sum(values)

        rows.append(
            {
                "club_id": club_id,
                "season_start": season,
                "minute_weighted_age": f"{age:.2f}" if age is not None else "",
                "players_used": len(by_player) if reliable else "",
                "continuity_pct": f"{continuity:.1f}" if continuity is not None else "",
                "european_matches": european.get(key, 0),
                "value_top3_pct": f"{top3:.1f}" if top3 is not None else "",
                "valued_players": valued if reliable else "",
                "injured_pct": f"{injuries[key]:.1f}" if key in injuries else "",
                "goals_minus_xg_pm": f"{xg[key][0]:.3f}" if key in xg else "",
                "xga_minus_ga_pm": f"{xg[key][1]:.3f}" if key in xg else "",
                "lineup_coverage_pct": f"{cov:.1f}",
                "league_minutes_with_age_pct": f"{aged_pct:.1f}" if aged_pct is not None else "",
            }
        )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {len(rows)} club-seasons to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
