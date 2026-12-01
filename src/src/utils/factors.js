/**
 * Chart 2 factors (see notebooks/build_chart2_factors.py and docs/data.md).
 * Shared by all Chart 2 views so labels and formats stay identical.
 */
export const FACTORS = [
  {
    key: 'continuity',
    label: 'Squad continuity',
    note: '% of league minutes by players kept from last season',
    format: (v) => `${v.toFixed(0)}%`,
  },
  {
    key: 'valueConcentration',
    label: 'Value concentration',
    note: '% of squad value in the 3 most valuable players (season start)',
    format: (v) => `${v.toFixed(0)}%`,
  },
  {
    key: 'age',
    label: 'Average age',
    note: 'years, weighted by league minutes',
    format: (v) => v.toFixed(1),
  },
  {
    key: 'europeanMatches',
    label: 'European matches',
    note: 'UEFA club competitions, same season',
    format: (v) => v.toFixed(0),
  },
  {
    key: 'playersUsed',
    label: 'Players used',
    note: 'with league minutes; can also be a result of a bad season',
    format: (v) => v.toFixed(0),
  },
];

const fmtSigned = (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`;

/**
 * Radar axes chosen by the group (2026-12-01). All five are needed to draw a polygon, so the
 * radar works for 2018/19-2025/26 (xG source coverage). The two xG axes describe how points
 * were made (finishing / goalkeeping vs chances), not structural causes.
 */
export const RADAR_FACTORS = [
  FACTORS.find((f) => f.key === 'continuity'),
  FACTORS.find((f) => f.key === 'valueConcentration'),
  {
    key: 'injured',
    label: 'Injuries',
    note: '% of squad player-matchdays injured (all competitions)',
    format: (v) => `${v.toFixed(0)}%`,
  },
  {
    key: 'goalsMinusXg',
    label: 'Goals − xG',
    note: 'per league match; > 0 = scored more than chances suggest',
    format: fmtSigned,
  },
  {
    key: 'xgaMinusGa',
    label: 'xGA − goals conceded',
    note: 'per league match; > 0 = conceded fewer than chances suggest',
    format: fmtSigned,
  },
];

/** Points minus the points predicted by a linear fit (slope, intercept) of points on x. */
export function residualOf(d, regression, getX) {
  return d.points - (regression.slope * getX(d) + regression.intercept);
}

export const RESIDUAL_GROUPS = [
  { key: 'above', label: 'Above expected', color: '#2166ac' },
  { key: 'middle', label: 'As expected', color: '#64748b' },
  { key: 'below', label: 'Below expected', color: '#b2182b' },
];

/**
 * Splits club-seasons with factor data into thirds by residual (no arbitrary threshold).
 * Returns { items: [{ d, residual, group }], cuts: { low, high } | null }.
 */
export function groupByResidualThirds(data, regression, getX) {
  if (!regression) return { items: [], cuts: null };
  const withRes = data
    .filter((d) => d.factors)
    .map((d) => ({ d, residual: residualOf(d, regression, getX) }));
  if (withRes.length < 3) {
    return { items: withRes.map((x) => ({ ...x, group: 'middle' })), cuts: null };
  }
  const sorted = withRes.map((x) => x.residual).sort((a, b) => a - b);
  const q = (p) => {
    const i = (sorted.length - 1) * p;
    const lo = Math.floor(i);
    return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (i - lo);
  };
  const low = q(1 / 3);
  const high = q(2 / 3);
  return {
    items: withRes.map((x) => ({
      ...x,
      group: x.residual > high ? 'above' : x.residual < low ? 'below' : 'middle',
    })),
    cuts: { low, high },
  };
}

/** Deterministic jitter in [-1, 1] from a string id, so dots do not move between renders. */
export function jitterOf(id) {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return ((h % 1000) / 1000) * 2 - 1;
}
