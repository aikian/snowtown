import React, { useState } from 'react';
import { Copy, Check, Share2, Wifi, Globe, Ticket, X } from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { LeafEmblem } from './ACIcons';

interface InviteModalProps {
  open: boolean;
  onClose: () => void;
}

export const InviteModal: React.FC<InviteModalProps> = ({ open, onClose }) => {
  const { mode, roomCode, inviteToken, hostName, players, onlineServerPlayers, maxServerPlayers, p2pCount, pushToast } =
    useGame();
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const inviteUrl = inviteToken ? `${baseUrl}?invite=${encodeURIComponent(inviteToken)}` : baseUrl;
  const playerCount = Object.keys(players).length;

  const shareMessage =
    mode === 'local'
      ? `[스노우타운 와이파이 초대장] ${hostName || '친구'}님이 같은 네트워크 협동 마을로 초대했어요!\n초대 링크를 눌러 바로 입장하세요:`
      : `[스노우타운 초대장] ${hostName || '친구'}님이 눈사람 & 이글루 마을로 초대했어요!\n이 초대장을 눌러 함께 놀아요:`;

  const handleNativeShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: '스노우타운 초대장',
          text: shareMessage,
          url: inviteUrl,
        });
        onClose();
        return;
      }
      await handleCopy();
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      pushToast({
        speaker: '초대장 발송',
        title: '초대장 링크를 복사했어요!',
        subtitle: '카톡이나 메시지로 친구에게 보내면 초대장으로 입장할 수 있어요.',
        accent: '#3ec495',
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({ speaker: '초대 코드', title: inviteToken || roomCode, accent: '#4db8e8' });
    }
  };

  return (
    <div className="ac-modal-backdrop" onClick={onClose}>
      <div className="ac-sheet ac-ticket-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="ac-sheet-ribbon" style={{ background: mode === 'local' ? '#3ec495' : '#4db8e8' }}>
          스노우타운 초대장
        </div>

        <div className="ac-sheet-header">
          <div>
            <h3>친구에게 초대장 보내기</h3>
            <p>
              {mode === 'solo'
                ? '현재 솔로 산책 중이에요. 멀티플레이 방을 만들면 초대장을 발급할 수 있어요!'
                : '친구가 이 초대장을 받아야 우리 마을에 입장할 수 있어요.'}
            </p>
          </div>
          <button type="button" className="ac-close-btn" aria-label="닫기" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {mode !== 'solo' ? (
          <>
            <div className="ac-ticket-card">
              <div className="ac-ticket-head">
                <LeafEmblem size={18} />
                <span className="ac-ticket-mode">
                  {mode === 'local' ? (
                    <>
                      <Wifi size={14} /> 같은 와이파이 · 핫스팟 방
                    </>
                  ) : (
                    <>
                      <Globe size={14} /> 온라인 서버 ({onlineServerPlayers}/{maxServerPlayers}명)
                    </>
                  )}
                </span>
              </div>

              <div className="ac-ticket-code-row">
                <Ticket size={18} />
                <span className="ac-ticket-token">{inviteToken}</span>
              </div>

              <div className="ac-ticket-meta">
                <span>호스트: {hostName}</span>
                <span>현재 {playerCount}명 참여 중</span>
                {mode === 'local' && p2pCount > 0 && <span>P2P 직결 {p2pCount}</span>}
              </div>
            </div>

            <div className="ac-ticket-actions">
              <button type="button" className="ac-btn mint" onClick={handleNativeShare}>
                <Share2 size={17} />
                <span>공유하기 (초대장 보내기)</span>
              </button>
              <button type="button" className="ac-btn cream" onClick={handleCopy}>
                {copied ? <Check size={17} /> : <Copy size={17} />}
                <span>{copied ? '복사됨' : '링크 복사'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="ac-ticket-actions">
            <button type="button" className="ac-btn sky" onClick={handleNativeShare}>
              <Share2 size={17} />
              <span>게임 주소 공유하기</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
