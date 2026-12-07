import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { computeRegressionStats } from '../utils/dataLoader';
import { residualOf } from '../utils/factors';
import useElementWidth from '../utils/useElementWidth';

/**
 * Points vs expected over time (group decision 2026-12-07, suggested by the lecturer:
 * "residuals of the squad over time").
 * For each selected (or hovered) club: points minus the points predicted by that season's trend
 * line of points on share of league squad value (the same line Chart 1 draws for one season).
 * x = season, y = residual, horizontal line at 0 = as expected. Same club colours as the radar.
 * Seasons the club was not in LaLiga are bridged with a dashed segment, as in connected mode
 * (no value is imputed). Caveat: points have a ceiling (~100) and squad value does not, so a
 * linear fit tends to place the richest clubs below 0.
 */
const H = 260;
const M = { top: 14, right: 16, bottom: 30, left: 44 };
const IH = H - M.top - M.bottom;

const fmtPts = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`;

export default function ResidualTimeline({
  allData,
  getX,
  selectedClubIds,
  colorOf,
  hoveredClubId,
  rangeStart,
  rangeEnd,
  onHoverClub,
  onToggleClub,
}) {
  // Drawn at the container's real width (1 unit = 1 px), like the scatterplot
  const [containerRef, W] = useElementWidth(520);
  const IW = Math.max(200, W - M.left - M.right);

  // Residual of every club-season against its own season's fit
  const residualById = useMemo(() => {
    const map = new Map();
    for (const rows of d3.group(allData, (d) => d.seasonStart).values()) {
      const reg = computeRegressionStats(rows, getX);
      if (!reg) continue;
      for (const d of rows) map.set(d.id, residualOf(d, reg, getX));
    }
    return map;
  }, [allData, getX]);

  const seasons = useMemo(
    () => [...new Set(allData.map((d) => d.seasonStart))].sort(d3.ascending),
    [allData]
  );

  const x = useMemo(
    () => d3.scalePoint().domain(seasons).range([0, IW]).padding(0.3),
    [seasons, IW]
  );

  // Fixed y scale over all clubs and seasons, so lines are comparable when the selection changes
  const y = useMemo(() => {
    const maxAbs = d3.max(residualById.values(), (v) => Math.abs(v)) ?? 10;
    return d3.scaleLinear().domain([-maxAbs, maxAbs]).range([IH, 0]).nice();
  }, [residualById]);

  const clubIds = useMemo(() => {
    const ids = [...selectedClubIds];
    if (hoveredClubId && !ids.includes(hoveredClubId)) ids.push(hoveredClubId);
    return ids;
  }, [selectedClubIds, hoveredClubId]);

  const series = useMemo(
    () =>
      clubIds
        .map((clubId) => {
          const rows = allData
            .filter((d) => d.clubId === clubId && residualById.has(d.id))
            .sort((a, b) => a.seasonStart - b.seasonStart);
          if (rows.length === 0) return null;
          const pts = rows.map((d) => ({ d, season: d.seasonStart, r: residualById.get(d.id) }));
          const solid = [];
          const gaps = [];
          let run = [pts[0]];
          for (let i = 1; i < pts.length; i += 1) {
            if (pts[i].season - pts[i - 1].season > 1) {
              solid.push(run);
              gaps.push([pts[i - 1], pts[i]]);
              run = [pts[i]];
            } else {
              run.push(pts[i]);
            }
          }
          solid.push(run);
          return {
            clubId,
            club: rows[0].club,
            color: colorOf(clubId),
            pts,
            solid,
            gaps,
            mean: d3.mean(pts, (p) => p.r),
          };
        })
        .filter(Boolean),
    [clubIds, allData, residualById, colorOf]
  );

  if (series.length === 0) {
    return (
      <div className="residual-timeline" ref={containerRef}>
        <div className="factor-empty">
          Select clubs to see their points above or below expected, season by season.
        </div>
      </div>
    );
  }

  const line = d3
    .line()
    .x((p) => x(p.season))
    .y((p) => y(p.r));
  const isEmph = (s) => hoveredClubId != null && s.clubId === hoveredClubId && series.length > 1;
  const anyEmph = series.some(isEmph);
  const drawOrder = [...series].sort((a, b) => Number(isEmph(a)) - Number(isEmph(b)));
  const bandStart = x(rangeStart);
  const bandEnd = x(rangeEnd);
  const step = x.step();

  return (
    <div className="residual-timeline" ref={containerRef}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Points vs expected per season for the selected clubs" className="radar-svg">
        <g transform={`translate(${M.left},${M.top})`}>
          {/* Season(s) shown in the scatterplot */}
          {bandStart != null && bandEnd != null && (
            <rect
              x={bandStart - step / 2}
              y={0}
              width={bandEnd - bandStart + step}
              height={IH}
              fill="#f1f5f9"
            />
          )}
          {y.ticks(5).map((t) => (
            <g key={t} transform={`translate(0,${y(t)})`}>
              <line x1={0} x2={IW} stroke={t === 0 ? '#94a3b8' : '#eef2f7'} strokeWidth={t === 0 ? 1.2 : 1} />
              <text x={-6} dy="0.32em" textAnchor="end" className="factor-tick">
                {t > 0 ? `+${t}` : t}
              </text>
            </g>
          ))}
          <text x={IW} y={y(0) - 4} textAnchor="end" className="factor-tick">
            as expected
          </text>
          {seasons.map((s) => (
            <text key={s} x={x(s)} y={IH + 20} textAnchor="middle" className="factor-tick">
              {`${String(s).slice(2)}/${String(s + 1).slice(2)}`}
            </text>
          ))}

          {drawOrder.map((s) => {
            const emph = isEmph(s);
            const op = anyEmph && !emph ? 0.25 : 1;
            return (
              <g
                key={s.clubId}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => onHoverClub(s.clubId)}
                onMouseLeave={() => onHoverClub(null)}
                onClick={() => onToggleClub(s.clubId)}
              >
                {s.solid.map((run, i) =>
                  run.length > 1 ? (
                    <path key={`s${i}`} d={line(run)} fill="none" stroke={s.color} strokeWidth={emph ? 3 : 2} strokeOpacity={op} />
                  ) : null
                )}
                {s.gaps.map(([a, b], i) => (
                  <path key={`g${i}`} d={line([a, b])} fill="none" stroke={s.color} strokeWidth={1.2} strokeDasharray="7 6" strokeOpacity={op} />
                ))}
                {s.pts.map((p) => (
                  <circle key={p.season} cx={x(p.season)} cy={y(p.r)} r={emph ? 4 : 3} fill={s.color} fillOpacity={op}>
                    <title>{`${s.club} ${p.d.season}: ${fmtPts(p.r)} pts vs expected (${p.d.points} pts)`}</title>
                  </circle>
                ))}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="radar-legend-list">
        {series.map((s) => (
          <div
            key={s.clubId}
            className={`radar-legend-row ${isEmph(s) ? 'is-hovered' : ''}`}
            onMouseEnter={() => onHoverClub(s.clubId)}
            onMouseLeave={() => onHoverClub(null)}
          >
            <span className="radar-legend-swatch" style={{ borderColor: s.color, background: `${s.color}33` }} />
            {s.club} · average {fmtPts(s.mean)} pts vs expected over {s.pts.length} season(s)
          </div>
        ))}
      </div>
      <p className="factor-footnote">
        Points minus the points expected from each season&apos;s trend line (share of league squad
        value). Shaded: season(s) shown in the scatterplot. Dashed: club not in LaLiga in between.
        Points have a ceiling (~100) and squad value does not, so the richest clubs tend to fall
        below 0.
      </p>
    </div>
  );
}
