import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { computeRegressionStats } from '../utils/dataLoader';
import { RADAR_FACTORS as FACTORS, residualOf } from '../utils/factors';
import { formatMillions, formatPercent } from '../utils/valueModes';

/**
 * Chart 2, "Radar" view (group decision 2026-12-01). Axes = RADAR_FACTORS (utils/factors.js).
 * Task: how does a club above or below the Chart 1 trend line differ from clubs with a similar
 * squad value in the same season?
 *
 * Two modes, both linked to Chart 1:
 * - Region (rectangle or lasso selection in Chart 1): every selected club-season is drawn, no
 *   limit (group decision). Selecting a vertical strip in Chart 1 (similar value) shows what
 *   separates over- from under-performers. Caveat (lecture08): radars do not scale with the
 *   number of items; with many polygons only the blue-vs-red tendency is readable.
 * - Club (pinned or hovered club, no region): the club in black vs the N_PEERS clubs with the
 *   closest share of league squad value in the same season (value held roughly constant).
 *
 * Colour encodes the task: blue = above that season's trend line, red = below (ColorBrewer
 * Blues/Reds; shades only tell polygons apart); black = the pinned club.
 * reading03 rules: common scale per axis (min at centre, max at edge, fixed over all seasons),
 * straight grid lines, transparent fills. Area and shape depend on axis order (lecture08).
 */
const N_PEERS = 3;
const SHADE_LIMIT = 4; // above this, region polygons use one blue / one red and thin lines
const W = 520;
const H = 390;
const CX = W / 2;
const CY = 200;
const R = 125;
const RINGS = [0.25, 0.5, 0.75, 1];
const FOCUS_COLOR = '#0f172a';
const BLUES = ['#08519c', '#3182bd', '#6baed6', '#9ecae1'];
const REDS = ['#a50f15', '#de2d26', '#fb6a4a', '#fc9272'];

const hasAllFactors = (d) => d.factors && FACTORS.every((f) => d.factors[f.key] != null);
const valuesOf = (d) => FACTORS.map((f) => d.factors[f.key]);
const fmtPts = (v) => (v == null ? '' : `${v >= 0 ? '+' : ''}${v.toFixed(1)} pts`);
const valueLabel = (d) =>
  `${formatMillions(d.squadValue)}${d.valueShare != null ? `, ${formatPercent(d.valueShare)} of league` : ''}`;

