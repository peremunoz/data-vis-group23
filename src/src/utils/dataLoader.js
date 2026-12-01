import { csvParse } from 'd3';
import rawCsv from '../../../data/processed/chart1_dataset.csv?raw';
import rawFactorsCsv from '../../../data/processed/radar_laliga_conjunto_2015-16_a_2025-26.csv?raw';
import rawXgFallbackCsv from '../../../data/processed/chart2_factors.csv?raw';

/** Parses a numeric CSV cell; empty cells (no reliable value in the source) become null. */
function numOrNull(value) {
  if (value == null || String(value).trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * xG fallback (group decision 2026-12-01): Alvaro's file leaves goals - xG and xGA - goals
 * conceded empty for Villarreal and Real Oviedo 2025/26 (one match between them flagged as
 * unreliable in his 2025/26 xG source). For empty xG cells we use chart2_factors.csv, built from
 * juanrules7/laliga-intelligence (also Understat); both sources give identical values for the
 * other 158 club-seasons they share. See docs/data.md.
 */
function loadXgFallback() {
  const map = new Map();
  for (const row of csvParse(rawXgFallbackCsv)) {
    map.set(`${String(row.club_id).trim()}-${Number(row.season_start)}`, {
      goalsMinusXg: numOrNull(row.goals_minus_xg_pm),
      xgaMinusGa: numOrNull(row.xga_minus_ga_pm),
    });
  }
  return map;
}

/**
 * Chart 2 radar factors per club-season from Alvaro's combined dataset
 * (radar_laliga_conjunto_2015-16_a_2025-26.csv, LaLiga 2015/16-2025/26; sources in docs/data.md).
 * Keyed by `${clubId}-${seasonStart}`.
 */
function loadFactors() {
  const xgFallback = loadXgFallback();
  const map = new Map();
  for (const row of csvParse(rawFactorsCsv)) {
    const key = `${String(row.club_id).trim()}-${Number(row.season_start)}`;
    const fallback = xgFallback.get(key);
    const goalsMinusXg = numOrNull(row.goals_minus_xg_per_match) ?? fallback?.goalsMinusXg ?? null;
    const xgaMinusGa = numOrNull(row.xga_minus_goals_conceded_per_match) ?? fallback?.xgaMinusGa ?? null;
    map.set(key, {
      continuity: numOrNull(row.continuity_pct),
      valueConcentration: numOrNull(row.top3_value_share_pct),
      // 100 - % of player-matchdays missed through injury: outward on the radar = fewer injuries
      availability: numOrNull(row.injury_missed_pct) == null ? null : 100 - numOrNull(row.injury_missed_pct),
      goalsMinusXg,
      xgaMinusGa,
    });
  }
  return map;
}

/**
 * Validates that an external URL uses HTTPS before rendering it as a link.
 */
export function sanitizeHttpsUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * First season shown in the app (group decision 2026-12-01): Alvaro's radar dataset, with all
 * five factors, starts in 2015/16. chart1_dataset.csv still covers 2005/06-2025/26.
 */
export const FIRST_SEASON = 2015;

/**
 * Parses and validates rows from chart1_dataset.csv (from FIRST_SEASON on).
 */
export function loadChart1Data() {
  const parsed = csvParse(rawCsv);
  const factorsById = loadFactors();
  const rows = [];

  for (const row of parsed) {
    const clubId = String(row.club_id ?? '').trim();
    const club = String(row.club ?? '').trim();
    const seasonStart = Number(row.season_start);
    const season = String(row.season ?? '').trim();
    const squadValue = Number(row.squad_value_m_eur);
    const points = Number(row.points);
    const squadPlayers = Number(row.squad_players);
    const playersValued = Number(row.players_valued);
    const playersWithoutValue = Number(row.players_without_value);

    if (
      !clubId ||
      !club ||
      !season ||
      !Number.isFinite(seasonStart) ||
      !Number.isFinite(squadValue) ||
      !Number.isFinite(points) ||
      seasonStart < FIRST_SEASON
    ) {
      continue;
    }

    rows.push({
      id: `${clubId}-${seasonStart}`,
      clubId,
      club,
      seasonStart,
      season,
      squadValue,
      points,
      squadPlayers: Number.isFinite(squadPlayers) ? squadPlayers : null,
      playersValued: Number.isFinite(playersValued) ? playersValued : null,
      playersWithoutValue: Number.isFinite(playersWithoutValue) ? playersWithoutValue : null,
      pointsPerMillion: squadValue > 0 ? points / squadValue : null,
      squadSourceUrl: sanitizeHttpsUrl(row.squad_source_url),
      pointsSourceUrl: sanitizeHttpsUrl(row.points_source_url),
      factors: factorsById.get(`${clubId}-${seasonStart}`) ?? null,
    });
  }

  // Sort globally by seasonStart ascending, then club name
  rows.sort((a, b) => a.seasonStart - b.seasonStart || a.club.localeCompare(b.club));

  // Share of the league's total squad value in the same season (%), to remove market inflation
  const seasonTotals = new Map();
  for (const d of rows) {
    seasonTotals.set(d.seasonStart, (seasonTotals.get(d.seasonStart) ?? 0) + d.squadValue);
  }
  for (const d of rows) {
    const total = seasonTotals.get(d.seasonStart);
    d.valueShare = total > 0 ? (100 * d.squadValue) / total : null;
  }

  const seasonsMap = new Map();
  const clubsMap = new Map();

  for (const d of rows) {
    if (!seasonsMap.has(d.seasonStart)) {
      seasonsMap.set(d.seasonStart, d.season);
    }
    if (!clubsMap.has(d.clubId)) {
      clubsMap.set(d.clubId, { clubId: d.clubId, club: d.club, count: 0 });
    }
    clubsMap.get(d.clubId).count += 1;
  }

  const seasons = Array.from(seasonsMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([seasonStart, season]) => ({ seasonStart, season }));

  const clubs = Array.from(clubsMap.values()).sort((a, b) => a.club.localeCompare(b.club));

  return { rows, seasons, clubs };
}

/**
 * Authentic identifying colors for every club in the dataset.
 * `fill` and `stroke` are used for point marks (supporting white/yellow kits
 * cleanly on a white canvas), while `line` is high-contrast for trails, chips, and labels.
 */
const CLUB_STYLES = {
  '13': { fill: '#CE2B28', stroke: '#1B365D', line: '#CE2B28' },    // Atlético de Madrid
  '131': { fill: '#A50044', stroke: '#004D98', line: '#A50044' },   // FC Barcelona
  '134': { fill: '#1D6FD1', stroke: '#FFFFFF', line: '#1D6FD1' },   // Xerez CD
  '142': { fill: '#1D63B8', stroke: '#FFFFFF', line: '#1D63B8' },   // Real Zaragoza
  '150': { fill: '#0BB363', stroke: '#FFFFFF', line: '#0A9E57' },   // Real Betis Balompié
  '171': { fill: '#8B1E2B', stroke: '#FFFFFF', line: '#8B1E2B' },   // Real Murcia CF
  '237': { fill: '#E21A22', stroke: '#111827', line: '#E21A22' },   // RCD Mallorca
  '331': { fill: '#B81D24', stroke: '#0E2447', line: '#B81D24' },   // CA Osasuna
  '366': { fill: '#6B2D90', stroke: '#FFFFFF', line: '#6B2D90' },   // Real Valladolid CF
  '367': { fill: '#FFFFFF', stroke: '#E31B23', line: '#E31B23' },   // Rayo Vallecano
  '368': { fill: '#D41E2A', stroke: '#FFFFFF', line: '#D41E2A' },   // Sevilla FC
  '418': { fill: '#FFFFFF', stroke: '#C99700', line: '#C99700' },   // Real Madrid
  '472': { fill: '#FACC15', stroke: '#0057B8', line: '#CA8A04' },   // UD Las Palmas
  '621': { fill: '#EE2523', stroke: '#111827', line: '#EE2523' },   // Athletic Bilbao
  '630': { fill: '#16A34A', stroke: '#111827', line: '#16A34A' },   // Racing Santander
  '648': { fill: '#0055A4', stroke: '#FFFFFF', line: '#0055A4' },   // CD Tenerife
  '681': { fill: '#0067B1', stroke: '#FFFFFF', line: '#0067B1' },   // Real Sociedad
  '714': { fill: '#007FC8', stroke: '#FFFFFF', line: '#007FC8' },   // RCD Espanyol Barcelona
  '897': { fill: '#004B9B', stroke: '#FFFFFF', line: '#004B9B' },   // Deportivo de La Coruña
  '940': { fill: '#74B9E7', stroke: '#C8102E', line: '#2E8BC0' },   // Celta de Vigo
  '993': { fill: '#15803D', stroke: '#FFFFFF', line: '#15803D' },   // Córdoba CF
  '1049': { fill: '#18181B', stroke: '#FF6A00', line: '#EA580C' },  // Valencia CF
  '1050': { fill: '#FFE600', stroke: '#005187', line: '#D9A700' },  // Villarreal CF
  '1084': { fill: '#38BDF8', stroke: '#0369A1', line: '#0284C7' },  // Málaga CF
  '1108': { fill: '#004A99', stroke: '#FFFFFF', line: '#004A99' },  // Deportivo Alavés
  '1244': { fill: '#2563EB', stroke: '#16A34A', line: '#2563EB' },  // CD Leganés
  '1531': { fill: '#FFFFFF', stroke: '#15803D', line: '#15803D' },  // Elche CF
  '1533': { fill: '#7F1D1D', stroke: '#1D4ED8', line: '#991B1B' },  // SD Eibar
  '2296': { fill: '#DC2626', stroke: '#1D4ED8', line: '#DC2626' },  // CD Numancia
  '2448': { fill: '#E11D48', stroke: '#FFFFFF', line: '#E11D48' },  // Sporting Gijón
  '2497': { fill: '#0050A4', stroke: '#FACC15', line: '#0050A4' },  // Real Oviedo
  '2687': { fill: '#FDE047', stroke: '#1D4ED8', line: '#CA8A04' },  // Cádiz CF
  '2867': { fill: '#1D4ED8', stroke: '#FFFFFF', line: '#1D4ED8' },  // Recreativo Huelva
  '3302': { fill: '#EF4444', stroke: '#FFFFFF', line: '#EF4444' },  // UD Almería
  '3368': { fill: '#6D28D9', stroke: '#B91C1C', line: '#6D28D9' },  // Levante UD
  '3709': { fill: '#005999', stroke: '#FFFFFF', line: '#005999' },  // Getafe CF
  '5358': { fill: '#1E3A8A', stroke: '#991B1B', line: '#1E3A8A' },  // SD Huesca
  '5648': { fill: '#B91C1C', stroke: '#FFFFFF', line: '#B91C1C' },  // Gimnàstic de Tarragona
  '7971': { fill: '#0284C7', stroke: '#FFFFFF', line: '#0284C7' },  // Hércules CF
  '12321': { fill: '#E11D48', stroke: '#1E293B', line: '#E11D48' }, // Girona FC
  '16795': { fill: '#C8102E', stroke: '#FFFFFF', line: '#C8102E' }, // Granada CF
};

const FALLBACK_PALETTE = [
  '#2563eb',
  '#dc2626',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#db2777',
  '#0891b2',
  '#ea580c',
];

export function getClubStyle(clubId) {
  const key = String(clubId ?? '').trim();
  if (CLUB_STYLES[key]) {
    const s = CLUB_STYLES[key];
    return {
      ...s,
      badgeBorder: s.stroke === '#FFFFFF' ? s.line : s.stroke,
    };
  }
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const color = FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length];
  return { fill: color, stroke: '#ffffff', line: color, badgeBorder: color };
}

export function getClubColor(clubId) {
  return getClubStyle(clubId).line;
}

/**
 * Computes simple OLS linear regression and Pearson correlation r.
 * `getX` selects the x measure (absolute value or share of league).
 * Returns null if fewer than 2 points or zero variance in x.
 */
export function computeRegressionStats(points, getX = (p) => p.squadValue) {
  if (!points || points.length < 2) return null;
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  for (const p of points) {
    sumX += getX(p);
    sumY += p.points;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (const p of points) {
    const dx = getX(p) - meanX;
    const dy = p.points - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  if (denX === 0) return null;
  const slope = num / denX;
  const intercept = meanY - slope * meanX;
  const r = denY > 0 ? num / Math.sqrt(denX * denY) : 0;

  return { slope, intercept, r, meanX, meanY };
}
