import React, { useState } from 'react';
import { getClubStyle } from '../utils/dataLoader';

/**
 * Renders a club's official crest by Transfermarkt club_id with an automatic
 * SVG shield fallback in the club's identifying colors if the image cannot load.
 */
export default function ClubCrest({ clubId, clubName, size = 20 }) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeId = /^\d+$/.test(String(clubId ?? '')) ? String(clubId) : null;
  const style = getClubStyle(clubId);

  if (safeId && !imgFailed) {
    return (
      <img
        src={`https://tmssl.akamaized.net/images/wappen/head/${safeId}.png`}
        alt=""
        width={size}
        height={size}
        className="club-crest-img"
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
      />
    );
  }

  // Fallback shield in the club's colors
  const initials = String(clubName ?? '?')
    .replace(/^(FC|CF|CD|SD|UD|CA|RC|RCD|Real)\s+/i, '')
    .slice(0, 2)
    .toUpperCase();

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
        fill={style.fill === '#FFFFFF' || style.fill.startsWith('#F') ? '#0f172a' : '#ffffff'}
      >
        {initials}
      </text>
    </svg>
  );
}
