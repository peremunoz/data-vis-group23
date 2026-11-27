import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { getClubColor } from '../utils/dataLoader';
import { FACTORS, RESIDUAL_GROUPS as GROUPS, groupByResidualThirds, jitterOf } from '../utils/factors';

/**
 * Chart 2, "Groups" view: answers "how do clubs above expectation differ from clubs below?".
 * Club-seasons are split into thirds by residual (points minus the Chart 1 trend line), so no
 * arbitrary threshold is needed. For each factor, one lane per group: every club-season is a
 * dot (all data stays visible) and a tick marks the group median (the summary to compare).
 *
 * Brushing: drag on the strip under a factor's axis to keep a range. Ranges on several factors
 * combine (AND), and matching club-seasons are highlighted here and in Chart 1 (cross-filtering,
 * lecture08).
 */
const W = 520;
const LANE_H = 24;
const STRIP_H = 14;
const M = { top: 6, right: 16, bottom: 26 + STRIP_H, left: 132 };
const IW = W - M.left - M.right;
const IH = LANE_H * GROUPS.length;
const H = IH + M.top + M.bottom;

function GroupRow({ factor, xScale, items, counts, isHighlighted, anyHighlight, range, onRange, onHoverClub, onToggleClub, fmtPts }) {
  const brushRef = useRef(null);
  const brushRefBehavior = useRef(null);

  // Horizontal brush on the strip below the lanes (keeps the dots hoverable/clickable)
  useEffect(() => {
    const g = d3.select(brushRef.current);
    const brush = d3
      .brushX()
      .extent([[0, IH + 2], [IW, IH + 2 + STRIP_H]])
      .on('end', (event) => {
        if (!event.sourceEvent) return; // programmatic move
        if (!event.selection) onRange(null);
        else onRange(event.selection.map((px) => xScale.invert(px)));
      });
    brushRefBehavior.current = brush;
    g.call(brush);
    return () => g.on('.brush', null);
  }, [xScale, onRange]);

  // Keep the visual brush in sync when ranges are cleared from outside
  useEffect(() => {
    if (!brushRefBehavior.current) return;
    const g = d3.select(brushRef.current);
    g.call(brushRefBehavior.current.move, range ? range.map((v) => xScale(v)) : null);
  }, [range, xScale]);

  const visible = items.filter((x) => x.d.factors[factor.key] != null);
  const ordered = [...visible].sort((a, b) => isHighlighted(a) - isHighlighted(b));

  return (
    <figure className="factor-panel factor-group-panel">
      <figcaption>
        <strong>{factor.label}</strong>
        <span>
          {factor.note}
          {range && ` · filter: ${factor.format(range[0])} – ${factor.format(range[1])}`}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${factor.label} by group`}>
        <g transform={`translate(${M.left},${M.top})`}>
          {GROUPS.map((g, gi) => {
            const laneY = gi * LANE_H;
            const median = d3.median(
              visible.filter((x) => x.group === g.key),
              (x) => x.d.factors[factor.key]
            );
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
                      {factor.format(median)}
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
                cx={xScale(x.d.factors[factor.key])}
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
                  {`${x.d.club} ${x.d.season}\n${factor.label}: ${factor.format(x.d.factors[factor.key])}\n` +
                    `Points vs expected: ${fmtPts(x.residual)}`}
                </title>
              </circle>
            );
          })}

          {/* Brush strip */}
          <rect x={0} y={IH + 2} width={IW} height={STRIP_H} fill="#eef2f7" rx={3} />
          <text x={IW - 4} y={IH + 2 + STRIP_H / 2} dy="0.32em" textAnchor="end" className="factor-tick brush-hint">
            drag to filter
          </text>
          <g ref={brushRef} className="factor-brush" />

          {xScale.ticks(5).map((t) => (
            <g key={`x-${t}`} transform={`translate(${xScale(t)},${IH + STRIP_H + 2})`}>
              <line y1={0} y2={4} stroke="#94a3b8" />
              <text y={15} textAnchor="middle" className="factor-tick">
                {factor.format(t)}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </figure>
  );
}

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
  onBrushChange,
}) {
  const selectedSet = useMemo(() => new Set(selectedClubIds), [selectedClubIds]);
  const brushedSet = useMemo(() => new Set(brushedIds), [brushedIds]);
  const [ranges, setRanges] = useState({}); // factor key -> [min, max]

  const { items, cuts } = useMemo(
    () => groupByResidualThirds(data, regression, getX),
    [data, regression, getX]
  );

  const xScales = useMemo(() => {
    const scales = {};
    for (const f of FACTORS) {
      const values = allData.map((d) => d.factors?.[f.key]).filter((v) => v != null);
      scales[f.key] = d3.scaleLinear().domain(d3.extent(values)).range([0, IW]).nice();
    }
    return scales;
  }, [allData]);

  // Range setters are stable per factor so the brush effects do not re-run on every render
  const rangeSetters = useMemo(() => {
    const setters = {};
    for (const f of FACTORS) {
      setters[f.key] = (range) =>
        setRanges((prev) => {
          const next = { ...prev };
          if (range) next[f.key] = range;
          else delete next[f.key];
          return next;
        });
    }
    return setters;
  }, []);

  // Cross-filter: club-seasons inside every active range -> shared brushed ids
  const activeKeys = Object.keys(ranges);
  useEffect(() => {
    if (activeKeys.length === 0) return;
    const matched = items
      .filter((x) =>
        activeKeys.every((k) => {
          const v = x.d.factors[k];
          return v != null && v >= ranges[k][0] && v <= ranges[k][1];
        })
      )
      .map((x) => x.d.id);
    onBrushChange(matched);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ranges, items]);

  const clearRanges = () => {
    setRanges({});
    onBrushChange([]);
  };

  // Leaving the view removes its filter from Chart 1
  const hadRanges = useRef(false);
  hadRanges.current = activeKeys.length > 0;
  useEffect(() => () => {
    if (hadRanges.current) onBrushChange([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      {activeKeys.length > 0 && (
        <div className="factor-filter-bar">
          <span>
            {brushedIds.length} club-season(s) match {activeKeys.length} factor filter(s)
          </span>
          <button type="button" className="mini-btn" onClick={clearRanges}>
            Clear filters
          </button>
        </div>
      )}
      {FACTORS.map((f) => (
        <GroupRow
          key={f.key}
          factor={f}
          xScale={xScales[f.key]}
          items={items}
          counts={counts}
          isHighlighted={isHighlighted}
          anyHighlight={anyHighlight}
          range={ranges[f.key] ?? null}
          onRange={rangeSetters[f.key]}
          onHoverClub={onHoverClub}
          onToggleClub={onToggleClub}
          fmtPts={fmtPts}
        />
      ))}
      <p className="factor-footnote">
        Groups are thirds of the visible club-seasons by points vs the Chart 1 trend line
        {cuts && ` (above: more than ${fmtPts(cuts.high)} pts, below: less than ${fmtPts(cuts.low)} pts)`}.
        Thick tick = group median. Drag on the grey strip under an axis to filter; filters on
        several factors combine and highlight the clubs in Chart 1. With one season, each group
        has only about 7 clubs. Associations only, not causes.
      </p>
    </div>
  );
}
