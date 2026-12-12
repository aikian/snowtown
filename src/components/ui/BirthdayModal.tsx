import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eraser,
  Mail,
  Palette,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { getApiBase, useGame } from '../../store/useGameStore';
import { sound } from '../../utils/sound';

const TEMPLATES = [
  { id: 'bday_cake', label: '생일 축하해! 🎂', preview: (n: string) => `${n} 생일 축하해! 🎂` },
  { id: 'bday_born', label: '태어나줘서 고마워 ❄️', preview: (n: string) => `${n} 태어나줘서 고마워 ❄️` },
  { id: 'bday_happy', label: '오늘 제일 행복해라! ✨', preview: (n: string) => `${n} 오늘 제일 행복해라! ✨` },
  { id: 'bday_hbd', label: '해피 버스데이! ☃️', preview: (n: string) => `${n} 해피 버스데이! ☃️` },
  { id: 'bday_flower', label: '올겨울 꽃길만 걸어 🎁', preview: (n: string) => `${n} 올겨울 꽃길만 걸어 🎁` },
  { id: 'bday_best', label: '세상에서 제일 축하해! 🎉', preview: (n: string) => `${n} 세상에서 제일 축하해! 🎉` },
];

const BG_PRESETS = [
  { id: 'cake', emoji: '🎂', label: '케이크 파티', grad: 'linear-gradient(135deg,#4c1d69,#a62c6c)' },
  { id: 'snowman', emoji: '☃️', label: '눈사람 축하단', grad: 'linear-gradient(135deg,#143866,#2a7da6)' },
  { id: 'fireworks', emoji: '🎆', label: '밤하늘 불꽃', grad: 'linear-gradient(135deg,#151b47,#4e2778)' },
  { id: 'gift', emoji: '🎁', label: '선물 폭죽', grad: 'linear-gradient(135deg,#6e1f45,#c44b5e)' },
];

const DRAW_COLORS = ['#ff4d7d', '#ffbe0b', '#38bdf8', '#22c55e', '#a855f7', '#1e293b'];

