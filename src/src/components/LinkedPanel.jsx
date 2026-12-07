import React from 'react';
import FactorRadar from './FactorRadar';
import ResidualTimeline from './ResidualTimeline';

/**
 * Right panel (group decisions 2026-12-01 and 2026-12-07):
 * - radar of the clubs selected in the scatterplot (click, search or lasso) plus the hovered one;
 * - below it, the same clubs' points vs expected season by season.
 */
export default function LinkedPanel({
  filteredData,
  allData,
  getX,
  selectedClubIds,
  hoveredClubId,
  brushedIds,
  rangeStart,
  rangeEnd,
  onHoverClub,
  onToggleClub,
}) {
  return (
    <aside className="linked-panel">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h2>Profile of the selected clubs</h2>
          </div>
        </div>

        <p className="panel-description">
          Compare the selected clubs. Select them in the scatterplot by clicking or drawing
          around them with the lasso (a vertical strip compares clubs of similar squad value).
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

      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h2>Points vs expected over time</h2>
          </div>
        </div>

        <p className="panel-description">
          Does a club stay above or below the trend line season after season?
        </p>

        <ResidualTimeline
          allData={allData}
          getX={getX}
          selectedClubIds={selectedClubIds}
          hoveredClubId={hoveredClubId}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          onHoverClub={onHoverClub}
          onToggleClub={onToggleClub}
        />
      </div>
    </aside>
  );
}
