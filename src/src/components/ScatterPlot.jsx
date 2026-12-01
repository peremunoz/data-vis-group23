import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { computeRegressionStats, getClubColor, getClubStyle } from '../utils/dataLoader';
import { computeExcentricLayout } from '../utils/excentricLabels';
import { DEFAULT_VALUE_MODE, VALUE_MODES, formatMillions, formatPercent } from '../utils/valueModes';
import { SvgClubCrest } from './ClubCrest';

const MARGIN = { top: 24, right: 28, bottom: 52, left: 58 };
const MINI_WIDTH = 144;
const MINI_HEIGHT = 92;

// True when two consecutive club-seasons are not adjacent seasons (club absent from the league in between)
function isSeasonGap(prev, next) {
  return next.seasonStart - prev.seasonStart > 1;
}

// Dash pattern for gap segments. Kept different from the trend line (grey, "5 5")
// and the mean lines (amber, "4 4"): gap segments use the club colour and a thinner stroke.
const GAP_DASH = '7 6';

export default function ScatterPlot({
  data,
  allData,
  valueMode = DEFAULT_VALUE_MODE,
  connectedMode,
  selectedClubIds,
  onToggleClub,
  hoveredClubId,
  onHoverClub,
  brushedIds,
  onBrushChange,
  onSelectClubs,
  onClearSelection,
  interactionMode,
  onInteractionModeChange,
  showTrendline,
  showMeanX,
  showMeanY,
  meanSquadValue,
  seasonAvgPoints,
}) {
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const plotZoomRef = useRef(null);
  const xAxisRef = useRef(null);
  const yAxisRef = useRef(null);
  const brushLayerRef = useRef(null);
  const zoomBehaviorRef = useRef(null);
  const brushBehaviorRef = useRef(null);
  const pointerDownPosRef = useRef(null);
  const minimapSvgRef = useRef(null);
  const isMinimapDraggingRef = useRef(false);
  const isLassoDrawingRef = useRef(false);
  const lastLassoScreenPosRef = useRef(null);
  const lassoDataPointsRef = useRef([]);
  const prevBrushedLenRef = useRef(brushedIds.length);

  const [dimensions, setDimensions] = useState({ width: 720, height: 520 });
  const [zoomTransform, setZoomTransform] = useState(() => d3.zoomIdentity);
  const [hoverInfo, setHoverInfo] = useState(null);
  const [isBrushing, setIsBrushing] = useState(false);
  const [lassoDataPoints, setLassoDataPoints] = useState([]);

  // Track container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(360, Math.floor(entry.contentRect.width));
        const h = Math.max(420, Math.min(640, Math.floor(w * 0.72)));
        setDimensions({ width: w, height: h });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const innerWidth = Math.max(100, dimensions.width - MARGIN.left - MARGIN.right);
  const innerHeight = Math.max(100, dimensions.height - MARGIN.top - MARGIN.bottom);

  // X measure: share of league total (default) or absolute M€ (see utils/valueModes.js)
  const xMode = VALUE_MODES[valueMode] ?? VALUE_MODES[DEFAULT_VALUE_MODE];
  const getX = xMode.get;
  const formatX = xMode.format;

  // Base scales computed from full dataset domain so switching seasons keeps spatial orientation consistent
  const { baseXScale, baseYScale } = useMemo(() => {
    const source = allData.length > 0 ? allData : data;
    const maxVal = d3.max(source, (d) => getX(d)) ?? 1;
    const maxPts = d3.max(source, (d) => d.points) ?? 100;

    const xScale = d3
      .scaleLinear()
      .domain([0, maxVal * 1.06])
      .range([0, innerWidth])
      .nice();

    const yScale = d3
      .scaleLinear()
      .domain([0, Math.max(102, maxPts + 5)])
      .range([innerHeight, 0])
      .nice();

    return { baseXScale: xScale, baseYScale: yScale };
  }, [allData, data, innerWidth, innerHeight, getX]);

  // Apply current zoom transform
  const xScale = useMemo(() => zoomTransform.rescaleX(baseXScale), [zoomTransform, baseXScale]);
  const yScale = useMemo(() => zoomTransform.rescaleY(baseYScale), [zoomTransform, baseYScale]);

  // Render axes via D3
  useEffect(() => {
    if (xAxisRef.current) {
      const xAxis = d3
        .axisBottom(xScale)
        .ticks(7)
        .tickFormat((d) => formatX(d));
      d3.select(xAxisRef.current).call(xAxis);
    }
    if (yAxisRef.current) {
      const yAxis = d3.axisLeft(yScale).ticks(7);
      d3.select(yAxisRef.current).call(yAxis);
    }
  }, [xScale, yScale, formatX]);

  // Configure D3 Zoom clamped strictly to the non-negative base plot bounds
  useEffect(() => {
    const zoomEl = plotZoomRef.current;
    if (!zoomEl) return undefined;

    const zoom = d3
      .zoom()
      .scaleExtent([1, 24])
      .clickDistance(5) // a click with a few px of jitter still reaches the click handler
      .extent([
        [0, 0],
        [innerWidth, innerHeight],
      ])
      .translateExtent([
        [0, 0],
        [innerWidth, innerHeight],
      ])
      .filter((event) => {
        // Always allow wheel zoom; allow drag pan only in 'pan' mode (and not with Shift)
        if (event.type === 'wheel') return true;
        if (event.type === 'dblclick') return true;
        return interactionMode === 'pan' && !event.shiftKey && event.button === 0;
      })
      .on('zoom', (event) => {
        setZoomTransform(event.transform);
      });

    zoomBehaviorRef.current = zoom;
    const selection = d3.select(zoomEl);
    selection.call(zoom);
    // Keep existing zoom transform when filter changes, re-clamped to current bounds
    selection.call(zoom.transform, zoomTransform);

    return () => {
      selection.on('.zoom', null);
    };
  }, [innerWidth, innerHeight, interactionMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Configure D3 Brush (Rectangle selection mode)
  useEffect(() => {
    const brushEl = brushLayerRef.current;
    if (!brushEl) return undefined;

    const brushGroup = d3.select(brushEl);

    if (interactionMode !== 'rectangle') {
      brushGroup.on('.brush', null);
      return undefined;
    }

    // Rectangle = select: while dragging, club-seasons inside are previewed (brushedIds); on
    // release the selection becomes the clubs inside and the rectangle disappears.
    let draggedThisGesture = false;
    const brush = d3
      .brush()
      .extent([
        [0, 0],
        [innerWidth, innerHeight],
      ])
      .on('start', (event) => {
        if (event.sourceEvent) draggedThisGesture = false;
        setIsBrushing(true);
        setHoverInfo(null);
        lassoDataPointsRef.current = [];
        setLassoDataPoints([]);
      })
      .on('brush', (event) => {
        if (!event.selection) return;
        if (event.sourceEvent) draggedThisGesture = true;
        const [[x0, y0], [x1, y1]] = event.selection;
        const matched = [];
        for (const d of data) {
          const px = xScale(getX(d));
          const py = yScale(d.points);
          if (px >= x0 && px <= x1 && py >= y0 && py <= y1) {
            matched.push(d.id);
          }
        }
        onBrushChange(matched);
      })
      .on('end', (event) => {
        setIsBrushing(false);
        if (!event.sourceEvent) return; // programmatic move (clearing below)
        if (event.selection && draggedThisGesture) {
          const [[x0, y0], [x1, y1]] = event.selection;
          const clubs = new Set();
          for (const d of data) {
            const px = xScale(getX(d));
            const py = yScale(d.points);
            if (px >= x0 && px <= x1 && py >= y0 && py <= y1) clubs.add(d.clubId);
          }
          onSelectClubs([...clubs]);
          brushGroup.call(brush.move, null);
        }
        // A plain click (no drag) is handled by the click handler (toggles one club)
        onBrushChange([]);
      });

    brushBehaviorRef.current = brush;
    brushGroup.call(brush);

    return () => {
      brushGroup.on('.brush', null);
    };
  }, [interactionMode, innerWidth, innerHeight, data, xScale, yScale, onBrushChange, onSelectClubs]);

  // Clear visual rectangle / lasso when brushedIds is cleared externally
  useEffect(() => {
    const prevLen = prevBrushedLenRef.current;
    prevBrushedLenRef.current = brushedIds.length;
    if (!isLassoDrawingRef.current && prevLen > 0 && brushedIds.length === 0) {
      if (brushLayerRef.current && brushBehaviorRef.current) {
        d3.select(brushLayerRef.current).call(brushBehaviorRef.current.move, null);
      }
      lassoDataPointsRef.current = [];
      setLassoDataPoints([]);
    }
  }, [brushedIds]);

  // Connected mode trajectories: group by club_id, sorted by season_start ascending
  const clubTrajectories = useMemo(() => {
    if (!connectedMode) return [];
    const grouped = d3.group(data, (d) => d.clubId);
    const result = [];
    for (const [clubId, points] of grouped.entries()) {
      const sorted = [...points].sort((a, b) => a.seasonStart - b.seasonStart);
      if (sorted.length > 0) {
        result.push({
          clubId,
          club: sorted[0].club,
          points: sorted,
        });
      }
    }
    return result;
  }, [data, connectedMode]);

  const brushedSet = useMemo(() => new Set(brushedIds), [brushedIds]);
  const selectedSet = useMemo(() => new Set(selectedClubIds), [selectedClubIds]);
  const hasActiveClubFilter = selectedClubIds.length > 0;
  const hasBrush = brushedIds.length > 0;

  // Precompute wide chronological gradient segments (pale start -> vivid club color end)
  // Only selected or hovered clubs get a trail (Gapminder-style, lecture09): drawing every
  // club's trail at once produces unreadable spaghetti. Other club-seasons stay as dots.
  const renderedTrajectories = useMemo(() => {
    if (!connectedMode) return [];

    return clubTrajectories
      .filter(
        (traj) =>
          traj.points.length >= 2 &&
          (selectedSet.has(traj.clubId) || hoveredClubId === traj.clubId)
      )
      .map((traj) => {
        const isSelected = selectedSet.has(traj.clubId);
        const isHovered = hoveredClubId === traj.clubId;
        const isActive = true;
        const color = getClubColor(traj.clubId);
        const startTint = d3.interpolateRgb('#94a3b8', color)(0.12);

        const minOp = 0.78;
        const maxOp = 1.0;
        const strokeWidth = 7.2;

        const pts = traj.points;
        const nSeg = pts.length - 1;
        const segments = [];
        let arrowPoints = null;

        for (let i = 0; i < nSeg; i += 1) {
          const p1 = pts[i];
          const p2 = pts[i + 1];
          // Club not in the league in between (relegated): no data for those seasons,
          // so the connector is drawn dashed to show it is not an observed evolution.
          const isGap = isSeasonGap(p1, p2);
          const x1 = xScale(getX(p1));
          const y1 = yScale(p1.points);
          const x2 = xScale(getX(p2));
          const y2 = yScale(p2.points);

          const len = Math.hypot(x2 - x1, y2 - y1);
          const t0 = i / nSeg;
          const t1 = (i + 1) / nSeg;
          const c0 = d3.interpolateRgb(startTint, color)(t0);
          const c1 = d3.interpolateRgb(startTint, color)(t1);
          const op0 = minOp + (maxOp - minOp) * t0;
          const op1 = minOp + (maxOp - minOp) * t1;

          let ex = x2;
          let ey = y2;
          const isLast = i === nSeg - 1;

          if (isActive && isLast && len > 22) {
            const ux = (x2 - x1) / len;
            const uy = (y2 - y1) / len;
            const nx = -uy;
            const ny = ux;
            ex = x2 - ux * 20;
            ey = y2 - uy * 20;
            const tipX = x2 - ux * 11.5;
            const tipY = y2 - uy * 11.5;
            const baseX = x2 - ux * 21.5;
            const baseY = y2 - uy * 21.5;
            const wing = 7.5;
            arrowPoints = `${tipX.toFixed(2)},${tipY.toFixed(2)} ${(baseX + nx * wing).toFixed(2)},${(baseY + ny * wing).toFixed(2)} ${(baseX - nx * wing).toFixed(2)},${(baseY - ny * wing).toFixed(2)}`;
          }

          segments.push({
            id: `${traj.clubId}-${i}`,
            gradId: `trail-grad-${traj.clubId}-${i}`,
            x1,
            y1,
            x2: ex,
            y2: ey,
            c0,
            c1,
            op0,
            op1,
            isGap,
            hasLength: Math.hypot(ex - x1, ey - y1) >= 0.5,
          });
        }

        return {
          ...traj,
          isSelected,
          isHovered,
          isActive,
          color,
          strokeWidth,
          segments,
          arrowPoints,
        };
      })
      .sort((a, b) => Number(a.isActive) - Number(b.isActive));
  }, [connectedMode, clubTrajectories, hoveredClubId, selectedSet, xScale, yScale]);

  // Linear regression trendline on filtered points
  const regression = useMemo(() => {
    if (!showTrendline) return null;
    return computeRegressionStats(data, getX);
  }, [data, showTrendline, getX]);

  // Delaunay index for fast, overlap-friendly nearest-point hover & click
  const delaunay = useMemo(() => {
    if (data.length === 0) return null;
    return d3.Delaunay.from(
      data,
      (d) => xScale(getX(d)),
      (d) => yScale(d.points)
    );
  }, [data, xScale, yScale]);

  // Precompute screen coordinates for fast collision-avoiding excentric labels
  const screenPoints = useMemo(
    () =>
      data.map((d) => ({
        d,
        cx: xScale(getX(d)),
        cy: yScale(d.points),
      })),
    [data, xScale, yScale]
  );

  const excentricLayout = useMemo(() => {
    if (!hoverInfo) return null;
    return computeExcentricLayout({
      cursorPlot: hoverInfo.cursorPlot,
      primaryHit: {
        d: hoverInfo.point,
        cx: xScale(getX(hoverInfo.point)),
        cy: yScale(hoverInfo.point.points),
      },
      screenPoints,
      innerWidth,
      innerHeight,
      includeSeason: connectedMode,
      formatValue: (d) => formatX(getX(d)),
    });
  }, [hoverInfo, screenPoints, xScale, yScale, innerWidth, innerHeight, connectedMode, getX, formatX]);

  const findNearestPoint = (clientX, clientY) => {
    if (!delaunay || !svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    const px = clientX - rect.left - MARGIN.left;
    const py = clientY - rect.top - MARGIN.top;
    if (px < 0 || px > innerWidth || py < 0 || py > innerHeight) return null;

    const idx = delaunay.find(px, py);
    if (idx < 0 || idx >= data.length) return null;
    const d = data[idx];
    const cx = xScale(getX(d));
    const cy = yScale(d.points);
    const dist = Math.hypot(cx - px, cy - py);
    if (dist > 22) return null;
    return { d, cx, cy, cursorPlot: [px, py] };
  };

  const handleMouseMove = (event) => {
    if (isBrushing) return;
    const hit = findNearestPoint(event.clientX, event.clientY);
    if (!hit) {
      if (hoverInfo) setHoverInfo(null);
      if (hoveredClubId) onHoverClub(null);
      return;
    }
    const { d, cursorPlot } = hit;
    if (hoveredClubId !== d.clubId) {
      onHoverClub(d.clubId);
    }
    setHoverInfo({ point: d, cursorPlot });
  };

  const handleMouseLeave = () => {
    setHoverInfo(null);
    onHoverClub(null);
  };

  // Recorded in the capture phase, before d3-zoom / d3-brush / the lasso stop propagation
  const handlePointerDownCapture = (event) => {
    pointerDownPosRef.current = { x: event.clientX, y: event.clientY };
  };

  // A click (no drag) on a crest pins/unpins its club in every interaction mode
  const handlePlotClick = (event) => {
    if (pointerDownPosRef.current) {
      const moved = Math.hypot(
        event.clientX - pointerDownPosRef.current.x,
        event.clientY - pointerDownPosRef.current.y
      );
      if (moved > 5) return;
    }
    const hit = findNearestPoint(event.clientX, event.clientY);
    if (hit) {
      onToggleClub(hit.d.clubId);
    }
  };

  // Freehand Lasso Selection handlers (stored in data coordinates so zoom/pan stays aligned)
  const getPlotCoords = (clientX, clientY) => {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    const px = Math.max(0, Math.min(innerWidth, clientX - rect.left - MARGIN.left));
    const py = Math.max(0, Math.min(innerHeight, clientY - rect.top - MARGIN.top));
    return [px, py];
  };

  const updateLassoMatches = (polyDataPts) => {
    if (polyDataPts.length < 3) return;
    const matched = [];
    for (const d of data) {
      if (d3.polygonContains(polyDataPts, [getX(d), d.points])) {
        matched.push(d.id);
      }
    }
    onBrushChange(matched);
  };

  const handleLassoPointerDown = (event) => {
    if (interactionMode !== 'lasso' || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const coords = getPlotCoords(event.clientX, event.clientY);
    if (!coords) return;

    if (brushLayerRef.current && brushBehaviorRef.current) {
      d3.select(brushLayerRef.current).call(brushBehaviorRef.current.move, null);
    }

    isLassoDrawingRef.current = true;
    setIsBrushing(true);
    setHoverInfo(null);
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }

    lastLassoScreenPosRef.current = coords;
    const initialPt = [xScale.invert(coords[0]), yScale.invert(coords[1])];
    lassoDataPointsRef.current = [initialPt];
    setLassoDataPoints([initialPt]);
  };

  const handleLassoPointerMove = (event) => {
    if (!isLassoDrawingRef.current || interactionMode !== 'lasso') return;
    event.stopPropagation();
    const coords = getPlotCoords(event.clientX, event.clientY);
    if (!coords) return;

    const last = lastLassoScreenPosRef.current;
    if (last && Math.hypot(coords[0] - last[0], coords[1] - last[1]) < 3) {
      return;
    }

    lastLassoScreenPosRef.current = coords;
    const nextPt = [xScale.invert(coords[0]), yScale.invert(coords[1])];
    const next = [...lassoDataPointsRef.current, nextPt];
    lassoDataPointsRef.current = next;
    setLassoDataPoints(next);
    updateLassoMatches(next);
  };

  const handleLassoPointerUp = (event) => {
    if (!isLassoDrawingRef.current) return;
    event.stopPropagation();
    isLassoDrawingRef.current = false;
    setIsBrushing(false);
    lastLassoScreenPosRef.current = null;

    const poly = lassoDataPointsRef.current;
    lassoDataPointsRef.current = [];
    setLassoDataPoints([]);
    onBrushChange([]);
    // A plain click (no drawing) is handled by the click handler (toggles one club)
    if (poly.length < 3) return;
    const xs = poly.map(([vx]) => xScale(vx));
    const ys = poly.map(([, vy]) => yScale(vy));
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    if (spanX < 8 && spanY < 8) return;
    // Lasso = select: the selection becomes the clubs inside the drawn shape
    const clubs = new Set();
    for (const d of data) {
      if (d3.polygonContains(poly, [getX(d), d.points])) clubs.add(d.clubId);
    }
    onSelectClubs([...clubs]);
  };

  const handleZoomStep = (factor) => {
    if (!plotZoomRef.current || !zoomBehaviorRef.current) return;
    d3.select(plotZoomRef.current)
      .transition()
      .duration(220)
      .call(zoomBehaviorRef.current.scaleBy, factor);
  };

  const handleResetZoom = () => {
    if (!plotZoomRef.current || !zoomBehaviorRef.current) return;
    d3.select(plotZoomRef.current)
      .transition()
      .duration(280)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  };

  // Switching the x measure changes the domain, so a previous zoom window is meaningless
  useEffect(() => {
    if (!plotZoomRef.current || !zoomBehaviorRef.current) return;
    d3.select(plotZoomRef.current).call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  }, [valueMode]);

  const xTicks = xScale.ticks(7);
  const yTicks = yScale.ticks(7);
  const isZoomed =
    zoomTransform.k !== 1 || Math.abs(zoomTransform.x) > 0.5 || Math.abs(zoomTransform.y) > 0.5;

  // Regression line endpoints inside current visible domain
  const regressionSegment = useMemo(() => {
    if (!regression) return null;
    const [xMinDomain, xMaxDomain] = xScale.domain();
    const x1 = Math.max(0, xMinDomain);
    const x2 = xMaxDomain;
    return {
      x1: xScale(x1),
      y1: yScale(regression.slope * x1 + regression.intercept),
      x2: xScale(x2),
      y2: yScale(regression.slope * x2 + regression.intercept),
    };
  }, [regression, xScale, yScale]);

  // Minimap (Overview + Detail) unzoomed scales & current viewport rectangle
  const { miniXScale, miniYScale, miniViewport } = useMemo(() => {
    const mxScale = baseXScale.copy().range([0, MINI_WIDTH]);
    const myScale = baseYScale.copy().range([MINI_HEIGHT, 0]);

    const vx0 = Math.max(
      0,
      Math.min(MINI_WIDTH, (zoomTransform.invertX(0) / innerWidth) * MINI_WIDTH)
    );
    const vx1 = Math.max(
      0,
      Math.min(MINI_WIDTH, (zoomTransform.invertX(innerWidth) / innerWidth) * MINI_WIDTH)
    );
    const vy0 = Math.max(
      0,
      Math.min(MINI_HEIGHT, (zoomTransform.invertY(0) / innerHeight) * MINI_HEIGHT)
    );
    const vy1 = Math.max(
      0,
      Math.min(MINI_HEIGHT, (zoomTransform.invertY(innerHeight) / innerHeight) * MINI_HEIGHT)
    );

    return {
      miniXScale: mxScale,
      miniYScale: myScale,
      miniViewport: {
        x: vx0,
        y: vy0,
        width: Math.max(4, vx1 - vx0),
        height: Math.max(4, vy1 - vy0),
      },
    };
  }, [baseXScale, baseYScale, zoomTransform, innerWidth, innerHeight]);

  const panToMinimapPoint = (clientX, clientY) => {
    if (!minimapSvgRef.current || !plotZoomRef.current || !zoomBehaviorRef.current) return;
    const rect = minimapSvgRef.current.getBoundingClientRect();
    const mx = Math.max(0, Math.min(MINI_WIDTH, clientX - rect.left));
    const my = Math.max(0, Math.min(MINI_HEIGHT, clientY - rect.top));
    const targetBaseX = (mx / MINI_WIDTH) * innerWidth;
    const targetBaseY = (my / MINI_HEIGHT) * innerHeight;
    const k = Math.max(1, zoomTransform.k);

    // Clamp translation strictly to [inner*(1-k), 0] so zooming/panning via minimap
    // can never expose negative X or Y values (zoom.transform bypasses constrain()).
    const rawTx = innerWidth / 2 - k * targetBaseX;
    const rawTy = innerHeight / 2 - k * targetBaseY;
    const tx = Math.max(innerWidth * (1 - k), Math.min(0, rawTx));
    const ty = Math.max(innerHeight * (1 - k), Math.min(0, rawTy));

    d3.select(plotZoomRef.current).call(
      zoomBehaviorRef.current.transform,
      d3.zoomIdentity.translate(tx, ty).scale(k)
    );
  };

  const handleMinimapPointerDown = (event) => {
    event.stopPropagation();
    isMinimapDraggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    panToMinimapPoint(event.clientX, event.clientY);
  };

  const handleMinimapPointerMove = (event) => {
    event.stopPropagation();
    if (!isMinimapDraggingRef.current) return;
    panToMinimapPoint(event.clientX, event.clientY);
  };

  const handleMinimapPointerUp = (event) => {
    event.stopPropagation();
    isMinimapDraggingRef.current = false;
  };

  return (
    <div className="scatterplot-shell" ref={containerRef}>
      <div className="chart-overlay-controls">
        <div className="zoom-and-tool-controls">
          <div className="selection-tool-group" role="group" aria-label="Interaction mode tools">
            <button
              type="button"
              className={`modebar-btn ${interactionMode === 'pan' ? 'active' : ''}`}
              onClick={() => onInteractionModeChange('pan')}
              aria-pressed={interactionMode === 'pan'}
              aria-label="Pan & Zoom"
              title="Pan (drag to pan, scroll to zoom)"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M8 1.5v13M1.5 8h13M8 1.5L6.2 3.3M8 1.5l1.8 1.8M8 14.5l-1.8-1.8M8 14.5l1.8-1.8M1.5 8l1.8-1.8M1.5 8l1.8 1.8M14.5 8l-1.8-1.8M14.5 8l-1.8 1.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <button
              type="button"
              className={`modebar-btn ${interactionMode === 'rectangle' ? 'active' : ''}`}
              onClick={() => onInteractionModeChange('rectangle')}
              aria-pressed={interactionMode === 'rectangle'}
              aria-label="Rectangle select"
              title="Box / Rectangle select"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <rect
                  x="2.2"
                  y="3"
                  width="11.6"
                  height="10"
                  rx="1"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeDasharray="3 1.5"
                />
              </svg>
            </button>
            <button
              type="button"
              className={`modebar-btn ${interactionMode === 'lasso' ? 'active' : ''}`}
              onClick={() => onInteractionModeChange('lasso')}
              aria-pressed={interactionMode === 'lasso'}
              aria-label="Lasso select"
              title="Freehand Lasso select"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M4.5 11.5C2 10 1.8 6.3 4.2 4.3c2.5-2 7-2.2 9.1 0 2 2.1.8 5.9-2.2 6.8-1.8.6-3.7.2-4.8-.6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeDasharray="2.5 1.5"
                />
                <circle cx="5.2" cy="12" r="1.6" fill="currentColor" />
              </svg>
            </button>
            {selectedClubIds.length > 0 && (
              <span className="selection-status">
                {selectedClubIds.length} selected
                <button type="button" className="selection-clear" onClick={onClearSelection}>
                  Clear
                </button>
              </span>
            )}
          </div>

          <div className="tool-divider" aria-hidden="true" />

          <div className="zoom-controls" aria-label="Zoom controls">
            <button
              type="button"
              className="modebar-btn"
              onClick={() => handleZoomStep(1.35)}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M10.4 10.4L14 14M7 5v4M5 7h4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <button
              type="button"
              className="modebar-btn"
              onClick={() => handleZoomStep(0.74)}
              disabled={zoomTransform.k <= 1.001}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M10.4 10.4L14 14M5 7h4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <button
              type="button"
              className="modebar-btn"
              onClick={handleResetZoom}
              disabled={!isZoomed}
              aria-label="Reset view"
              title="Reset zoom and pan"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M2.5 7.5L8 2.5l5.5 5v5.5a1 1 0 0 1-1 1h-3v-4h-3v4h-3a1 1 0 0 1-1-1V7.5z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>

        <span className="interaction-hint">
          {interactionMode === 'pan'
            ? 'Drag to pan · Scroll to zoom · Click a club to select it'
            : interactionMode === 'rectangle'
              ? 'Drag a rectangle to select points · Scroll to zoom'
              : 'Draw any freehand shape around points · Scroll to zoom'}
        </span>
      </div>

      {connectedMode && (
        <div className="connected-legend-bar">
          <span className="legend-tag">Trajectory direction:</span>
          <span className="legend-endpoint">
            <span className="legend-ring-start" />
            Oldest season (pale)
          </span>
          <span className="legend-gradient-bar" aria-hidden="true" />
          <span className="legend-endpoint legend-endpoint-end">
            <span className="legend-dot-end" />
            Latest season (vivid) ▶
          </span>
          <span className="legend-endpoint">
            <svg width="30" height="8" aria-hidden="true">
              <line x1="0" y1="4" x2="30" y2="4" stroke="#64748b" strokeWidth="2" strokeDasharray={GAP_DASH} />
            </svg>
            Dashed: club not in LaLiga in between (relegated)
          </span>
          <span
            className="legend-tag"
            style={{
              visibility: renderedTrajectories.length === 0 ? 'visible' : 'hidden',
            }}
          >
            Select or hover a club to show its trajectory.
          </span>
        </div>
      )}

      <div className="scatterplot-canvas-wrap">
        <svg
          ref={svgRef}
        width={dimensions.width}
        height={dimensions.height}
        className={`scatter-svg ${interactionMode === 'pan' ? 'mode-pan' : 'mode-brush'}`}
        onPointerDownCapture={handlePointerDownCapture}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handlePlotClick}
        role="img"
        aria-label="Scatterplot of squad market value versus league points"
      >
        <defs>
          <clipPath id="plot-area-clip">
            <rect x={0} y={0} width={innerWidth} height={innerHeight} />
          </clipPath>

          {connectedMode &&
            renderedTrajectories.map((traj) =>
              traj.segments.map((seg) =>
                seg.hasLength ? (
                  <linearGradient
                    key={seg.gradId}
                    id={seg.gradId}
                    gradientUnits="userSpaceOnUse"
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                  >
                    <stop offset="0%" stopColor={seg.c0} stopOpacity={seg.op0} />
                    <stop offset="100%" stopColor={seg.c1} stopOpacity={seg.op1} />
                  </linearGradient>
                ) : null
              )
            )}
        </defs>

        <g ref={plotZoomRef} transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {/* Plot background + hit surface for pan/zoom */}
          <rect
            x={0}
            y={0}
            width={innerWidth}
            height={innerHeight}
            fill="#eef2f7"
            stroke="#cbd5e1"
            strokeWidth={1}
          />
          {/* Background Grid */}
          <g className="grid-layer" clipPath="url(#plot-area-clip)">
            {xTicks.map((t) => (
              <line
                key={`gx-${t}`}
                x1={xScale(t)}
                x2={xScale(t)}
                y1={0}
                y2={innerHeight}
                stroke="#ffffff"
                strokeWidth={1.25}
              />
            ))}
            {yTicks.map((t) => (
              <line
                key={`gy-${t}`}
                x1={0}
                x2={innerWidth}
                y1={yScale(t)}
                y2={yScale(t)}
                stroke="#ffffff"
                strokeWidth={1.25}
              />
            ))}
          </g>

          {/* Axes */}
          <g
            ref={xAxisRef}
            className="axis x-axis"
            transform={`translate(0,${innerHeight})`}
          />
          <g ref={yAxisRef} className="axis y-axis" />

          {/* Axis Labels */}
          <text
            className="axis-label"
            x={innerWidth / 2}
            y={innerHeight + 40}
            textAnchor="middle"
          >
            {xMode.axisLabel}
          </text>
          <text
            className="axis-label"
            transform="rotate(-90)"
            x={-innerHeight / 2}
            y={-42}
            textAnchor="middle"
          >
            League Points
          </text>

          {/* Clipped Plot Content */}
          <g clipPath="url(#plot-area-clip)">
            {/* Optional Regression Trendline */}
            {showTrendline && regressionSegment && (
              <line
                x1={regressionSegment.x1}
                y1={regressionSegment.y1}
                x2={regressionSegment.x2}
                y2={regressionSegment.y2}
                stroke="#64748b"
                strokeWidth={1.5}
                strokeDasharray="5 5"
                opacity={0.75}
              />
            )}

            {/* Optional Mean X (Squad Value) Reference Line */}
            {showMeanX && meanSquadValue != null && (
              <g className="mean-ref-line" pointerEvents="none">
                <line
                  x1={xScale(meanSquadValue)}
                  x2={xScale(meanSquadValue)}
                  y1={0}
                  y2={innerHeight}
                  stroke="#d97706"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                  opacity={0.88}
                />
                <text
                  x={
                    xScale(meanSquadValue) > innerWidth - 115
                      ? xScale(meanSquadValue) - 6
                      : xScale(meanSquadValue) + 6
                  }
                  y={14}
                  textAnchor={
                    xScale(meanSquadValue) > innerWidth - 115 ? 'end' : 'start'
                  }
                  fontSize={10.5}
                  fontWeight={650}
                  fill="#b45309"
                  className="trail-season-label"
                >
                  Mean X: {formatX(meanSquadValue)}
                </text>
              </g>
            )}

            {/* Optional Mean Y (League Points) Reference Line */}
            {showMeanY && seasonAvgPoints != null && (
              <g className="mean-ref-line" pointerEvents="none">
                <line
                  x1={0}
                  x2={innerWidth}
                  y1={yScale(seasonAvgPoints)}
                  y2={yScale(seasonAvgPoints)}
                  stroke="#0891b2"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                  opacity={0.88}
                />
                <text
                  x={innerWidth - 6}
                  y={
                    yScale(seasonAvgPoints) < 18
                      ? yScale(seasonAvgPoints) + 13
                      : yScale(seasonAvgPoints) - 6
                  }
                  textAnchor="end"
                  fontSize={10.5}
                  fontWeight={650}
                  fill="#0e7490"
                  className="trail-season-label"
                >
                  Mean Y: {seasonAvgPoints.toFixed(1)} pts
                </text>
              </g>
            )}

            {/* Connected Mode Paths with wide chronological gradient */}
            {connectedMode &&
              renderedTrajectories.map((traj) => {
                const firstPt = traj.points[0];
                const lastPt = traj.points[traj.points.length - 1];

                return (
                  <g key={`trail-${traj.clubId}`}>
                    {traj.segments.map((seg) => (
                      <line
                        key={seg.id}
                        x1={seg.x1}
                        y1={seg.y1}
                        x2={seg.x2}
                        y2={seg.y2}
                        stroke={seg.hasLength ? `url(#${seg.gradId})` : seg.c1}
                        strokeWidth={seg.isGap ? Math.max(1.5, traj.strokeWidth * 0.45) : traj.strokeWidth}
                        strokeLinecap={seg.isGap ? 'butt' : 'round'}
                        strokeDasharray={seg.isGap ? GAP_DASH : undefined}
                      />
                    ))}

                    {traj.isActive && traj.arrowPoints && (
                      <polygon
                        points={traj.arrowPoints}
                        fill={traj.color}
                        fillOpacity={0.98}
                      />
                    )}

                    {/* Clear Start (dashed ring) & End (bold halo) markers for active club */}
                    {traj.isActive && (
                      <>
                        <circle
                          cx={xScale(getX(firstPt))}
                          cy={yScale(firstPt.points)}
                          r={13}
                          fill="none"
                          stroke="#64748b"
                          strokeWidth={1.6}
                          strokeDasharray="2.5 2"
                        />
                        <circle
                          cx={xScale(getX(lastPt))}
                          cy={yScale(lastPt.points)}
                          r={13.5}
                          fill="none"
                          stroke={traj.color}
                          strokeWidth={2}
                          opacity={0.85}
                        />
                      </>
                    )}

                    {/* Season labels along active trail */}
                    {traj.isActive &&
                      traj.points.map((pt, idx) => {
                        const isFirst = idx === 0;
                        const isLast = idx === traj.points.length - 1;
                        const showLabel =
                          isFirst ||
                          isLast ||
                          (traj.points.length <= 8 && idx % 2 === 0) ||
                          traj.isSelected;
                        if (!showLabel) return null;
                        return (
                          <text
                            key={`lbl-${pt.id}`}
                            x={xScale(getX(pt)) + 8}
                            y={yScale(pt.points) - 7}
                            fontSize={10}
                            fontWeight={isLast ? 700 : 500}
                            fill={isFirst ? '#475569' : traj.color}
                            className="trail-season-label"
                          >
                            {isFirst ? `Start · ${pt.season}` : pt.season}
                          </text>
                        );
                      })}
                  </g>
                );
              })}

            {/* Scatterplot Club Crests (20×20 matching search list; highlighted crests drawn on top) */}
            {[...data]
              .sort((a, b) => {
                const rank = (item) => {
                  if (hoverInfo?.point?.id === item.id) return 3;
                  if (selectedSet.has(item.clubId) || hoveredClubId === item.clubId) return 2;
                  if (brushedSet.has(item.id)) return 1;
                  return 0;
                };
                return rank(a) - rank(b);
              })
              .map((d) => {
                const cx = xScale(getX(d));
                const cy = yScale(d.points);
                const isSelected = selectedSet.has(d.clubId);
                const isHoveredClub = hoveredClubId === d.clubId;
                const isHoveredPoint = hoverInfo?.point?.id === d.id;
                const isBrushed = brushedSet.has(d.id);

                const anyClubHighlighted = hasActiveClubFilter || hoveredClubId !== null;
                const isHighlighted = isSelected || isHoveredClub || isBrushed;
                const clubStyle = getClubStyle(d.clubId);

                let opacity = data.length > 80 ? 0.8 : 0.96;
                if (isHighlighted) {
                  opacity = 1;
                } else if (anyClubHighlighted || hasBrush) {
                  opacity = 0.2;
                }

                const ringColor = isHoveredPoint
                  ? '#0f172a'
                  : isBrushed
                    ? '#0f766e'
                    : isSelected || isHoveredClub
                      ? clubStyle.badgeBorder
                      : null;

                return (
                  <SvgClubCrest
                    key={d.id}
                    clubId={d.clubId}
                    clubName={d.club}
                    cx={cx}
                    cy={cy}
                    size={isHoveredPoint ? 23 : 20}
                    opacity={opacity}
                    ringColor={ringColor}
                    ringWidth={isHoveredPoint || isBrushed ? 2.2 : 1.7}
                  />
                );
              })}

            {/* Freehand Lasso Polygon */}
            {lassoDataPoints.length >= 2 && (
              <polygon
                className="lasso-polygon"
                points={lassoDataPoints
                  .map(([vx, vy]) => `${xScale(vx).toFixed(1)},${yScale(vy).toFixed(1)}`)
                  .join(' ')}
              />
            )}
          </g>

          {/* Excentric / Collision-Avoiding Hover Labels (never cover points behind) */}
          {excentricLayout && (
            <g className="excentric-labels-layer" pointerEvents="none">
              {excentricLayout.isCluster && excentricLayout.lens && (
                <circle
                  cx={excentricLayout.lens.cx}
                  cy={excentricLayout.lens.cy}
                  r={excentricLayout.lens.r}
                  fill="rgba(37, 99, 235, 0.04)"
                  stroke="#64748b"
                  strokeWidth={1.2}
                  strokeDasharray="3 2"
                />
              )}

              {excentricLayout.labels.map((lbl) => {
                const style = getClubStyle(lbl.d.clubId);
                return (
                  <g key={`exc-${lbl.d.id}`}>
                    <line
                      x1={lbl.leaderX1}
                      y1={lbl.leaderY1}
                      x2={lbl.leaderX2}
                      y2={lbl.leaderY2}
                      stroke={lbl.isPrimary ? '#0f172a' : '#64748b'}
                      strokeWidth={lbl.isPrimary ? 1.35 : 1}
                      opacity={0.8}
                    />
                    <rect
                      x={lbl.x}
                      y={lbl.y}
                      width={lbl.boxW}
                      height={lbl.boxH}
                      rx={5}
                      fill="rgba(255, 255, 255, 0.96)"
                      stroke={lbl.isPrimary ? '#0f172a' : '#cbd5e1'}
                      strokeWidth={lbl.isPrimary ? 1.3 : 1}
                    />
                    <circle
                      cx={lbl.x + 10}
                      cy={lbl.y + lbl.boxH / 2}
                      r={3.5}
                      fill={style.fill}
                      stroke={style.badgeBorder}
                      strokeWidth={1.1}
                    />
                    <text
                      x={lbl.x + 18}
                      y={lbl.y + lbl.boxH / 2 + 3.5}
                      fontSize={10.5}
                      fontWeight={lbl.isPrimary ? 700 : 550}
                      fill="#0f172a"
                    >
                      {lbl.text}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Rectangle Brush Layer (only captures pointer events in 'rectangle' mode) */}
          <g
            ref={brushLayerRef}
            className="brush-layer"
            style={{ pointerEvents: interactionMode === 'rectangle' ? 'all' : 'none' }}
          />

          {/* Freehand Lasso Capture Layer (only captures pointer events in 'lasso' mode) */}
          {interactionMode === 'lasso' && (
            <rect
              x={0}
              y={0}
              width={innerWidth}
              height={innerHeight}
              fill="transparent"
              className="lasso-capture-rect"
              onPointerDown={handleLassoPointerDown}
              onPointerMove={handleLassoPointerMove}
              onPointerUp={handleLassoPointerUp}
              onPointerCancel={handleLassoPointerUp}
            />
          )}
        </g>
      </svg>

      {/* Bottom-Right Overview Minimap */}
      <div
        className="chart-minimap"
        onMouseEnter={() => {
          setHoverInfo(null);
          onHoverClub(null);
        }}
        aria-label="Chart overview minimap"
      >
        <div className="minimap-header">
          <span>Overview</span>
          <span className="minimap-zoom-badge">{zoomTransform.k.toFixed(1)}×</span>
        </div>
        <svg
          ref={minimapSvgRef}
          width={MINI_WIDTH}
          height={MINI_HEIGHT}
          className={`minimap-svg ${isZoomed ? 'interactive' : ''}`}
          onPointerDown={handleMinimapPointerDown}
          onPointerMove={handleMinimapPointerMove}
          onPointerUp={handleMinimapPointerUp}
          onPointerCancel={handleMinimapPointerUp}
        >
          {/* Optional mini connected trails */}
          {connectedMode &&
            clubTrajectories.map((traj) => {
              const isActive = selectedSet.has(traj.clubId) || hoveredClubId === traj.clubId;
              // Same rule as the main plot: trails only for selected or hovered clubs
              if (traj.points.length < 2 || !isActive) return null;
              // Solid path between adjacent seasons; separate dashed path across seasons outside the league
              const pt2str = (pt) =>
                `${miniXScale(getX(pt)).toFixed(1)},${miniYScale(pt.points).toFixed(1)}`;
              const solidD = traj.points
                .map(
                  (pt, idx) =>
                    `${idx === 0 || isSeasonGap(traj.points[idx - 1], pt) ? 'M' : 'L'}${pt2str(pt)}`
                )
                .join(' ');
              const gapD = traj.points
                .slice(1)
                .map((pt, idx) => {
                  const prev = traj.points[idx];
                  return isSeasonGap(prev, pt) ? `M${pt2str(prev)} L${pt2str(pt)}` : '';
                })
                .filter(Boolean)
                .join(' ');
              const stroke = getClubColor(traj.clubId);
              return (
                <g key={`mini-trail-${traj.clubId}`}>
                  <path
                    d={solidD}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isActive ? 1.4 : 0.7}
                    strokeOpacity={isActive ? 0.85 : 0.25}
                  />
                  {gapD && (
                    <path
                      d={gapD}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isActive ? 1 : 0.5}
                      strokeOpacity={isActive ? 0.85 : 0.25}
                      strokeDasharray="2 2"
                    />
                  )}
                </g>
              );
            })}

          {/* Unzoomed overview points */}
          {data.map((d) => {
            const isActive =
              selectedSet.has(d.clubId) ||
              hoveredClubId === d.clubId ||
              brushedSet.has(d.id);
            const style = getClubStyle(d.clubId);
            return (
              <circle
                key={`mini-${d.id}`}
                cx={miniXScale(getX(d))}
                cy={miniYScale(d.points)}
                r={isActive ? 2.2 : 1.5}
                fill={style.fill}
                stroke={style.stroke === '#FFFFFF' ? style.line : 'none'}
                strokeWidth={style.stroke === '#FFFFFF' ? 0.8 : 0}
                opacity={isActive ? 0.95 : 0.7}
              />
            );
          })}

          {/* Dim outer area when zoomed so active viewport stands out */}
          {isZoomed && (
            <defs>
              <mask id="minimap-viewport-mask">
                <rect x={0} y={0} width={MINI_WIDTH} height={MINI_HEIGHT} fill="#ffffff" />
                <rect
                  x={miniViewport.x}
                  y={miniViewport.y}
                  width={miniViewport.width}
                  height={miniViewport.height}
                  fill="#000000"
                />
              </mask>
            </defs>
          )}
          {isZoomed && (
            <rect
              x={0}
              y={0}
              width={MINI_WIDTH}
              height={MINI_HEIGHT}
              fill="rgba(15, 23, 42, 0.14)"
              mask="url(#minimap-viewport-mask)"
              pointerEvents="none"
            />
          )}

          {/* Current Zoom/Pan Viewport Rectangle */}
          <rect
            x={miniViewport.x}
            y={miniViewport.y}
            width={miniViewport.width}
            height={miniViewport.height}
            fill={isZoomed ? 'rgba(37, 99, 235, 0.08)' : 'none'}
            stroke="#2563eb"
            strokeWidth={isZoomed ? 1.5 : 1}
            strokeDasharray={isZoomed ? undefined : '3 2'}
            pointerEvents="none"
          />
        </svg>
      </div>
      </div>

      {/* Zero-occlusion Docked Detail Strip for full metadata on hover */}
      <div className="hover-detail-strip" aria-live="polite">
        {hoverInfo ? (
          <>
            <span className="hover-strip-club">
              <span
                className="table-dot"
                style={{
                  backgroundColor: getClubStyle(hoverInfo.point.clubId).fill,
                  border: `1.5px solid ${getClubStyle(hoverInfo.point.clubId).badgeBorder}`,
                }}
              />
              <strong>{hoverInfo.point.club}</strong>
              <span className="hover-strip-muted">
                ({hoverInfo.point.season} · #{hoverInfo.point.clubId})
              </span>
            </span>
            <span className="hover-strip-item">
              Value: <strong>{formatMillions(hoverInfo.point.squadValue)}</strong>
              {hoverInfo.point.valueShare != null && (
                <span className="hover-strip-muted">
                  {' '}({formatPercent(hoverInfo.point.valueShare)} of league)
                </span>
              )}
            </span>
            <span className="hover-strip-item">
              Points: <strong>{hoverInfo.point.points}</strong>
              {seasonAvgPoints != null && (
                <span className="hover-strip-muted">
                  {' '}
                  ({hoverInfo.point.points - seasonAvgPoints >= 0 ? '+' : ''}
                  {(hoverInfo.point.points - seasonAvgPoints).toFixed(1)} vs avg)
                </span>
              )}
            </span>
            <span className="hover-strip-item">
              Eff:{' '}
              <strong>
                {hoverInfo.point.pointsPerMillion != null
                  ? `${hoverInfo.point.pointsPerMillion.toFixed(2)} pts/M€`
                  : '—'}
              </strong>
            </span>
            <span className="hover-strip-item">
              Valued:{' '}
              <strong>
                {hoverInfo.point.playersValued ?? '—'}/
                {hoverInfo.point.squadPlayers ?? '—'}
              </strong>
              {hoverInfo.point.playersWithoutValue > 0 && (
                <span className="hover-strip-muted">
                  {' '}
                  ({hoverInfo.point.playersWithoutValue} unvalued)
                </span>
              )}
            </span>
            <span className="hover-strip-action">
              {selectedSet.has(hoverInfo.point.clubId)
                ? 'Click to unpin'
                : 'Click to pin'}
            </span>
          </>
        ) : (
          <span className="hover-strip-placeholder">
            Hover over points for non-overlapping excentric labels and full squad coverage details here.
          </span>
        )}
      </div>
    </div>
  );
}
