import React, { useState } from 'react';
import {
  AtSign,
  Music2,
  Copy,
  Check,
  Share2,
  Wifi,
  Globe,
  Ticket,
  X,
  MessageCircle,
  Instagram,
  Send,
  Mail,
} from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { LeafEmblem } from './ACIcons';
import { track } from '../../utils/track';

interface InviteModalProps {
  open: boolean;
  onClose: () => void;
}

export const InviteModal: React.FC<InviteModalProps> = ({ open, onClose }) => {
  const { mode, myId, roomCode, inviteToken, hostName, players, p2pCount, pushToast } = useGame();
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const myName = players[myId]?.name || hostName || '친구';
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const inviteUrl = inviteToken ? `${baseUrl}?invite=${encodeURIComponent(inviteToken)}` : baseUrl;
  const playerCount = Object.keys(players).length;

  const shareText =
    mode === 'local'
      ? `☃️ 야 지금 우리 와이파이에서 눈싸움·이글루 같이 만들자! ${myName}님이 기다리는 중 (설치 없이 1초 입장 👇)`
      : `☃️ 야 지금 스노우타운 들어와! 같이 초대형 눈사람 1위 찍고 이글루·눈싸움 한판 하자 🔥 ${myName}님이 기다리는 중 👇`;

  const copyInvite = async (customToast?: { title: string; subtitle: string }) => {
    track('invite_share');
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      pushToast({
        speaker: '초대 링크 복사',
        title: customToast?.title || '초대 링크를 복사했어요!',
        subtitle: customToast?.subtitle || '원하는 채팅방에 붙여넣기하면 바로 입장할 수 있어요.',
        accent: '#24c49c',
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({ speaker: '초대 코드', title: inviteToken || roomCode, accent: '#3498f0' });
    }
  };

  const handleNativeShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: '☃️ 스노우타운 — 3D 눈사람 & 이글루 만들기',
          text: shareText,
          url: inviteUrl,
        });
        onClose();
        return;
      }
      await copyInvite();
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleKakaoShare = async () => {
    // On mobile, Web Share Sheet lets you pick KakaoTalk directly with rich OG thumbnail card!
    if (navigator.share) {
      try {
        await navigator.share({
          title: '☃️ 스노우타운 — 3D 눈사람 & 이글루 마을',
          text: shareText,
          url: inviteUrl,
        });
        onClose();
        return;
      } catch {
        return;
      }
    }
    await copyInvite({
      title: '카카오톡 공유 링크를 복사했어요!',
      subtitle: '카톡 채팅방에 붙여넣기하면 썸네일 카드와 함께 전송돼요.',
    });
  };

  const handleInstagramShare = async () => {
    await copyInvite({
      title: '인스타그램용 초대 링크를 복사했어요!',
      subtitle: '인스타 DM이나 스토리 링크 스티커에 바로 붙여넣기 하세요!',
    });
    // Try opening Instagram app smoothly on mobile
    if (/iPhone|iPad|Android/i.test(navigator.userAgent)) {
      window.location.href = 'instagram://direct-inbox';
    }
  };

  const handleSmsShare = () => {
    const body = encodeURIComponent(`${shareText}\n${inviteUrl}`);
    const sep = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? '&' : '?';
    window.location.href = `sms:${sep}body=${body}`;
  };

  const handleXShare = () => {
    track('invite_share');
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(inviteUrl)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // 스레드: 공식 글쓰기 링크로 문구+초대 링크를 채워서 열기
  const handleThreadsShare = () => {
    track('invite_share');
    const text = `${shareText}\n${inviteUrl}`;
    window.open(`https://www.threads.net/intent/post?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  // 틱톡: 웹 공유 기능이 없어서 문구+링크를 복사한 뒤 앱(모바일) 또는 웹(PC)을 열기
  const handleTiktokShare = async () => {
    await copyInvite({
      title: '틱톡용 초대 문구를 복사했어요!',
      subtitle: '틱톡 DM이나 영상 설명에 붙여넣기 하세요!',
    });
    if (/iPhone|iPad|Android/i.test(navigator.userAgent)) {
      window.location.href = 'snssdk1233://';
    } else {
      window.open('https://www.tiktok.com/', '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="ac-modal-backdrop" onClick={onClose}>
      <div className="ac-sheet ac-ticket-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="ac-sheet-header">
          <div className="st-sheet-title-wrap">
            <LeafEmblem size={20} />
            <div>
              <h3>친구 초대 & 공유하기</h3>
              <p>
                {mode === 'solo'
                  ? '지금은 내 기기 산책 중이에요. 게임 링크를 친구에게 공유할 수 있어요!'
                  : '초대 링크를 보내면 친구가 같은 마을로 바로 들어올 수 있어요.'}
              </p>
            </div>
          </div>
          <button type="button" className="ac-close-btn" aria-label="닫기" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {mode !== 'solo' && (
          <div className="ac-ticket-card">
            <div className="ac-ticket-head">
              <span className="ac-ticket-mode">
                {mode === 'local' ? (
                  <>
                    <Wifi size={14} /> 같은 와이파이 · 핫스팟 마을
                  </>
                ) : (
                  <>
                    <Globe size={14} /> 스노우타운 오픈 서버
                  </>
                )}
              </span>
              <span className="st-ticket-host">초대자 {myName}</span>
            </div>

            <div className="ac-ticket-code-row">
              <Ticket size={17} />
              <span className="ac-ticket-token">{inviteToken}</span>
            </div>

            {mode === 'local' && (
              <div className="ac-ticket-meta">
                <span>현재 {playerCount}명 참여 중</span>
                {p2pCount > 0 && <span>P2P 직결 {p2pCount}</span>}
              </div>
            )}
          </div>
        )}

        {/* Dedicated Social Share Buttons (KakaoTalk, Instagram, SMS, X) */}
        <div className="st-share-grid">
          <button type="button" className="st-share-tile kakao" onClick={handleKakaoShare}>
            <span className="st-share-circle">
              <MessageCircle size={18} />
            </span>
            <span>카카오톡</span>
          </button>

          <button type="button" className="st-share-tile insta" onClick={handleInstagramShare}>
            <span className="st-share-circle">
              <Instagram size={18} />
            </span>
            <span>인스타그램</span>
          </button>

          <button type="button" className="st-share-tile sms" onClick={handleSmsShare}>
            <span className="st-share-circle">
              <Mail size={18} />
            </span>
            <span>문자</span>
          </button>

          <button type="button" className="st-share-tile xcom" onClick={handleXShare}>
            <span className="st-share-circle">
              <Send size={17} />
            </span>
            <span>X</span>
          </button>

          <button type="button" className="st-share-tile threads" onClick={handleThreadsShare}>
            <span className="st-share-circle">
              <AtSign size={18} />
            </span>
            <span>스레드</span>
          </button>

          <button type="button" className="st-share-tile tiktok" onClick={handleTiktokShare}>
            <span className="st-share-circle">
              <Music2 size={18} />
            </span>
            <span>틱톡</span>
          </button>
        </div>

        <div className="ac-ticket-actions">
          <button type="button" className="ac-btn mint" onClick={handleNativeShare}>
            <Share2 size={17} />
            <span>공유하기</span>
          </button>
          <button type="button" className="ac-btn cream" onClick={() => copyInvite()}>
            {copied ? <Check size={17} /> : <Copy size={17} />}
            <span>{copied ? '복사됨' : '링크 복사'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
