import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { getClubColor } from '../utils/dataLoader';
import { FACTORS, jitterOf, residualOf } from '../utils/factors';

/**
 * Chart 2, "Groups" view: answers "how do clubs above expectation differ from clubs below?".
 * Club-seasons are split into thirds by residual (points minus the Chart 1 trend line), so no
 * arbitrary threshold is needed. For each factor, one lane per group: every club-season is a
 * dot (all data stays visible) and a tick marks the group median (the summary to compare).
 */
const GROUPS = [
  { key: 'above', label: 'Above expected', color: '#2166ac' },
  { key: 'middle', label: 'As expected', color: '#64748b' },
  { key: 'below', label: 'Below expected', color: '#b2182b' },
];

const W = 520;
const LANE_H = 24;
const M = { top: 6, right: 16, bottom: 26, left: 132 };
const IW = W - M.left - M.right;
const IH = LANE_H * GROUPS.length;
const H = IH + M.top + M.bottom;

export default function FactorGroups({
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

  const { items, cuts } = useMemo(() => {
    if (!regression) return { items: [], cuts: null };
    const withRes = data
      .filter((d) => d.factors)
      .map((d) => ({ d, residual: residualOf(d, regression, getX) }));
    if (withRes.length < 3) return { items: withRes.map((x) => ({ ...x, group: 'middle' })), cuts: null };
    const sorted = withRes.map((x) => x.residual).sort(d3.ascending);
    const low = d3.quantileSorted(sorted, 1 / 3);
    const high = d3.quantileSorted(sorted, 2 / 3);
    return {
      items: withRes.map((x) => ({
        ...x,
        group: x.residual > high ? 'above' : x.residual < low ? 'below' : 'middle',
      })),
      cuts: { low, high },
    };
  }, [data, regression, getX]);

  const xScales = useMemo(() => {
    const scales = {};
    for (const f of FACTORS) {
      const values = allData.map((d) => d.factors?.[f.key]).filter((v) => v != null);
      scales[f.key] = d3.scaleLinear().domain(d3.extent(values)).range([0, IW]).nice();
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

  const counts = d3.rollup(items, (v) => v.length, (x) => x.group);
  const anyHighlight = selectedSet.size > 0 || brushedSet.size > 0 || hoveredClubId != null;
  const isHighlighted = (x) =>
    selectedSet.has(x.d.clubId) || brushedSet.has(x.d.id) || hoveredClubId === x.d.clubId;
  const fmtPts = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

  return (
    <div className="factor-panels">
      {FACTORS.map((f) => {
        const xScale = xScales[f.key];
        const visible = items.filter((x) => x.d.factors[f.key] != null);
        const ordered = [...visible].sort((a, b) => isHighlighted(a) - isHighlighted(b));

        return (
          <figure key={f.key} className="factor-panel factor-group-panel">
            <figcaption>
              <strong>{f.label}</strong>
              <span>{f.note}</span>
            </figcaption>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${f.label} by group`}>
              <g transform={`translate(${M.left},${M.top})`}>
                {GROUPS.map((g, gi) => {
                  const laneY = gi * LANE_H;
                  const values = visible
                    .filter((x) => x.group === g.key)
                    .map((x) => x.d.factors[f.key]);
                  const median = d3.median(values);
                  return (
                    <g key={g.key}>
                      <rect x={0} y={laneY + 1} width={IW} height={LANE_H - 2} fill={gi % 2 ? '#ffffff' : '#f8fafc'} />
                      <text x={-8} y={laneY + LANE_H / 2} dy="0.32em" textAnchor="end" className="group-label" fill={g.color}>
                        {g.label} ({counts.get(g.key) ?? 0})
                      </text>
                      {median != null && (
                        <g transform={`translate(${xScale(median)},0)`}>
                          <line y1={laneY + 2} y2={laneY + LANE_H - 2} stroke={g.color} strokeWidth={2.5} />
                          <text y={laneY + 2} dx={4} dy="0.8em" className="median-label" fill={g.color}>
                            {f.format(median)}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {ordered.map((x) => {
                  const gi = GROUPS.findIndex((g) => g.key === x.group);
                  const hl = isHighlighted(x);
                  return (
                    <circle
                      key={x.d.id}
                      cx={xScale(x.d.factors[f.key])}
                      cy={gi * LANE_H + LANE_H / 2 + jitterOf(x.d.id) * (LANE_H / 2 - 5)}
                      r={hl ? 4.6 : 3}
                      fill={hl ? getClubColor(x.d.clubId) : '#64748b'}
                      fillOpacity={hl ? 0.95 : anyHighlight ? 0.15 : 0.45}
                      stroke={hl ? '#0f172a' : 'none'}
                      strokeWidth={hl ? 1 : 0}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => onHoverClub(x.d.clubId)}
                      onMouseLeave={() => onHoverClub(null)}
                      onClick={() => onToggleClub(x.d.clubId)}
                    >
                      <title>
                        {`${x.d.club} ${x.d.season}\n${f.label}: ${f.format(x.d.factors[f.key])}\n` +
                          `Points vs expected: ${fmtPts(x.residual)}`}
                      </title>
                    </circle>
                  );
                })}

                {xScale.ticks(5).map((t) => (
                  <g key={`x-${t}`} transform={`translate(${xScale(t)},${IH})`}>
                    <line y1={0} y2={4} stroke="#94a3b8" />
                    <text y={15} textAnchor="middle" className="factor-tick">
                      {f.format(t)}
                    </text>
                  </g>
                ))}
                <line x1={0} x2={IW} y1={IH} y2={IH} stroke="#cbd5e1" />
              </g>
            </svg>
          </figure>
        );
      })}
      <p className="factor-footnote">
        Groups are thirds of the visible club-seasons by points vs the Chart 1 trend line
        {cuts && ` (above: more than ${fmtPts(cuts.high)} pts, below: less than ${fmtPts(cuts.low)} pts)`}.
        Thick tick = group median. With one season, each group has only about 7 clubs.
        Associations only, not causes.
      </p>
    </div>
  );
}
