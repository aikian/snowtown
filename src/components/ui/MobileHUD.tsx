import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Eraser,
  Magnet,
  Pencil,
  Repeat,
  RotateCcw,
  RotateCw,
  Share2,
  Undo2,
  Users,
  Wifi,
  LogOut,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { BLOCK_SHAPE_META, BLOCK_SHAPES } from '../../utils/blockShapes';
import { sound } from '../../utils/sound';
import { ActionSVG, BlockShapeSVG, LeafEmblem } from './ACIcons';
import { CarveShapeModal } from './CarveShapeModal';
import { InviteModal } from './InviteModal';
import { ToastBanner } from './ToastBanner';

const JOY_MAX_RADIUS = 48;

const SNOW_BRUSH_COLORS = [
  { color: '#6cb8eb', label: '아이스블루' },
  { color: '#ff6b93', label: '딸기' },
  { color: '#36d39e', label: '민트' },
  { color: '#ffca45', label: '레몬' },
  { color: '#a78bfa', label: '라벤더' },
  { color: '#6e4d3a', label: '코코아' },
];

const SNOW_BRUSH_SIZES = [
  { size: 0.16, label: '가는' },
  { size: 0.28, label: '보통' },
  { size: 0.44, label: '굵은' },
];

export const MobileHUD: React.FC = () => {
  const {
    mode,
    connected,
    roomLabel,
    myId,
    players,
    contextAction,
    nearbyPlacedBlockId,
    snowHitFlashUntil,
    drawMode,
    drawColor,
    drawSize,
    placementUI,
    joyRef,
    cameraYawRef,
    cameraPitchRef,
    cameraZoomRef,
    tapPlaceRef,
    tapAdRef,
    drawStrokeQueueRef,
    setDrawMode,
    setDrawColor,
    setDrawSize,
    undoSnowDrawStroke,
    clearSnowDrawing,
    openAboutPage,
    triggerPrimaryAction,
    triggerJump,
    rotatePlacement,
    tiltPlacement,
    setTiltPreset,
    cycleTiltQuick,
    adjustHeightPlacement,
    nudgePlacementSide,
    nudgePlacementForward,
    cycleAttachMode,
    toggleSnapAssist,
    resetPlacementAngles,
    changeHeldBlockShape,
    undoNearestPlacedBlock,
    dropCarrying,
    sendChat,
  } = useGame();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [roomInfoOpen, setRoomInfoOpen] = useState(false);
  // 짧은 채팅: 한 번에 5자까지, 창을 열어둔 채 끊어서 여러 번 보내기
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const chatInputRef = useRef<HTMLInputElement>(null);
  const chatComposingRef = useRef(false);
  const CHAT_MAX = 5;
  const clipChat = (t: string) => Array.from(t).slice(0, CHAT_MAX).join('');
  const submitChat = () => {
    const t = clipChat(chatText).trim();
    if (!t) return;
    sendChat(t);
    sound.playUiTick(760);
    setChatText('');
    window.setTimeout(() => chatInputRef.current?.focus(), 0);
  };
  useEffect(() => {
    if (chatOpen) window.setTimeout(() => chatInputRef.current?.focus(), 60);
  }, [chatOpen]);
  // 방 정보 창: 바깥(게임 화면 등)을 누르면 닫기
  useEffect(() => {
    if (!roomInfoOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t && (t.closest('.snow-room-popover') || t.closest('.ac-village-badge'))) return;
      setRoomInfoOpen(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [roomInfoOpen]);
  useEffect(() => {
    document.body.classList.toggle('room-pop-open', roomInfoOpen);
    return () => document.body.classList.remove('room-pop-open');
  }, [roomInfoOpen]);
  // Collapsed by default so the screen stays ultra-clean! Expand only when fine-tuning angles/shapes.
  const [diyExpanded, setDiyExpanded] = useState(false);
  const [hitSplatActive, setHitSplatActive] = useState(false);

  useEffect(() => {
    const remaining = snowHitFlashUntil - Date.now();
    if (remaining <= 0) {
      setHitSplatActive(false);
      return;
    }
    setHitSplatActive(true);
    const t = window.setTimeout(() => setHitSplatActive(false), remaining);
    return () => window.clearTimeout(t);
  }, [snowHitFlashUntil]);

  const [joyVisual, setJoyVisual] = useState<{
    active: boolean;
    baseX: number;
    baseY: number;
    knobX: number;
    knobY: number;
  }>({ active: false, baseX: 90, baseY: 90, knobX: 0, knobY: 0 });

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const drawPointerId = useRef<number | null>(null);
  const drawStrokeIdRef = useRef<string>('');
  const drawPinchPointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const camPointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const tapCandidate = useRef<{ id: number; startX: number; startY: number; startTime: number; moved: boolean } | null>(null);
  const tapSeqRef = useRef(0);
  const lastPinchDist = useRef<number | null>(null);

  const me = players[myId];
  const isHoldingBlock = me?.carrying?.kind === 'snowblock';
  const pouchCount = me?.carrying?.kind === 'snowblock' ? (me.carrying.count ?? 1) : 0;
  const heldShape = me?.carrying?.kind === 'snowblock' ? me.carrying.shape : placementUI.selectedShape;
  const playerCount = Object.keys(players).filter((k) => !k.startsWith('npc-')).length;

  useEffect(() => {
    if (!isHoldingBlock) setDiyExpanded(false);
  }, [isHoldingBlock]);

  useEffect(() => {
    const clearAll = () => {
      joyPointerId.current = null;
      drawPointerId.current = null;
      tapCandidate.current = null;
      camPointers.current.clear();
      lastPinchDist.current = null;
      joyRef.current = { x: 0, y: 0, active: false };
      setJoyVisual((prev) => ({ ...prev, active: false, knobX: 0, knobY: 0 }));
    };
    window.addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', clearAll);
    return () => {
      window.removeEventListener('blur', clearAll);
      document.removeEventListener('visibilitychange', clearAll);
    };
  }, [joyRef]);

  const pushDrawPoint = (clientX: number, clientY: number, isStart = false) => {
    const ndcX = (clientX / window.innerWidth) * 2 - 1;
    const ndcY = -(clientY / window.innerHeight) * 2 + 1;
    drawStrokeQueueRef.current.push({ ndcX, ndcY, isStart, strokeId: drawStrokeIdRef.current });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    sound.unlock();
    const w = window.innerWidth;
    const h = window.innerHeight;

    // Snow Floor Finger Drawing Mode: 1-finger drag paints smoothly; 2-finger pinch zooms/rotates!
    if (drawMode) {
      drawPinchPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture(e.pointerId);
      if (drawPinchPointers.current.size === 1) {
        drawPointerId.current = e.pointerId;
        drawStrokeIdRef.current = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        pushDrawPoint(e.clientX, e.clientY, true);
      } else if (drawPinchPointers.current.size === 2) {
        // Second finger down -> switch cleanly to 2-finger pinch zoom/orbit without stray dots!
        drawPointerId.current = null;
        const pts = Array.from(drawPinchPointers.current.values());
        lastPinchDist.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
      return;
    }

    const isLeftZone = e.clientX < w * 0.42 && e.clientY > h * 0.52;

    if (isLeftZone && joyPointerId.current === null) {
      joyPointerId.current = e.pointerId;
      joyOrigin.current = { x: e.clientX, y: e.clientY };
      joyRef.current = { x: 0, y: 0, active: true };
      setJoyVisual({
        active: true,
        baseX: e.clientX,
        baseY: e.clientY,
        knobX: 0,
        knobY: 0,
      });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Track clean tap for Block Placement OR clicking 3D Billboards / Sky Ads!
    if (camPointers.current.size === 0) {
      tapCandidate.current = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: performance.now(),
        moved: false,
      };
    }

    camPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (camPointers.current.size === 2) {
      tapCandidate.current = null;
      const pts = Array.from(camPointers.current.values());
      lastPinchDist.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawMode) {
      if (drawPinchPointers.current.has(e.pointerId)) {
        const prev = drawPinchPointers.current.get(e.pointerId)!;
        drawPinchPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (drawPinchPointers.current.size >= 2) {
          const pts = Array.from(drawPinchPointers.current.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (lastPinchDist.current !== null) {
            const diff = dist - lastPinchDist.current;
            cameraZoomRef.current = Math.max(0.55, Math.min(2.1, cameraZoomRef.current - diff * 0.003));
          }
          lastPinchDist.current = dist;
          cameraYawRef.current -= (e.clientX - prev.x) * 0.003;
          return;
        }
      }
      if (e.pointerId === drawPointerId.current) {
        pushDrawPoint(e.clientX, e.clientY, false);
      }
      return;
    }

    if (e.pointerId === joyPointerId.current) {
      const dx = e.clientX - joyOrigin.current.x;
      const dy = e.clientY - joyOrigin.current.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, JOY_MAX_RADIUS);
      const nx = dist > 0.01 ? (dx / dist) * (clamped / JOY_MAX_RADIUS) : 0;
      const ny = dist > 0.01 ? (dy / dist) * (clamped / JOY_MAX_RADIUS) : 0;

      joyRef.current = { x: nx, y: ny, active: true };
      setJoyVisual((prev) => ({
        ...prev,
        knobX: nx * JOY_MAX_RADIUS,
        knobY: ny * JOY_MAX_RADIUS,
      }));
      return;
    }

    if (tapCandidate.current && tapCandidate.current.id === e.pointerId) {
      const movedDist = Math.hypot(
        e.clientX - tapCandidate.current.startX,
        e.clientY - tapCandidate.current.startY
      );
      if (movedDist > 12) {
        tapCandidate.current.moved = true;
      }
    }

    const prev = camPointers.current.get(e.pointerId);
    if (!prev) return;

    if (camPointers.current.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      cameraYawRef.current -= dx * 0.0072;
      // Full upward sky-gazing range (-0.58 rad looks high into the sky at the cruising blimp & aurora!)
      cameraPitchRef.current = Math.max(-0.58, Math.min(1.32, cameraPitchRef.current + dy * 0.0062));
    } else if (camPointers.current.size === 2) {
      camPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = Array.from(camPointers.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist.current !== null) {
        const diff = dist - lastPinchDist.current;
        cameraZoomRef.current = Math.max(0.58, Math.min(1.75, cameraZoomRef.current - diff * 0.003));
      }
      lastPinchDist.current = dist;
      return;
    }

    camPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawPinchPointers.current.has(e.pointerId)) {
      drawPinchPointers.current.delete(e.pointerId);
      if (drawPinchPointers.current.size < 2) {
        lastPinchDist.current = null;
      }
    }
    if (e.pointerId === drawPointerId.current) {
      drawPointerId.current = null;
      return;
    }

    if (e.pointerId === joyPointerId.current) {
      joyPointerId.current = null;
      joyRef.current = { x: 0, y: 0, active: false };
      setJoyVisual((prev) => ({ ...prev, active: false, knobX: 0, knobY: 0 }));
      return;
    }

    // Fire direct screen-tap placement (if holding block) OR 3D billboard/ad click!
    if (
      tapCandidate.current &&
      tapCandidate.current.id === e.pointerId &&
      !tapCandidate.current.moved &&
      performance.now() - tapCandidate.current.startTime < 340
    ) {
      const ndcX = (e.clientX / window.innerWidth) * 2 - 1;
      const ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
      tapSeqRef.current += 1;
      if (isHoldingBlock) {
        tapPlaceRef.current = { ndcX, ndcY, seq: tapSeqRef.current };
      } else {
        tapAdRef.current = { ndcX, ndcY, seq: tapSeqRef.current };
      }
    }
    if (tapCandidate.current?.id === e.pointerId) {
      tapCandidate.current = null;
    }

    camPointers.current.delete(e.pointerId);
    if (camPointers.current.size < 2) {
      lastPinchDist.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    cameraZoomRef.current = Math.max(0.58, Math.min(1.75, cameraZoomRef.current + e.deltaY * 0.0008));
  };

  return (
    <div className="ac-hud-root">
      {/* Comedic Frost Screen-Splat Overlay when struck by a friend's snowball! */}
      {hitSplatActive && (
        <div key={snowHitFlashUntil} className="ac-snow-hit-overlay" aria-hidden="true">
          <div className="ac-splat-blob b1" />
          <div className="ac-splat-blob b2" />
          <div className="ac-splat-blob b3" />
          <div className="ac-splat-blob b4" />
        </div>
      )}

      {/* Fullscreen Touch Surface */}
      <div
        className={`ac-touch-surface ${drawMode ? 'draw-cursor' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
        onWheel={handleWheel}
      />

      {/* Active Floating Joystick */}
      {joyVisual.active && !drawMode && (
        <div className="ac-joy-base" style={{ left: joyVisual.baseX, top: joyVisual.baseY }}>
          <div
            className="ac-joy-knob"
            style={{ transform: `translate(${joyVisual.knobX}px, ${joyVisual.knobY}px)` }}
          />
        </div>
      )}

      {/* Minimal Bottom-Left Move Pad Hint */}
      {!joyVisual.active && !drawMode && (
        <div className="ac-joy-rest">
          <div className="ac-joy-rest-knob" />
          <span>이동</span>
        </div>
      )}

      {/* Ultra-Clean Top Bar: Share & Drawing (Left) + Clickable Server Room Badge (Top-Right) */}
      <div className="ac-hud-top">
        <div className="ac-top-left">
          <button
            type="button"
            className="ac-nook-icon accent-mint"
            onClick={() => {
              setRoomInfoOpen(false);
              setInviteOpen(true);
            }}
            aria-label="초대장 공유하기"
            title="초대장 공유하기"
          >
            <Share2 size={15} />
          </button>

          <button
            type="button"
            className={`ac-nook-icon ${drawMode ? 'is-active' : ''}`}
            onClick={() => {
              sound.playUiTick(drawMode ? 480 : 720);
              setRoomInfoOpen(false);
              setChatOpen(false);
              setDrawMode(!drawMode);
            }}
            aria-label="눈 바닥 그림 그리기"
            title="눈 바닥 그림 그리기"
          >
            <Pencil size={15} />
          </button>

          <button
            type="button"
            className={`ac-nook-icon ${chatOpen ? 'is-active' : ''}`}
            onClick={() => {
              sound.playUiTick(chatOpen ? 480 : 720);
              setRoomInfoOpen(false);
              if (drawMode) setDrawMode(false);
              setChatOpen((v) => !v);
            }}
            aria-label="말풍선 채팅"
            title="말풍선 채팅"
          >
            <MessageCircle size={15} />
          </button>
        </div>

        <div className="ac-top-right snow-room-anchor">
          <button
            type="button"
            className="ac-village-badge"
            onClick={() => {
              sound.playUiTick(680);
              setRoomInfoOpen((v) => !v);
            }}
            aria-expanded={roomInfoOpen}
            title="현재 방 위치 보기"
          >
            {mode === 'local' ? <Wifi size={15} color="#2ea379" /> : <LeafEmblem size={16} />}
            <span className={`ac-live-dot ${mode !== 'solo' && connected ? 'on' : ''}`} />
            <span className="ac-code-text">
              {mode === 'solo' ? 'SOLO' : mode === 'local' ? '네트워크' : '오픈서버'}
            </span>
            {mode === 'local' && (
              <span className="ac-member-count">
                <Users size={11} />
                {playerCount}
              </span>
            )}
          </button>

          {roomInfoOpen && (
            <div className="snow-room-popover" role="dialog" aria-label="현재 입장 방 정보">
              <div className="snow-room-pop-eyebrow">현재 접속 중인 마을</div>
              <div className="snow-room-pop-title">
                {mode === 'solo'
                  ? '혼자 마을 산책'
                  : mode === 'local'
                    ? '같은 와이파이·핫스팟 방'
                    : `오픈서버 · ${roomLabel || '1번 방'}`}
              </div>
              <p className="snow-room-pop-desc">
                {mode === 'server'
                  ? '초대장 링크로 들어온 친구는 정원이 여유 있는 한 지금 이 방으로 바로 합류해요.'
                  : mode === 'local'
                    ? '같은 와이파이·핫스팟 친구들과 실시간으로 함께 놀고 있어요.'
                    : '내 기기에서 쾌적하게 혼자 즐기는 산책 모드예요.'}
              </p>
              <div className="snow-room-pop-actions">
                <button
                  type="button"
                  className="snow-room-pop-btn primary"
                  onClick={() => {
                    setRoomInfoOpen(false);
                    setInviteOpen(true);
                  }}
                >
                  <Share2 size={13} />
                  <span>초대하기</span>
                </button>
                <button
                  type="button"
                  className="snow-room-pop-btn"
                  onClick={() => {
                    setRoomInfoOpen(false);
                    openAboutPage();
                  }}
                >
                  <span>소개</span>
                </button>
              </div>
              <button
                type="button"
                className="snow-room-pop-leave"
                onClick={() => {
                  setRoomInfoOpen(false);
                  // 연결을 깔끔히 끊고 첫 화면(로비)으로
                  window.location.href = window.location.pathname;
                }}
              >
                <LogOut size={13} />
                <span>{mode === 'solo' ? '처음 화면으로' : '마을 나가기'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <ToastBanner offsetBelowBar={isHoldingBlock || drawMode} />

      {/* Smooth Finger Snow Sketching Bar (6 colors + 3 sizes + Undo + 2-finger zoom!) */}
      {chatOpen && !drawMode && (
        <form
          className="ac-chat-bar"
          onSubmit={(e) => {
            e.preventDefault();
            if (!chatComposingRef.current) submitChat();
          }}
        >
          <input
            ref={chatInputRef}
            className="ac-chat-input"
            value={chatText}
            placeholder="5자까지 · 끊어서 여러 번!"
            enterKeyHint="send"
            autoComplete="off"
            onCompositionStart={() => (chatComposingRef.current = true)}
            onCompositionEnd={(e) => {
              chatComposingRef.current = false;
              setChatText(clipChat((e.target as HTMLInputElement).value));
            }}
            onChange={(e) => {
              const v = e.target.value;
              // 한글 조합 중에는 자르지 않고, 조합이 끝나면 5자로 맞춤
              setChatText(chatComposingRef.current ? v : clipChat(v));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setChatOpen(false);
            }}
          />
          <span className={`ac-chat-count ${Array.from(chatText).length > CHAT_MAX ? 'over' : ''}`}>
            {Math.min(CHAT_MAX, Array.from(chatText).length)}/{CHAT_MAX}
          </span>
          <button type="submit" className="ac-chat-send" aria-label="보내기" disabled={!chatText.trim()}>
            <Send size={15} />
          </button>
          <button type="button" className="ac-chat-close" aria-label="채팅 닫기" onClick={() => setChatOpen(false)}>
            <X size={15} />
          </button>
        </form>
      )}

      {drawMode && (
        <div className="ac-draw-bar">
          <span className="ac-draw-hint">한 손가락으로 눈밭 그림 · 두 손가락으로 확대/회전</span>
          <div className="ac-draw-tools">
            <div className="ac-draw-swatches">
              {SNOW_BRUSH_COLORS.map((b) => (
                <button
                  key={b.color}
                  type="button"
                  aria-label={b.label}
                  className={`ac-draw-swatch ${drawColor === b.color ? 'active' : ''}`}
                  style={{ background: b.color }}
                  onClick={() => {
                    sound.playUiTick(660);
                    setDrawColor(b.color);
                  }}
                />
              ))}
            </div>
            <div className="ac-draw-sizes">
              {SNOW_BRUSH_SIZES.map((sz) => (
                <button
                  key={sz.label}
                  type="button"
                  className={`ac-draw-size-btn ${drawSize === sz.size ? 'active' : ''}`}
                  onClick={() => {
                    sound.playUiTick(620);
                    setDrawSize(sz.size);
                  }}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ac-draw-row-actions">
            <button type="button" className="ac-mini-pill" onClick={undoSnowDrawStroke} title="직전 선 되돌리기">
              <Undo2 size={12} />
              <span>되돌리기</span>
            </button>
            <button type="button" className="ac-mini-pill" onClick={clearSnowDrawing} title="전체 지우기">
              <Eraser size={12} />
              <span>전체 지우기</span>
            </button>
            <button
              type="button"
              className="ac-mini-pill snap-on"
              onClick={() => {
                sound.playUiTick(600);
                setDrawMode(false);
              }}
            >
              <Check size={12} />
              <span>완료</span>
            </button>
          </div>
        </div>
      )}

      {/* Ultra-Slim Block Pouch Bar — Collapsed by Default (1 row!), Expands Only When Fine-Tuning */}
      {isHoldingBlock && !drawMode && (
        <div className={`ac-diy-top-dock ${diyExpanded ? '' : 'collapsed'}`}>
          <div className="ac-diy-bar-head">
            <span className="ac-pouch-badge">
              <BlockShapeSVG shape={heldShape} size={14} />
              <span>
                {BLOCK_SHAPE_META[heldShape].shortName} ×{pouchCount}
              </span>
            </span>

            <button
              type="button"
              className="ac-mini-pill ac-shape-cycle"
              onClick={() => {
                const i = BLOCK_SHAPES.indexOf(heldShape);
                changeHeldBlockShape(BLOCK_SHAPES[(i + 1) % BLOCK_SHAPES.length]);
              }}
              title="블록 모양 바꾸기 (직선 → 곡선 → 경사 → 아치 → 창문 → 돔캡)"
              aria-label="블록 모양 바꾸기"
            >
              <Repeat size={12} />
              <span>모양</span>
            </button>

            <div className="ac-diy-head-btns">
              <button
                type="button"
                className={`ac-mini-pill ${placementUI.attachMode !== 'auto' ? 'snap-on' : ''}`}
                onClick={cycleAttachMode}
                title="붙이는 방향: 자동 → 옆 → 앞뒤 → 위"
              >
                <span>
                  {{ auto: '자동', side: '옆', front: '앞뒤', top: '위' }[placementUI.attachMode]}
                </span>
              </button>
              <button
                type="button"
                className="ac-mini-pill"
                onClick={() => rotatePlacement(45)}
                title="45° 회전"
              >
                <RotateCw size={12} />
                <span>{placementUI.rotDeg}°</span>
              </button>
              <button
                type="button"
                className={`ac-mini-pill ${placementUI.tiltDeg > 0 ? 'snap-on' : ''}`}
                onClick={cycleTiltQuick}
                title="기울기 순환 (0° / 25° / 50°)"
              >
                <span>기울기 {placementUI.tiltDeg}°</span>
              </button>
              <button
                type="button"
                className="ac-mini-pill"
                onClick={() => setDiyExpanded((v) => !v)}
                aria-label="세부 조절 열기"
                title="세부 조절"
              >
                {diyExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            </div>
          </div>

          {diyExpanded && (
            <>
              <div className="ac-diy-controls-grid">
                <div className="ac-diy-mini-grp">
                  <span className="ac-mini-lbl">회전</span>
                  <div className="ac-ctrl-pair">
                    <button type="button" onClick={() => rotatePlacement(-15)}>
                      ↺
                    </button>
                    <button type="button" onClick={() => rotatePlacement(15)}>
                      ↻
                    </button>
                    <button type="button" onClick={() => rotatePlacement(90)}>
                      90°
                    </button>
                  </div>
                </div>

                <div className="ac-diy-mini-grp">
                  <span className="ac-mini-lbl">기울기</span>
                  <div className="ac-ctrl-pair presets">
                    <button type="button" onClick={() => tiltPlacement(-10)}>
                      −
                    </button>
                    <button type="button" onClick={() => tiltPlacement(10)}>
                      +
                    </button>
                    <button
                      type="button"
                      className={placementUI.tiltDeg === 0 ? 'on' : ''}
                      onClick={() => setTiltPreset(0)}
                    >
                      0°
                    </button>
                    <button
                      type="button"
                      className={placementUI.tiltDeg === 25 ? 'on' : ''}
                      onClick={() => setTiltPreset(25)}
                    >
                      25°
                    </button>
                    <button
                      type="button"
                      className={placementUI.tiltDeg === 50 ? 'on' : ''}
                      onClick={() => setTiltPreset(50)}
                    >
                      50°
                    </button>
                  </div>
                </div>

                <div className="ac-diy-mini-grp">
                  <span className="ac-mini-lbl">엇갈림</span>
                  <div className="ac-ctrl-pair">
                    <button
                      type="button"
                      onClick={() => nudgePlacementSide(-1)}
                      title="왼쪽으로 반 칸 이동"
                    >
                      ◀ ½
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgePlacementSide(1)}
                      title="오른쪽으로 반 칸 이동"
                    >
                      ½ ▶
                    </button>
                  </div>
                </div>

                <div className="ac-diy-mini-grp">
                  <span className="ac-mini-lbl">앞뒤</span>
                  <div className="ac-ctrl-pair">
                    <button type="button" onClick={() => nudgePlacementForward(1)} title="앞으로 반 칸 이동">
                      앞 ½
                    </button>
                    <button type="button" onClick={() => nudgePlacementForward(-1)} title="뒤로 반 칸 이동">
                      뒤 ½
                    </button>
                  </div>
                </div>

                <div className="ac-diy-mini-grp">
                  <span className="ac-mini-lbl">높이</span>
                  <div className="ac-ctrl-pair">
                    <button type="button" onClick={() => adjustHeightPlacement(-0.26)}>
                      ▼
                    </button>
                    <button type="button" onClick={() => adjustHeightPlacement(0.26)}>
                      ▲
                    </button>
                  </div>
                </div>

                <div className="ac-diy-mini-grp">
                  <button
                    type="button"
                    className={`ac-mini-pill ${placementUI.snapAssist ? 'snap-on' : ''}`}
                    onClick={toggleSnapAssist}
                  >
                    <Magnet size={11} />
                    <span>{placementUI.snapAssist ? '자석' : '자유'}</span>
                  </button>
                  <button
                    type="button"
                    className="ac-mini-pill"
                    onClick={resetPlacementAngles}
                    aria-label="초기화"
                  >
                    <RotateCcw size={11} />
                  </button>
                </div>
              </div>

              <div className="ac-diy-bottom-row">
                {BLOCK_SHAPES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`ac-shape-chip ${heldShape === s ? 'active' : ''}`}
                    onClick={() => changeHeldBlockShape(s)}
                  >
                    <BlockShapeSVG shape={s} size={14} />
                    <span>{BLOCK_SHAPE_META[s].shortName}</span>
                  </button>
                ))}
                <button type="button" className="ac-shape-chip danger" onClick={dropCarrying}>
                  1개 내려놓기
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Bottom-Center: Contextual 회수 Stacked Cleanly ABOVE Main Action Pill! */}
      {!drawMode && (
        <>
          <div className="ac-bottom-center-actions">
            {nearbyPlacedBlockId && (
              <button
                type="button"
                className="ac-retrieve-pill"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  undoNearestPlacedBlock();
                }}
                aria-label="가까운 눈 블록 회수"
              >
                <Undo2 size={14} />
                <span>가까운 블록 회수</span>
              </button>
            )}

            <button
              type="button"
              className="ac-main-action"
              style={{ '--ac-action': contextAction.accent } as React.CSSProperties}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                triggerPrimaryAction();
              }}
            >
              <span className="ac-main-icon">
                <ActionSVG type={contextAction.type} size={25} />
              </span>
              <span className="ac-main-copy">
                <span className="ac-main-label">{contextAction.label}</span>
                {contextAction.subtext && (
                  <span className="ac-main-sub">{contextAction.subtext}</span>
                )}
              </span>
            </button>
          </div>

          {/* Bottom-Right Dedicated Jump Button (instant multi-touch pointerDown so you can jump while moving!) */}
          <div className="ac-bottom-right-jump">
            <button
              type="button"
              className="ac-jump-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                triggerJump();
              }}
              aria-label="점프"
              title="점프"
            >
              <ArrowUp size={21} />
              <span>점프</span>
            </button>
          </div>
        </>
      )}

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <CarveShapeModal />
    </div>
  );
};
