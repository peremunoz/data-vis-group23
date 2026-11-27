/**
 * Excentric labeling & collision-avoiding callout placement (Fekete & Plaisant).
 * Keeps hover labels small and pushes them away from neighboring points and the minimap.
 */

const LENS_RADIUS = 25;
const MAX_LABELS = 5;
const LABEL_HEIGHT = 22;
const LABEL_GAP = 4;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

const defaultFormatValue = (d) => `€${d.squadValue.toFixed(1)}M`;

function formatCompactText(d, includeSeason, formatValue = defaultFormatValue) {
  const name = d.club.length > 22 ? `${d.club.slice(0, 20)}…` : d.club;
  const valStr = formatValue(d);
  const ptsStr = `${d.points}p`;
  return includeSeason ? `${name} (${d.season}) · ${valStr} · ${ptsStr}` : `${name} · ${valStr} · ${ptsStr}`;
}

function scoreBox(bx, by, bw, bh, screenPoints, innerWidth, innerHeight, anchorX, anchorY) {
  let score = 0;

  // Hard penalty for leaving plot bounds
  if (bx < 4 || by < 4 || bx + bw > innerWidth - 4 || by + bh > innerHeight - 4) {
    score += 12000;
  }

  // Avoid covering the bottom-right Overview minimap (144x92 + padding)
  if (bx + bw > innerWidth - 164 && by + bh > innerHeight - 118) {
    score += 4500;
  }

  // Penalize every data point (20x20 crest) covered by the label box
  const pad = 12;
  for (let i = 0; i < screenPoints.length; i += 1) {
    const pt = screenPoints[i];
    if (
      pt.cx >= bx - pad &&
      pt.cx <= bx + bw + pad &&
      pt.cy >= by - pad &&
      pt.cy <= by + bh + pad
    ) {
      score += 900;
    }
  }

  // Prefer positions closer to the anchor
  const centerX = bx + bw / 2;
  const centerY = by + bh / 2;
  score += Math.hypot(centerX - anchorX, centerY - anchorY) * 0.35;

  return score;
}

