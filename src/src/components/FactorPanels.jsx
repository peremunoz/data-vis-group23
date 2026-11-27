import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { getClubColor } from '../utils/dataLoader';

/**
 * Chart 2 (sketch): one small scatterplot per factor.
 * y = residual = actual points - points expected from the Chart 1 trend line (same fit,
 *     same x measure), so "above 0" means the club got more points than its squad value predicts.
 * x = factor that may help explain the residual. Associations only, no causal claim.
 * All panels share the y scale so they can be compared (small multiples, lecture08/09).
 */
const FACTORS = [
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

const W = 260;
const H = 190;
const M = { top: 10, right: 12, bottom: 30, left: 34 };
const IW = W - M.left - M.right;
const IH = H - M.top - M.bottom;

export default function FactorPanels({
  data,
  allData,
  getX,
  regression,
  selectedClubIds,
  hoveredClubId,
  brushedIds,
  onHoverClub,
  onToggleClub,
}) {
  const selectedSet = useMemo(() => new Set(selectedClubIds), [selectedClubIds]);
  const brushedSet = useMemo(() => new Set(brushedIds), [brushedIds]);

  // Residual against the same trend line drawn in Chart 1
  const points = useMemo(() => {
    if (!regression) return [];
    return data
      .filter((d) => d.factors)
      .map((d) => ({
        d,
        residual: d.points - (regression.slope * getX(d) + regression.intercept),
      }));
  }, [data, regression, getX]);

  const missingCount = data.length - points.length;

  // Shared, symmetric y scale around 0 for all panels
  const yScale = useMemo(() => {
    const maxAbs = d3.max(points, (p) => Math.abs(p.residual)) ?? 10;
    return d3.scaleLinear().domain([-maxAbs, maxAbs]).range([IH, 0]).nice();
  }, [points]);

  // x scales fixed over all seasons so positions are comparable when the season changes
  const xScales = useMemo(() => {
    const scales = {};
    for (const f of FACTORS) {
      const values = allData.map((d) => d.factors?.[f.key]).filter((v) => v != null);
      scales[f.key] = d3.scaleLinear().domain(d3.extent(values)).range([0, IW]).nice();
    }
    return scales;
  }, [allData]);

  if (points.length === 0) {
    return (
      <div className="factor-empty">
        Factor data is available from 2012/13 (source coverage). Select a season from
        2012/13 onwards on the timeline.
      </div>
    );
  }

  const anyHighlight = selectedSet.size > 0 || brushedSet.size > 0 || hoveredClubId != null;

  return (
    <div className="factor-panels">
      <div className="factor-grid">
        {FACTORS.map((f) => {
          const xScale = xScales[f.key];
          const visible = points.filter((p) => p.d.factors[f.key] != null);
          const isHighlighted = (p) =>
            selectedSet.has(p.d.clubId) || brushedSet.has(p.d.id) || hoveredClubId === p.d.clubId;
          // Highlighted dots last so they are drawn on top
          const ordered = [...visible].sort((a, b) => isHighlighted(a) - isHighlighted(b));

          return (
            <figure key={f.key} className="factor-panel">
              <figcaption>
                <strong>{f.label}</strong>
                <span>{f.note}</span>
              </figcaption>
              <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${f.label} vs points above or below expected`}>
                <g transform={`translate(${M.left},${M.top})`}>
                  {/* y ticks + zero line ("as expected") */}
                  {yScale.ticks(4).map((t) => (
                    <g key={`y-${t}`} transform={`translate(0,${yScale(t)})`}>
                      <line x1={0} x2={IW} stroke={t === 0 ? '#94a3b8' : '#eef2f7'} strokeWidth={t === 0 ? 1.2 : 1} />
                      <text x={-5} dy="0.32em" textAnchor="end" className="factor-tick">
                        {t > 0 ? `+${t}` : t}
                      </text>
                    </g>
                  ))}
                  {/* x ticks */}
                  {xScale.ticks(4).map((t) => (
                    <g key={`x-${t}`} transform={`translate(${xScale(t)},${IH})`}>
                      <line y1={0} y2={4} stroke="#94a3b8" />
                      <text y={15} textAnchor="middle" className="factor-tick">
                        {f.format(t)}
                      </text>
                    </g>
                  ))}
                  <line x1={0} x2={IW} y1={IH} y2={IH} stroke="#cbd5e1" />

                  {ordered.map((p) => {
                    const hl = isHighlighted(p);
                    return (
                      <circle
                        key={p.d.id}
                        cx={xScale(p.d.factors[f.key])}
                        cy={yScale(p.residual)}
                        r={hl ? 4.6 : 3}
                        fill={hl ? getClubColor(p.d.clubId) : '#64748b'}
                        fillOpacity={hl ? 0.95 : anyHighlight ? 0.15 : 0.5}
                        stroke={hl ? '#0f172a' : 'none'}
                        strokeWidth={hl ? 1 : 0}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => onHoverClub(p.d.clubId)}
                        onMouseLeave={() => onHoverClub(null)}
                        onClick={() => onToggleClub(p.d.clubId)}
                      >
                        <title>
                          {`${p.d.club} ${p.d.season}\n${f.label}: ${f.format(p.d.factors[f.key])}\n` +
                            `Points vs expected: ${p.residual >= 0 ? '+' : ''}${p.residual.toFixed(1)}`}
                        </title>
                      </circle>
                    );
                  })}
                </g>
              </svg>
            </figure>
          );
        })}
      </div>
      <p className="factor-footnote">
        y axis: points above (+) or below (−) the Chart 1 trend line. Each dot is a club-season;
        hover or click to link with Chart 1. Associations only, not causes.
        {missingCount > 0 &&
          ` ${missingCount} visible club-season(s) have no factor data (before 2012/13 or incomplete lineups in the source).`}
      </p>
    </div>
  );
}
