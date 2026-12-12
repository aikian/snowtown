import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, Sparkles, X } from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { formatKoreanPlayTime, formatKoreanVisits } from '../../utils/formatStats';
import { sound } from '../../utils/sound';

export const AdPopupModal: React.FC = () => {
  const { activeAdPopup, setActiveAdPopup, openAboutPage, snowmen, globalStats, joined } = useGame();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!activeAdPopup || activeAdPopup.kind !== 'stats') return;
    const t = window.setInterval(() => setTick((v) => v + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeAdPopup]);

  const top3 = useMemo(() => {
    if (!activeAdPopup || activeAdPopup.kind !== 'leaderboard') return [];
    return [...snowmen]
      .map((sm) => {
        const s = sm.meltScale ?? 1;
        const bottomR = (sm.tiers[0]?.radius ?? 0.8) * s;
        const topR = (sm.tiers[1]?.radius ?? 0.6) * s;
        return {
          id: sm.id,
          name: sm.creatorName,
          heightM: bottomR * 1.72 + topR * 1.72,
        };
      })
      .sort((a, b) => b.heightM - a.heightM)
      .slice(0, 3);
  }, [activeAdPopup, snowmen]);

  if (!activeAdPopup || activeAdPopup.kind === 'birthday') return null;

  const extraSec = joined
    ? Math.max(0, Math.min(3600, Math.floor((Date.now() - (globalStats.updatedAt || Date.now())) / 1000)))
    : 0;
  const liveVisits = Math.max(globalStats.totalVisits, joined ? 1 : 0);
  const livePlaySec = globalStats.totalPlaySeconds + extraSec + (tick >= 0 ? 0 : 0);

  const handleOpenAbout = () => {
    sound.playUiTick(780);
    openAboutPage();
  };

  const handleClose = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    sound.playUiTick(460);
    setActiveAdPopup(null);
  };

  return (
    <div
      className="snow-ad-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={activeAdPopup.headline}
      onClick={() => handleClose()}
    >
      <div
        className="snow-ad-card"
        onClick={(e) => {
          e.stopPropagation();
          handleOpenAbout();
        }}
      >
        <button
          type="button"
          className="snow-ad-close"
          onClick={handleClose}
          aria-label="팝업 닫기"
        >
          <X size={18} />
        </button>

        {/* Visual Banner Header */}
        <div className="snow-ad-hero">
          <img
            src={activeAdPopup.imageUrl || '/snowtown/og-snowtown.png'}
            alt={activeAdPopup.headline}
            className="snow-ad-img"
          />
          <div className="snow-ad-hero-scrim" />
          <span
            className="snow-ad-badge"
            style={activeAdPopup.accent ? { background: activeAdPopup.accent } : undefined}
          >
            {activeAdPopup.badge}
          </span>
          <span className="snow-ad-tap-pill">
            <ExternalLink size={11} /> 눌러서 소개 페이지로
          </span>
        </div>

        {/* Popup Body */}
        <div className="snow-ad-body">
          <h3 className="snow-ad-title">{activeAdPopup.headline}</h3>
          <p className="snow-ad-desc">{activeAdPopup.subline}</p>

          {activeAdPopup.kind === 'stats' && (
            <div className="snow-ad-stats-grid">
              <div className="snow-ad-stat-box">
                <span className="snow-ad-stat-label">누적 방문자</span>
                <strong className="snow-ad-stat-val">{formatKoreanVisits(liveVisits)}</strong>
              </div>
              <div className="snow-ad-stat-box">
                <span className="snow-ad-stat-label">누적 플레이 시간</span>
                <strong className="snow-ad-stat-val accent">{formatKoreanPlayTime(livePlaySec)}</strong>
              </div>
            </div>
          )}

          {activeAdPopup.kind === 'leaderboard' && (
            <div className="snow-ad-rank-list">
              {top3.length === 0 ? (
                <div className="snow-ad-rank-empty">아직 완성된 눈사람이 없어요 · 첫 1위에 도전!</div>
              ) : (
                top3.map((row, i) => (
                  <div key={row.id} className="snow-ad-rank-row">
                    <span className={`snow-ad-rank-num r${i + 1}`}>{i + 1}</span>
                    <span className="snow-ad-rank-name">{row.name}</span>
                    <span className="snow-ad-rank-val">{row.heightM.toFixed(2)}m</span>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="snow-ad-collab-note">
            <Sparkles size={13} />
            <span>이 전광판·애드벌룬에 브랜드 광고 및 협업이 가능해요</span>
          </div>

          <button
            type="button"
            className="snow-ad-cta"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenAbout();
            }}
          >
            <span>스노우타운 소개 & 협업 문의 보기</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
