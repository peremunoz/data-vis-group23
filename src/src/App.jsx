import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ScatterPlot from './components/ScatterPlot';
import SeasonTimeline from './components/SeasonTimeline';
import LinkedPanel from './components/LinkedPanel';
import ClubCrest from './components/ClubCrest';
import {
  computeRegressionStats,
  getClubStyle,
  loadChart1Data,
} from './utils/dataLoader';
import { DEFAULT_VALUE_MODE, VALUE_MODES } from './utils/valueModes';

export default function App() {
  const { rows, seasons, clubs } = useMemo(() => loadChart1Data(), []);

  const maxSeasonStart = seasons[seasons.length - 1]?.seasonStart ?? 2025;

  // Default to the latest season only
  const [rangeStart, setRangeStart] = useState(maxSeasonStart);
  const [rangeEnd, setRangeEnd] = useState(maxSeasonStart);

  const [valueMode, setValueMode] = useState(DEFAULT_VALUE_MODE);
  const [connectedMode, setConnectedMode] = useState(false);
  const [onlySelectedClubs, setOnlySelectedClubs] = useState(false);
  const [selectedClubIds, setSelectedClubIds] = useState([]);
  const [hoveredClubId, setHoveredClubId] = useState(null);
  const [brushedIds, setBrushedIds] = useState([]);

  const [interactionMode, setInteractionMode] = useState('pan'); // 'pan' | 'rectangle' | 'lasso'
  const [showTrendline, setShowTrendline] = useState(true);
  const [showMeanX, setShowMeanX] = useState(false);
  const [showMeanY, setShowMeanY] = useState(false);
  const [clubSearch, setClubSearch] = useState('');
  const [clubDropdownOpen, setClubDropdownOpen] = useState(false);

  const clubDropdownRef = useRef(null);

  // Close Highlight Club dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!clubDropdownOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (clubDropdownRef.current && !clubDropdownRef.current.contains(event.target)) {
        setClubDropdownOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setClubDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [clubDropdownOpen]);

  // Filtered dataset based on timeline season range and optional club isolation
  const filteredData = useMemo(() => {
    return rows.filter((d) => {
      if (d.seasonStart < rangeStart || d.seasonStart > rangeEnd) {
        return false;
      }
      if (onlySelectedClubs && selectedClubIds.length > 0) {
        return selectedClubIds.includes(d.clubId);
      }
      return true;
    });
  }, [rows, rangeStart, rangeEnd, onlySelectedClubs, selectedClubIds]);

  // Keep brushedIds pruned to currently visible filteredData
  const visibleBrushedIds = useMemo(() => {
    if (brushedIds.length === 0) return [];
    const visibleSet = new Set(filteredData.map((d) => d.id));
    return brushedIds.filter((id) => visibleSet.has(id));
  }, [brushedIds, filteredData]);

  // Mean x and Pearson r use the active x measure (share of league or absolute M€)
  const stats = useMemo(() => {
    if (filteredData.length === 0) {
      return { avgValue: null, avgPoints: null, r: null };
    }
    const getX = VALUE_MODES[valueMode].get;
    const avgValue =
      filteredData.reduce((acc, d) => acc + getX(d), 0) / filteredData.length;
    const avgPoints =
      filteredData.reduce((acc, d) => acc + d.points, 0) / filteredData.length;
    const reg = computeRegressionStats(filteredData, getX);
    // `regression` is the Chart 1 trend line; Chart 2 uses it to compute points above/below expected
    return { avgValue, avgPoints, r: reg ? reg.r : null, regression: reg };
  }, [filteredData, valueMode]);

  const handleToggleClub = useCallback((clubId) => {
    setSelectedClubIds((prev) =>
      prev.includes(clubId)
        ? prev.filter((id) => id !== clubId)
        : [...prev, clubId]
    );
  }, []);

  const handleTimelineRangeChange = useCallback(
    (nextStart, nextEnd) => {
      if (!connectedMode) {
        setRangeStart(nextStart);
        setRangeEnd(nextStart);
        return;
      }
      setRangeStart(nextStart);
      setRangeEnd(nextEnd);
    },
    [connectedMode]
  );

  const handleToggleConnected = () => {
    setConnectedMode((prev) => {
      const next = !prev;
      if (!next && rangeStart !== rangeEnd) {
        // Return to single-season view (latest season in previous range)
        setRangeStart(rangeEnd);
      }
      return next;
    });
  };

  const clubLookup = useMemo(() => {
    const map = new Map();
    for (const c of clubs) map.set(c.clubId, c);
    return map;
  }, [clubs]);

  const sortedMatchingClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    const list = q
      ? clubs.filter((c) => c.club.toLowerCase().includes(q))
      : clubs;
    return [...list].sort(
      (a, b) => b.count - a.count || a.club.localeCompare(b.club)
    );
  }, [clubs, clubSearch]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-title-block">
          <span className="course-tag">Data Visualization · Group 23</span>
          <h1>Squad Market Value vs. League Points</h1>
          <p>
            Exploring how squad market value (M€) relates to domestic league performance
            across {seasons.length} seasons ({seasons[0]?.season} –{' '}
            {seasons[seasons.length - 1]?.season}).
          </p>
        </div>

        <div className="header-metrics">
          <div className="metric-pill">
            <span className="metric-label">Visible Points</span>
            <span className="metric-val">{filteredData.length}</span>
          </div>
          <div className="metric-pill">
            <span className="metric-label">Pearson r</span>
            <span className="metric-val">
              {stats.r != null ? stats.r.toFixed(2) : '—'}
            </span>
          </div>
          <div className="metric-pill">
            <span className="metric-label">Brushed</span>
            <span className="metric-val">{visibleBrushedIds.length}</span>
          </div>
        </div>
      </header>

      <main className="dashboard-grid">
        {/* LEFT PANEL: Chart 1 (Scatterplot + Connected Mode + Season Timeline) */}
        <section className="chart-panel" aria-label="Chart 1: Scatterplot">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">Chart 1 · Left Panel</span>
              <h2>Squad Value vs. League Points</h2>
            </div>

            {visibleBrushedIds.length > 0 && (
              <button
                type="button"
                className="clear-brush-btn"
                onClick={() => setBrushedIds([])}
              >
                Clear selection ({visibleBrushedIds.length})
              </button>
            )}
          </div>

          {/* Plot Options & Club Highlight */}
          <div className="controls-bar">
            <div className="control-group">
              <span className="control-label">X axis</span>
              <div className="option-pills" role="group" aria-label="Squad value measure">
                {Object.values(VALUE_MODES).map((mode) => (
                  <button
                    key={mode.key}
                    type="button"
                    className={`toggle-pill ${valueMode === mode.key ? 'active' : ''}`}
                    onClick={() => setValueMode(mode.key)}
                    aria-pressed={valueMode === mode.key}
                    title={mode.axisLabel}
                  >
                    <span className="pill-dot" />
                    {mode.buttonLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-group">
              <span className="control-label">Plot Options</span>
              <div className="option-pills">
                <button
                  type="button"
                  className={`toggle-pill ${connectedMode ? 'active' : ''}`}
                  onClick={handleToggleConnected}
                  aria-pressed={connectedMode}
                  title="Join a club's seasons in chronological order"
                >
                  <span className="pill-dot" />
                  Connected mode
                </button>

                {/* Hidden for share of league: with 20 clubs the mean share is always 5% */}
                {valueMode !== 'share' && (
                  <button
                    type="button"
                    className={`toggle-pill mean-x ${showMeanX ? 'active' : ''}`}
                    onClick={() => setShowMeanX((prev) => !prev)}
                    aria-pressed={showMeanX}
                    title="Show vertical reference line at mean squad value"
                  >
                    <span className="pill-dot" />
                    Mean X (Value)
                  </button>
                )}

                <button
                  type="button"
                  className={`toggle-pill mean-y ${showMeanY ? 'active' : ''}`}
                  onClick={() => setShowMeanY((prev) => !prev)}
                  aria-pressed={showMeanY}
                  title="Show horizontal reference line at mean league points"
                >
                  <span className="pill-dot" />
                  Mean Y (Points)
                </button>

                <label className="checkbox-pill">
                  <input
                    type="checkbox"
                    checked={showTrendline}
                    onChange={(e) => setShowTrendline(e.target.checked)}
                  />
                  <span>Trend line</span>
                </label>
              </div>
            </div>

            <div className="control-group club-search-group" ref={clubDropdownRef}>
              <span className="control-label">Highlight Club</span>
              <div className="club-search-wrap">
                <div className="club-input-box">
                  <input
                    type="search"
                    className="club-search-input"
                    placeholder={
                      selectedClubIds.length > 0
                        ? `${selectedClubIds.length} club(s) highlighted — filter...`
                        : 'Select or search clubs...'
                    }
                    value={clubSearch}
                    onFocus={() => setClubDropdownOpen(true)}
                    onClick={() => setClubDropdownOpen(true)}
                    onChange={(e) => {
                      setClubSearch(e.target.value);
                      setClubDropdownOpen(true);
                    }}
                    aria-label="Highlight club selector"
                    aria-expanded={clubDropdownOpen}
                  />
                  <button
                    type="button"
                    className="club-dropdown-toggle"
                    onClick={() => setClubDropdownOpen((prev) => !prev)}
                    aria-label={clubDropdownOpen ? 'Close club list' : 'Open club list'}
                  >
                    {clubDropdownOpen ? '▴' : '▾'}
                  </button>
                </div>

                {clubDropdownOpen && (
                  <div className="club-dropdown" role="listbox" aria-multiselectable="true">
                    <div className="club-dropdown-header">
                      <span>
                        {sortedMatchingClubs.length} clubs · {selectedClubIds.length} active
                      </span>
                      <div className="club-dropdown-header-actions">
                        {selectedClubIds.length > 0 && (
                          <button
                            type="button"
                            className="dropdown-action-btn"
                            onClick={() => {
                              setSelectedClubIds([]);
                              setOnlySelectedClubs(false);
                            }}
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          className="dropdown-action-btn"
                          onClick={() => setClubDropdownOpen(false)}
                        >
                          Done
                        </button>
                      </div>
                    </div>

                    <ul className="club-dropdown-list">
                      {sortedMatchingClubs.length === 0 ? (
                        <li className="club-dropdown-empty">No clubs match &ldquo;{clubSearch}&rdquo;</li>
                      ) : (
                        sortedMatchingClubs.map((c) => {
                          const pinned = selectedClubIds.includes(c.clubId);
                          return (
                            <li key={c.clubId}>
                              <label
                                className={`club-dropdown-row ${pinned ? 'is-checked' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={pinned}
                                  onChange={() => handleToggleClub(c.clubId)}
                                />
                                <ClubCrest
                                  clubId={c.clubId}
                                  clubName={c.club}
                                  size={20}
                                />
                                <span className="club-row-name">{c.club}</span>
                                <span className="dropdown-meta">{c.count}s</span>
                              </label>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>

          {connectedMode && rangeStart === rangeEnd && (
            <div className="inline-notice">
              Connected mode enabled — drag the handles or select a wider range on
              the Season Timeline below from the active season to connect trajectories.
            </div>
          )}

          {/* Pinned Club Chips */}
          {selectedClubIds.length > 0 && (
            <div className="pinned-clubs-bar">
              <span className="pinned-label">Pinned:</span>
              {selectedClubIds.map((clubId) => {
                const info = clubLookup.get(clubId);
                return (
                  <button
                    key={clubId}
                    type="button"
                    className="club-chip"
                    onClick={() => handleToggleClub(clubId)}
                    title="Click to unpin"
                  >
                    <span
                      className="chip-dot"
                      style={{
                        backgroundColor: getClubStyle(clubId).fill,
                        border: `1.5px solid ${getClubStyle(clubId).badgeBorder}`,
                      }}
                    />
                    <span>{info ? info.club : clubId}</span>
                    <span className="chip-close">×</span>
                  </button>
                );
              })}

              <label className="isolate-toggle">
                <input
                  type="checkbox"
                  checked={onlySelectedClubs}
                  onChange={(e) => setOnlySelectedClubs(e.target.checked)}
                />
                <span>Isolate pinned</span>
              </label>

              <button
                type="button"
                className="clear-pins-link"
                onClick={() => {
                  setSelectedClubIds([]);
                  setOnlySelectedClubs(false);
                }}
              >
                Clear all
              </button>
            </div>
          )}

          {/* Main D3 Scatterplot */}
          <ScatterPlot
            data={filteredData}
            allData={rows}
            valueMode={valueMode}
            connectedMode={connectedMode}
            selectedClubIds={selectedClubIds}
            onToggleClub={handleToggleClub}
            hoveredClubId={hoveredClubId}
            onHoverClub={setHoveredClubId}
            brushedIds={visibleBrushedIds}
            onBrushChange={setBrushedIds}
            interactionMode={interactionMode}
            onInteractionModeChange={setInteractionMode}
            showTrendline={showTrendline}
            showMeanX={showMeanX && valueMode !== 'share'}
            showMeanY={showMeanY}
            meanSquadValue={stats.avgValue}
            seasonAvgPoints={stats.avgPoints}
          />

          {/* Interactive Season Range Timeline */}
          <SeasonTimeline
            seasons={seasons}
            allData={rows}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            allowRange={connectedMode}
            onRangeChange={handleTimelineRangeChange}
          />
        </section>

        {/* RIGHT PANEL: Linked Inspector + Chart 2 Placeholder */}
        <LinkedPanel
          filteredData={filteredData}
          allData={rows}
          getX={VALUE_MODES[valueMode].get}
          regression={stats.regression}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          onHoverClub={setHoveredClubId}
          onBrushChange={setBrushedIds}
          selectedClubIds={selectedClubIds}
          brushedIds={visibleBrushedIds}
          hoveredClubId={hoveredClubId}
          onToggleClub={handleToggleClub}
          onClearBrush={() => setBrushedIds([])}
          onClearClubs={() => {
            setSelectedClubIds([]);
            setOnlySelectedClubs(false);
          }}
        />
      </main>
    </div>
  );
}
