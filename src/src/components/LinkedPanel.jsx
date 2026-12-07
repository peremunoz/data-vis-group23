import React from 'react';
import FactorRadar from './FactorRadar';
import ResidualTimeline from './ResidualTimeline';

const seasonLabel = (start) => `${start}/${String(start + 1).slice(2)}`;

/**
 * Right panel (group decisions 2026-12-01 and 2026-12-07): both views always visible, one
 * above the other, for the same selection (click, search or lasso) and the same club colours:
 * - radar: profile of the selected clubs in the season(s) shown in the scatterplot
 *   (with Connected mode, one polygon per club-season);
 * - points vs expected season by season, for the same clubs.
 */
export default function LinkedPanel({
  filteredData,
  allData,
  getX,
  selectedClubIds,
  colorOf,
  hoveredClubId,
  brushedIds,
  rangeStart,
  rangeEnd,
  onHoverClub,
  onToggleClub,
}) {
  const seasonsShown =
    rangeStart === rangeEnd
      ? seasonLabel(rangeEnd)
      : `${seasonLabel(rangeStart)} – ${seasonLabel(rangeEnd)}`;

  return (
    <aside className="linked-panel">
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h2>Profile of the selected clubs · {seasonsShown}</h2>
          </div>
        </div>

        <p className="panel-description">
          Click clubs or draw around them with the lasso. With several seasons, one polygon per
          club-season.
        </p>

        <FactorRadar
          data={filteredData}
          allData={allData}
          getX={getX}
          selectedClubIds={selectedClubIds}
          colorOf={colorOf}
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
          colorOf={colorOf}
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
