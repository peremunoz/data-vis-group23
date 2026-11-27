import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { getClubColor } from '../utils/dataLoader';
import { FACTORS, RESIDUAL_GROUPS as GROUPS, groupByResidualThirds } from '../utils/factors';

/**
 * Chart 2, "Radar" view (for comparison with "Groups"): same three groups, one polygon per
 * group joining the group medians of each factor. Pinned or hovered clubs are drawn as thin
 * polygons on top. Design rules from reading03: common scale per axis (min at the centre,
 * max at the edge, fixed over all seasons), straight grid lines, transparent fills.
 * Caveat (lecture08): polygon area and shape depend on axis order and have no meaning;
 * outward means a higher value, not "better".
 */
const W = 520;
const H = 390;
const CX = W / 2;
const CY = 200;
const R = 125;
const RINGS = [0.25, 0.5, 0.75, 1];

export default function FactorRadar({
  data,
  allData,
  getX,
  regression,
  selectedClubIds,
  hoveredClubId,
  onHoverClub,
  onToggleClub,
}) {
  const { items, cuts } = useMemo(
    () => groupByResidualThirds(data, regression, getX),
    [data, regression, getX]
  );

  // One radial scale per factor, fixed over all seasons (same domains as the other views)
  const rScales = useMemo(() => {
    const scales = {};
    for (const f of FACTORS) {
      const values = allData.map((d) => d.factors?.[f.key]).filter((v) => v != null);
      scales[f.key] = d3.scaleLinear().domain(d3.extent(values)).range([0, R]).nice();
    }
    return scales;
  }, [allData]);

  if (items.length === 0) {
    return (
      <div className="factor-empty">
        Factor data is available from 2012/13 (source coverage). Select a season from
        2012/13 onwards on the timeline.
      </div>
    );
  }

  const angle = (i) => (Math.PI * 2 * i) / FACTORS.length - Math.PI / 2;
  const pointAt = (i, r) => [CX + Math.cos(angle(i)) * r, CY + Math.sin(angle(i)) * r];
  const polygon = (values) =>
    values.map((v, i) => pointAt(i, rScales[FACTORS[i].key](v)).join(',')).join(' ');

  const groupMedians = GROUPS.map((g) => {
    const members = items.filter((x) => x.group === g.key);
    const medians = FACTORS.map((f) => d3.median(members, (x) => x.d.factors[f.key]));
    return { ...g, n: members.length, medians, complete: medians.every((v) => v != null) };
  });

  const activeIds = new Set(selectedClubIds);
  if (hoveredClubId) activeIds.add(hoveredClubId);
  const clubPolygons = items.filter(
    (x) => activeIds.has(x.d.clubId) && FACTORS.every((f) => x.d.factors[f.key] != null)
  );
  const incompleteActive = items.filter(
    (x) => activeIds.has(x.d.clubId) && !FACTORS.every((f) => x.d.factors[f.key] != null)
  ).length;
  const fmtPts = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

  return (
    <div className="factor-panels">
      <div className="heatmap-legend">
        {groupMedians.map((g) => (
          <span key={g.key} className="radar-legend-item">
            <span className="radar-legend-swatch" style={{ borderColor: g.color, background: `${g.color}22` }} />
            {g.label} ({g.n})
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Radar of group medians per factor" className="heatmap-svg">
        {/* Grid: straight-line rings and one axis per factor */}
        {RINGS.map((t) => (
          <polygon
            key={t}
            points={FACTORS.map((_, i) => pointAt(i, R * t).join(',')).join(' ')}
            fill="none"
            stroke="#e2e8f0"
          />
        ))}
        {FACTORS.map((f, i) => {
          const [x, y] = pointAt(i, R);
          const [lx, ly] = pointAt(i, R + 16);
          const [min, max] = rScales[f.key].domain();
          const anchor = Math.abs(Math.cos(angle(i))) < 0.2 ? 'middle' : Math.cos(angle(i)) > 0 ? 'start' : 'end';
          return (
            <g key={f.key}>
              <line x1={CX} y1={CY} x2={x} y2={y} stroke="#cbd5e1" />
              <text x={lx} y={ly} textAnchor={anchor} dy="0.32em" className="radar-axis-label">
                {f.label}
              </text>
              <text x={lx} y={ly + 12} textAnchor={anchor} dy="0.32em" className="factor-tick">
                {`${f.format(min)} (centre) – ${f.format(max)}`}
              </text>
            </g>
          );
        })}

        {/* Group medians */}
        {groupMedians.map((g) =>
          g.complete ? (
            <g key={g.key}>
              <polygon points={polygon(g.medians)} fill={g.color} fillOpacity={0.1} stroke={g.color} strokeWidth={2} />
              {g.medians.map((v, i) => {
                const [x, y] = pointAt(i, rScales[FACTORS[i].key](v));
                return (
                  <circle key={i} cx={x} cy={y} r={3.2} fill={g.color}>
                    <title>{`${g.label}: median ${FACTORS[i].label} ${FACTORS[i].format(v)}`}</title>
                  </circle>
                );
              })}
            </g>
          ) : null
        )}

        {/* Pinned / hovered club-seasons */}
        {clubPolygons.map((x) => (
          <polygon
            key={x.d.id}
            points={polygon(FACTORS.map((f) => x.d.factors[f.key]))}
            fill="none"
            stroke={getClubColor(x.d.clubId)}
            strokeWidth={1.4}
            strokeOpacity={0.9}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => onHoverClub(x.d.clubId)}
            onMouseLeave={() => onHoverClub(null)}
            onClick={() => onToggleClub(x.d.clubId)}
          >
            <title>
              {`${x.d.club} ${x.d.season} (${fmtPts(x.residual)} vs expected)\n` +
                FACTORS.map((f) => `${f.label}: ${f.format(x.d.factors[f.key])}`).join('\n')}
            </title>
          </polygon>
        ))}
      </svg>
      <p className="factor-footnote">
        Polygons join the group medians (same thirds as the Groups view
        {cuts && `: above more than ${fmtPts(cuts.high)} pts, below less than ${fmtPts(cuts.low)} pts`}).
        Each axis runs from its minimum (centre) to its maximum (edge) over all seasons; outward
        means higher, not better. Polygon area and shape depend on the axis order and carry no
        meaning. Pin or hover a club in Chart 1 to overlay it.
        {incompleteActive > 0 && ` ${incompleteActive} highlighted club-season(s) not drawn (a factor is missing).`}
      </p>
    </div>
  );
}
