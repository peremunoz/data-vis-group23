import React, { useEffect, useMemo, useRef, useState } from 'react';

/**
 * Season selector: one labelled cell per season. Click picks one season; with Connected mode,
 * dragging picks a range. (The former bars of mean squad value in M€ were removed: they did not
 * match the share-of-league x axis and the selector does not need data.)
 */
import * as d3 from 'd3';

const MARGIN = { top: 4, right: 4, bottom: 4, left: 4 };
const SVG_HEIGHT = 40;

export default function SeasonTimeline({
  seasons,
  allData,
  rangeStart,
  rangeEnd,
  allowRange = false,
  onRangeChange,
}) {
  const containerRef = useRef(null);
  const brushRef = useRef(null);
  const brushBehaviorRef = useRef(null);
  const dragSpanRef = useRef(0);
  const isDraggingRef = useRef(false);

  const [width, setWidth] = useState(680);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setWidth(Math.max(320, Math.floor(entry.contentRect.width)));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const innerWidth = Math.max(120, width - MARGIN.left - MARGIN.right);
  const innerHeight = SVG_HEIGHT - MARGIN.top - MARGIN.bottom;

  const n = seasons.length;
  const step = n > 0 ? innerWidth / n : innerWidth;

  const startIdx = useMemo(() => {
    const idx = seasons.findIndex((s) => s.seasonStart === rangeStart);
    return idx >= 0 ? idx : Math.max(0, n - 1);
  }, [seasons, rangeStart, n]);

  const endIdx = useMemo(() => {
    const idx = seasons.findIndex((s) => s.seasonStart === rangeEnd);
    return idx >= 0 ? Math.max(startIdx, idx) : Math.max(0, n - 1);
  }, [seasons, rangeEnd, startIdx, n]);

  // Keep latest selection & mode accessible inside brush handlers without recreating the brush mid-drag
  const latestRef = useRef({ startIdx, endIdx, rangeStart, rangeEnd, allowRange });
  latestRef.current = { startIdx, endIdx, rangeStart, rangeEnd, allowRange };

  // Configure D3 BrushX once per layout geometry change
  useEffect(() => {
    const brushEl = brushRef.current;
    if (!brushEl || n === 0) return undefined;

    const brushGroup = d3.select(brushEl);

    const resolveIndices = (selection, mode, sourceEvent) => {
      const [x0, x1] = selection;
      if (!latestRef.current.allowRange) {
        if (mode === 'drag') {
          const sIdx = Math.max(0, Math.min(n - 1, Math.round(x0 / step)));
          return [sIdx, sIdx];
        }
        if (sourceEvent) {
          const [mx] = d3.pointer(sourceEvent, brushEl);
          const idx = Math.max(0, Math.min(n - 1, Math.floor(mx / step)));
          return [idx, idx];
        }
        const centerIdx = Math.max(
          0,
          Math.min(n - 1, Math.floor(((x0 + x1) / 2) / step))
        );
        return [centerIdx, centerIdx];
      }

      if (mode === 'drag') {
        const span = Math.max(0, Math.min(n - 1, dragSpanRef.current));
        const sIdx = Math.max(0, Math.min(n - 1 - span, Math.round(x0 / step)));
        return [sIdx, sIdx + span];
      }
      if (x1 - x0 < step * 0.45) {
        const centerIdx = Math.max(
          0,
          Math.min(n - 1, Math.floor(((x0 + x1) / 2) / step))
        );
        return [centerIdx, centerIdx];
      }
      const sIdx = Math.max(0, Math.min(n - 1, Math.floor((x0 + step * 0.35) / step)));
      const eIdx = Math.max(
        sIdx,
        Math.min(n - 1, Math.floor((x1 - step * 0.35) / step))
      );
      return [sIdx, eIdx];
    };

    const brush = d3
      .brushX()
      .extent([
        [0, 0],
        [innerWidth, innerHeight],
      ])
      .handleSize(8)
      .on('start', (event) => {
        if (!event.sourceEvent) return;
        isDraggingRef.current = true;
        dragSpanRef.current = latestRef.current.allowRange
          ? latestRef.current.endIdx - latestRef.current.startIdx
          : 0;
      })
      .on('brush', (event) => {
        if (!event.sourceEvent || !event.selection) return;
        const [sIdx, eIdx] = resolveIndices(
          event.selection,
          event.mode,
          event.sourceEvent
        );
        const nextStart = seasons[sIdx].seasonStart;
        const nextEnd = seasons[eIdx].seasonStart;
        if (
          nextStart !== latestRef.current.rangeStart ||
          nextEnd !== latestRef.current.rangeEnd
        ) {
          onRangeChange(nextStart, nextEnd);
        }
      })
      .on('end', (event) => {
        if (!event.sourceEvent) return;
        isDraggingRef.current = false;

        let sIdx;
        let eIdx;
        if (!event.selection) {
          const [mx] = d3.pointer(event.sourceEvent, brushEl);
          const clickedIdx = Math.max(0, Math.min(n - 1, Math.floor(mx / step)));
          sIdx = clickedIdx;
          eIdx = clickedIdx;
        } else {
          [sIdx, eIdx] = resolveIndices(
            event.selection,
            event.mode,
            event.sourceEvent
          );
        }

        const nextStart = seasons[sIdx].seasonStart;
        const nextEnd = seasons[eIdx].seasonStart;
        if (
          nextStart !== latestRef.current.rangeStart ||
          nextEnd !== latestRef.current.rangeEnd
        ) {
          onRangeChange(nextStart, nextEnd);
        }

        brushGroup
          .transition()
          .duration(90)
          .call(brush.move, [sIdx * step, (eIdx + 1) * step]);
      });

    brushBehaviorRef.current = brush;
    brushGroup.call(brush);
    brushGroup.call(brush.move, [
      latestRef.current.startIdx * step,
      (latestRef.current.endIdx + 1) * step,
    ]);

    return () => {
      brushGroup.on('.brush', null);
    };
  }, [innerWidth, innerHeight, n, step, seasons, onRangeChange]);

  // Sync visual brush rectangle when range changes externally (e.g. default, Connected mode, All/Latest)
  useEffect(() => {
    if (isDraggingRef.current) return;
    if (!brushRef.current || !brushBehaviorRef.current || n === 0) return;
    d3.select(brushRef.current).call(brushBehaviorRef.current.move, [
      startIdx * step,
      (endIdx + 1) * step,
    ]);
  }, [startIdx, endIdx, step, n]);

  const minSeason = seasons[0]?.seasonStart;
  const maxSeason = seasons[n - 1]?.seasonStart;
  const selectedCount = endIdx - startIdx + 1;
  const isAllSelected = startIdx === 0 && endIdx === n - 1;
  const isLatestOnly = startIdx === n - 1 && endIdx === n - 1;
  const short = (s) => `${String(s.seasonStart).slice(2)}/${String(s.seasonStart + 1).slice(2)}`;

  const activeLabel =
    selectedCount === 1
      ? seasons[startIdx]?.season
      : `${seasons[startIdx]?.season} – ${seasons[endIdx]?.season} (${selectedCount} seasons)`;

  return (
    <div className="timeline-card">
      <div className="timeline-header">
        <div className="timeline-title-row">
          <span className="timeline-title">Season</span>
          <span className="timeline-selected">{activeLabel}</span>
        </div>
        <div className="timeline-actions">
          <span className="timeline-hint">
            {allowRange
              ? 'Drag across seasons to connect them'
              : 'Click a season · turn on Connected mode to pick several'}
          </span>
          {allowRange && !isAllSelected && minSeason != null && maxSeason != null && (
            <button
              type="button"
              className="timeline-link-btn"
              onClick={() => onRangeChange(minSeason, maxSeason)}
            >
              All
            </button>
          )}
          {!isLatestOnly && maxSeason != null && (
            <button
              type="button"
              className="timeline-link-btn"
              onClick={() => onRangeChange(maxSeason, maxSeason)}
            >
              Latest
            </button>
          )}
        </div>
      </div>

      <div className="timeline-svg-wrap" ref={containerRef}>
        <svg
          width={width}
          height={SVG_HEIGHT}
          className="timeline-svg"
          role="region"
          aria-label="Season selector"
        >
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {/* One cell per season: the whole season row is the selector */}
            {seasons.map((s, idx) => {
              const isSelected = idx >= startIdx && idx <= endIdx;
              return (
                <g key={s.seasonStart}>
                  <rect
                    x={idx * step + 1}
                    y={0}
                    width={Math.max(2, step - 2)}
                    height={innerHeight}
                    rx={3}
                    fill={isSelected ? '#cbd5e1' : '#f1f5f9'}
                  />
                  <text
                    x={idx * step + step / 2}
                    y={innerHeight / 2}
                    dy="0.35em"
                    textAnchor="middle"
                    className={`timeline-tick ${isSelected ? 'active' : ''}`}
                  >
                    {short(s)}
                  </text>
                </g>
              );
            })}

            {/* D3 BrushX overlay (click = one season; drag = range in Connected mode) */}
            <g
              ref={brushRef}
              className={`timeline-brush ${allowRange ? 'range-enabled' : 'single-only'}`}
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
