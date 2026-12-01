import React, { useMemo, useState } from 'react';
import { getClubStyle } from '../utils/dataLoader';
import FactorPanels from './FactorPanels';
import FactorGroups from './FactorGroups';
import ResidualHeatmap from './ResidualHeatmap';
import FactorRadar from './FactorRadar';
import FactorPCP from './FactorPCP';

// Chart 2 views, kept side by side so the group can compare them
const CHART2_VIEWS = [
  { key: 'groups', label: 'Groups', title: 'Factors for clubs above / as / below expected' },
  { key: 'heatmap', label: 'Club × season', title: 'Points vs expected per club and season' },
  { key: 'scatter', label: 'Scatter', title: 'Each factor vs points above or below expected' },
  { key: 'radar', label: 'Radar', title: 'Selected club vs clubs of similar squad value' },
  { key: 'pcp', label: 'Parallel coords', title: 'Points vs expected and factors (parallel coordinates)' },
];

export default function LinkedPanel({
  filteredData,
  allData,
  getX,
  regression,
  rangeStart,
  rangeEnd,
  onHoverClub,
  selectedClubIds,
  brushedIds,
  hoveredClubId,
  onToggleClub,
  onBrushChange,
  onClearBrush,
  onClearClubs,
}) {
  const [view, setView] = useState('radar'); // group decision 2026-12-01

  const activeRows = useMemo(() => {
    if (brushedIds.length > 0) {
      const brushSet = new Set(brushedIds);
      return filteredData.filter((d) => brushSet.has(d.id));
    }
    if (selectedClubIds.length > 0) {
      const clubSet = new Set(selectedClubIds);
      return filteredData.filter((d) => clubSet.has(d.clubId));
    }
    if (hoveredClubId) {
      return filteredData.filter((d) => d.clubId === hoveredClubId);
    }
    return [];
  }, [filteredData, brushedIds, selectedClubIds, hoveredClubId]);

  const summary = useMemo(() => {
    if (activeRows.length === 0) return null;
    const avgValue =
      activeRows.reduce((sum, r) => sum + r.squadValue, 0) / activeRows.length;
    const avgPoints =
      activeRows.reduce((sum, r) => sum + r.points, 0) / activeRows.length;
    const uniqueClubs = new Set(activeRows.map((r) => r.clubId)).size;
    return { avgValue, avgPoints, uniqueClubs, count: activeRows.length };
  }, [activeRows]);

  const selectionModeLabel =
    brushedIds.length > 0
      ? 'Brushed Region'
      : selectedClubIds.length > 0
        ? 'Pinned Clubs'
        : hoveredClubId
          ? 'Hovered Club Preview'
          : 'No Selection';

  return (
    <aside className="linked-panel">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="panel-eyebrow">Chart 2 · Right Panel</span>
            <h2>{CHART2_VIEWS.find((v) => v.key === view).title}</h2>
          </div>
        </div>

        <div className="option-pills chart2-view-toggle" role="group" aria-label="Chart 2 view">
          {CHART2_VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              className={`toggle-pill ${view === v.key ? 'active' : ''}`}
              onClick={() => setView(v.key)}
              aria-pressed={view === v.key}
            >
              <span className="pill-dot" />
              {v.label}
            </button>
          ))}
        </div>

        <p className="panel-description">
          {view === 'radar'
            ? 'How does a club above or below the trend line differ from clubs with a similar squad value in the same season?'
            : view === 'heatmap'
              ? 'Which clubs get more or fewer points than their squad value predicts, and in which seasons?'
              : 'Do clubs that get more or fewer points than their squad value predicts differ in these factors?'}{' '}
          Linked with Chart 1: hover or click to highlight a club there.
        </p>

        {view === 'groups' && (
          <FactorGroups
            data={filteredData}
            allData={allData}
            getX={getX}
            regression={regression}
            selectedClubIds={selectedClubIds}
            hoveredClubId={hoveredClubId}
            brushedIds={brushedIds}
            onHoverClub={onHoverClub}
            onToggleClub={onToggleClub}
            onBrushChange={onBrushChange}
          />
        )}
        {view === 'pcp' && (
          <FactorPCP
            data={filteredData}
            allData={allData}
            getX={getX}
            regression={regression}
            selectedClubIds={selectedClubIds}
            hoveredClubId={hoveredClubId}
            brushedIds={brushedIds}
            onHoverClub={onHoverClub}
            onToggleClub={onToggleClub}
            onBrushChange={onBrushChange}
          />
        )}
        {view === 'heatmap' && (
          <ResidualHeatmap
            allData={allData}
            getX={getX}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            selectedClubIds={selectedClubIds}
            hoveredClubId={hoveredClubId}
            onHoverClub={onHoverClub}
            onToggleClub={onToggleClub}
          />
        )}
        {view === 'radar' && (
          <FactorRadar
            data={filteredData}
            allData={allData}
            getX={getX}
            regression={regression}
            selectedClubIds={selectedClubIds}
            hoveredClubId={hoveredClubId}
            onHoverClub={onHoverClub}
            onToggleClub={onToggleClub}
          />
        )}
        {view === 'scatter' && (
          <FactorPanels
            data={filteredData}
            allData={allData}
            getX={getX}
            regression={regression}
            selectedClubIds={selectedClubIds}
            hoveredClubId={hoveredClubId}
            brushedIds={brushedIds}
            onHoverClub={onHoverClub}
            onToggleClub={onToggleClub}
          />
        )}
      </div>

      <div className="panel-card inspector-card">
        <div className="panel-header">
          <div>
            <span className="panel-eyebrow">Linked Selection Inspector</span>
            <h3>{selectionModeLabel}</h3>
          </div>
          <div className="inspector-actions">
            {brushedIds.length > 0 && (
              <button type="button" className="mini-btn" onClick={onClearBrush}>
                Clear brush
              </button>
            )}
            {selectedClubIds.length > 0 && (
              <button type="button" className="mini-btn" onClick={onClearClubs}>
                Clear pins
              </button>
            )}
          </div>
        </div>

        {summary ? (
          <>
            <div className="summary-strip">
              <div className="summary-kpi">
                <span className="kpi-label">Items</span>
                <span className="kpi-value">{summary.count}</span>
              </div>
              <div className="summary-kpi">
                <span className="kpi-label">Clubs</span>
                <span className="kpi-value">{summary.uniqueClubs}</span>
              </div>
              <div className="summary-kpi">
                <span className="kpi-label">Avg Value</span>
                <span className="kpi-value">€{summary.avgValue.toFixed(1)}M</span>
              </div>
              <div className="summary-kpi">
                <span className="kpi-label">Avg Points</span>
                <span className="kpi-value">{summary.avgPoints.toFixed(1)}</span>
              </div>
            </div>

            <div className="inspector-table-wrap">
              <table className="inspector-table">
                <thead>
                  <tr>
                    <th>Club</th>
                    <th>Season</th>
                    <th className="num">Value</th>
                    <th className="num">Pts</th>
                    <th className="num">Valued</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRows.slice(0, 40).map((row) => {
                    const isPinned = selectedClubIds.includes(row.clubId);
                    return (
                      <tr
                        key={row.id}
                        className={isPinned ? 'row-pinned' : ''}
                        onClick={() => onToggleClub(row.clubId)}
                        title="Click row to pin/unpin club"
                      >
                        <td>
                          <span
                            className="table-dot"
                            style={{
                              backgroundColor: getClubStyle(row.clubId).fill,
                              border: `1.5px solid ${getClubStyle(row.clubId).badgeBorder}`,
                            }}
                          />
                          {row.club}
                        </td>
                        <td>{row.season}</td>
                        <td className="num">€{row.squadValue.toFixed(1)}M</td>
                        <td className="num">{row.points}</td>
                        <td className="num">
                          {row.playersValued ?? '—'}/{row.squadPlayers ?? '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {activeRows.length > 40 && (
                <div className="table-overflow-note">
                  Showing first 40 of {activeRows.length} selected club-seasons.
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="empty-inspector">
            Hover over a dot, click a club to pin its trajectory, or switch to{' '}
            <strong>Rectangle</strong> or <strong>Lasso</strong> to inspect a region of
            club-seasons.
          </div>
        )}
      </div>
    </aside>
  );
}
