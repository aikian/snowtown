import React, { useEffect, useState } from 'react';
import {
  Compass,
  Wifi,
  Globe,
  Ticket,
  Clock,
  AlertCircle,
  Loader2,
  Dices,
  Users,
  Smartphone,
  Zap,
} from 'lucide-react';
import { HatStyle, InviteInfo } from '../../types/game';
import { getApiBase, useGame } from '../../store/useGameStore';
import {
  COAT_COLORS,
  generateRandomSnowName,
  HAT_COLORS,
  HAT_STYLES,
  SCARF_COLORS,
  SKIN_COLORS,
} from '../../utils/worldData';
import { LeafEmblem } from './ACIcons';

export const LobbyOverlay: React.FC = () => {
  const {
    joinGame,
    connecting,
    queueState,
    joinError,
    cancelQueue,
  } = useGame();

  const [wifiGuideOpen, setWifiGuideOpen] = useState(false);

  // Generate fresh random Adjective + Noun nickname AND random cute winter character look on every visit!
  const [name, setName] = useState(() => generateRandomSnowName());
  const [hatStyle, setHatStyle] = useState<HatStyle>(
    () => HAT_STYLES[Math.floor(Math.random() * HAT_STYLES.length)].id
  );
  const [hatColor, setHatColor] = useState(
    () => HAT_COLORS[Math.floor(Math.random() * HAT_COLORS.length)]
  );
  const [scarfColor, setScarfColor] = useState(
    () => SCARF_COLORS[Math.floor(Math.random() * SCARF_COLORS.length)]
  );
  const [coatColor, setCoatColor] = useState(
    () => COAT_COLORS[Math.floor(Math.random() * COAT_COLORS.length)]
  );
  const [skinColor] = useState(
    () => SKIN_COLORS[Math.floor(Math.random() * SKIN_COLORS.length)]
  );

  const [receivedInvite, setReceivedInvite] = useState<InviteInfo | null>(null);
  const [serverStats] = useState<{
    online: number;
    max: number;
    queue: number;
    networkPlayers: number;
  }>({ online: 0, max: 100, queue: 0, networkPlayers: 0 });

  useEffect(() => {
    // Zero-cost Lobby: NEVER poll /api/status on the lobby so viral Threads/SNS visitors burn 0 Worker quota!
    // Only fetch invite metadata when someone opens a direct ?invite= link.
    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite');
    if (inv) {
      const apiBase = getApiBase();
      const cleanInv = inv.trim().toUpperCase();
      fetch(`${apiBase}/api/invite/${encodeURIComponent(cleanInv)}`)
        .then((r) => r.json())
        .then((info: InviteInfo) => setReceivedInvite(info))
        .catch(() => {});
    }
  }, []);

  const appearance = { hatStyle, hatColor, scarfColor, coatColor, skinColor };

  if (queueState) {
    const aheadText =
      queueState.ahead === 0
        ? '바로 다음 차례예요! 곧 입장됩니다.'
        : `내 앞에 ${queueState.ahead}명 남았어요`;
    return (
      <div className="ac-lobby-backdrop">
        <div className="ac-passport-card">
          <div className="ac-passport-top">
            <div className="ac-brand-row">
              <Clock size={22} color="#24c49c" />
              <h1 className="ac-title" style={{ fontSize: 25 }}>오픈 서버 대기 중</h1>
            </div>
            <p className="ac-subtitle">
              현재 접속자가 많아 잠시 대기 중이에요. 자리가 나면 자동으로 입장해 드릴게요!
            </p>
          </div>
          <div className="ac-passport-body">
            <div className="ac-queue-box">
              <div className="ac-queue-big">{queueState.ahead + 1}번 대기</div>
              <div className="ac-queue-sub">{aheadText}</div>
              <div className="ac-queue-meta">전체 대기 인원: {queueState.totalQueued}명</div>
            </div>
            <button type="button" className="ac-btn cream" onClick={cancelQueue}>
              대기 취소
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isFull = serverStats.online >= serverStats.max;

  return (
    <div className="ac-lobby-backdrop">
      <div className="ac-passport-card">
        <div className="ac-passport-top">
          <div className="st-brand-kicker">WINTER 3D SANDBOX</div>
          <div className="ac-brand-row">
            <LeafEmblem size={24} />
            <h1 className="ac-title">스노우타운</h1>
          </div>
          <p className="ac-subtitle">
            초대형 눈사람 1위 도전 · 자유 이글루 건축 · 눈싸움 & 눈밭 스케치
          </p>
        </div>

        <div className="ac-passport-body">
          {receivedInvite && (
            <div className={`ac-invite-banner ${receivedInvite.valid ? 'valid' : 'invalid'}`}>
              <Ticket size={18} />
              <div>
                {receivedInvite.valid ? (
                  <>
                    <div className="ac-inv-title">
                      {receivedInvite.hostName}님의 초대장이 도착했어요!
                    </div>
                    <div className="ac-inv-sub">
                      {receivedInvite.networkMode === 'local'
                        ? '네트워크 서버 (와이파이·핫스팟)'
                        : '스노우타운 오픈 서버'}
                    </div>
                  </>
                ) : (
                  <div className="ac-inv-title">초대장이 만료되었어요. 아래 서버로 바로 입장해 보세요!</div>
                )}
              </div>
            </div>
          )}

          {joinError && (
            <div className="ac-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{joinError}</span>
            </div>
          )}

          <div className="ac-field">
            <label htmlFor="ac-nick">닉네임</label>
            <div className="st-nick-row">
              <input
                id="ac-nick"
                className="ac-input"
                value={name}
                maxLength={12}
                onChange={(e) => setName(e.target.value)}
                placeholder="닉네임을 입력하세요"
              />
              <button
                type="button"
                className="st-dice-btn"
                onClick={() => setName(generateRandomSnowName())}
                aria-label="랜덤 닉네임 다시 뽑기"
                title="랜덤 닉네임 다시 뽑기"
              >
                <Dices size={18} />
              </button>
            </div>
          </div>

          <div className="ac-wardrobe-box">
            <div className="ac-style-tabs" role="radiogroup" aria-label="모자 스타일">
              {HAT_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  role="radio"
                  aria-checked={hatStyle === st.id}
                  className={`ac-style-tab ${hatStyle === st.id ? 'active' : ''}`}
                  onClick={() => setHatStyle(st.id)}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="ac-swatch-line">
              <span>모자</span>
              <div className="ac-swatches">
                {HAT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`모자 색 ${c}`}
                    className={`ac-swatch ${hatColor === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => setHatColor(c)}
                  />
                ))}
              </div>
            </div>

            <div className="ac-swatch-line">
              <span>목도리</span>
              <div className="ac-swatches">
                {SCARF_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`목도리 색 ${c}`}
                    className={`ac-swatch ${scarfColor === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => setScarfColor(c)}
                  />
                ))}
              </div>
            </div>

            <div className="ac-swatch-line">
              <span>코트</span>
              <div className="ac-swatches">
                {COAT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`코트 색 ${c}`}
                    className={`ac-swatch ${coatColor === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => setCoatColor(c)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="ac-cta-stack">
            {receivedInvite?.valid && (
              <button
                type="button"
                disabled={connecting}
                className="ac-btn mint"
                onClick={() =>
                  joinGame({
                    name,
                    appearance,
                    mode: receivedInvite.networkMode,
                    action: 'join',
                    inviteToken: receivedInvite.inviteToken,
                  })
                }
              >
                {connecting ? <Loader2 size={18} className="spin" /> : <Ticket size={18} />}
                <span>초대장 입장</span>
              </button>
            )}

            <button
              type="button"
              disabled={connecting}
              className="ac-btn mint"
              onClick={() =>
                joinGame({
                  name,
                  appearance,
                  mode: 'server',
                  action: 'create',
                })
              }
            >
              {connecting ? <Loader2 size={18} className="spin" /> : <Globe size={18} />}
              <span>{isFull ? '대기열 입장' : '오픈 서버'}</span>
            </button>

            <button
              type="button"
              disabled={connecting}
              className="ac-btn sky st-wifi-btn"
              onClick={() => setWifiGuideOpen(true)}
            >
              <Wifi size={18} />
              <span>
                와이파이 서버{serverStats.networkPlayers > 0 ? ` (${serverStats.networkPlayers}명)` : ''}
              </span>
              <em className="st-wifi-badge">옆 친구랑 추천</em>
            </button>

            <button
              type="button"
              className="ac-btn cream"
              onClick={() => joinGame({ name, appearance, mode: 'solo' })}
            >
              <Compass size={17} />
              <span>혼자 산책하기</span>
            </button>
          </div>
        </div>
      </div>
      {wifiGuideOpen && (
        <div className="st-wifi-guide-back" onClick={() => setWifiGuideOpen(false)}>
          <div className="st-wifi-guide" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="st-wifi-guide-icon">
              <Wifi size={26} />
            </div>
            <h3>옆에 있는 친구·연인과 함께라면</h3>
            <p className="st-wifi-guide-lead">와이파이 방에서 우리끼리만 놀아요</p>
            <ul>
              <li>
                <Users size={16} />
                <span><b>같은 와이파이</b>에 연결한 사람끼리 자동으로 같은 방에 모여요</span>
              </li>
              <li>
                <Smartphone size={16} />
                <span>와이파이가 없으면 <b>한 명이 핫스팟</b>을 켜고 나머지가 연결하면 돼요</span>
              </li>
              <li>
                <Zap size={16} />
                <span>움직임을 기기끼리 <b>직접</b> 주고받아서 더 빠르고 부드러워요. 설치는 필요 없어요</span>
              </li>
            </ul>
            <div className="st-wifi-guide-actions">
              <button type="button" className="ac-btn cream" onClick={() => setWifiGuideOpen(false)}>
                <span>닫기</span>
              </button>
              <button
                type="button"
                disabled={connecting}
                className="ac-btn sky"
                onClick={() => {
                  setWifiGuideOpen(false);
                  joinGame({ name, appearance, mode: 'local', action: 'create' });
                }}
              >
                <Wifi size={17} />
                <span>와이파이 방 입장</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
