import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { getClubColor } from '../utils/dataLoader';
import { FACTORS, residualOf } from '../utils/factors';

/**
 * Chart 2, "Parallel coordinates" view (for comparison). First axis = points above/below
 * the Chart 1 trend line (the task), then the four factors. One line per club-season.
 * Brushing on any axis keeps a range; ranges combine (AND) and the matching club-seasons are
 * highlighted here and in Chart 1 (lecture08: brushing/cross-filtering on parallel coordinates).
 * Limitation (lecture08): only neighbouring axes show their relation directly.
 */
const W = 520;
const H = 330;
const M = { top: 46, right: 52, bottom: 26, left: 56 };
const IW = W - M.left - M.right;
const IH = H - M.top - M.bottom;

const RESIDUAL_AXIS = {
  key: 'residual',
  label: 'Points vs expected',
  format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}`,
};
const AXES = [RESIDUAL_AXIS, ...FACTORS];

function AxisBrush({ x, yScale, range, onRange }) {
  const ref = useRef(null);
  const behavior = useRef(null);

  useEffect(() => {
    const g = d3.select(ref.current);
    const brush = d3
      .brushY()
      .extent([[x - 9, 0], [x + 9, IH]])
      .on('end', (event) => {
        if (!event.sourceEvent) return;
        if (!event.selection) onRange(null);
        else onRange(event.selection.map((py) => yScale.invert(py)).sort(d3.ascending));
      });
    behavior.current = brush;
    g.call(brush);
    return () => g.on('.brush', null);
  }, [x, yScale, onRange]);

  useEffect(() => {
    if (!behavior.current) return;
    d3.select(ref.current).call(
      behavior.current.move,
      range ? [yScale(range[1]), yScale(range[0])] : null
    );
  }, [range, yScale]);

  return <g ref={ref} className="factor-brush" />;
}

export default function FactorPCP({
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
  const [ranges, setRanges] = useState({});

  // Only club-seasons with every factor can be drawn as a full line
  const items = useMemo(() => {
    if (!regression) return [];
    return data
      .filter((d) => d.factors && FACTORS.every((f) => d.factors[f.key] != null))
      .map((d) => ({ d, residual: residualOf(d, regression, getX) }));
  }, [data, regression, getX]);
  const missing = data.filter((d) => d.factors).length - items.length;

  const xPos = useMemo(
    () => d3.scalePoint().domain(AXES.map((a) => a.key)).range([0, IW]),
    []
  );

  const yScales = useMemo(() => {
    const scales = {};
    const maxAbs = d3.max(items, (x) => Math.abs(x.residual)) ?? 10;
    scales.residual = d3.scaleLinear().domain([-maxAbs, maxAbs]).range([IH, 0]).nice();
    for (const f of FACTORS) {
      const values = allData.map((d) => d.factors?.[f.key]).filter((v) => v != null);
      scales[f.key] = d3.scaleLinear().domain(d3.extent(values)).range([IH, 0]).nice();
    }
    return scales;
  }, [allData, items]);

  const valueOf = (x, key) => (key === 'residual' ? x.residual : x.d.factors[key]);

  const rangeSetters = useMemo(() => {
    const setters = {};
    for (const a of AXES) {
      setters[a.key] = (range) =>
        setRanges((prev) => {
          const next = { ...prev };
          if (range) next[a.key] = range;
          else delete next[a.key];
          return next;
        });
    }
    return setters;
  }, []);

  const activeKeys = Object.keys(ranges);
  useEffect(() => {
    if (activeKeys.length === 0) return;
    const matched = items
      .filter((x) =>
        activeKeys.every((k) => {
          const v = valueOf(x, k);
          return v >= ranges[k][0] && v <= ranges[k][1];
        })
      )
      .map((x) => x.d.id);
    onBrushChange(matched);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ranges, items]);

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

  const isHighlighted = (x) =>
    selectedSet.has(x.d.clubId) || brushedSet.has(x.d.id) || hoveredClubId === x.d.clubId;
  const anyHighlight = selectedSet.size > 0 || brushedSet.size > 0 || hoveredClubId != null;
  const ordered = [...items].sort((a, b) => isHighlighted(a) - isHighlighted(b));
  const line = (x) =>
    d3.line()(AXES.map((a) => [xPos(a.key), yScales[a.key](valueOf(x, a.key))]));
  const fmtPts = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

  return (
    <div className="factor-panels">
      {activeKeys.length > 0 && (
        <div className="factor-filter-bar">
          <span>
            {brushedIds.length} club-season(s) match {activeKeys.length} axis filter(s)
          </span>
          <button
            type="button"
            className="mini-btn"
            onClick={() => {
              setRanges({});
              onBrushChange([]);
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Parallel coordinates of points vs expected and factors" className="heatmap-svg">
        <g transform={`translate(${M.left},${M.top})`}>
          {ordered.map((x) => {
            const hl = isHighlighted(x);
            const path = line(x);
            return (
              <g
                key={x.d.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => onHoverClub(x.d.clubId)}
                onMouseLeave={() => onHoverClub(null)}
                onClick={() => onToggleClub(x.d.clubId)}
              >
                {/* wide invisible path makes thin lines easy to hover */}
                <path d={path} fill="none" stroke="transparent" strokeWidth={7} />
                <path
                  d={path}
                  fill="none"
                  stroke={hl ? getClubColor(x.d.clubId) : '#64748b'}
                  strokeWidth={hl ? 2.2 : 1.2}
                  strokeOpacity={hl ? 0.95 : anyHighlight ? 0.12 : 0.4}
                />
                <title>
                  {`${x.d.club} ${x.d.season} (${fmtPts(x.residual)} vs expected)\n` +
                    FACTORS.map((f) => `${f.label}: ${f.format(x.d.factors[f.key])}`).join('\n')}
                </title>
              </g>
            );
          })}

          {AXES.map((a) => {
            const x = xPos(a.key);
            const y = yScales[a.key];
            return (
              <g key={a.key}>
                <line x1={x} x2={x} y1={0} y2={IH} stroke="#94a3b8" />
                {y.ticks(5).map((t) => (
                  <g key={t} transform={`translate(${x},${y(t)})`}>
                    <line x1={-3} x2={0} stroke="#94a3b8" />
                    <text x={-5} dy="0.32em" textAnchor="end" className="factor-tick">
                      {a.format(t)}
                    </text>
                  </g>
                ))}
                {a.key === 'residual' && (
                  <line x1={x - 6} x2={x + 6} y1={y(0)} y2={y(0)} stroke="#0f172a" strokeWidth={1.5} />
                )}
                <text x={x} y={-26} textAnchor="middle" className="radar-axis-label">
                  {a.label}
                </text>
                <text x={x} y={-13} textAnchor="middle" className="factor-tick">
                  {a.key === 'residual' ? '(task)' : 'drag to filter'}
                </text>
                <AxisBrush x={x} yScale={y} range={ranges[a.key] ?? null} onRange={rangeSetters[a.key]} />
              </g>
            );
          })}
        </g>
      </svg>
      <p className="factor-footnote">
        One line per club-season. First axis: points above (+) or below (−) the Chart 1 trend line.
        Drag along any axis to filter; filters combine and highlight the clubs in Chart 1. Only
        neighbouring axes can be compared directly (lecture08).
        {missing > 0 && ` ${missing} club-season(s) not drawn (a factor is missing).`}
      </p>
    </div>
  );
}
