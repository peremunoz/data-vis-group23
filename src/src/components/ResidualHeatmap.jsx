import React, { useMemo } from 'react';
import * as d3 from 'd3';
import { computeRegressionStats } from '../utils/dataLoader';
import { residualOf } from '../utils/factors';

/**
 * Chart 2, "Club x season" view: which clubs get more or fewer points than their squad value
 * predicts, and when. Cell colour = points vs that season's trend line (the same line Chart 1
 * draws when one season is selected). Diverging ColorBrewer RdBu: blue above, red below
 * expected, white as expected. Grey = club not in LaLiga that season (no data, not imputed).
 * Covers all 21 seasons (does not need the 2012+ factor data).
 */
const W = 520;
const M = { top: 30, right: 8, bottom: 8, left: 150 };
const CELL_H = 12;
const NO_DATA = '#e2e8f0';

export default function ResidualHeatmap({
  allData,
  getX,
  rangeStart,
  rangeEnd,
  selectedClubIds,
  hoveredClubId,
  onHoverClub,
  onToggleClub,
}) {
  const selectedSet = useMemo(() => new Set(selectedClubIds), [selectedClubIds]);

  const { seasons, clubs, cell, maxAbs } = useMemo(() => {
    // Residual against each season's own fit
    const residualById = new Map();
    for (const rows of d3.group(allData, (d) => d.seasonStart).values()) {
      const reg = computeRegressionStats(rows, getX);
      if (!reg) continue;
      for (const d of rows) residualById.set(d.id, residualOf(d, reg, getX));
    }

    const seasonList = [...new Set(allData.map((d) => d.seasonStart))].sort(d3.ascending);
    const cellMap = new Map(allData.map((d) => [`${d.clubId}-${d.seasonStart}`, { d, r: residualById.get(d.id) }]));

    // Rows sorted by mean residual over the seasons the club was in the league
    const clubList = Array.from(
      d3.rollup(
        allData,
        (rows) => ({
          clubId: rows[0].clubId,
          club: rows[0].club,
          mean: d3.mean(rows, (d) => residualById.get(d.id)),
          n: rows.length,
        }),
        (d) => d.clubId
      ).values()
    ).sort((a, b) => d3.descending(a.mean, b.mean));

    const m = d3.max(residualById.values(), (v) => Math.abs(v)) ?? 10;
    return { seasons: seasonList, clubs: clubList, cell: cellMap, maxAbs: Math.ceil(m / 5) * 5 };
  }, [allData, getX]);

  const color = useMemo(
    () => d3.scaleDiverging([-maxAbs, 0, maxAbs], d3.interpolateRdBu),
    [maxAbs]
  );

  const IW = W - M.left - M.right;
  const cellW = IW / seasons.length;
  const IH = clubs.length * CELL_H;
  const H = IH + M.top + M.bottom;
  const fmt = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

  return (
    <div className="factor-panels">
      <div className="heatmap-legend">
        <span>Below expected</span>
        <span
          className="heatmap-legend-bar"
          style={{
            background: `linear-gradient(90deg, ${d3.range(0, 1.01, 0.1).map((t) => color(-maxAbs + t * 2 * maxAbs)).join(', ')})`,
          }}
        />
        <span>Above expected</span>
        <span className="heatmap-legend-scale">±{maxAbs} pts</span>
        <span className="heatmap-legend-nodata" style={{ background: NO_DATA }} />
        <span>Not in LaLiga</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Points above or below expected per club and season" className="heatmap-svg">
        <g transform={`translate(${M.left},${M.top})`}>
          {/* Season labels */}
          {seasons.map((s, i) =>
            i % 2 === 0 ? (
              <text key={`s-${s}`} x={i * cellW + cellW / 2} y={-8} textAnchor="middle" className="factor-tick">
                {`${String(s).slice(2)}/${String(s + 1).slice(2)}`}
              </text>
            ) : null
          )}

          {clubs.map((c, ri) => {
            const y = ri * CELL_H;
            const active = selectedSet.has(c.clubId) || hoveredClubId === c.clubId;
            return (
              <g
                key={c.clubId}
                onMouseEnter={() => onHoverClub(c.clubId)}
                onMouseLeave={() => onHoverClub(null)}
                onClick={() => onToggleClub(c.clubId)}
                style={{ cursor: 'pointer' }}
              >
                <text x={-6} y={y + CELL_H / 2} dy="0.32em" textAnchor="end" className={`heatmap-club ${active ? 'is-active' : ''}`}>
                  {c.club.length > 24 ? `${c.club.slice(0, 22)}…` : c.club}
                </text>
                {seasons.map((s, ci) => {
                  const entry = cell.get(`${c.clubId}-${s}`);
                  return (
                    <rect
                      key={s}
                      x={ci * cellW + 0.5}
                      y={y + 0.5}
                      width={cellW - 1}
                      height={CELL_H - 1}
                      fill={entry && entry.r != null ? color(entry.r) : NO_DATA}
                    >
                      <title>
                        {entry && entry.r != null
                          ? `${c.club} ${entry.d.season}\nPoints: ${entry.d.points} (${fmt(entry.r)} vs expected)`
                          : `${c.club} ${s}/${String(s + 1).slice(2)}: not in LaLiga`}
                      </title>
                    </rect>
                  );
                })}
                {active && (
                  <rect x={0} y={y} width={IW} height={CELL_H} fill="none" stroke="#0f172a" strokeWidth={1.2} pointerEvents="none" />
                )}
              </g>
            );
          })}

          {/* Season(s) selected on the Chart 1 timeline */}
          {seasons.includes(rangeStart) && (
            <rect
              x={seasons.indexOf(rangeStart) * cellW}
              y={-2}
              width={(seasons.indexOf(rangeEnd) - seasons.indexOf(rangeStart) + 1) * cellW}
              height={IH + 4}
              fill="none"
              stroke="#0f172a"
              strokeWidth={1.5}
              pointerEvents="none"
            />
          )}
        </g>
      </svg>
      <p className="factor-footnote">
        Colour = points vs that season&apos;s trend line (same line as Chart 1 for one season).
        Rows sorted by average over the seasons each club was in LaLiga; clubs are only in the
        data while in the league, so averages leave out relegation seasons. Outlined column =
        season(s) selected in Chart 1. Hover or click a row to link with Chart 1.
      </p>
    </div>
  );
}
