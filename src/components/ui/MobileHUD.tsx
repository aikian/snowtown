import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Compass,
  Map as MapIcon,
  MessageCircle,
  Moon,
  RotateCcw,
  Share2,
  Sun,
  Sunset,
  Undo2,
  Volume2,
  VolumeX,
  Magnet,
  X,
  Users,
  Wifi,
  ArrowUp,
} from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { BLOCK_SHAPE_META, BLOCK_SHAPES } from '../../utils/blockShapes';
import { TimeOfDay } from '../../types/game';
import { sound } from '../../utils/sound';
import { ActionSVG, BlockShapeSVG, LeafEmblem } from './ACIcons';
import { EmoteChatDrawer } from './EmoteChatDrawer';
import { IglooGuideModal } from './IglooGuideModal';
import { CarveShapeModal } from './CarveShapeModal';
import { InviteModal } from './InviteModal';
import { ToastBanner } from './ToastBanner';
import { MiniMap } from './MiniMap';

const JOY_MAX_RADIUS = 48;

export const MobileHUD: React.FC = () => {
  const {
    mode,
    connected,
    roomCode,
    onlineServerPlayers,
    maxServerPlayers,
    myId,
    timeOfDay,
    players,
    contextAction,
    photoMode,
    placementUI,
    joyRef,
    cameraYawRef,
    cameraZoomRef,
    setTimeOfDay,
    setPhotoMode,
    pushToast,
    triggerPrimaryAction,
    triggerJump,
    rotatePlacement,
    tiltPlacement,
    setTiltPreset,
    adjustHeightPlacement,
    adjustReachPlacement,
    toggleSnapAssist,
    resetPlacementAngles,
    changeHeldBlockShape,
    undoNearestPlacedBlock,
    recenterCamera,
    dropCarrying,
  } = useGame();

  const [emoteOpen, setEmoteOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [diyExpanded, setDiyExpanded] = useState(true);
  const [muted, setMuted] = useState(false);
  const [joyVisual, setJoyVisual] = useState<{
    active: boolean;
    baseX: number;
    baseY: number;
    knobX: number;
    knobY: number;
  }>({ active: false, baseX: 90, baseY: 90, knobX: 0, knobY: 0 });

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const camPointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDist = useRef<number | null>(null);

  const me = players[myId];
  const isHoldingBlock = me?.carrying?.kind === 'snowblock';
  const playerCount = Object.keys(players).length;

  useEffect(() => {
    const clearAll = () => {
      joyPointerId.current = null;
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

  const cycleTime = () => {
    const order: TimeOfDay[] = ['morning', 'sunset', 'night'];
    const next = order[(order.indexOf(timeOfDay) + 1) % order.length];
    setTimeOfDay(next);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
  };

  const capturePhoto = () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    try {
      const link = document.createElement('a');
      link.download = `snowtown-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      sound.playPop(720);
      pushToast({ speaker: '카메라', title: '스노우타운 기념사진을 저장했어요!', accent: '#3ec495' });
    } catch {
      pushToast({ speaker: '카메라', title: '화면을 캡처해 추억을 남겨보세요!', accent: '#3ec495' });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    sound.unlock();
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isLeftZone = e.clientX < w * 0.45 && e.clientY > h * 0.22;

    if (isLeftZone && joyPointerId.current === null && !photoMode) {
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

    camPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (camPointers.current.size === 2) {
      const pts = Array.from(camPointers.current.values());
      lastPinchDist.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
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

    const prev = camPointers.current.get(e.pointerId);
    if (!prev) return;

    if (camPointers.current.size === 1) {
      const dx = e.clientX - prev.x;
      cameraYawRef.current -= dx * 0.0075;
    } else if (camPointers.current.size === 2) {
      camPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = Array.from(camPointers.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist.current !== null) {
        const diff = dist - lastPinchDist.current;
        cameraZoomRef.current = Math.max(0.62, Math.min(1.65, cameraZoomRef.current - diff * 0.003));
      }
      lastPinchDist.current = dist;
      return;
    }

    camPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === joyPointerId.current) {
      joyPointerId.current = null;
      joyRef.current = { x: 0, y: 0, active: false };
      setJoyVisual((prev) => ({ ...prev, active: false, knobX: 0, knobY: 0 }));
      return;
    }
    camPointers.current.delete(e.pointerId);
    if (camPointers.current.size < 2) {
      lastPinchDist.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    cameraZoomRef.current = Math.max(0.62, Math.min(1.65, cameraZoomRef.current + e.deltaY * 0.0008));
  };

  return (
    <div className="ac-hud-root">
      {/* Touch surface for movement joystick & camera orbit/pinch */}
      <div
        className="ac-touch-surface"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
        onWheel={handleWheel}
      />

      {/* Active Floating Joystick */}
      {joyVisual.active && !photoMode && (
        <div className="ac-joy-base" style={{ left: joyVisual.baseX, top: joyVisual.baseY }}>
          <div
            className="ac-joy-knob"
            style={{ transform: `translate(${joyVisual.knobX}px, ${joyVisual.knobY}px)` }}
          />
        </div>
      )}

      {/* Compact Resting Move Pad Hint (bottom-left corner — minimal footprint) */}
      {!joyVisual.active && !photoMode && (
        <div className="ac-joy-rest">
          <div className="ac-joy-rest-knob" />
          <span>이동</span>
        </div>
      )}

      {photoMode ? (
        <div className="ac-photo-bar">
          <button type="button" className="ac-btn mint" onClick={capturePhoto}>
            <Camera size={18} />
            <span>사진 저장</span>
          </button>
          <button type="button" className="ac-btn cream" onClick={() => setPhotoMode(false)}>
            <X size={18} />
            <span>나가기</span>
          </button>
        </div>
      ) : (
        <>
          {/* Ultra-Clean Single-Row Top Bar (ZERO wrapping, ZERO center clutter!) */}
          <div className="ac-hud-top">
            <div className="ac-top-left">
              <button
                type="button"
                className="ac-village-badge"
                onClick={() => setInviteOpen(true)}
                title="초대장 보내기"
              >
                {mode === 'local' ? <Wifi size={15} color="#2ea379" /> : <LeafEmblem size={16} />}
                <span className={`ac-live-dot ${mode !== 'solo' && connected ? 'on' : ''}`} />
                <span className="ac-code-text">
                  {mode === 'solo' ? 'SOLO' : mode === 'local' ? '네트워크' : '오픈서버'}
                </span>
                <span className="ac-member-count">
                  <Users size={11} />
                  {mode === 'server' ? `${onlineServerPlayers}/${maxServerPlayers}` : playerCount}
                </span>
              </button>

              <button
                type="button"
                className="ac-nook-icon accent-mint"
                onClick={() => setInviteOpen(true)}
                aria-label="초대장 공유하기"
                title="초대장 공유하기"
              >
                <Share2 size={15} />
              </button>
            </div>

            <div className="ac-top-right">
              <button type="button" className="ac-nook-icon" onClick={cycleTime} aria-label="시간대 전환">
                {timeOfDay === 'morning' && <Sun size={16} />}
                {timeOfDay === 'sunset' && <Sunset size={16} />}
                {timeOfDay === 'night' && <Moon size={16} />}
              </button>
              <button
                type="button"
                className={`ac-nook-icon ${showMap ? 'is-active' : ''}`}
                onClick={() => setShowMap((v) => !v)}
                aria-label="마을 지도"
              >
                <MapIcon size={16} />
              </button>
              <button type="button" className="ac-nook-icon" onClick={toggleMute} aria-label="소리">
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <button type="button" className="ac-nook-icon" onClick={() => setPhotoMode(true)} aria-label="포토 모드">
                <Camera size={16} />
              </button>
            </div>
          </div>

          <MiniMap visible={showMap} />
          <ToastBanner />

          {/* Slim Top-Docked Collapsible DIY Block Controls — Rich Full Freeform Options, ZERO center occlusion! */}
          {isHoldingBlock && (
            <div className={`ac-diy-top-dock ${diyExpanded ? '' : 'collapsed'}`}>
              <div className="ac-diy-bar-head">
                <span className="ac-diy-status">
                  {placementUI.snapAssist ? '자석' : '자유'} · 회전 {placementUI.rotDeg}° · 기울기{' '}
                  {placementUI.tiltDeg}° · 높이 +{placementUI.heightOffset.toFixed(1)}m · 거리{' '}
                  {placementUI.reachDist.toFixed(1)}m
                </span>
                <div className="ac-diy-head-btns">
                  <button
                    type="button"
                    className={`ac-mini-pill ${placementUI.snapAssist ? 'snap-on' : ''}`}
                    onClick={toggleSnapAssist}
                    title="자석 스냅 / 완전 자유 전환"
                  >
                    <Magnet size={12} />
                    <span>{placementUI.snapAssist ? '자석' : '자유'}</span>
                  </button>
                  <button
                    type="button"
                    className="ac-mini-pill"
                    onClick={resetPlacementAngles}
                    aria-label="각도 초기화"
                    title="각도·높이 초기화"
                  >
                    <RotateCcw size={12} />
                  </button>
                  <button
                    type="button"
                    className="ac-mini-pill"
                    onClick={() => setDiyExpanded((v) => !v)}
                    aria-label="블록 조절 접기 또는 펼치기"
                  >
                    {diyExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                </div>
              </div>

              {diyExpanded && (
                <>
                  <div className="ac-diy-controls-grid">
                    <div className="ac-diy-mini-grp">
                      <span className="ac-mini-lbl">회전</span>
                      <div className="ac-ctrl-pair">
                        <button type="button" onClick={() => rotatePlacement(-15)}>↺</button>
                        <button type="button" onClick={() => rotatePlacement(15)}>↻</button>
                        <button type="button" onClick={() => rotatePlacement(90)}>90°</button>
                      </div>
                    </div>

                    <div className="ac-diy-mini-grp">
                      <span className="ac-mini-lbl">기울기</span>
                      <div className="ac-ctrl-pair presets">
                        <button type="button" onClick={() => tiltPlacement(-10)}>−</button>
                        <button type="button" onClick={() => tiltPlacement(10)}>+</button>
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
                      <span className="ac-mini-lbl">높이</span>
                      <div className="ac-ctrl-pair">
                        <button type="button" onClick={() => adjustHeightPlacement(-0.26)}>▼</button>
                        <button type="button" onClick={() => adjustHeightPlacement(0.26)}>▲</button>
                      </div>
                    </div>

                    <div className="ac-diy-mini-grp">
                      <span className="ac-mini-lbl">거리</span>
                      <div className="ac-ctrl-pair">
                        <button type="button" onClick={() => adjustReachPlacement(-0.35)}>가깝게</button>
                        <button type="button" onClick={() => adjustReachPlacement(0.35)}>멀게</button>
                      </div>
                    </div>
                  </div>

                  <div className="ac-diy-bottom-row">
                    {BLOCK_SHAPES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`ac-shape-chip ${
                          me?.carrying?.kind === 'snowblock' && me.carrying.shape === s ? 'active' : ''
                        }`}
                        onClick={() => changeHeldBlockShape(s)}
                      >
                        <BlockShapeSVG shape={s} size={15} />
                        <span>{BLOCK_SHAPE_META[s].shortName}</span>
                      </button>
                    ))}
                    <button type="button" className="ac-shape-chip danger" onClick={dropCarrying}>
                      놓기
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Slim Right-Edge Mini Rail + Jump & Main Action (leaves center playfield 100% open!) */}
          <div className="ac-right-rail">
            <button type="button" className="ac-rail-btn" onClick={recenterCamera} aria-label="시점 정면">
              <Compass size={16} />
              <span>시점</span>
            </button>
            <button type="button" className="ac-rail-btn" onClick={() => setGuideOpen(true)} aria-label="가이드">
              <CircleDot size={16} />
              <span>가이드</span>
            </button>
            <button type="button" className="ac-rail-btn" onClick={undoNearestPlacedBlock} aria-label="회수">
              <Undo2 size={16} />
              <span>회수</span>
            </button>
            <button type="button" className="ac-rail-btn" onClick={() => setEmoteOpen(true)} aria-label="소통">
              <MessageCircle size={16} />
              <span>소통</span>
            </button>
          </div>

          <div className="ac-bottom-right-actions">
            <button
              type="button"
              className="ac-jump-btn"
              onClick={triggerJump}
              aria-label="점프"
              title="점프"
            >
              <ArrowUp size={20} />
              <span>점프</span>
            </button>

            <button
              type="button"
              className="ac-main-action"
              style={{ '--ac-action': contextAction.accent } as React.CSSProperties}
              onClick={triggerPrimaryAction}
            >
              <span className="ac-main-icon">
                <ActionSVG type={contextAction.type} size={26} />
              </span>
              <span className="ac-main-copy">
                <span className="ac-main-label">{contextAction.label}</span>
                {contextAction.subtext && (
                  <span className="ac-main-sub">{contextAction.subtext}</span>
                )}
              </span>
            </button>
          </div>
        </>
      )}

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <CarveShapeModal />
      <EmoteChatDrawer open={emoteOpen} onClose={() => setEmoteOpen(false)} />
      <IglooGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
};
