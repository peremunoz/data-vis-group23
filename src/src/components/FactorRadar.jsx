import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { computeRegressionStats } from '../utils/dataLoader';
import { RADAR_FACTORS as FACTORS, residualOf } from '../utils/factors';
import { formatMillions, formatPercent } from '../utils/valueModes';

/**
 * Chart 2, "Radar" view (group decision 2026-12-01). Axes = RADAR_FACTORS (utils/factors.js).
 * Task: a club above or below the Chart 1 trend line - how does it differ from clubs with a
 * similar squad value in the same season?
 *
 * Focus club = last pinned club (or the hovered one when nothing is pinned). Peers = the
 * N_PEERS clubs with the closest share of league squad value in the same season, so squad value
 * is held roughly constant and the factors are compared like for like.
 * 1 focus + 3 peers = 4 polygons: the "few items overlaid" case the lecturer accepts (lecture08).
 *
 * Colour encodes the task: focus club in black; peers in blue when above the season's trend
 * line, red when below (ColorBrewer Blues/Reds, shades only tell peers apart).
 * reading03 rules: common scale per axis (min at centre, max at edge, fixed over all seasons),
 * straight grid lines, transparent fills. Area and shape depend on axis order (lecture08).
 */
const N_PEERS = 3;
const W = 520;
const H = 390;
const CX = W / 2;
const CY = 200;
const R = 125;
const RINGS = [0.25, 0.5, 0.75, 1];
const FOCUS_COLOR = '#0f172a';
const BLUES = ['#08519c', '#3182bd', '#6baed6'];
const REDS = ['#a50f15', '#de2d26', '#fb6a4a'];

const hasAllFactors = (d) => d.factors && FACTORS.every((f) => d.factors[f.key] != null);

export default function FactorRadar({
  data,
  allData,
  getX,
  selectedClubIds,
  hoveredClubId,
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

  const focusClubId =
    selectedClubIds.length > 0 ? selectedClubIds[selectedClubIds.length - 1] : hoveredClubId;

  const comparison = useMemo(() => {
    if (!focusClubId) return { state: 'no-focus' };
    // Latest visible season of the focus club
    const focusRows = data.filter((d) => d.clubId === focusClubId);
    if (focusRows.length === 0) return { state: 'not-visible' };
    const focus = focusRows.reduce((a, b) => (b.seasonStart > a.seasonStart ? b : a));
    // xG (2018/19+) is the coverage limit; other gaps (e.g. continuity for promoted clubs) are reported below
    if (!focus.factors || focus.factors.goalsMinusXg == null) return { state: 'no-factors', focus };

    const seasonRows = allData.filter((d) => d.seasonStart === focus.seasonStart);
    const reg = computeRegressionStats(seasonRows, getX);
    const withResidual = (d) => ({ d, residual: reg ? residualOf(d, reg, getX) : null });

    const peers = seasonRows
      .filter((d) => d.clubId !== focus.clubId && hasAllFactors(d))
      .sort((a, b) => Math.abs(getX(a) - getX(focus)) - Math.abs(getX(b) - getX(focus)))
      .slice(0, N_PEERS)
      .map(withResidual);

    let blue = 0;
    let red = 0;
    const coloredPeers = peers.map((p) => ({
      ...p,
      color: p.residual >= 0 ? BLUES[blue++ % BLUES.length] : REDS[red++ % REDS.length],
    }));

    return {
      state: 'ok',
      focus: withResidual(focus),
      focusComplete: hasAllFactors(focus),
      missingFocusFactors: FACTORS.filter((f) => focus.factors[f.key] == null).map((f) => f.label),
      peers: coloredPeers,
    };
  }, [focusClubId, data, allData, getX]);

  const angle = (i) => (Math.PI * 2 * i) / FACTORS.length - Math.PI / 2;
  const pointAt = (i, r) => [CX + Math.cos(angle(i)) * r, CY + Math.sin(angle(i)) * r];
  const polygon = (d) =>
    FACTORS.map((f, i) => pointAt(i, rScales[f.key](d.factors[f.key])).join(',')).join(' ');
  const fmtPts = (v) => (v == null ? '' : `${v >= 0 ? '+' : ''}${v.toFixed(1)} pts`);
  const valueLabel = (d) =>
    `${formatMillions(d.squadValue)}${d.valueShare != null ? `, ${formatPercent(d.valueShare)} of league` : ''}`;

  if (comparison.state !== 'ok') {
    const messages = {
      'no-focus':
        'Pin a club in Chart 1 (or hover one) to compare it with the 3 clubs of most similar squad value in the same season.',
      'not-visible': 'The selected club is not in the visible season(s).',
      'no-factors': `The radar needs all ${FACTORS.length} factors, available for 2018/19–2025/26 (xG source coverage). Select ${comparison.focus?.club ?? 'the club'} in a season from 2018/19 onwards.`,
    };
    return <div className="factor-empty">{messages[comparison.state]}</div>;
  }

  const { focus, focusComplete, missingFocusFactors, peers } = comparison;
  const series = [
    ...peers.map((p) => ({ ...p, isFocus: false })),
    ...(focusComplete ? [{ ...focus, color: FOCUS_COLOR, isFocus: true }] : []),
  ];

  return (
    <div className="factor-panels">
      <div className="radar-legend-list">
        <div className="radar-legend-row is-focus">
          <span className="radar-legend-swatch" style={{ borderColor: FOCUS_COLOR, background: `${FOCUS_COLOR}22` }} />
          <strong>{focus.d.club}</strong>&nbsp;{focus.d.season} · {valueLabel(focus.d)} ·{' '}
          <strong>{fmtPts(focus.residual)}</strong> vs expected
        </div>
        {peers.map((p) => (
          <div key={p.d.id} className="radar-legend-row">
            <span className="radar-legend-swatch" style={{ borderColor: p.color, background: `${p.color}22` }} />
            {p.d.club} · {valueLabel(p.d)} · <span style={{ color: p.color, fontWeight: 700 }}>{fmtPts(p.residual)}</span>
          </div>
        ))}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Radar: ${focus.d.club} vs clubs of similar squad value`} className="heatmap-svg">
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

        {series.map((s) => (
          <g
            key={s.d.id}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => onHoverClub(s.d.clubId)}
            onMouseLeave={() => onHoverClub(null)}
            onClick={() => onToggleClub(s.d.clubId)}
          >
            <polygon
              points={polygon(s.d)}
              fill={s.color}
              fillOpacity={s.isFocus ? 0.12 : 0.06}
              stroke={s.color}
              strokeWidth={s.isFocus ? 3 : 1.8}
            />
            {FACTORS.map((f, i) => {
              const [x, y] = pointAt(i, rScales[f.key](s.d.factors[f.key]));
              return (
                <circle key={f.key} cx={x} cy={y} r={s.isFocus ? 4 : 3} fill={s.color}>
                  <title>{`${s.d.club} ${s.d.season}: ${f.label} ${f.format(s.d.factors[f.key])}`}</title>
                </circle>
              );
            })}
          </g>
        ))}
      </svg>

      <p className="factor-footnote">
        Compared with the {N_PEERS} clubs with the closest share of league squad value in {focus.d.season}
        {' '}(squad value held roughly constant). Blue = above that season&apos;s trend line, red = below.
        Each axis runs from its minimum (centre) to its maximum (edge) over all seasons; outward means
        higher, not better. Area and shape depend on the axis order and carry no meaning.
        {!focusComplete &&
          ` ${focus.d.club} is not drawn: no value for ${missingFocusFactors.join(', ')} (e.g. promoted club, no Segunda data, or incomplete lineups).`}
      </p>
    </div>
  );
}
