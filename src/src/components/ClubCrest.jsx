import React, { useState } from 'react';
import { getClubStyle } from '../utils/dataLoader';

const failedCrestIds = new Set();

function getCrestMeta(clubId, clubName) {
  const safeId = /^\d+$/.test(String(clubId ?? '')) ? String(clubId) : null;
  const style = getClubStyle(clubId);
  const url = safeId
    ? `https://tmssl.akamaized.net/images/wappen/head/${safeId}.png`
    : null;
  const initials = String(clubName ?? '?')
    .replace(/^(FC|CF|CD|SD|UD|CA|RC|RCD|Real)\s+/i, '')
    .slice(0, 2)
    .toUpperCase();
  const textFill =
    style.fill === '#FFFFFF' || style.fill.startsWith('#F') ? '#0f172a' : '#ffffff';

  return { safeId, url, style, initials, textFill };
}

/**
 * Renders a club's official crest by Transfermarkt club_id with an automatic
 * SVG shield fallback in the club's identifying colors if the image cannot load.
 */
export default function ClubCrest({ clubId, clubName, size = 20 }) {
  const { safeId, url, style, initials, textFill } = getCrestMeta(clubId, clubName);
  const [imgFailed, setImgFailed] = useState(() =>
    safeId ? failedCrestIds.has(safeId) : true
  );

  if (url && !imgFailed) {
    return (
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        className="club-crest-img"
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          if (safeId) failedCrestIds.add(safeId);
          setImgFailed(true);
        }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="club-crest-fallback"
      aria-hidden="true"
    >
      <path
        d="M4 3h16v9c0 5.5-8 9.5-8 9.5S4 17.5 4 12V3z"
        fill={style.fill}
        stroke={style.badgeBorder}
        strokeWidth="1.8"
      />
      <text
        x="12"
        y="13.5"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="700"
        fill={textFill}
      >
        {initials}
      </text>
    </svg>
  );
}

/**
 * SVG-native crest mark centered at (cx, cy) for direct rendering inside D3 SVG charts.
 */
export function SvgClubCrest({
  clubId,
  clubName,
  cx,
  cy,
  size = 20,
  opacity = 1,
  ringColor = null,
  ringWidth = 2,
  ringFill = 'rgba(255, 255, 255, 0.82)',
}) {
  const { safeId, url, style, initials, textFill } = getCrestMeta(clubId, clubName);
  const [imgFailed, setImgFailed] = useState(() =>
    safeId ? failedCrestIds.has(safeId) : true
  );

  const half = size / 2;
  const scale = size / 24;

  return (
    <g transform={`translate(${cx},${cy})`} opacity={opacity}>
      {ringColor && (
        <circle
          cx={0}
          cy={0}
          r={half + 2.8}
          fill={ringFill}
          stroke={ringColor}
          strokeWidth={ringWidth}
        />
      )}
      {url && !imgFailed ? (
        <image
          href={url}
          x={-half}
          y={-half}
          width={size}
          height={size}
          preserveAspectRatio="xMidYMid meet"
          referrerPolicy="no-referrer"
          onError={() => {
            if (safeId) failedCrestIds.add(safeId);
            setImgFailed(true);
          }}
        />
      ) : (
        <g transform={`translate(${-half},${-half}) scale(${scale})`}>
          <path
            d="M4 3h16v9c0 5.5-8 9.5-8 9.5S4 17.5 4 12V3z"
            fill={style.fill}
            stroke={style.badgeBorder}
            strokeWidth="1.8"
          />
          <text
            x="12"
            y="13.5"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="700"
            fill={textFill}
          >
            {initials}
          </text>
        </g>
      )}
    </g>
  );
}
