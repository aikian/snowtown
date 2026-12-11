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
  const [serverStats, setServerStats] = useState<{
    online: number;
    max: number;
    queue: number;
    networkPlayers: number;
  }>({ online: 0, max: 30, queue: 0, networkPlayers: 0 });

  useEffect(() => {
    const apiBase = getApiBase();
    const fetchStatus = () => {
      fetch(`${apiBase}/api/status`)
        .then((r) => r.json())
        .then((d) => {
          if (d && d.ok) {
            setServerStats({
              online: d.onlineServerPlayers ?? 0,
              max: d.maxServerPlayers ?? 30,
              queue: d.queueLength ?? 0,
              networkPlayers: d.networkPlayers ?? 0,
            });
          }
        })
        .catch(() => {});
    };
    fetchStatus();
    const id = window.setInterval(fetchStatus, 8000);

    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite');
    if (inv) {
      const cleanInv = inv.trim().toUpperCase();
      fetch(`${apiBase}/api/invite/${encodeURIComponent(cleanInv)}`)
        .then((r) => r.json())
        .then((info: InviteInfo) => setReceivedInvite(info))
        .catch(() => {});
    }

    return () => clearInterval(id);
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
              대기 취소하고 돌아가기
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
          <div className="ac-brand-row">
            <LeafEmblem size={25} />
            <h1 className="ac-title">스노우타운</h1>
          </div>
          <p className="ac-subtitle">
            친구와 초대형 눈사람 1위에 도전하고, 이글루 짓기·눈싸움·눈 그림까지 함께 즐겨요!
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
                <span>초대장으로 바로 입장하기</span>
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
              <span>{isFull ? '오픈 서버 대기열 입장' : '오픈 서버 입장'}</span>
            </button>

            <button
              type="button"
              disabled={connecting}
              className="ac-btn sky"
              onClick={() =>
                joinGame({
                  name,
                  appearance,
                  mode: 'local',
                  action: 'create',
                })
              }
            >
              <Wifi size={18} />
              <span>
                네트워크 서버 (와이파이·핫스팟{serverStats.networkPlayers > 0 ? ` · ${serverStats.networkPlayers}명` : ''})
              </span>
            </button>

            <button
              type="button"
              className="ac-btn cream"
              onClick={() => joinGame({ name, appearance, mode: 'solo' })}
            >
              <Compass size={17} />
              <span>혼자 마을 산책 (내 기기 실행)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
