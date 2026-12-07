import React from 'react';
import FactorRadar from './FactorRadar';
import ResidualTimeline from './ResidualTimeline';

const seasonLabel = (start) => `${start}/${String(start + 1).slice(2)}`;

/**
 * Right panel (group decisions 2026-12-01 and 2026-12-07). It follows the task of the
 * scatterplot's mode:
 * - Connected mode off (one season): radar, to compare the profile of the selected clubs in
 *   that season.
 * - Connected mode on (several seasons): points vs expected season by season, to follow how the
 *   selected clubs evolve (time-oriented view, lecture09).
 * Both use the same selection (click, search or lasso) and the same club colours.
 */
export default function LinkedPanel({
  filteredData,
  allData,
  getX,
  connectedMode,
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
      {!connectedMode ? (
        <div className="panel-card">
          <div className="panel-header">
            <div>
              <h2>Profile of the selected clubs in {seasonLabel(rangeEnd)}</h2>
            </div>
          </div>

          <p className="panel-description">
            Compare clubs of the same season. Select them in the scatterplot by clicking or
            drawing around them with the lasso (a vertical strip compares clubs of similar squad
            value). Turn on Connected mode to see how they evolve over the seasons.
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
      ) : (
        <div className="panel-card">
          <div className="panel-header">
            <div>
              <h2>Points vs expected over time</h2>
            </div>
          </div>

          <p className="panel-description">
            Does a club stay above or below the trend line season after season? Turn off
            Connected mode to compare the profile of clubs in one season.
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
      )}
    </aside>
  );
}
