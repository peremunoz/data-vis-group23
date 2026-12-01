/**
 * One colour per selected club, shared by the chips, the trails (connected mode) and the radar,
 * so the same club has the same colour in every view (linking).
 * Palette: ColorBrewer Dark2 without its grey (7 categorical colours, readable on white;
 * lecture02 recommends ColorBrewer). Colours are assigned in selection order and repeat after 7.
 * A club that is only hovered (not selected) is drawn in a neutral dark grey.
 */
const DARK2 = ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e', '#e6ab02', '#a6761d'];
export const HOVER_COLOR = '#475569';

export function selectionColor(clubId, selectedClubIds) {
  const i = selectedClubIds.indexOf(clubId);
  return i < 0 ? HOVER_COLOR : DARK2[i % DARK2.length];
}
