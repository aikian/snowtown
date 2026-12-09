import React, { useEffect, useState } from 'react';
import { Users, Compass, DoorOpen } from 'lucide-react';
import { HatStyle } from '../../types/game';
import { useGame } from '../../store/useGameStore';
import { COAT_COLORS, HAT_COLORS, HAT_STYLES, SCARF_COLORS, SKIN_COLORS } from '../../utils/worldData';
import { LeafEmblem } from './ACIcons';

export const LobbyOverlay: React.FC = () => {
  const { joinGame } = useGame();
  const [name, setName] = useState('눈토끼');
  const [roomInput, setRoomInput] = useState('');
  const [hatStyle, setHatStyle] = useState<HatStyle>('bunny');
  const [hatColor, setHatColor] = useState(HAT_COLORS[0]);
  const [scarfColor, setScarfColor] = useState(SCARF_COLORS[1]);
  const [coatColor, setCoatColor] = useState(COAT_COLORS[0]);
  const [skinColor] = useState(SKIN_COLORS[0]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const r = params.get('room');
    if (r) setRoomInput(r.toUpperCase().slice(0, 6));
  }, []);

  const appearance = { hatStyle, hatColor, scarfColor, coatColor, skinColor };

  return (
    <div className="ac-lobby-backdrop">
      <div className="ac-passport-card">
        <div className="ac-passport-top">
          <div className="ac-brand-row">
            <LeafEmblem size={24} />
            <h1 className="ac-title">스노우타운</h1>
          </div>
          <p className="ac-subtitle">
            눈을 오래 굴려 초대형 눈사람을 빚고, 친구들과 4가지 눈 블록을 자유롭게 쌓아 이글루 마을을 만들어요.
          </p>
        </div>

        <div className="ac-passport-body">
          <div className="ac-field">
            <label htmlFor="ac-nick">주민 닉네임</label>
            <input
              id="ac-nick"
              className="ac-input"
              value={name}
              maxLength={12}
              onChange={(e) => setName(e.target.value)}
              placeholder="별명을 입력하세요"
            />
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
            <div className="ac-coop-row">
              <input
                className="ac-input ac-code-input"
                value={roomInput}
                maxLength={6}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                placeholder="방 코드 (비우면 새 방)"
              />
              <button
                type="button"
                className="ac-btn mint"
                onClick={() =>
                  joinGame({
                    name,
                    appearance,
                    mode: 'online',
                    roomCode: roomInput || undefined,
                  })
                }
              >
                {roomInput ? <DoorOpen size={18} /> : <Users size={18} />}
                <span>{roomInput ? '코드 입장' : '협동 방 만들기'}</span>
              </button>
            </div>

            <button
              type="button"
              className="ac-btn sky"
              onClick={() => joinGame({ name, appearance, mode: 'solo' })}
            >
              <Compass size={18} />
              <span>혼자 마을 산책하기 (솔로)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
