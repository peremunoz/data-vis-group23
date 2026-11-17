import React, { useMemo } from 'react';
import { getClubStyle } from '../utils/dataLoader';

export default function LinkedPanel({
  filteredData,
  selectedClubIds,
  brushedIds,
  hoveredClubId,
  onToggleClub,
  onClearBrush,
  onClearClubs,
}) {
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
            <h2>Explanatory Factors (Radar Chart)</h2>
          </div>
          <span className="status-badge">Linked Ready</span>
        </div>

        <p className="panel-description">
          This panel is connected to Chart 1&apos;s selection state. Brushing points or
          pinning clubs on the left will drive the layered radar chart comparison here.
        </p>

        <div className="radar-placeholder">
          <svg viewBox="0 0 220 170" className="radar-preview-svg" aria-hidden="true">
            <g transform="translate(110, 88)">
              {[62, 42, 22].map((r) => (
                <polygon
                  key={r}
                  points={[0, 1, 2, 3, 4]
                    .map((i) => {
                      const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
                      return `${Math.cos(angle) * r},${Math.sin(angle) * r}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#cbd5e1"
                  strokeDasharray="3 3"
                />
              ))}
              {[0, 1, 2, 3, 4].map((i) => {
                const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
                return (
                  <line
                    key={i}
                    x1={0}
                    y1={0}
                    x2={Math.cos(angle) * 62}
                    y2={Math.sin(angle) * 62}
                    stroke="#cbd5e1"
                  />
                );
              })}
              <polygon
                points="0,-48 42,-12 28,36 -30,32 -44,-14"
                fill="rgba(37, 99, 235, 0.16)"
                stroke="#2563eb"
                strokeWidth="2"
              />
              <polygon
                points="0,-32 28,-8 36,24 -22,38 -28,-10"
                fill="rgba(100, 116, 139, 0.12)"
                stroke="#64748b"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            </g>
          </svg>
          <div className="radar-placeholder-text">
            <strong>Chart 2 slot reserved</strong>
            <span>
              {activeRows.length > 0
                ? `${summary.uniqueClubs} club(s) · ${summary.count} club-season(s) currently linked from Chart 1`
                : 'Select or brush clubs in Chart 1 to preview linked data'}
            </span>
          </div>
        </div>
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
