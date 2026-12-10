import React from 'react';
import { useGame } from '../../store/useGameStore';

export const ToastBanner: React.FC<{ offsetBelowBar?: boolean }> = ({ offsetBelowBar = false }) => {
  const { toasts } = useGame();
  if (toasts.length === 0) return null;

  const latest = toasts[toasts.length - 1];

  return (
    <div className={`ac-dialogue-wrap ${offsetBelowBar ? 'offset-below-bar' : ''}`} aria-live="polite">
      <div key={latest.id} className="ac-dialogue-box">
        <div
          className="ac-speaker-tab"
          style={{ background: latest.accent || '#3ec495' }}
        >
          {latest.speaker}
        </div>
        <div className="ac-dialogue-title">{latest.title}</div>
        {latest.subtitle && <div className="ac-dialogue-sub">{latest.subtitle}</div>}
        <span className="ac-dialogue-caret" aria-hidden="true" />
      </div>
    </div>
  );
};
