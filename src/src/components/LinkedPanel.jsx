import React from 'react';
import FactorRadar from './FactorRadar';

/**
 * Right panel: Chart 2 only (group decision 2026-12-01).
 * Radar comparing the selected club with the 3 clubs of most similar squad value in the same
 * season. Linked with Chart 1 through the shared pinned / hovered club.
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
            <h2>Selected club vs clubs of similar squad value</h2>
          </div>
        </div>

        <p className="panel-description">
          How does a club above or below the trend line differ from clubs with a similar squad
          value in the same season? Linked with Chart 1: pin or hover a club there, or select
          a region with the rectangle or lasso tool.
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
