import React from 'react';
import { BlockShape, ContextActionType } from '../../types/game';

export const LeafEmblem: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M19.5 4.5C13 4.5 6.5 8 5.2 15.5C4.9 17.2 6.2 18.8 8 18.8C14.8 18.8 19.5 13.8 19.5 4.5Z"
      fill="#48c78e"
      stroke="#2f8f66"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M5 19L12.5 11.5" stroke="#2f8f66" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="15.4" cy="9.2" r="1.4" fill="#fffdf4" />
  </svg>
);

export const BlockShapeSVG: React.FC<{ shape: BlockShape; size?: number }> = ({
  shape,
  size = 28,
}) => {
  if (shape === 'straight') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4" y="10" width="24" height="13" rx="3.5" fill="#e6f5ff" stroke="#3a86c8" strokeWidth="2.2" />
        <path d="M8 14H24" stroke="#9fd3f7" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (shape === 'curved') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M5 20C9 11 23 11 27 20L23.5 23.5C20.5 17.5 11.5 17.5 8.5 23.5L5 20Z"
          fill="#e6f5ff"
          stroke="#3a86c8"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (shape === 'slope') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M5 23V11L15 11L27 17.5V23H5Z"
          fill="#e6f5ff"
          stroke="#3a86c8"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (shape === 'arch') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M4 23V10H28V23H21.5V19C21.5 15.8 19 13.8 16 13.8C13 13.8 10.5 15.8 10.5 19V23H4Z"
          fill="#e6f5ff"
          stroke="#3a86c8"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (shape === 'window') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4" y="9" width="24" height="15" rx="3" fill="#e6f5ff" stroke="#3a86c8" strokeWidth="2.2" />
        <circle cx="16" cy="16.5" r="4.2" fill="#fffdf4" stroke="#3a86c8" strokeWidth="2" />
      </svg>
    );
  }
  // 'dome': convex igloo dome cap
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M5 22C5 13.5 10 9 16 9C22 9 27 13.5 27 22H5Z"
        fill="#e6f5ff"
        stroke="#3a86c8"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M9 17.5C11 14 21 14 23 17.5" stroke="#9fd3f7" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};

export const ActionSVG: React.FC<{ type: ContextActionType; size?: number }> = ({
  type,
  size = 28,
}) => {
  switch (type) {
    case 'merge_snowman':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="21" r="7.5" fill="#fffdf4" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="16" cy="10.5" r="5" fill="#fffdf4" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="14.3" cy="10" r="1" fill="currentColor" />
          <circle cx="17.7" cy="10" r="1" fill="currentColor" />
          <path d="M16 11.5L19.5 12.2" stroke="#ff914d" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'carve_block':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect x="5" y="7" width="10" height="8" rx="2.5" fill="#fffdf4" />
          <rect x="17" y="7" width="10" height="8" rx="2.5" fill="#fffdf4" opacity="0.88" />
          <rect x="5" y="17" width="10" height="8" rx="2.5" fill="#fffdf4" opacity="0.88" />
          <rect x="17" y="17" width="10" height="8" rx="2.5" fill="#fffdf4" />
        </svg>
      );
    case 'place_free_block':
    case 'pickup_block':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M5 13L16 7L27 13V21L16 27L5 21V13Z"
            fill="#fffdf4"
            fillOpacity="0.92"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M5 13L16 19L27 13M16 19V27" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'decorate_snowman':
    case 'pickup_prop':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 5L19 12L26.5 13L21 18L22.5 25.5L16 21.8L9.5 25.5L11 18L5.5 13L13 12L16 5Z"
            fill="#fffdf4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'throw_snowball':
    case 'pickup_snowball':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="19" cy="14" r="7" fill="#fffdf4" />
          <path d="M5 23L11 18M7 17L10 15" stroke="#fffdf4" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'drop_item':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M16 7V21M16 21L10.5 15.5M16 21L21.5 15.5M7 25H25" stroke="#fffdf4" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      // make_snowball: Crisp Snowflake + Snow Mound
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 5V27M6.5 10.5L25.5 21.5M25.5 10.5L6.5 21.5"
            stroke="#fffdf4"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="16" cy="16" r="3.6" fill="#fffdf4" />
        </svg>
      );
  }
};
