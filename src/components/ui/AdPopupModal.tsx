import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink, Mail, Sparkles, X } from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { formatKoreanPlayTime, formatKoreanVisits } from '../../utils/formatStats';
import { sound } from '../../utils/sound';
import { track } from '../../utils/track';

const CONTACT_EMAIL = 'uxostd@gmail.com';

export const AdPopupModal: React.FC = () => {
  const { activeAdPopup, setActiveAdPopup, openAboutPage, snowmen, globalStats, joined } = useGame();
  const [tick, setTick] = useState(0);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    setCopiedEmail(false);
    if (activeAdPopup?.id) track('ad_click', { id: activeAdPopup.id });
  }, [activeAdPopup]);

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

  const handleCopyEmail = async (e: React.MouseEvent) => {
    e.stopPropagation();
    sound.playUiTick(860);
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = CONTACT_EMAIL;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedEmail(true);
    track('email_copy');
    window.setTimeout(() => setCopiedEmail(false), 2400);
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
            <span>협업 문의: <strong>{CONTACT_EMAIL}</strong></span>
          </div>

          <button
            type="button"
            className="snow-ad-cta"
            onClick={handleCopyEmail}
          >
            {copiedEmail ? <Check size={16} /> : <Mail size={16} />}
            <span>
              {copiedEmail ? '메일 복사됨' : '문의 메일 복사'}
            </span>
            {!copiedEmail && <Copy size={14} />}
          </button>

          <button
            type="button"
            className="snow-ad-cta"
            style={{
              marginTop: 8,
              background: 'rgba(148, 163, 184, 0.14)',
              color: '#e2e8f0',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              boxShadow: 'none',
            }}
            onClick={(e) => {
              e.stopPropagation();
              handleOpenAbout();
            }}
          >
            <span>소개 페이지</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
