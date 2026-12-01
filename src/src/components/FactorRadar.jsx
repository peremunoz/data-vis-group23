import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { computeRegressionStats } from '../utils/dataLoader';
import { RADAR_FACTORS as FACTORS, residualOf } from '../utils/factors';
import { formatMillions, formatPercent } from '../utils/valueModes';

/**
 * Chart 2, radar (group decisions 2026-12-01). Axes = RADAR_FACTORS (utils/factors.js).
 * Task: how do clubs above the Chart 1 trend line differ from clubs below it? The user chooses
 * the clubs; the radar shows only what is selected in Chart 1:
 * - a rectangle or lasso region, if there is one: only the club-seasons inside it (no limit),
 *   otherwise
 * - the pinned clubs plus the hovered club (their visible club-seasons).
 * Selecting a vertical strip of Chart 1 (similar value) compares like with like.
 *
 * Colour encodes the task: blue = above that season's trend line, red = below (ColorBrewer
 * Blues/Reds; with up to SHADE_LIMIT polygons each gets its own shade, beyond that one blue
 * and one red with thin lines so the reading is blue vs red). Hover highlights one club.
 * reading03 rules: common scale per axis (min at centre, max at edge, fixed over all seasons),
 * straight grid lines, transparent fills. Area and shape depend on axis order, and radars do
 * not scale with the number of items (lecture08).
 */
const SHADE_LIMIT = 4;
const W = 520;
const H = 390;
const CX = W / 2;
const CY = 200;
const R = 125;
const RINGS = [0.25, 0.5, 0.75, 1];
const BLUES = ['#08519c', '#3182bd', '#6baed6', '#9ecae1'];
const REDS = ['#a50f15', '#de2d26', '#fb6a4a', '#fc9272'];

const hasAllFactors = (d) => d.factors && FACTORS.every((f) => d.factors[f.key] != null);
const valuesOf = (d) => FACTORS.map((f) => d.factors[f.key]);
const fmtPts = (v) => (v == null ? '' : `${v >= 0 ? '+' : ''}${v.toFixed(1)} pts`);
const valueLabel = (d) =>
  `${formatMillions(d.squadValue)}${d.valueShare != null ? `, ${formatPercent(d.valueShare)} of league` : ''}`;

