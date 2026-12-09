import React, { useState } from 'react';
import { Hand, Sparkles, PartyPopper, Coffee, MapPin, Armchair, Send, X, type LucideIcon } from 'lucide-react';
import { EmoteType } from '../../types/game';
import { useGame } from '../../store/useGameStore';

interface EmoteChatDrawerProps {
  open: boolean;
  onClose: () => void;
}

const EMOTES: Array<{ type: EmoteType; label: string; color: string; Icon: LucideIcon }> = [
  { type: 'wave', label: '안녕', color: '#4db8e8', Icon: Hand },
  { type: 'clap', label: '박수', color: '#f2b84b', Icon: Sparkles },
  { type: 'cheer', label: '만세', color: '#eb7055', Icon: PartyPopper },
  { type: 'cocoa', label: '핫초코', color: '#b57b52', Icon: Coffee },
  { type: 'here', label: '여기로!', color: '#3ec495', Icon: MapPin },
  { type: 'sit', label: '앉기', color: '#9c7ce3', Icon: Armchair },
];

export const EmoteChatDrawer: React.FC<EmoteChatDrawerProps> = ({ open, onClose }) => {
  const { sendEmote, sendChat } = useGame();
  const [text, setText] = useState('');

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendChat(text);
    setText('');
    onClose();
  };

  return (
    <div className="ac-modal-backdrop" onClick={onClose}>
      <div className="ac-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="ac-sheet-ribbon" style={{ background: '#f2b84b' }}>
          리액션 & 말풍선
        </div>
        <div className="ac-sheet-header">
          <div>
            <h3>친구에게 마음 전하기</h3>
          </div>
          <button type="button" className="ac-close-btn" aria-label="닫기" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="ac-emote-grid">
          {EMOTES.map(({ type, label, color, Icon }) => (
            <button
              key={type}
              type="button"
              className="ac-emote-tile"
              onClick={() => {
                sendEmote(type);
                onClose();
              }}
            >
              <span className="ac-emote-circle" style={{ background: color }}>
                <Icon size={20} />
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>

        <form className="ac-chat-form" onSubmit={submit}>
          <input
            className="ac-input"
            value={text}
            maxLength={44}
            onChange={(e) => setText(e.target.value)}
            placeholder="말풍선 입력 (예: 이글루 같이 쌓자!)"
          />
          <button type="submit" className="ac-btn mint chat-send" aria-label="전송">
            <Send size={17} />
          </button>
        </form>
      </div>
    </div>
  );
};
