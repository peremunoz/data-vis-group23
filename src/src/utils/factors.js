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

/** Points minus the points predicted by a linear fit (slope, intercept) of points on x. */
export function residualOf(d, regression, getX) {
  return d.points - (regression.slope * getX(d) + regression.intercept);
}

/** Deterministic jitter in [-1, 1] from a string id, so dots do not move between renders. */
export function jitterOf(id) {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return ((h % 1000) / 1000) * 2 - 1;
}
