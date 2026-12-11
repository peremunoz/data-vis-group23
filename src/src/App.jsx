import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ScatterPlot from './components/ScatterPlot';
import SeasonTimeline from './components/SeasonTimeline';
import LinkedPanel from './components/LinkedPanel';
import ClubCrest from './components/ClubCrest';
import {
  computeRegressionStats,
  loadChart1Data,
} from './utils/dataLoader';
import { DEFAULT_VALUE_MODE, VALUE_MODES } from './utils/valueModes';
import { selectionColorMap } from './utils/selectionColors';

export default function App() {
  const { rows, seasons, clubs } = useMemo(() => loadChart1Data(), []);

  const maxSeasonStart = seasons[seasons.length - 1]?.seasonStart ?? 2025;

  // Default to the latest season only
  const [rangeStart, setRangeStart] = useState(maxSeasonStart);
  const [rangeEnd, setRangeEnd] = useState(maxSeasonStart);

  // x axis = share of league total squad value (group decision 2026-12-01: absolute M€ option removed)
  const valueMode = DEFAULT_VALUE_MODE;
  const [connectedMode, setConnectedMode] = useState(false);
  const [onlySelectedClubs, setOnlySelectedClubs] = useState(false);
  const [selectedClubIds, setSelectedClubIds] = useState([]);
  const [hoveredClubId, setHoveredClubId] = useState(null);
  const [brushedIds, setBrushedIds] = useState([]);

  const [interactionMode, setInteractionMode] = useState('pan'); // 'pan' | 'lasso'
  const [showTrendline, setShowTrendline] = useState(true);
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

  // One colour per club, shared by chips, trails, radar and points-vs-expected chart
  // (utils/selectionColors.js). While a lasso is drawn, the preview uses the colours the clubs
  // will get once it is released (the lasso replaces the selection).
  const colorOf = useMemo(() => {
    let ids = selectedClubIds;
    if (visibleBrushedIds.length > 0) {
      const brushed = new Set(visibleBrushedIds);
      ids = [...new Set(filteredData.filter((d) => brushed.has(d.id)).map((d) => d.clubId))];
    }
    const map = selectionColorMap(ids, hoveredClubId);
    return (clubId) => map.get(clubId) ?? selectionColorMap([clubId]).get(clubId);
  }, [selectedClubIds, hoveredClubId, visibleBrushedIds, filteredData]);

  // Reference data for the trend line and the mean lines: every club in the visible season(s),
  // whatever "Show only selected" hides. That option only hides crests; it must not change the
  // benchmark (a line fitted to 2-3 selected clubs is not the league-wide relation).
  const benchmarkData = useMemo(
    () => rows.filter((d) => d.seasonStart >= rangeStart && d.seasonStart <= rangeEnd),
    [rows, rangeStart, rangeEnd]
  );

  // Mean x, mean points and Pearson r use the active x measure and the league-wide benchmark data
  const stats = useMemo(() => {
    if (benchmarkData.length === 0) {
      return { avgValue: null, avgPoints: null, r: null };
    }
    const getX = VALUE_MODES[valueMode].get;
    const avgValue =
      benchmarkData.reduce((acc, d) => acc + getX(d), 0) / benchmarkData.length;
    const avgPoints =
      benchmarkData.reduce((acc, d) => acc + d.points, 0) / benchmarkData.length;
    const reg = computeRegressionStats(benchmarkData, getX);
    return { avgValue, avgPoints, r: reg ? reg.r : null };
  }, [benchmarkData, valueMode]);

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
          <h1>Squad Market Value vs. League Points</h1>
          <p>
            Exploring how squad market value relates to domestic league performance across{' '}
            {seasons.length} seasons ({seasons[0]?.season} – {seasons[seasons.length - 1]?.season}).
            Value is shown as each club&apos;s share of the league&apos;s total squad value that
            season (5% = average of the 20 clubs), so that seasons with different market levels can be
            compared.
          </p>
        </div>
      </header>

      <main className="dashboard-grid">
        {/* LEFT PANEL: Chart 1 (Scatterplot + Connected Mode + Season Timeline) */}
        <section className="chart-panel" aria-label="Scatterplot of squad value and league points">
          <div className="panel-header">
            <div>
              <h2>Squad Value vs. League Points</h2>
            </div>

          </div>

          {/* Plot Options & Club Highlight */}
          <div className="controls-bar">
            <div className="control-group">
              <span className="control-label">Plot Options</span>
              <div className="option-pills">
                <label className="switch-toggle" title="Join a club's seasons in chronological order">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={connectedMode}
                    onChange={handleToggleConnected}
                  />
                  <span className="switch-track" aria-hidden="true" />
                  <span>Connected mode</span>
                </label>

                <label className="checkbox-pill" title="Horizontal line at the mean league points">
                  <input
                    type="checkbox"
                    checked={showMeanY}
                    onChange={(e) => setShowMeanY(e.target.checked)}
                  />
                  <span>Mean points</span>
                </label>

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
              <span className="control-label">Select clubs</span>
              <div className="club-search-wrap">
                <div className="club-input-box">
                  <input
                    type="search"
                    className="club-search-input"
                    placeholder={
                      selectedClubIds.length > 0
                        ? `${selectedClubIds.length} club(s) selected — filter...`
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

          {/* Selected clubs (always rendered to prevent vertical layout shift) */}
          <div className="pinned-clubs-bar">
            <span className="pinned-label">Selected:</span>
            {selectedClubIds.length === 0 ? (
              <span className="pinned-empty-hint">
                None — click, search, or draw with lasso to select clubs
              </span>
            ) : (
              <>
                {selectedClubIds.map((clubId) => {
                  const info = clubLookup.get(clubId);
                  return (
                    <button
                      key={clubId}
                      type="button"
                      className="club-chip"
                      onClick={() => handleToggleClub(clubId)}
                      title="Remove from selection"
                    >
                      <span
                        className="chip-dot"
                        style={{ backgroundColor: colorOf(clubId) }}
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
                  <span>Show only selected</span>
                </label>
              </>
            )}
          </div>

          {/* Main D3 Scatterplot */}
          <ScatterPlot
            data={filteredData}
            allData={rows}
            benchmarkData={benchmarkData}
            valueMode={valueMode}
            connectedMode={connectedMode}
            selectedClubIds={selectedClubIds}
            colorOf={colorOf}
            onToggleClub={handleToggleClub}
            hoveredClubId={hoveredClubId}
            onHoverClub={setHoveredClubId}
            brushedIds={visibleBrushedIds}
            onBrushChange={setBrushedIds}
            onSelectClubs={(clubIds) => setSelectedClubIds(clubIds)}
            onClearSelection={() => {
              setSelectedClubIds([]);
              setOnlySelectedClubs(false);
            }}
            interactionMode={interactionMode}
            onInteractionModeChange={setInteractionMode}
            showTrendline={showTrendline}
            showMeanX={false}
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
          selectedClubIds={selectedClubIds}
          colorOf={colorOf}
          hoveredClubId={hoveredClubId}
          brushedIds={visibleBrushedIds}
          connectedMode={connectedMode}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          onHoverClub={setHoveredClubId}
          onToggleClub={handleToggleClub}
        />
      </main>
    </div>
  );
}
