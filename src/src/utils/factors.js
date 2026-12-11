/**
 * Chart 2 radar axes, chosen by the group (2026-12-01). Values from Alvaro's combined dataset
 * (radar_laliga_conjunto_2015-16_a_2025-26.csv); sources in docs/data.md. LaLiga 2015/16-2025/26.
 * Continuity, value concentration and availability (injuries) are structural; the two xG axes describe how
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
    sublabel: '(top 3 players)',
    note: '% of squad value in the 3 most valuable players (end-of-season snapshot)',
    format: (v) => `${v.toFixed(0)}%`,
  },
  {
    // Injuries shown as availability (100 - % missed) so that outward = fewer injuries = better
    key: 'availability',
    label: 'Availability',
    note: '% of eligible player-matchdays not lost to injury (league)',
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
