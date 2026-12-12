import React from 'react';
import { useGame } from '../../store/useGameStore';

export const ToastBanner: React.FC<{ offsetBelowBar?: boolean }> = ({ offsetBelowBar = false }) => {
  const { toasts } = useGame();
  if (toasts.length === 0) return null;

  const latest = toasts[toasts.length - 1];
  const accent = latest.accent || '#38bdf8';

  return (
    <div className={`ac-dialogue-wrap ${offsetBelowBar ? 'offset-below-bar' : ''}`} aria-live="polite">
      <div
        key={latest.id}
        className="ac-dialogue-box"
        style={{ '--st-toast-accent': accent } as React.CSSProperties}
      >
        <span className="st-toast-bar" aria-hidden="true" />
        <div className="st-toast-body">
          <div className="st-toast-head">
            <span className="ac-speaker-tab">{latest.speaker}</span>
            <span className="ac-dialogue-title">{latest.title}</span>
          </div>
          {latest.subtitle && <div className="ac-dialogue-sub">{latest.subtitle}</div>}
        </div>
      </div>
    </div>
  );
};