export function computeExcentricLayout({
  cursorPlot,
  primaryHit,
  screenPoints,
  innerWidth,
  innerHeight,
  includeSeason = false,
  formatValue = defaultFormatValue,
}) {
  if (!primaryHit || !cursorPlot) return null;

  const [lx, ly] = cursorPlot;

  // Find tight neighbors around the cursor within LENS_RADIUS
  const nearby = [];
  for (let i = 0; i < screenPoints.length; i += 1) {
    const pt = screenPoints[i];
    if (pt.cx < 0 || pt.cx > innerWidth || pt.cy < 0 || pt.cy > innerHeight) continue;
    const dist = Math.hypot(pt.cx - lx, pt.cy - ly);
    if (dist <= LENS_RADIUS || pt.d.id === primaryHit.d.id) {
      nearby.push({ ...pt, dist });
    }
  }

  nearby.sort((a, b) => {
    if (a.d.id === primaryHit.d.id) return -1;
    if (b.d.id === primaryHit.d.id) return 1;
    return a.dist - b.dist;
  });

  const selected = nearby.slice(0, MAX_LABELS).map((item) => {
    const text = formatCompactText(item.d, includeSeason, formatValue);
    const boxW = Math.min(255, Math.max(118, Math.round(text.length * 6.05 + 24)));
    return {
      ...item,
      text,
      boxW,
      boxH: LABEL_HEIGHT,
      isPrimary: item.d.id === primaryHit.d.id,
    };
  });

  // Case 1: Single isolated point -> smart collision-avoiding compact pill
  if (selected.length === 1) {
    const item = selected[0];
    const { cx, cy, boxW, boxH } = item;
    const distances = [34, 58, 86];
    const angles = [
      -Math.PI / 6,
      0,
      Math.PI / 6,
      -Math.PI / 2,
      Math.PI / 2,
      (-5 * Math.PI) / 6,
      Math.PI,
      (5 * Math.PI) / 6,
    ];

    let best = null;
    for (const r of distances) {
      for (const a of angles) {
        const bx = cx + Math.cos(a) * r - (Math.cos(a) < -0.2 ? boxW : 0);
        const by = cy + Math.sin(a) * r - boxH / 2;
        const s = scoreBox(bx, by, boxW, boxH, screenPoints, innerWidth, innerHeight, cx, cy);
        if (!best || s < best.score) {
          best = {
            bx: clamp(bx, 4, Math.max(4, innerWidth - boxW - 4)),
            by: clamp(by, 4, Math.max(4, innerHeight - boxH - 4)),
            score: s,
          };
        }
      }
    }

    const bx = best.bx;
    const by = best.by;
    const ax = clamp(cx, bx, bx + boxW);
    const ay = clamp(cy, by, by + boxH);

    return {
      isCluster: false,
      lens: null,
      labels: [
        {
          ...item,
          x: bx,
          y: by,
          leaderX1: cx,
          leaderY1: cy,
          leaderX2: ax,
          leaderY2: ay,
        },
      ],
    };
  }

  // Case 2: Multiple close points -> Excentric Labeling with non-crossing leader lines
  // Order vertically by point Y so stacked horizontal leader lines never cross
  const ordered = [...selected].sort((a, b) => a.cy - b.cy);
  const stackH = ordered.length * LABEL_HEIGHT + (ordered.length - 1) * LABEL_GAP;
  const maxBoxW = Math.max(...ordered.map((it) => it.boxW));
  const offset = LENS_RADIUS + 14;

  const candidates = [
    { side: 'right', sx: lx + offset, sy: clamp(ly - stackH / 2, 6, innerHeight - stackH - 6) },
    { side: 'left', sx: lx - offset - maxBoxW, sy: clamp(ly - stackH / 2, 6, innerHeight - stackH - 6) },
    { side: 'right', sx: lx + 18, sy: ly - offset - stackH },
    { side: 'right', sx: lx + 18, sy: ly + offset },
    { side: 'left', sx: lx - 18 - maxBoxW, sy: ly - offset - stackH },
    { side: 'left', sx: lx - 18 - maxBoxW, sy: ly + offset },
  ];

  let bestStack = null;
  for (const cand of candidates) {
    const rawSx = cand.sx;
    const rawSy = cand.sy;
    let lensOverlap = 0;
    const lensPad = LENS_RADIUS + 4;
    if (
      lx + lensPad > rawSx &&
      lx - lensPad < rawSx + maxBoxW &&
      ly + lensPad > rawSy &&
      ly - lensPad < rawSy + stackH
    ) {
      lensOverlap = 3500;
    }
    const s =
      scoreBox(rawSx, rawSy, maxBoxW, stackH, screenPoints, innerWidth, innerHeight, lx, ly) +
      lensOverlap;
    if (!bestStack || s < bestStack.score) {
      bestStack = {
        ...cand,
        sx: clamp(rawSx, 4, Math.max(4, innerWidth - maxBoxW - 4)),
        sy: clamp(rawSy, 4, Math.max(4, innerHeight - stackH - 4)),
        score: s,
      };
    }
  }

  const alignLeftSide = bestStack.side === 'left';
  const labels = ordered.map((item, idx) => {
    const y = bestStack.sy + idx * (LABEL_HEIGHT + LABEL_GAP);
    const x = alignLeftSide ? bestStack.sx + (maxBoxW - item.boxW) : bestStack.sx;
    const anchorX = clamp(item.cx, x, x + item.boxW);
    const anchorY = clamp(item.cy, y, y + item.boxH);
    return {
      ...item,
      x,
      y,
      leaderX1: item.cx,
      leaderY1: item.cy,
      leaderX2: anchorX,
      leaderY2: anchorY,
    };
  });

  return {
    isCluster: true,
    lens: { cx: lx, cy: ly, r: LENS_RADIUS },
    labels,
  };
}
