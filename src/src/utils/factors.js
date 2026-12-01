/**
 * Chart 2 radar axes, chosen by the group (2026-12-01). Built by
 * notebooks/build_chart2_factors.py; sources and caveats in docs/data.md.
 * All five are needed to draw a polygon, so the radar works for 2018/19-2025/26 (xG coverage).
 * Continuity, value concentration and injuries are structural; the two xG axes describe how
 * points were made (finishing, goalkeeping/defending vs chances), not structural causes.
 */
const fmtSigned = (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`;

export const RADAR_FACTORS = [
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
