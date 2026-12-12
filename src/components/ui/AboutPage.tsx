import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Mail,
  Megaphone,
  Play,
  Snowflake,
  Sparkles,
  Users,
} from 'lucide-react';
import { getApiBase, useGame } from '../../store/useGameStore';
import { GlobalStats } from '../../types/game';
import { formatKoreanPlayTime, formatKoreanVisits } from '../../utils/formatStats';
import { sound } from '../../utils/sound';
import { track } from '../../utils/track';

const CONTACT_EMAIL = 'uxostd@gmail.com';
const CONTACT_MAILTO =
  'mailto:uxostd@gmail.com?subject=%5B%EC%8A%A4%EB%85%B8%EC%9A%B0%ED%83%80%EC%9A%B4%5D%20%EA%B4%91%EA%B3%A0%20%C2%B7%20%ED%98%91%EC%97%85%20%EB%AC%B8%EC%9D%98';

const FEATURE_CARDS = [
  {
    badge: 'GIANT SNOWMAN',
    title: '협동 초대형 눈사람 & TOP 5',
    desc: '눈덩이를 오래 굴릴수록 점점 거대해져요. 친구와 힘을 합쳐 초대형 눈사람을 완성하고 전광판 1위에 이름을 올려보세요.',
    img: '/snowtown/ads/balloon-snowman.jpg',
  },
  {
    badge: 'IGLOO BUILDER',
    title: '자유 각도 협동 이글루 건축',
    desc: '큰 눈덩이를 블록으로 조각해 1층 벽부터 2층 엇갈려 쌓기, 아치형 입구, 돔 지붕까지 자유롭게 짓고 지붕 위로 점프해 올라갈 수 있어요.',
    img: '/snowtown/ads/ad-igloo.jpg',
  },
  {
    badge: 'SNOWBALL FIGHT',
    title: '짜릿한 눈싸움 & 얼음 호수',
    desc: '작은 눈덩이를 주워 친구와 상주 주민들에게 던져보세요! 동쪽 대형 얼음 호수에서는 씽씽 스케이팅도 즐길 수 있어요.',
    img: '/snowtown/ads/ad-fight.jpg',
  },
  {
    badge: 'SNOW SKETCH',
    title: '눈밭 대형 손가락 그림판',
    desc: '6가지 파스텔 컬러와 3가지 굵기로 순백의 눈밭 위에 하트, 닉네임, 협동 작품을 실시간으로 그려 남길 수 있어요.',
    img: '/snowtown/ads/ad-draw.jpg',
  },
];