export const BirthdayModal: React.FC = () => {
  const {
    activeAdPopup,
    setActiveAdPopup,
    birthdays,
    setBirthdays,
    players,
    myId,
    pushToast,
  } = useGame();

  const isOpen = activeAdPopup?.kind === 'birthday';
  const myName = players[myId]?.name || '';

  const [tab, setTab] = useState<'instant' | 'custom'>('instant');
  const [recipient, setRecipient] = useState('');
  const [sender, setSender] = useState('');
  const [templateId, setTemplateId] = useState('bday_cake');
  const [customMessage, setCustomMessage] = useState('');
  const [bgPreset, setBgPreset] = useState('cake');
  const [artMode, setArtMode] = useState<'preset' | 'draw'>('preset');
  const [brushColor, setBrushColor] = useState('#ff4d7d');
  const [brushSize, setBrushSize] = useState(5);
  const [hasDrawn, setHasDrawn] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [published, setPublished] = useState<{
    pending: boolean;
    shareUrl: string;
    message: string;
    recipient: string;
    copied: boolean;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSender((prev) => prev || myName);
      setErrorMsg('');
      setPublished(null);
    }
  }, [isOpen, myName]);

  useEffect(() => {
    if (artMode === 'draw' && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx && !hasDrawn) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    }
  }, [artMode, hasDrawn]);

  if (!isOpen) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const onCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    const c = canvasRef.current;
    if (!c) return;
    c.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPtRef.current = pt;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = brushColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, brushSize * 0.5, 0, Math.PI * 2);
      ctx.fill();
      setHasDrawn(true);
    }
  };

  const onCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    if (!drawingRef.current || !canvasRef.current) return;
    const pt = getCanvasPoint(e);
    const prev = lastPtRef.current || pt;
    const ctx = canvasRef.current.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = brushSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      setHasDrawn(true);
    }
    lastPtRef.current = pt;
  };

  const onCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      setHasDrawn(false);
    }
  };

  const copyShareUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanRecipient = recipient.trim();
    if (!cleanRecipient) {
      setErrorMsg('축하할 분의 이름이나 별명을 입력해 주세요!');
      return;
    }
    if (tab === 'custom' && customMessage.trim().length < 2) {
      setErrorMsg('커스텀 메시지를 2자 이상 입력해 주세요!');
      return;
    }

    let drawingDataUrl = '';
    if (artMode === 'draw' && hasDrawn && canvasRef.current) {
      drawingDataUrl = canvasRef.current.toDataURL('image/png');
    }

    setSubmitting(true);
    try {
      const endpoint = tab === 'custom' ? `${getApiBase()}/api/birthday/custom` : `${getApiBase()}/api/birthday`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: cleanRecipient,
          sender: sender.trim() || myName || '익명의 친구',
          templateId,
          customMessage: customMessage.trim(),
          bgPreset,
          drawingDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.error || '등록에 실패했어요. 잠시 후 다시 시도해 주세요.');
        setSubmitting(false);
        return;
      }

      sound.playFanfare(false);

      if (!data.pending && data.item) {
        setBirthdays([data.item, ...birthdays.filter((b) => b.id !== data.item.id)].slice(0, 24));
        pushToast({
          speaker: '🎂 생일 전광판',
          title: `${data.item.recipient}님 축하 메시지가 전광판에 게시됐어요!`,
          subtitle: '공유 링크가 복사됐어요. 친구에게 바로 보내보세요!',
          accent: '#ff7eb6',
        });
      }

      const shareUrl = data.shareUrl || `${window.location.origin}/snowtown/?bday=${data.item?.id || ''}`;
      const copied = !data.pending ? await copyShareUrl(shareUrl) : false;

      setPublished({
        pending: Boolean(data.pending),
        shareUrl,
        message: data.item?.message || '',
        recipient: data.item?.recipient || cleanRecipient,
        copied,
      });
    } catch {
      setErrorMsg('네트워크 오류가 발생했어요. 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNativeShare = async () => {
    if (!published) return;
    const shareText = `🎂 스노우타운 대형 전광판에 "${published.message}" 띄웠어! 지금 바로 보러 와 ❄️`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `🎂 ${published.recipient} 생일 축하 전광판 | 스노우타운`,
          text: shareText,
          url: published.shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    const ok = await copyShareUrl(`${shareText}\n${published.shareUrl}`);
    setPublished((p) => (p ? { ...p, copied: ok } : p));
  };

  const handleThreadsShare = () => {
    if (!published) return;
    const text = encodeURIComponent(
      `🎂 스노우타운 3D 대형 전광판에 "${published.message}" 띄웠어요! 같이 보러 올래요? ❄️\n${published.shareUrl}`
    );
    window.open(`https://www.threads.net/intent/post?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleClose = () => {
    sound.playUiTick(460);
    setActiveAdPopup(null);
  };

  const previewName = recipient.trim() || '민지';

  return (
    <div
      className="snow-ad-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="생일 축하 전광판 신청"
      onClick={handleClose}
    >
      <div className="snow-bday-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="snow-ad-close" onClick={handleClose} aria-label="닫기">
          <X size={18} />
        </button>

        <div className="snow-bday-header">
          <span className="snow-bday-pill">🎂 6초마다 전환되는 대형 LED 전광판</span>
          <h3>생일 축하 전광판 띄우기</h3>
        </div>

        {published ? (
          <div className="snow-bday-done">
            <div className="snow-bday-done-emoji">{published.pending ? '📩' : '🎉'}</div>
            <h4>
              {published.pending
                ? '커스텀 문구 승인 요청을 보냈어요!'
                : '대형 전광판에 바로 게시됐어요!'}
            </h4>
            <div className="snow-bday-done-preview">{published.message}</div>

            {published.pending ? (
              <p className="snow-bday-done-sub">
                운영팀 컨택 메일로 승인 요청이 전송되었습니다. 검토 후 승인되면 바로 전광판에 올라가요!
              </p>
            ) : (
              <>
                <div className="snow-bday-copied-banner">
                  <Check size={15} />
                  <span>
                    {published.copied
                      ? '공유 링크가 클립보드에 자동 복사되었어요!'
                      : '아래 버튼을 눌러 친구에게 바로 공유해 보세요!'}
                  </span>
                </div>
                <div className="snow-bday-share-url">{published.shareUrl}</div>
                <div className="snow-bday-share-actions">
                  <button type="button" className="snow-bday-share-primary" onClick={handleNativeShare}>
                    <Share2 size={16} />
                    <span>친구에게 바로 공유하기 (카톡·인스타)</span>
                  </button>
                  <div className="snow-bday-share-row">
                    <button
                      type="button"
                      className="snow-bday-share-sec"
                      onClick={async () => {
                        const ok = await copyShareUrl(published.shareUrl);
                        setPublished((p) => (p ? { ...p, copied: ok } : p));
                      }}
                    >
                      <Copy size={14} />
                      <span>{published.copied ? '복사됨!' : '링크 복사'}</span>
                    </button>
                    <button type="button" className="snow-bday-share-sec" onClick={handleThreadsShare}>
                      <Sparkles size={14} />
                      <span>스레드 공유</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            <button type="button" className="snow-bday-close-text" onClick={handleClose}>
              전광판 보러 가기 →
            </button>
          </div>
        ) : (
          <form className="snow-bday-form" onSubmit={handleSubmit}>
            {/* Mode Tabs */}
            <div className="snow-bday-tabs">
              <button
                type="button"
                className={tab === 'instant' ? 'active' : ''}
                onClick={() => {
                  sound.playUiTick(640);
                  setTab('instant');
                  setErrorMsg('');
                }}
              >
                🎂 바로 띄우기 (즉시)
              </button>
              <button
                type="button"
                className={tab === 'custom' ? 'active' : ''}
                onClick={() => {
                  sound.playUiTick(640);
                  setTab('custom');
                  setErrorMsg('');
                }}
              >
                <Mail size={13} /> 커스텀 문구 승인 신청
              </button>
            </div>

            {/* Recipient & Sender */}
            <div className="snow-bday-input-row">
              <label className="snow-bday-field">
                <span>주인공 이름·별명 *</span>
                <input
                  type="text"
                  maxLength={14}
                  placeholder="예: 민지, 지훈이"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  required
                />
              </label>
              <label className="snow-bday-field">
                <span>보내는 사람</span>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="예: 절친 유진"
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                />
              </label>
            </div>

            {/* Message Picker or Custom Text */}
            {tab === 'instant' ? (
              <div className="snow-bday-section">
                <span className="snow-bday-label">축하 멘트 선택</span>
                <div className="snow-bday-chips">
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`snow-bday-chip ${templateId === t.id ? 'selected' : ''}`}
                      onClick={() => {
                        sound.playUiTick(680);
                        setTemplateId(t.id);
                      }}
                    >
                      {t.preview(previewName)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="snow-bday-section">
                <span className="snow-bday-label">커스텀 메시지 (검토 후 메일 승인 시 게시)</span>
                <textarea
                  rows={2}
                  maxLength={48}
                  placeholder="예: 민지야 우리 1000일 축하해! 올겨울도 같이 행복하자 ❄️"
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  className="snow-bday-textarea"
                />
                <span className="snow-bday-hint">
                  신청 시 운영팀 컨택 메일로 즉시 전송되어 승인/반려 후 전광판에 반영됩니다.
                </span>
              </div>
            )}

            {/* Background Preset OR Mini Drawing Canvas */}
            <div className="snow-bday-section">
              <div className="snow-bday-art-head">
                <span className="snow-bday-label">전광판 이미지</span>
                <div className="snow-bday-art-toggle">
                  <button
                    type="button"
                    className={artMode === 'preset' ? 'active' : ''}
                    onClick={() => setArtMode('preset')}
                  >
                    기본 일러스트
                  </button>
                  <button
                    type="button"
                    className={artMode === 'draw' ? 'active' : ''}
                    onClick={() => setArtMode('draw')}
                  >
                    <Palette size={12} /> 직접 그리기
                  </button>
                </div>
              </div>

              {artMode === 'preset' ? (
                <div className="snow-bday-presets">
                  {BG_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`snow-bday-preset ${bgPreset === p.id ? 'selected' : ''}`}
                      style={{ background: p.grad }}
                      onClick={() => {
                        sound.playUiTick(660);
                        setBgPreset(p.id);
                      }}
                    >
                      <span className="emoji">{p.emoji}</span>
                      <span className="name">{p.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="snow-bday-draw-wrap">
                  <canvas
                    ref={canvasRef}
                    width={310}
                    height={190}
                    className="snow-bday-canvas"
                    onPointerDown={onCanvasDown}
                    onPointerMove={onCanvasMove}
                    onPointerUp={onCanvasUp}
                    onPointerCancel={onCanvasUp}
                  />
                  <div className="snow-bday-draw-tools">
                    <div className="snow-bday-colors">
                      {DRAW_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`snow-bday-color-dot ${brushColor === c ? 'active' : ''}`}
                          style={{ background: c }}
                          onClick={() => setBrushColor(c)}
                          aria-label={`색상 ${c}`}
                        />
                      ))}
                    </div>
                    <div className="snow-bday-brush-btns">
                      <button
                        type="button"
                        className={brushSize === 4 ? 'active' : ''}
                        onClick={() => setBrushSize(4)}
                      >
                        가늘게
                      </button>
                      <button
                        type="button"
                        className={brushSize === 9 ? 'active' : ''}
                        onClick={() => setBrushSize(9)}
                      >
                        굵게
                      </button>
                      <button type="button" onClick={clearCanvas} title="지우기">
                        <Eraser size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {errorMsg && <div className="snow-bday-error">{errorMsg}</div>}

            <button type="submit" className="snow-bday-submit" disabled={submitting}>
              <Send size={15} />
              <span>
                {submitting
                  ? '전송 중...'
                  : tab === 'instant'
                    ? '전광판에 바로 띄우고 링크 복사하기 🎂'
                    : '컨택 메일로 커스텀 문구 승인 신청하기 📩'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
