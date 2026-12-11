import { getClubStyle } from './dataLoader';

/**
 * Colours for the selected (and hovered) clubs, shared by the chips, the trails, the radar and the
 * points-vs-expected chart, so a club has the same colour in every view (group decision 2026-12-07).
 *
 * Palette: ColorBrewer categorical colours (lecture02 recommends ColorBrewer): Set1 without its
 * yellow and grey, plus teal and gold from Dark2, all readable on white.
 * Rule: distinct first, kit second. Each selected club, in selection order, gets the unused palette
 * colour closest to its kit colour (Barcelona -> red/purple, Real Madrid -> gold, Real Sociedad ->
 * blue...). When two clubs share a kit colour (Atlético and Sevilla are both red), the second one
 * gets the next closest free colour, so the selection never has two equal colours. With more clubs
 * than colours, colours repeat. A hovered club that is not selected gets the colour it would get if
 * it were selected next, so hovering and then clicking does not change its colour.
 */
export const SELECTION_PALETTE = [
  '#e41a1c', // red (Set1)
  '#377eb8', // blue (Set1)
  '#4daf4a', // green (Set1)
  '#984ea3', // purple (Set1)
  '#ff7f00', // orange (Set1)
  '#a65628', // brown (Set1)
  '#f781bf', // pink (Set1)
  '#1b9e77', // teal (Dark2)
  '#e6ab02', // gold (Dark2)
];

const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};

// "Redmean" colour distance: a cheap approximation of perceived difference
function colourDistance(a, b) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

function closestFree(clubId, used) {
  const kit = getClubStyle(clubId).line;
  const free = SELECTION_PALETTE.filter((c) => !used.has(c));
  const pool = free.length > 0 ? free : SELECTION_PALETTE;
  return pool.reduce((best, c) => (colourDistance(c, kit) < colourDistance(best, kit) ? c : best));
}

/** Map clubId -> colour for the current selection (plus the hovered club, if not selected). */
export function selectionColorMap(selectedClubIds, hoveredClubId = null) {
  const map = new Map();
  const used = new Set();
  for (const clubId of selectedClubIds) {
    if (used.size === SELECTION_PALETTE.length) used.clear(); // more clubs than colours: repeat
    const colour = closestFree(clubId, used);
    map.set(clubId, colour);
    used.add(colour);
  }
  if (hoveredClubId && !map.has(hoveredClubId)) {
    map.set(hoveredClubId, closestFree(hoveredClubId, used));
  }
  return map;
}

/** Colour of one club given the current selection and hover. */
export function selectionColor(clubId, selectedClubIds, hoveredClubId = null) {
  return selectionColorMap(selectedClubIds, hoveredClubId).get(clubId) ?? closestFree(clubId, new Set());
}