/** Colours by sign of the residual, a different shade for each polygon of the same sign. */
function colourBySign(items) {
  let blue = 0;
  let red = 0;
  return items.map((x) => ({
    ...x,
    color: x.residual >= 0 ? BLUES[blue++ % BLUES.length] : REDS[red++ % REDS.length],
  }));
}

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

  const focusClubId =
    selectedClubIds.length > 0 ? selectedClubIds[selectedClubIds.length - 1] : hoveredClubId;

  const view = useMemo(() => {
    const withRes = (d) => ({ d, residual: residualById.get(d.id) ?? null });

    // --- Region mode: rectangle / lasso selection in Chart 1 ---
    if (brushedIds.length > 0) {
      const brushed = new Set(brushedIds);
      const inRegion = data.filter((d) => brushed.has(d.id));
      const usable = inRegion.filter(hasAllFactors).map(withRes);
      const excluded = inRegion.length - usable.length;
      if (usable.length === 0) return { state: 'region-empty', excluded };

      // Group decision: draw every selected club-season, no limit. Up to SHADE_LIMIT each gets
      // its own shade; beyond that one blue and one red, thin lines and no fill, so the reading
      // is "blue vs red", and hovering a polygon (or the club in Chart 1) highlights one club.
      const many = usable.length > SHADE_LIMIT;
      const ordered = [...usable].sort((a, b) => b.residual - a.residual);
      const coloured = many
        ? ordered.map((x) => ({ ...x, color: x.residual >= 0 ? BLUES[0] : REDS[0] }))
        : colourBySign(ordered);
      const series = coloured.map((x) => ({
        key: x.d.id,
        clubId: x.d.clubId,
        values: valuesOf(x.d),
        color: x.color,
        legend: `${x.d.club} ${x.d.season} · ${valueLabel(x.d)}`,
        residual: x.residual,
        title: `${x.d.club} ${x.d.season}`,
      }));
      return {
        state: 'ok',
        mode: 'region',
        series,
        excluded,
        many,
        nAbove: usable.filter((x) => x.residual >= 0).length,
        nBelow: usable.filter((x) => x.residual < 0).length,
      };
    }

    // --- Club mode: pinned / hovered club vs clubs of similar value ---
    if (!focusClubId) return { state: 'no-focus' };
    const focusRows = data.filter((d) => d.clubId === focusClubId);
    if (focusRows.length === 0) return { state: 'not-visible' };
    const focus = focusRows.reduce((a, b) => (b.seasonStart > a.seasonStart ? b : a));
    // xG (2018/19+) is the coverage limit; other gaps (e.g. continuity for promoted clubs) are reported
    if (!focus.factors || focus.factors.goalsMinusXg == null) return { state: 'no-factors', focus };

    const peers = allData
      .filter((d) => d.seasonStart === focus.seasonStart && d.clubId !== focus.clubId && hasAllFactors(d))
      .sort((a, b) => Math.abs(getX(a) - getX(focus)) - Math.abs(getX(b) - getX(focus)))
      .slice(0, N_PEERS)
      .map(withRes);

    const series = colourBySign(peers).map((x) => ({
      key: x.d.id,
      clubId: x.d.clubId,
      values: valuesOf(x.d),
      color: x.color,
      legend: `${x.d.club} · ${valueLabel(x.d)}`,
      residual: x.residual,
      title: `${x.d.club} ${x.d.season}`,
    }));
    const focusComplete = hasAllFactors(focus);
    const focusRes = residualById.get(focus.id) ?? null;
    if (focusComplete) {
      series.push({
        key: focus.id,
        clubId: focus.clubId,
        values: valuesOf(focus),
        color: FOCUS_COLOR,
        isFocus: true,
        legend: `${focus.club} ${focus.season} · ${valueLabel(focus)}`,
        residual: focusRes,
        title: `${focus.club} ${focus.season}`,
      });
    }
    return {
      state: 'ok',
      mode: 'club',
      series,
      focus,
      focusComplete,
      missingFocusFactors: FACTORS.filter((f) => focus.factors[f.key] == null).map((f) => f.label),
    };
  }, [brushedIds, data, allData, getX, focusClubId, residualById]);

  if (view.state !== 'ok') {
    const messages = {
      'no-focus':
        'Pin a club in Chart 1 (or hover one) to compare it with the 3 clubs of most similar squad value in the same season, or select a region with the rectangle or lasso tool.',
      'not-visible': 'The selected club is not in the visible season(s).',
      'no-factors': `The radar needs all ${FACTORS.length} factors, available for 2018/19–2025/26 (xG source coverage). Select ${view.focus?.club ?? 'the club'} in a season from 2018/19 onwards.`,
      'region-empty': `None of the selected club-seasons has all ${FACTORS.length} factors (available for 2018/19–2025/26). Select a region in a season from 2018/19 onwards.`,
    };
    return <div className="factor-empty">{messages[view.state]}</div>;
  }

  const angle = (i) => (Math.PI * 2 * i) / FACTORS.length - Math.PI / 2;
  const pointAt = (i, r) => [CX + Math.cos(angle(i)) * r, CY + Math.sin(angle(i)) * r];
  const polygon = (values) =>
    values.map((v, i) => pointAt(i, rScales[FACTORS[i].key](v)).join(',')).join(' ');

  // Hovered club (here or in Chart 1) is emphasised; focus/hovered drawn last so they stay on top
  const isEmph = (s) => s.isFocus || (hoveredClubId != null && s.clubId === hoveredClubId);
  const drawOrder = [...view.series].sort((a, b) => Number(isEmph(a)) - Number(isEmph(b)));
  const legendOrder = [...view.series].sort((a, b) => Number(!!b.isFocus) - Number(!!a.isFocus));
  const thin = view.mode === 'region' && view.many;
  const anyHover = thin && hoveredClubId != null && view.series.some((s) => s.clubId === hoveredClubId);

  const footnotes = {
    club: `Compared with the ${N_PEERS} clubs with the closest share of league squad value in ${view.focus?.season} (squad value held roughly constant).`,
    region: `${view.series.length} club-season(s) selected with the rectangle or lasso tool in Chart 1. Select a vertical strip (similar value) to compare like with like.${thin ? ' With many polygons only the blue-vs-red tendency is readable; hover a polygon to follow one club.' : ''}`,
  };

  return (
    <div className="radar-view">
      {view.mode === 'region' && (
        <div className="radar-legend-summary">
          <span style={{ color: BLUES[0], fontWeight: 700 }}>{view.nAbove} above expected</span>
          {' · '}
          <span style={{ color: REDS[0], fontWeight: 700 }}>{view.nBelow} below expected</span>
        </div>
      )}
      <div className={`radar-legend-list ${view.series.length > 6 ? 'is-scroll' : ''}`}>
        {legendOrder.map((s) => (
          <div
            key={s.key}
            className={`radar-legend-row ${s.isFocus ? 'is-focus' : ''} ${isEmph(s) && !s.isFocus ? 'is-hovered' : ''}`}
            onMouseEnter={() => s.clubId && onHoverClub(s.clubId)}
            onMouseLeave={() => s.clubId && onHoverClub(null)}
          >
            <span className="radar-legend-swatch" style={{ borderColor: s.color, background: `${s.color}22` }} />
            {s.isFocus ? <strong>{s.legend}</strong> : s.legend} ·{' '}
            <span style={{ color: s.color, fontWeight: 700 }}>{fmtPts(s.residual)}</span> vs expected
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
            style={{ cursor: s.clubId ? 'pointer' : 'default' }}
            onMouseEnter={() => s.clubId && onHoverClub(s.clubId)}
            onMouseLeave={() => s.clubId && onHoverClub(null)}
            onClick={() => s.clubId && onToggleClub(s.clubId)}
          >
            <polygon
              points={polygon(s.values)}
              fill={s.color}
              fillOpacity={thin ? (isEmph(s) ? 0.1 : 0) : s.isFocus ? 0.12 : 0.06}
              stroke={s.color}
              strokeWidth={isEmph(s) ? 3 : thin ? 1.2 : 2}
              strokeOpacity={thin && !isEmph(s) ? (anyHover ? 0.15 : 0.5) : 1}
            />
            {(!thin || isEmph(s)) && s.values.map((v, i) => {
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
        {footnotes[view.mode]} Blue = above that season&apos;s trend line, red = below. Each axis
        runs from its minimum (centre) to its maximum (edge) over all seasons; outward means
        higher, not better. Area and shape depend on the axis order and carry no meaning.
        {view.excluded > 0 &&
          ` ${view.excluded} selected club-season(s) left out (not all factors available: before 2018/19, promoted club or incomplete lineups).`}
        {view.mode === 'club' && !view.focusComplete &&
          ` ${view.focus.club} is not drawn: no value for ${view.missingFocusFactors.join(', ')} (e.g. promoted club, no Segunda data, or incomplete lineups).`}
      </p>
    </div>
  );
}
