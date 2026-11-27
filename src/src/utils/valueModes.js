/**
 * X-axis measures for squad value.
 *
 * Absolute market values grow roughly 4x between 2005/06 and 2024/25 (market
 * inflation), so comparing club-seasons across years in M€ mostly shows
 * inflation. `share` expresses each club's value as a percentage of the total
 * squad value of the league in that season, which is comparable across seasons.
 */

export function formatMillions(val) {
  if (val >= 1000) return `€${(val / 1000).toFixed(val % 1000 === 0 ? 1 : 2)}B`;
  return `€${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}M`;
}

export function formatPercent(val) {
  return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}%`;
}

export const VALUE_MODES = {
  share: {
    key: 'share',
    buttonLabel: 'Share of league (%)',
    axisLabel: 'Share of league total squad value in that season (%)',
    get: (d) => d.valueShare,
    format: formatPercent,
  },
  absolute: {
    key: 'absolute',
    buttonLabel: 'Absolute (M€)',
    axisLabel: 'Squad Market Value (M€)',
    get: (d) => d.squadValue,
    format: formatMillions,
  },
};

export const DEFAULT_VALUE_MODE = 'share';
