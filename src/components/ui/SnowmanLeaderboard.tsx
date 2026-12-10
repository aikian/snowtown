import React, { useMemo } from 'react';
import { Trophy } from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { SnowmanState } from '../../types/game';

export function getSnowmanHeightMeters(sm: SnowmanState): number {
  const scale = Math.max(0.35, sm.meltScale ?? 1);
  const bottomR = (sm.tiers[0]?.radius ?? 0.8) * scale;
  const topR = (sm.tiers[1]?.radius ?? 0.6) * scale;
  return bottomR * 1.72 + topR * 1.72;
}

interface SnowmanLeaderboardProps {
  compact?: boolean;
}

export const SnowmanLeaderboard: React.FC<SnowmanLeaderboardProps> = ({ compact = false }) => {
  const { snowmen } = useGame();

  const ranked = useMemo(() => {
    return [...snowmen]
      .map((sm) => ({
        id: sm.id,
        creatorName: sm.creatorName,
        heightM: getSnowmanHeightMeters(sm),
        rating: sm.rating,
      }))
      .sort((a, b) => b.heightM - a.heightM)
      .slice(0, 5);
  }, [snowmen]);

  if (compact) {
    const leader = ranked[0];
    return (
      <div className="ac-rank-pill" aria-label="눈사람 1위">
        <Trophy size={13} className="ac-rank-trophy" />
        <span>{leader ? `1위 ${leader.heightM.toFixed(2)}m` : '눈사람 랭킹'}</span>
      </div>
    );
  }

  return (
    <aside className="ac-rank-card" aria-label="눈사람 크기 TOP 5">
      <div className="ac-rank-head">
        <Trophy size={12} className="ac-rank-trophy" />
        <span>눈사람 TOP 5</span>
      </div>
      <ol className="ac-rank-list">
        {[0, 1, 2, 3, 4].map((idx) => {
          const item = ranked[idx];
          const medalClass =
            idx === 0 ? 'rank-1' : idx === 1 ? 'rank-2' : idx === 2 ? 'rank-3' : 'rank-n';
          return (
            <li key={item ? item.id : `empty-${idx}`} className={`ac-rank-row ${item ? '' : 'empty'}`}>
              <span className={`ac-rank-num ${medalClass}`}>{idx + 1}</span>
              <span className="ac-rank-name">{item ? item.creatorName : '빈 자리'}</span>
              <span className="ac-rank-size">{item ? `${item.heightM.toFixed(2)}m` : '—'}</span>
            </li>
          );
        })}
      </ol>
    </aside>
  );
};
