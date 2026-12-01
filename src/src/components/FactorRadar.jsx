import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { RADAR_FACTORS as FACTORS } from '../utils/factors';
import { formatMillions, formatPercent } from '../utils/valueModes';
import { getClubColor } from '../utils/dataLoader';
import ClubCrest from './ClubCrest';

/**
 * Chart 2, radar (group decisions 2026-12-01). Axes = RADAR_FACTORS (utils/factors.js).
 * Shows the selected clubs (click, search or lasso in the scatterplot) plus the hovered club,
 * their visible club-seasons, no limit; while a lasso is being drawn, a live preview of the
 * club-seasons inside it.
 *
 * Colour = club (same colour as its chip and trail: utils/selectionColors.js), with a
 * semi-transparent fill so overlapping profiles stay readable. Over/under-performance is read
 * in the scatterplot (trend line), not here.
 * reading03 rules: common scale per axis (min at centre, max at edge, fixed over all seasons),
 * straight grid lines, transparent fills. Area and shape depend on axis order, and radars do
 * not scale with the number of items (lecture08).
 */
const W = 520;
const H = 390;
const CX = W / 2;
const CY = 200;
const R = 125;
const RINGS = [0.25, 0.5, 0.75, 1];
const MANY = 8; // above this, lighter fills so overlaps stay readable

const hasAllFactors = (d) => d.factors && FACTORS.every((f) => d.factors[f.key] != null);
const valueLabel = (d) =>
  `${formatMillions(d.squadValue)}${d.valueShare != null ? `, ${formatPercent(d.valueShare)} of league` : ''}`;

export default function FactorRadar({
  data,
  allData,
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

  const view = useMemo(() => {
    let selected;
    if (brushedIds.length > 0) {
      // Live preview while a lasso is being drawn
      const brushed = new Set(brushedIds);
      selected = data.filter((d) => brushed.has(d.id));
    } else {
      const clubs = new Set(selectedClubIds);
      if (hoveredClubId) clubs.add(hoveredClubId);
      selected = data.filter((d) => clubs.has(d.clubId));
    }
    if (selected.length === 0) return { state: 'empty' };

    const usable = selected.filter(hasAllFactors);
    if (usable.length === 0) return { state: 'no-factors' };

    // Selection order first, so colours match the chips; hovered-only club last
    const order = (d) => {
      const i = selectedClubIds.indexOf(d.clubId);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    const series = [...usable]
      .sort((a, b) => order(a) - order(b) || a.seasonStart - b.seasonStart)
      .map((d) => ({
        key: d.id,
        clubId: d.clubId,
        club: d.club,
        values: FACTORS.map((f) => d.factors[f.key]),
        color: getClubColor(d.clubId),
        legend: `${d.club} ${d.season} · ${valueLabel(d)}`,
        title: `${d.club} ${d.season}`,
      }));
    return { state: 'ok', series, excluded: selected.length - usable.length };
  }, [brushedIds, selectedClubIds, hoveredClubId, data]);

  if (view.state !== 'ok') {
    const messages = {
      empty:
        'Select clubs in the scatterplot (click, search or lasso) or hover one. Tip: a vertical strip compares clubs of similar squad value.',
      'no-factors': 'None of the selected club-seasons has all five factors.',
    };
    return <div className="factor-empty">{messages[view.state]}</div>;
  }

  const angle = (i) => (Math.PI * 2 * i) / FACTORS.length - Math.PI / 2;
  const pointAt = (i, r) => [CX + Math.cos(angle(i)) * r, CY + Math.sin(angle(i)) * r];
  const polygon = (values) =>
    values.map((v, i) => pointAt(i, rScales[FACTORS[i].key](v)).join(',')).join(' ');

  // Hovered club is emphasised and drawn last so it stays on top
  const many = view.series.length > MANY;
  const isEmph = (s) => hoveredClubId != null && s.clubId === hoveredClubId && view.series.length > 1;
  const anyEmph = view.series.some(isEmph);
  const drawOrder = [...view.series].sort((a, b) => Number(isEmph(a)) - Number(isEmph(b)));

  return (
    <div className="radar-view">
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
              <title>{f.note}</title>
              <line x1={CX} y1={CY} x2={x} y2={y} stroke="#cbd5e1" />
              <text x={lx} y={ly} textAnchor={anchor} dy="0.32em" className="radar-axis-label">
                {f.label}
              </text>
              {f.sublabel && (
                <text x={lx} y={ly + 11} textAnchor={anchor} dy="0.32em" className="factor-tick">
                  {f.sublabel}
                </text>
              )}
              <text x={lx} y={ly + (f.sublabel ? 22 : 12)} textAnchor={anchor} dy="0.32em" className="factor-tick">
                {`${f.format(min)} (centre) – ${f.format(max)}`}
              </text>
            </g>
          );
        })}

        {drawOrder.map((s) => {
          const emph = isEmph(s);
          const faded = anyEmph && !emph;
          return (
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
                fillOpacity={emph ? 0.3 : faded ? 0.04 : many ? 0.08 : 0.18}
                stroke={s.color}
                strokeWidth={emph ? 3 : many ? 1.3 : 2}
                strokeOpacity={faded ? 0.3 : 1}
              />
              {(!many || emph) &&
                s.values.map((v, i) => {
                  const [x, y] = pointAt(i, rScales[FACTORS[i].key](v));
                  return (
                    <circle key={FACTORS[i].key} cx={x} cy={y} r={emph ? 4 : 3} fill={s.color} fillOpacity={faded ? 0.3 : 1}>
                      <title>{`${s.title}: ${FACTORS[i].label} ${FACTORS[i].format(v)}`}</title>
                    </circle>
                  );
                })}
            </g>
          );
        })}
      </svg>

      <div className={`radar-legend-list ${view.series.length > 6 ? 'is-scroll' : ''}`}>
        {view.series.map((s) => (
          <div
            key={s.key}
            className={`radar-legend-row ${isEmph(s) ? 'is-hovered' : ''}`}
            onMouseEnter={() => onHoverClub(s.clubId)}
            onMouseLeave={() => onHoverClub(null)}
          >
            <span
              className="radar-legend-crest"
              style={{ borderColor: s.color, background: `${s.color}22` }}
            >
              <ClubCrest clubId={s.clubId} clubName={s.club} size={16} />
            </span>
            {s.legend}
          </div>
        ))}
      </div>

      <p className="factor-footnote">
        One colour per club (same as in the scatterplot). Each axis runs from its minimum (centre)
        to its maximum (edge) over all seasons. Outward is better for availability (fewer
        injuries), goals − xG and xGA − goals conceded; for continuity and value concentration it
        only means higher. Area and shape depend on the axis order and carry no meaning.
        {view.excluded > 0 && ` ${view.excluded} selected club-season(s) left out (a factor is missing).`}
      </p>
    </div>
  );
}
