import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Magnet,
  RotateCcw,
  Share2,
  Undo2,
  Users,
  Wifi,
} from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { BLOCK_SHAPE_META, BLOCK_SHAPES } from '../../utils/blockShapes';
import { sound } from '../../utils/sound';
import { ActionSVG, BlockShapeSVG, LeafEmblem } from './ACIcons';
import { CarveShapeModal } from './CarveShapeModal';
import { InviteModal } from './InviteModal';
import { ToastBanner } from './ToastBanner';
import { SnowmanLeaderboard } from './SnowmanLeaderboard';

const JOY_MAX_RADIUS = 48;

export const MobileHUD: React.FC = () => {
  const {
    mode,
    connected,
    myId,
    players,
    contextAction,
    nearbyPlacedBlockId,
    snowHitFlashUntil,
    placementUI,
    joyRef,
    cameraYawRef,
    cameraPitchRef,
    cameraZoomRef,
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
    dropCarrying,
  } = useGame();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [diyExpanded, setDiyExpanded] = useState(true);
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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    sound.unlock();
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isLeftZone = e.clientX < w * 0.44 && e.clientY > h * 0.28;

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
      const dy = e.clientY - prev.y;
      // Free 3D orbit: horizontal drag rotates yaw, vertical drag tilts camera pitch freely!
      cameraYawRef.current -= dx * 0.0072;
      cameraPitchRef.current = Math.max(0.1, Math.min(1.32, cameraPitchRef.current + dy * 0.0058));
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

      {/* Fullscreen Touch Surface: Left Joystick + Free Vertical/Horizontal 3D Camera Orbit + Pinch Zoom */}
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
      {joyVisual.active && (
        <div className="ac-joy-base" style={{ left: joyVisual.baseX, top: joyVisual.baseY }}>
          <div
            className="ac-joy-knob"
            style={{ transform: `translate(${joyVisual.knobX}px, ${joyVisual.knobY}px)` }}
          />
        </div>
      )}

      {/* Minimal Bottom-Left Move Pad Hint */}
      {!joyVisual.active && (
        <div className="ac-joy-rest">
          <div className="ac-joy-rest-knob" />
          <span>이동</span>
        </div>
      )}

      {/* Minimal Top Bar: Server & Invite on Left, Snowman TOP 5 Leaderboard on Right */}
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
            {mode === 'local' && (
              <span className="ac-member-count">
                <Users size={11} />
                {playerCount}
              </span>
            )}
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

        <div className="ac-top-right-rank">
          <SnowmanLeaderboard compact={isHoldingBlock} />
        </div>
      </div>

      <ToastBanner />

      {/* Collapsible Top DIY Block Controls — appears ONLY when holding a snow block */}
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
                  <span className="ac-mini-lbl">거리</span>
                  <div className="ac-ctrl-pair">
                    <button type="button" onClick={() => adjustReachPlacement(-0.35)}>
                      가깝게
                    </button>
                    <button type="button" onClick={() => adjustReachPlacement(0.35)}>
                      멀게
                    </button>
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

      {/* Bottom-Center Smart Action + Contextual 회수 (only when standing near a placed block!) */}
      <div className="ac-bottom-center-actions">
        {nearbyPlacedBlockId && (
          <button
            type="button"
            className="ac-retrieve-btn"
            onClick={undoNearestPlacedBlock}
            aria-label="가까운 눈 블록 회수"
            title="가까운 눈 블록 회수"
          >
            <Undo2 size={17} />
            <span>회수</span>
          </button>
        )}

        <button
          type="button"
          className="ac-main-action"
          style={{ '--ac-action': contextAction.accent } as React.CSSProperties}
          onClick={triggerPrimaryAction}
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

      {/* Bottom-Right Dedicated Jump Button */}
      <div className="ac-bottom-right-jump">
        <button
          type="button"
          className="ac-jump-btn"
          onClick={triggerJump}
          aria-label="점프"
          title="점프"
        >
          <ArrowUp size={21} />
          <span>점프</span>
        </button>
      </div>

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <CarveShapeModal />
    </div>
  );
};