export const AboutPage: React.FC = () => {
  const { aboutOpen, closeAboutPage, joined, globalStats } = useGame();
  const [fetchedStats, setFetchedStats] = useState<GlobalStats | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    sound.playUiTick(860);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(CONTACT_EMAIL);
      } else {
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
    } catch {
      window.location.href = CONTACT_MAILTO;
    }
  };

  useEffect(() => {
    if (aboutOpen) track('about_view');
  }, [aboutOpen]);

  useEffect(() => {
    if (!aboutOpen) return;
    let alive = true;
    const loadStats = async () => {
      try {
        const res = await fetch(`${getApiBase()}/api/stats`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (alive && data?.ok) {
          setFetchedStats({
            totalVisits: Number(data.totalVisits) || 0,
            totalPlaySeconds: Number(data.totalPlaySeconds) || 0,
            updatedAt: Number(data.updatedAt) || Date.now(),
          });
        }
      } catch {
        // Fallback smoothly to in-memory store stats
      }
    };
    loadStats();
    const poll = window.setInterval(loadStats, 15000);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      alive = false;
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [aboutOpen]);

  if (!aboutOpen) return null;

  const baseStats =
    fetchedStats && fetchedStats.updatedAt >= globalStats.updatedAt ? fetchedStats : globalStats;
  const elapsedExtra = Math.max(0, Math.min(3600, Math.floor((nowMs - (baseStats.updatedAt || nowMs)) / 1000)));
  const displayVisits = Math.max(baseStats.totalVisits, joined ? 1 : 0);
  const displayPlaySec = baseStats.totalPlaySeconds + (joined ? elapsedExtra : 0);

  return (
    <div className="snow-about-root">
      {/* Sticky Top Header */}
      <header className="snow-about-nav">
        <div className="snow-about-brand">
          <Snowflake size={18} color="#7ce8ff" />
          <span>스노우타운</span>
        </div>
        <button
          type="button"
          className="snow-about-back-btn"
          onClick={() => {
            sound.playUiTick(660);
            closeAboutPage();
          }}
        >
          {joined ? (
            <>
              <ArrowLeft size={15} />
              <span>돌아가기</span>
            </>
          ) : (
            <>
              <Play size={14} fill="currentColor" />
              <span>입장하기</span>
            </>
          )}
        </button>
      </header>

      <main className="snow-about-container">
        {/* Hero Card */}
        <section className="snow-about-hero">
          <div className="snow-about-hero-media">
            <img src="/snowtown/og-snowtown.png" alt="스노우타운 3D 겨울 놀이터" />
            <div className="snow-about-hero-overlay" />
            <div className="snow-about-hero-text">
              <span className="snow-about-eyebrow">3D REAL-TIME WINTER PLAYGROUND</span>
              <h1>스노우타운 (SnowTown)</h1>
              <p>
                앱 설치 없이 링크 하나로 친구와 바로 만나는 실시간 3D 겨울 협동 놀이터.
                눈을 굴려 초대형 눈사람을 빚고, 이글루를 짓고, 눈싸움과 눈밭 그림까지 함께 즐겨보세요.
              </p>
              <div className="snow-about-hero-actions">
                <button
                  type="button"
                  className="snow-about-primary-btn"
                  onClick={() => {
                    sound.playUiTick(760);
                    closeAboutPage();
                  }}
                >
                  <Play size={16} fill="currentColor" />
                  <span>{joined ? '돌아가기' : '입장하기'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="snow-about-secondary-btn"
                >
                  {copiedEmail ? <Check size={15} /> : <Mail size={15} />}
                  <span>{copiedEmail ? '복사됨' : '문의 메일 복사'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Live Cumulative Visitors & Playtime Section */}
        <section className="snow-about-stats-section" aria-label="실시간 누적 기록">
          <div className="snow-about-section-head">
            <span className="snow-about-live-pill">
              <span className="dot" /> LIVE 실시간 기록
            </span>
            <h2>스노우타운과 함께한 시간</h2>
          </div>
          <div className="snow-about-stats-grid">
            <div className="snow-about-stat-card">
              <div className="snow-about-stat-icon blue">
                <Users size={20} />
              </div>
              <div className="snow-about-stat-meta">
                <span className="label">누적 방문자 수</span>
                <strong className="value">{formatKoreanVisits(displayVisits)}</strong>
                <span className="sub">전광판과 실시간으로 연동돼요</span>
              </div>
            </div>
            <div className="snow-about-stat-card">
              <div className="snow-about-stat-icon mint">
                <Clock size={20} />
              </div>
              <div className="snow-about-stat-meta">
                <span className="label">누적 플레이 시간</span>
                <strong className="value mint">{formatKoreanPlayTime(displayPlaySec)}</strong>
                <span className="sub">지금 이 순간에도 계속 쌓이고 있어요</span>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Core Play Highlights */}
        <section className="snow-about-features">
          <div className="snow-about-section-head">
            <span className="snow-about-tag">HOW TO PLAY</span>
            <h2>230m 초대형 설원에서 즐기는 4가지 겨울 놀이</h2>
          </div>
          <div className="snow-about-feature-grid">
            {FEATURE_CARDS.map((card) => (
              <article key={card.badge} className="snow-about-feature-card">
                <div className="snow-about-feature-img-wrap">
                  <img src={card.img} alt={card.title} loading="lazy" />
                  <span className="snow-about-feature-badge">{card.badge}</span>
                </div>
                <div className="snow-about-feature-body">
                  <h3>{card.title}</h3>
                  <p>{card.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Collaboration Inquiry Section (uxostd@gmail.com) */}
        <section className="snow-about-collab" id="collab">
          <div className="snow-about-collab-badge">
            <Sparkles size={14} />
            <span>COLLABORATION</span>
          </div>
          <h2>스노우타운 협업 문의</h2>
          <p className="snow-about-collab-desc">
            함께 만들고 싶은 겨울 이벤트나 협업 아이디어가 있다면 편하게 연락 주세요.
            <strong>대형 전광판</strong>, <strong>하늘 애드벌룬</strong>, <strong>비행선</strong>을 활용한 이벤트부터
            특별한 겨울 월드 제작까지 함께 이야기해요.
          </p>
          <div className="snow-about-collab-chips">
            <span>📺 전광판 이벤트</span>
            <span>🎈 애드벌룬·비행선</span>
            <span>❄️ 겨울 이벤트 월드</span>
            <span>🤝 공동 프로젝트</span>
          </div>
          <div className="snow-about-collab-cta-row">
            <button
              type="button"
              onClick={handleCopyEmail}
              className="snow-about-collab-btn"
            >
              {copiedEmail ? <Check size={17} /> : <Copy size={17} />}
              <span>
                {copiedEmail ? '이메일 복사됨' : '이메일 복사'}
              </span>
            </button>
            <a href={CONTACT_MAILTO} className="snow-about-collab-url" style={{ textDecoration: 'underline' }}>
              <Megaphone size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              uxostd@gmail.com · 메일 보내기
            </a>
          </div>
        </section>

        <footer className="snow-about-footer">
          <span>❄️ 스노우타운 (SnowTown) · UXO Studio</span>
          <a href={CONTACT_MAILTO}>
            uxostd@gmail.com
          </a>
        </footer>
      </main>
    </div>
  );
};
