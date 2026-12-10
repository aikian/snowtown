import React from 'react';
import { useGame } from '../../store/useGameStore';
import { COTTAGES, FROZEN_POND, ISLAND_RADIUS, SMALL_POND } from '../../utils/worldData';

interface MiniMapProps {
  visible: boolean;
}

export const MiniMap: React.FC<MiniMapProps> = ({ visible }) => {
  const { players, myId, snowmen, iglooGuides, placedBlocks } = useGame();
  if (!visible) return null;

  const toMap = (v: number) => 50 + (v / ISLAND_RADIUS) * 44;

  return (
    <div className="ac-minimap-wrap" aria-label="마을 미니맵">
      <div className="ac-minimap">
        <svg viewBox="0 0 100 100" className="minimap-svg">
          <circle cx="50" cy="50" r="46" fill="#edf7ff" stroke="#ffffff" strokeWidth="3" />
          <circle cx="50" cy="50" r="5" fill="#e6d6bc" />
          <circle cx="50" cy="50" r="1.8" fill="#ff9447" />
          <circle cx={toMap(FROZEN_POND.x)} cy={toMap(FROZEN_POND.z)} r="6.8" fill="#9cdbfa" />
          <circle cx={toMap(SMALL_POND.x)} cy={toMap(SMALL_POND.z)} r="4.2" fill="#9cdbfa" />

          {COTTAGES.map((c) => (
            <rect
              key={c.id}
              x={toMap(c.x) - 2.6}
              y={toMap(c.z) - 2.6}
              width="5.2"
              height="5.2"
              rx="1.2"
              fill={c.roofColor}
              stroke="#fffdf4"
              strokeWidth="0.9"
            />
          ))}

          {iglooGuides.map((g) => (
            <circle
              key={g.id}
              cx={toMap(g.x)}
              cy={toMap(g.z)}
              r="3.2"
              fill="none"
              stroke="#3ec495"
              strokeWidth="1.4"
              strokeDasharray="2 1.2"
            />
          ))}

          {placedBlocks.slice(0, 80).map((b) => (
            <circle key={b.id} cx={toMap(b.x)} cy={toMap(b.z)} r="0.9" fill="#5aa8e0" />
          ))}

          {snowmen.map((sm) => (
            <circle
              key={sm.id}
              cx={toMap(sm.x)}
              cy={toMap(sm.z)}
              r="2.1"
              fill="#ffffff"
              stroke="#eb7055"
              strokeWidth="1"
            />
          ))}

          {Object.values(players).map((p) => (
            <circle
              key={p.id}
              cx={toMap(p.x)}
              cy={toMap(p.z)}
              r={p.id === myId ? 3.2 : 2.5}
              fill={p.id === myId ? '#3ec495' : p.appearance.hatColor}
              stroke="#ffffff"
              strokeWidth="1.2"
            />
          ))}
        </svg>
      </div>
      <div className="ac-minimap-counts">
        눈사람 {snowmen.length} · 블록 {placedBlocks.length}
      </div>
    </div>
  );
};
