import React from 'react';
import FactorRadar from './FactorRadar';

/**
 * Right panel: Chart 2 only (group decision 2026-12-01).
 * Radar of the clubs selected in Chart 1 (pinned / hovered clubs, or a rectangle / lasso region).
 */
export default function LinkedPanel({
  filteredData,
  allData,
  getX,
  selectedClubIds,
  hoveredClubId,
  brushedIds,
  onHoverClub,
  onToggleClub,
}) {
  return (
    <aside className="linked-panel">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <span className="panel-eyebrow">Chart 2 · Right Panel</span>
            <h2>Profile of the selected clubs</h2>
          </div>
        </div>

        <p className="panel-description">
          How do clubs above the trend line differ from clubs below it? Pin or hover clubs in
          Chart 1, or select a region with the rectangle or lasso tool (a vertical strip compares
          clubs of similar squad value).
        </p>

        <FactorRadar
          data={filteredData}
          allData={allData}
          getX={getX}
          selectedClubIds={selectedClubIds}
          hoveredClubId={hoveredClubId}
          brushedIds={brushedIds}
          onHoverClub={onHoverClub}
          onToggleClub={onToggleClub}
        />
      </div>
    </aside>
  );
}
