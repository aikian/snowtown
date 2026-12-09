import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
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
  CircleDot,
  Magnet,
  X,
  Users,
} from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { BLOCK_SHAPE_META, BLOCK_SHAPES } from '../../utils/blockShapes';
import { TimeOfDay } from '../../types/game';
import { sound } from '../../utils/sound';
import { ActionSVG, BlockShapeSVG, LeafEmblem } from './ACIcons';
import { EmoteChatDrawer } from './EmoteChatDrawer';
import { IglooGuideModal } from './IglooGuideModal';
import { CarveShapeModal } from './CarveShapeModal';
import { ToastBanner } from './ToastBanner';
import { MiniMap } from './MiniMap';

const JOY_MAX_RADIUS = 50;

export const MobileHUD: React.FC = () => {
  const {
    mode,
    connected,
    roomCode,
    myId,
    timeOfDay,
    players,
    snowmen,
    placedBlocks,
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
    rotatePlacement,
    setTiltPreset,
    adjustHeightPlacement,
    toggleSnapAssist,
    resetPlacementAngles,
    changeHeldBlockShape,
    undoNearestPlacedBlock,
    recenterCamera,
    dropCarrying,
  } = useGame();

  const [emoteOpen, setEmoteOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [showMap, setShowMap] = useState(false);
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

  // Guard against stuck touch controls on tab switch / blur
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

  const shareInvite = async () => {
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = mode === 'online' ? `${base}?room=${roomCode}` : base;
    const text =
      mode === 'online'
        ? `스노우타운 [${roomCode}] 마을로 놀러 와요! 같이 눈사람 만들고 이글루 지어요!`
        : '스노우타운 — 3D 동물의 숲 감성 눈사람 & 이글루 마을!';

    try {
      if (navigator.share) {
        await navigator.share({ title: '스노우타운', text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      pushToast({
        speaker: '초대장',
        title: mode === 'online' ? `방 [${roomCode}] 초대 링크를 복사했어요!` : '마을 링크를 복사했어요!',
        subtitle: '친구에게 보내면 바로 같은 마을로 합류해요.',
        accent: '#4db8e8',
      });
    } catch {
      pushToast({ speaker: '마을 코드', title: `현재 방 코드: ${roomCode}`, accent: '#4db8e8' });
    }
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
    const isLeftZone = e.clientX < w * 0.46 && e.clientY > h * 0.2;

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
        <div
          className="ac-joy-base"
          style={{ left: joyVisual.baseX, top: joyVisual.baseY }}
        >
          <div
            className="ac-joy-knob"
            style={{
              transform: `translate(${joyVisual.knobX}px, ${joyVisual.knobY}px)`,
            }}
          />
        </div>
      )}

      {/* Persistent Resting Move Pad Hint (bottom-left) */}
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
          {/* Single-Row NookPhone Top Bar */}
          <div className="ac-hud-top">
            <div className="ac-top-left">
              <div className="ac-village-badge">
                <LeafEmblem size={17} />
                <span className={`ac-live-dot ${mode === 'online' && connected ? 'on' : ''}`} />
                <span className="ac-code-text">{mode === 'online' ? roomCode : 'SOLO'}</span>
                <span className="ac-member-count">
                  <Users size={12} />
                  {playerCount}
                </span>
              </div>

              <button
                type="button"
                className="ac-nook-icon accent-sky"
                onClick={shareInvite}
                aria-label="친구 초대"
                title="친구 초대"
              >
                <Share2 size={16} />
              </button>

              <div className="ac-counter-chip" aria-label="마을 현황">
                <span>눈사람 {snowmen.length}</span>
                <span className="ac-dot-sep" />
                <span>블록 {placedBlocks.length}</span>
              </div>
            </div>

            <div className="ac-top-right">
              <button
                type="button"
                className="ac-nook-icon"
                onClick={cycleTime}
                aria-label="시간대 전환"
                title="시간대 전환"
              >
                {timeOfDay === 'morning' && <Sun size={17} />}
                {timeOfDay === 'sunset' && <Sunset size={17} />}
                {timeOfDay === 'night' && <Moon size={17} />}
              </button>
              <button
                type="button"
                className={`ac-nook-icon ${showMap ? 'is-active' : ''}`}
                onClick={() => setShowMap((v) => !v)}
                aria-label="미니맵"
                title="마을 지도"
              >
                <MapIcon size={17} />
              </button>
              <button
                type="button"
                className="ac-nook-icon"
                onClick={toggleMute}
                aria-label="소리 켜기 또는 끄기"
                title="소리"
              >
                {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
              <button
                type="button"
                className="ac-nook-icon"
                onClick={() => setPhotoMode(true)}
                aria-label="포토 모드"
                title="포토 모드"
              >
                <Camera size={17} />
              </button>
            </div>
          </div>

          <MiniMap visible={showMap} />
          <ToastBanner />

          {/* Animal Crossing DIY Workbench Dock (when holding a snow block!) */}
          {isHoldingBlock && (
            <div className="ac-diy-dock">
              <div className="ac-diy-top-row">
                <div className="ac-ctrl-cluster">
                  <span className="ac-ctrl-tag">회전 {placementUI.rotDeg}°</span>
                  <div className="ac-ctrl-pair">
                    <button type="button" onClick={() => rotatePlacement(-15)}>↺</button>
                    <button type="button" onClick={() => rotatePlacement(15)}>↻</button>
                  </div>
                </div>

                <div className="ac-ctrl-cluster">
                  <span className="ac-ctrl-tag">기울기 {placementUI.tiltDeg}°</span>
                  <div className="ac-ctrl-pair presets">
                    <button
                      type="button"
                      className={placementUI.tiltDeg === 0 ? 'on' : ''}
                      onClick={() => setTiltPreset(0)}
                    >
                      직립
                    </button>
                    <button
                      type="button"
                      className={placementUI.tiltDeg === 25 ? 'on' : ''}
                      onClick={() => setTiltPreset(25)}
                    >
                      벽
                    </button>
                    <button
                      type="button"
                      className={placementUI.tiltDeg === 50 ? 'on' : ''}
                      onClick={() => setTiltPreset(50)}
                    >
                      지붕
                    </button>
                  </div>
                </div>

                <div className="ac-ctrl-cluster">
                  <span className="ac-ctrl-tag">높이 +{placementUI.heightOffset.toFixed(1)}</span>
                  <div className="ac-ctrl-pair">
                    <button type="button" onClick={() => adjustHeightPlacement(-0.26)}>▼</button>
                    <button type="button" onClick={() => adjustHeightPlacement(0.26)}>▲</button>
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
                    <BlockShapeSVG shape={s} size={18} />
                    <span>{BLOCK_SHAPE_META[s].shortName}</span>
                  </button>
                ))}

                <button
                  type="button"
                  className={`ac-shape-chip ${placementUI.snapAssist ? 'snap-on' : ''}`}
                  onClick={toggleSnapAssist}
                  title="자석 정렬 스냅"
                >
                  <Magnet size={14} />
                </button>

                <button
                  type="button"
                  className="ac-shape-chip"
                  onClick={resetPlacementAngles}
                  aria-label="각도 초기화"
                  title="각도 초기화"
                >
                  <RotateCcw size={14} />
                </button>

                <button type="button" className="ac-shape-chip danger" onClick={dropCarrying}>
                  놓기
                </button>
              </div>
            </div>
          )}

          {/* Bottom-Right NookPhone App Cluster + Juicy Smart Main Button */}
          <div className="ac-right-cluster">
            <div className="ac-app-row">
              <button
                type="button"
                className="ac-app-btn"
                onClick={recenterCamera}
                aria-label="카메라 정면"
                title="시점 정면"
              >
                <Compass size={18} />
                <span>시점</span>
              </button>
              <button
                type="button"
                className="ac-app-btn"
                onClick={() => setGuideOpen(true)}
                aria-label="이글루 가이드"
              >
                <CircleDot size={18} />
                <span>가이드</span>
              </button>
              <button
                type="button"
                className="ac-app-btn"
                onClick={undoNearestPlacedBlock}
                aria-label="블록 회수"
              >
                <Undo2 size={18} />
                <span>회수</span>
              </button>
              <button
                type="button"
                className="ac-app-btn"
                onClick={() => setEmoteOpen(true)}
                aria-label="소통과 이모트"
              >
                <MessageCircle size={18} />
                <span>소통</span>
              </button>
            </div>

            <button
              type="button"
              className="ac-main-action"
              style={{ '--ac-action': contextAction.accent } as React.CSSProperties}
              onClick={triggerPrimaryAction}
            >
              <span className="ac-main-icon">
                <ActionSVG type={contextAction.type} size={28} />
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

      <CarveShapeModal />
      <EmoteChatDrawer open={emoteOpen} onClose={() => setEmoteOpen(false)} />
      <IglooGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
};