export default function FactorRadar({
  data,
  allData,
  getX,
  selectedClubIds,
  hoveredClubId,
  brushedIds,
  onHoverClub,
  onToggleClub,
}) {
  const rScales = useMemo(() => {
    const scales = {};
    for (const f of FACTORS) {
      const values = allData.map((d) => d.factors?.[f.key]).filter((v) => v != null);
      scales[f.key] = d3.scaleLinear().domain(d3.extent(values)).range([0, R]).nice();
    }
    return scales;
  }, [allData]);

  // Points vs expected against each season's own trend line (Chart 1's line for one season)
  const residualById = useMemo(() => {
    const map = new Map();
    for (const rows of d3.group(allData, (d) => d.seasonStart).values()) {
      const reg = computeRegressionStats(rows, getX);
      if (!reg) continue;
      for (const d of rows) map.set(d.id, residualOf(d, reg, getX));
    }
    return map;
  }, [allData, getX]);

  const view = useMemo(() => {
    let selected;
    let source;
    if (brushedIds.length > 0) {
      // A region replaces everything else: only the club-seasons inside it (pinned clubs outside
      // it are left out until the region is cleared)
      const brushed = new Set(brushedIds);
      selected = data.filter((d) => brushed.has(d.id));
      source = 'region';
    } else {
      const clubs = new Set(selectedClubIds);
      if (hoveredClubId) clubs.add(hoveredClubId);
      selected = data.filter((d) => clubs.has(d.clubId));
      source = 'clubs';
    }
    if (selected.length === 0) return { state: 'empty' };

    const usable = selected
      .filter(hasAllFactors)
      .map((d) => ({ d, residual: residualById.get(d.id) ?? 0 }))
      .sort((a, b) => b.residual - a.residual);
    const excluded = selected.length - usable.length;
    if (usable.length === 0) return { state: 'no-factors' };

    const many = usable.length > SHADE_LIMIT;
    let blue = 0;
    let red = 0;
    const series = usable.map((x) => {
      const above = x.residual >= 0;
      let color;
      if (many) color = above ? BLUES[0] : REDS[0];
      else color = above ? BLUES[blue++ % BLUES.length] : REDS[red++ % REDS.length];
      return {
        key: x.d.id,
        clubId: x.d.clubId,
        values: valuesOf(x.d),
        color,
        legend: `${x.d.club} ${x.d.season} · ${valueLabel(x.d)}`,
        residual: x.residual,
        title: `${x.d.club} ${x.d.season}`,
      };
    });
    return {
      state: 'ok',
      source,
      series,
      many,
      excluded,
      nAbove: usable.filter((x) => x.residual >= 0).length,
      nBelow: usable.filter((x) => x.residual < 0).length,
    };
  }, [brushedIds, selectedClubIds, hoveredClubId, data, residualById]);

  if (view.state !== 'ok') {
    const messages = {
      empty:
        'Pin clubs in Chart 1 (or hover one), or select a region with the rectangle or lasso tool. Tip: a vertical strip compares clubs of similar squad value.',
      'no-factors': 'None of the selected club-seasons has all five factors.',
    };
    return <div className="factor-empty">{messages[view.state]}</div>;
  }

  const angle = (i) => (Math.PI * 2 * i) / FACTORS.length - Math.PI / 2;
  const pointAt = (i, r) => [CX + Math.cos(angle(i)) * r, CY + Math.sin(angle(i)) * r];
  const polygon = (values) =>
    values.map((v, i) => pointAt(i, rScales[FACTORS[i].key](v)).join(',')).join(' ');

  // Hovered club (here or in Chart 1) is emphasised and drawn last so it stays on top
  const isEmph = (s) => hoveredClubId != null && s.clubId === hoveredClubId && view.series.length > 1;
  const drawOrder = [...view.series].sort((a, b) => Number(isEmph(a)) - Number(isEmph(b)));
  const thin = view.many;
  const anyHover = thin && view.series.some(isEmph);

  return (
    <div className="radar-view">
      <div className="radar-legend-summary">
        <span style={{ color: BLUES[0], fontWeight: 700 }}>{view.nAbove} above expected</span>
        {' · '}
        <span style={{ color: REDS[0], fontWeight: 700 }}>{view.nBelow} below expected</span>
      </div>
      <div className={`radar-legend-list ${view.series.length > 6 ? 'is-scroll' : ''}`}>
        {view.series.map((s) => (
          <div
            key={s.key}
            className={`radar-legend-row ${isEmph(s) ? 'is-hovered' : ''}`}
            onMouseEnter={() => onHoverClub(s.clubId)}
            onMouseLeave={() => onHoverClub(null)}
          >
            <span className="radar-legend-swatch" style={{ borderColor: s.color, background: `${s.color}22` }} />
            {s.legend} · <span style={{ color: s.color, fontWeight: 700 }}>{fmtPts(s.residual)}</span> vs expected
          </div>
        ))}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Radar of the selected clubs over five factors" className="radar-svg">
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

        {drawOrder.map((s) => (
          <g
            key={s.key}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => onHoverClub(s.clubId)}
            onMouseLeave={() => onHoverClub(null)}
            onClick={() => onToggleClub(s.clubId)}
          >
            <polygon
              points={polygon(s.values)}
              fill={s.color}
              fillOpacity={thin ? (isEmph(s) ? 0.1 : 0) : 0.08}
              stroke={s.color}
              strokeWidth={isEmph(s) ? 3 : thin ? 1.2 : 2.2}
              strokeOpacity={thin && !isEmph(s) ? (anyHover ? 0.15 : 0.5) : 1}
            />
            {(!thin || isEmph(s)) &&
              s.values.map((v, i) => {
                const [x, y] = pointAt(i, rScales[FACTORS[i].key](v));
                return (
                  <circle key={FACTORS[i].key} cx={x} cy={y} r={isEmph(s) ? 4 : 3} fill={s.color}>
                    <title>{`${s.title}: ${FACTORS[i].label} ${FACTORS[i].format(v)}`}</title>
                  </circle>
                );
              })}
          </g>
        ))}
      </svg>

      <p className="factor-footnote">
        {view.source === 'region'
          ? `${view.series.length} club-season(s) inside the rectangle or lasso region in Chart 1 (clear it to see pinned clubs).`
          : 'Pinned and hovered clubs from Chart 1.'}{' '}
        Blue = above that season&apos;s trend line, red = below. Each axis runs from its minimum
        (centre) to its maximum (edge) over all seasons. Outward is better for availability (fewer
        injuries), goals − xG and xGA − goals conceded; for continuity and value concentration it
        only means higher, neither good nor bad. Area and shape depend on the axis order and carry
        no meaning.
        {thin && ' With many polygons only the blue-vs-red tendency is readable; hover one to follow a club.'}
        {view.excluded > 0 && ` ${view.excluded} selected club-season(s) left out (a factor is missing).`}
      </p>
    </div>
  );
}
