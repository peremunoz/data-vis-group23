import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { getClubColor } from '../utils/dataLoader';
import { FACTORS, residualOf } from '../utils/factors';

/**
 * Chart 2, "Radar" view: profile of at most MAX_CLUBS clubs against the league median.
 * This is the one radar use the lecturer accepts (lecture08): a handful of items overlaid
 * for comparison. Clubs = pinned clubs (in pin order), then the hovered club if there is room.
 * For a season range, each club's polygon is its median per factor over the visible seasons.
 * Design rules from reading03: common scale per axis (min at the centre, max at the edge,
 * fixed over all seasons), straight grid lines, transparent fills.
 * Caveat (lecture08): area and shape depend on axis order and carry no meaning;
 * outward means a higher value, not "better".
 */
const MAX_CLUBS = 4;
const W = 520;
const H = 390;
const CX = W / 2;
const CY = 200;
const R = 125;
const RINGS = [0.25, 0.5, 0.75, 1];
const MEDIAN_COLOR = '#64748b';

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
  // One radial scale per factor, fixed over all seasons (same domains as the other views)
  const rScales = useMemo(() => {
    const scales = {};
    for (const f of FACTORS) {
      const values = allData.map((d) => d.factors?.[f.key]).filter((v) => v != null);
      scales[f.key] = d3.scaleLinear().domain(d3.extent(values)).range([0, R]).nice();
    }
    return scales;
  }, [allData]);

  const withFactors = useMemo(() => data.filter((d) => d.factors), [data]);

  // Clubs to draw: pinned first, then hovered, capped at MAX_CLUBS
  const clubIds = useMemo(() => {
    const ids = [...selectedClubIds];
    if (hoveredClubId && !ids.includes(hoveredClubId)) ids.push(hoveredClubId);
    return ids;
  }, [selectedClubIds, hoveredClubId]);

  const profiles = useMemo(
    () =>
      clubIds
        .map((clubId) => {
          const rows = withFactors.filter((d) => d.clubId === clubId);
          if (rows.length === 0) return null;
          const values = FACTORS.map((f) => d3.median(rows, (d) => d.factors[f.key]));
          const residual = regression ? d3.mean(rows, (d) => residualOf(d, regression, getX)) : null;
          return {
            clubId,
            club: rows[0].club,
            seasons: rows.length === 1 ? rows[0].season : `${rows.length} seasons`,
            values,
            residual,
            complete: values.every((v) => v != null),
          };
        })
        .filter(Boolean),
    [clubIds, withFactors, regression, getX]
  );

  if (withFactors.length === 0) {
    return (
      <div className="factor-empty">
        Factor data is available from 2012/13 (source coverage). Select a season from
        2012/13 onwards on the timeline.
      </div>
    );
  }

  const drawn = profiles.filter((p) => p.complete).slice(0, MAX_CLUBS);
  const notDrawnIncomplete = profiles.filter((p) => !p.complete).length;
  const notDrawnOverCap = Math.max(0, profiles.filter((p) => p.complete).length - MAX_CLUBS);
  const leagueMedian = FACTORS.map((f) => d3.median(withFactors, (d) => d.factors[f.key]));

  const angle = (i) => (Math.PI * 2 * i) / FACTORS.length - Math.PI / 2;
  const pointAt = (i, r) => [CX + Math.cos(angle(i)) * r, CY + Math.sin(angle(i)) * r];
  const polygon = (values) =>
    values.map((v, i) => pointAt(i, rScales[FACTORS[i].key](v)).join(',')).join(' ');
  const fmtPts = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

  return (
    <div className="factor-panels">
      <div className="heatmap-legend">
        <span className="radar-legend-item">
          <span className="radar-legend-swatch" style={{ borderColor: MEDIAN_COLOR, background: '#ffffff' }} />
          League median
        </span>
        {drawn.map((p) => (
          <span key={p.clubId} className="radar-legend-item">
            <span
              className="radar-legend-swatch"
              style={{ borderColor: getClubColor(p.clubId), background: `${getClubColor(p.clubId)}22` }}
            />
            {p.club} ({p.seasons}{p.residual != null ? `, ${fmtPts(p.residual)} pts vs expected` : ''})
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Radar of selected clubs vs league median" className="heatmap-svg">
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

        {/* Reference: league median of the visible club-seasons */}
        {leagueMedian.every((v) => v != null) && (
          <polygon points={polygon(leagueMedian)} fill="none" stroke={MEDIAN_COLOR} strokeWidth={2}>
            <title>
              {'League median\n' +
                FACTORS.map((f, i) => `${f.label}: ${f.format(leagueMedian[i])}`).join('\n')}
            </title>
          </polygon>
        )}

        {/* Clubs (max MAX_CLUBS) */}
        {drawn.map((p) => {
          const color = getClubColor(p.clubId);
          return (
            <g
              key={p.clubId}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => onHoverClub(p.clubId)}
              onMouseLeave={() => onHoverClub(null)}
              onClick={() => onToggleClub(p.clubId)}
            >
              <polygon points={polygon(p.values)} fill={color} fillOpacity={0.12} stroke={color} strokeWidth={2.2} />
              {p.values.map((v, i) => {
                const [x, y] = pointAt(i, rScales[FACTORS[i].key](v));
                return (
                  <circle key={i} cx={x} cy={y} r={3.4} fill={color}>
                    <title>{`${p.club}: ${FACTORS[i].label} ${FACTORS[i].format(v)}`}</title>
                  </circle>
                );
              })}
            </g>
          );
        })}

        {drawn.length === 0 && (
          <text x={CX} y={H - 6} textAnchor="middle" className="factor-tick">
            Pin up to {MAX_CLUBS} clubs in Chart 1 (or hover one) to compare them with the league median.
          </text>
        )}
      </svg>
      <p className="factor-footnote">
        Up to {MAX_CLUBS} clubs against the median of the visible club-seasons. For a season
        range, each club shows its median over those seasons. Each axis runs from its minimum
        (centre) to its maximum (edge) over all seasons; outward means higher, not better.
        Area and shape depend on the axis order and carry no meaning.
        {notDrawnOverCap > 0 && ` ${notDrawnOverCap} more pinned club(s) not drawn (max ${MAX_CLUBS}).`}
        {notDrawnIncomplete > 0 && ` ${notDrawnIncomplete} club(s) not drawn (a factor is missing).`}
      </p>
    </div>
  );
}
