import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../../store/useGameStore';
import { ContextAction, PlacedSnowBlock } from '../../types/game';
import {
  COTTAGES,
  FESTIVAL_TREE_POS,
  getSurfaceType,
  HIGHWAY_BILLBOARDS,
  ISLAND_RADIUS,
  PLAZA_RADIUS,
  PROP_META,
  ROCKS,
  TREES,
  VERTICAL_AD_TOWERS,
} from '../../utils/worldData';
import { BLOCK_SHAPE_META, BLOCK_UNIT, CARVE_MIN_RADIUS, getBlocksFromSnowballRadius } from '../../utils/blockShapes';
import { sound } from '../../utils/sound';
import { emitSnowVfx } from './SnowVfxSystem';

const MAX_SOLO_RADIUS = 1.9;
const MAX_COOP_RADIUS = 3.6;
const MIN_SNOWBALL_RADIUS = 0.16;
const BASE_FOV = 45;

function pseudoNoise(t: number, seed: number): number {
  const x = Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// Find an adjacent snow block on the same layer along anchor's left (-1) or right (+1) tangent
function findSideNeighbor(
  anchor: PlacedSnowBlock,
  side: 1 | -1,
  allBlocks: PlacedSnowBlock[]
): PlacedSnowBlock | null {
  const tanX = Math.cos(anchor.rotY);
  const tanZ = -Math.sin(anchor.rotY);
  const fwdX = Math.sin(anchor.rotY);
  const fwdZ = Math.cos(anchor.rotY);
  let best: PlacedSnowBlock | null = null;
  let bestDist = Infinity;

  for (const pb of allBlocks) {
    if (pb.id === anchor.id) continue;
    if (Math.abs(pb.y - anchor.y) > 0.26) continue;
    const dx = pb.x - anchor.x;
    const dz = pb.z - anchor.z;
    const along = (dx * tanX + dz * tanZ) * side;
    const across = Math.abs(dx * fwdX + dz * fwdZ);
    if (along > BLOCK_UNIT.width * 0.4 && along < BLOCK_UNIT.width * 1.65 && across < 0.62) {
      const d = Math.hypot(dx, dz);
      if (d < bestDist) {
        bestDist = d;
        best = pb;
      }
    }
  }
  return best;
}

// Compute a 2nd-layer staggered/running-bond bridge spot spanning directly between two lower blocks!
function computeBridgeSpot(
  a: PlacedSnowBlock,
  b: PlacedSnowBlock,
  tiltX: number
): { x: number; y: number; z: number; rotY: number } {
  const rotY = lerpAngle(a.rotY, b.rotY, 0.5);
  const inwardStep = tiltX > 0.15 ? Math.sin(tiltX) * 0.24 : 0;
  return {
    x: (a.x + b.x) * 0.5 - Math.sin(rotY) * inwardStep,
    y: Math.max(a.y, b.y) + BLOCK_UNIT.height,
    z: (a.z + b.z) * 0.5 - Math.cos(rotY) * inwardStep,
    rotY,
  };
}

// 던진 눈덩이가 쌓은 블록에 맞았는지 (블록의 실제 크기·방향·기울기 기준, 아치 구멍은 통과)
const SNOWBALL_R = 0.12;
function snowballHitsBlock(
  pb: { x: number; y: number; z: number; rotY: number; tiltX?: number; shape: string },
  x: number,
  y: number,
  z: number
): boolean {
  const dx = x - pb.x;
  const dy = y - pb.y;
  const dz = z - pb.z;
  if (dx * dx + dz * dz > 1.6 || Math.abs(dy) > 1.0) return false;
  const c = Math.cos(pb.rotY);
  const s = Math.sin(pb.rotY);
  const lx = dx * c - dz * s;
  const lz0 = dx * s + dz * c;
  const ct = Math.cos(pb.tiltX || 0);
  const st = Math.sin(pb.tiltX || 0);
  const ly = dy * ct + lz0 * st;
  const lz = -dy * st + lz0 * ct;
  const W = BLOCK_UNIT.width;
  const H = BLOCK_UNIT.height;
  const D = BLOCK_UNIT.depth;
  const r = SNOWBALL_R;
  if (pb.shape === 'dome') {
    const R = W * 0.55;
    const cy = -H * 0.35;
    if (ly < cy - r) return false;
    const ex = lx / (R + r);
    const ey = (ly - cy) / (R * 0.85 + r);
    const ez = lz / (R + r);
    return ex * ex + ey * ey + ez * ez < 1;
  }
  if (Math.abs(lx) > W / 2 + r || Math.abs(ly) > H / 2 + r || Math.abs(lz) > D / 2 + r) return false;
  if (pb.shape === 'arch') {
    // 아치 아래 빈 공간은 통과
    const archR = W * 0.31;
    if (Math.abs(lx) < archR - r && ly < -H / 2 + H * 0.56 - r) return false;
  }
  return true;
}

export const GameController: React.FC = () => {
  const {
    joined,
    mode,
    joyRef,
    cameraYawRef,
    cameraPitchRef,
    cameraZoomRef,
    localPlayerRef,
    playersRef,
    snowballsRef,
    snowmenRef,
    placedBlocksRef,
    snowBlocksRef,
    propsRef,
    thrownRef,
    placementRef,
    tapPlaceRef,
    tapAdRef,
    drawMode,
    drawColor,
    drawSize,
    drawStrokeQueueRef,
    juiceRef,
    setContextAction,
    setNearbyPlacedBlockId,
    setActiveAdPopup,
    syncLocalPlayerTransform,
    syncSnowballPush,
    reportSnowballHit,
    syncMeltStep,
    addSnowTrail,
    addDrawBatch,
    triggerPrimaryAction,
    placeBlockAtPreview,
    triggerJump,
    rotatePlacement,
    tiltPlacement,
    adjustHeightPlacement,
    nudgePlacementSide,
  } = useGame();

  const { camera, scene } = useThree();
  const keysRef = useRef<Record<string, boolean>>({});
  const velRef = useRef({ x: 0, y: 0, z: 0 });
  const playerYRef = useRef(0);
  const camPosRef = useRef(new THREE.Vector3(0, 10, 16));
  const camLookRef = useRef(new THREE.Vector3(0, 1.2, 4));
  const lastActionCheckRef = useRef(0);
  const lastActionKeyRef = useRef('');
  const lastNearbyBlockRef = useRef<string | null>(null);
  const lastMeltRef = useRef(0);
  const lastStepVfxRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const lastTapSeqRef = useRef(0);
  const lastAdTapSeqRef = useRef(0);
  const lastDrawWorldRef = useRef<{ x: number; z: number; strokeId?: string } | null>(null);
  const savedPitchBeforeDrawRef = useRef<number | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const groundPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const tempVec2Ref = useRef(new THREE.Vector2());
  const tempHitRef = useRef(new THREE.Vector3());
  const tempLocalRayRef = useRef(new THREE.Ray());
  const tempMat4Ref = useRef(new THREE.Matrix4());
  const tempInvMat4Ref = useRef(new THREE.Matrix4());
  const tempQuatRef = useRef(new THREE.Quaternion());
  const tempEulerRef = useRef(new THREE.Euler());
  const tempScaleRef = useRef(new THREE.Vector3(1, 1, 1));
  const tempPosRef = useRef(new THREE.Vector3());
  const tempBoxRef = useRef(
    new THREE.Box3(
      new THREE.Vector3(-BLOCK_UNIT.width * 0.5, -BLOCK_UNIT.height * 0.5, -BLOCK_UNIT.depth * 0.5),
      new THREE.Vector3(BLOCK_UNIT.width * 0.5, BLOCK_UNIT.height * 0.5, BLOCK_UNIT.depth * 0.5)
    )
  );

  useEffect(() => {
    reducedMotionRef.current =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Gently tilt camera slightly higher for comfortable snow sketching when Draw Mode is enabled
  useEffect(() => {
    if (drawMode) {
      savedPitchBeforeDrawRef.current = cameraPitchRef.current;
      if (cameraPitchRef.current < 0.86) {
        cameraPitchRef.current = 0.94;
      }
      lastDrawWorldRef.current = null;
    } else if (savedPitchBeforeDrawRef.current !== null) {
      cameraPitchRef.current = savedPitchBeforeDrawRef.current;
      savedPitchBeforeDrawRef.current = null;
      lastDrawWorldRef.current = null;
    }
  }, [cameraPitchRef, drawMode]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keysRef.current[e.code] = true;
      if (e.code === 'Space' || e.code === 'KeyE') {
        e.preventDefault();
        triggerPrimaryAction();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyJ') {
        triggerJump();
      } else if (e.code === 'KeyQ') {
        rotatePlacement(-15);
      } else if (e.code === 'KeyR') {
        rotatePlacement(15);
      } else if (e.code === 'KeyT') {
        tiltPlacement(15);
      } else if (e.code === 'KeyG') {
        tiltPlacement(-15);
      } else if (e.code === 'KeyF') {
        adjustHeightPlacement(0.26);
      } else if (e.code === 'KeyV') {
        adjustHeightPlacement(-0.26);
      } else if (e.code === 'BracketLeft') {
        nudgePlacementSide(-1);
      } else if (e.code === 'BracketRight') {
        nudgePlacementSide(1);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    const onBlur = () => {
      keysRef.current = {};
      joyRef.current = { x: 0, y: 0, active: false };
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [adjustHeightPlacement, joyRef, nudgePlacementSide, rotatePlacement, tiltPlacement, triggerJump, triggerPrimaryAction]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const me = localPlayerRef.current;

    if (!joined) {
      const t = clock.elapsedTime * 0.11;
      camera.position.set(Math.sin(t) * 24, 11.2, Math.cos(t) * 24);
      camera.lookAt(-2, 1.8, -4);
      return;
    }

    // 1. Movement input
    let inX = joyRef.current.active ? joyRef.current.x : 0;
    let inY = joyRef.current.active ? joyRef.current.y : 0;
    if (!joyRef.current.active) {
      const k = keysRef.current;
      if (k.KeyW || k.ArrowUp) inY -= 1;
      if (k.KeyS || k.ArrowDown) inY += 1;
      if (k.KeyA || k.ArrowLeft) inX -= 1;
      if (k.KeyD || k.ArrowRight) inX += 1;
      const len = Math.hypot(inX, inY);
      if (len > 1) {
        inX /= len;
        inY /= len;
      }
    }

    const yaw = cameraYawRef.current;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const worldDirX = inX * cosY + inY * sinY;
    const worldDirZ = -inX * sinY + inY * cosY;
    const inputMag = Math.min(1, Math.hypot(worldDirX, worldDirZ));

    const surface = getSurfaceType(me.x, me.z);
    const baseSpeed = me.carrying ? 4.5 : 5.8;
    const targetVx = worldDirX * baseSpeed;
    const targetVz = worldDirZ * baseSpeed;

    const accel = surface === 'ice' ? 2.5 : 15.0;
    velRef.current.x += (targetVx - velRef.current.x) * (1 - Math.exp(-accel * dt));
    velRef.current.z += (targetVz - velRef.current.z) * (1 - Math.exp(-accel * dt));

    // Apply comedic snowball hit knockback impulse if struck!
    const jNow = juiceRef.current;
    if (Math.abs(jNow.knockVx) > 0.01 || Math.abs(jNow.knockVz) > 0.01 || jNow.knockVy > 0.01) {
      velRef.current.x += jNow.knockVx;
      velRef.current.z += jNow.knockVz;
      if (jNow.knockVy > 0.01) {
        velRef.current.y = Math.max(velRef.current.y, jNow.knockVy);
      }
      jNow.knockVx = 0;
      jNow.knockVy = 0;
      jNow.knockVz = 0;
    }

    let nx = me.x + velRef.current.x * dt;
    let nz = me.z + velRef.current.z * dt;
    let nRotY = me.rotY;
    const moveSpeed = Math.hypot(velRef.current.x, velRef.current.z);

    if (inputMag > 0.06) {
      const targetAngle = Math.atan2(worldDirX, worldDirZ);
      let diff = targetAngle - nRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      nRotY += diff * (1 - Math.exp(-15 * dt));
    }

    const distFromCenter = Math.hypot(nx, nz);
    if (distFromCenter > ISLAND_RADIUS - 1.8) {
      const clamp = (ISLAND_RADIUS - 1.8) / distFromCenter;
      nx *= clamp;
      nz *= clamp;
    }

    const resolveCircle = (ox: number, oz: number, r: number) => {
      const dx = nx - ox;
      const dz = nz - oz;
      const d = Math.hypot(dx, dz);
      const minD = r + 0.44;
      if (d < minD && d > 0.0001) {
        nx = ox + (dx / d) * minD;
        nz = oz + (dz / d) * minD;
      }
    };

    resolveCircle(FESTIVAL_TREE_POS.x, FESTIVAL_TREE_POS.z, FESTIVAL_TREE_POS.radius);
    for (const c of COTTAGES) resolveCircle(c.x, c.z, c.radius);
    for (const bb of HIGHWAY_BILLBOARDS) resolveCircle(bb.x, bb.z, 1.5);
    for (const vt of VERTICAL_AD_TOWERS) resolveCircle(vt.x, vt.z, 2.2);
    for (const t of TREES) resolveCircle(t.x, t.z, t.radius);
    for (const r of ROCKS) resolveCircle(r.x, r.z, r.radius);
    for (const sm of snowmenRef.current) {
      const smR = (sm.tiers[0]?.radius ?? 0.7) * (sm.meltScale ?? 1);
      resolveCircle(sm.x, sm.z, smR * 0.86);
    }

    // Placed Snow Blocks: jump onto & stand/climb on top of blocks, while blocking side walk-through!
    let supportGroundY = 0;
    const curFeetY = playerYRef.current;
    for (const pb of placedBlocksRef.current) {
      const blockTop = pb.y + BLOCK_UNIT.height * 0.5;
      const blockBot = pb.y - BLOCK_UNIT.height * 0.5;
      const dx = nx - pb.x;
      const dz = nz - pb.z;
      const cosR = Math.cos(-pb.rotY);
      const sinR = Math.sin(-pb.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;

      const onTopFootprint = Math.abs(lx) < 0.64 && Math.abs(lz) < 0.44;
      if (onTopFootprint && curFeetY >= blockTop - 0.28) {
        if (blockTop > supportGroundY) {
          supportGroundY = blockTop;
        }
      } else if (
        pb.shape !== 'arch' &&
        curFeetY < blockTop - 0.24 &&
        curFeetY + 1.35 > blockBot &&
        Math.abs(lx) < 0.72 &&
        Math.abs(lz) < 0.52
      ) {
        resolveCircle(pb.x, pb.z, 0.36);
      }
    }

    // Joyful hop/jump physics with standing & chain-jumping on snow blocks!
    if (juiceRef.current.jumpRequested) {
      juiceRef.current.jumpRequested = false;
      if (playerYRef.current <= supportGroundY + 0.06) {
        velRef.current.y = 7.4;
        juiceRef.current.squashY = 1.22;
        sound.playJump();
        emitSnowVfx(nx, supportGroundY + 0.05, nz, 'step');
      }
    }

    if (playerYRef.current > supportGroundY || velRef.current.y > 0) {
      playerYRef.current += velRef.current.y * dt;
      velRef.current.y -= 21 * dt;
      if (playerYRef.current <= supportGroundY) {
        playerYRef.current = supportGroundY;
        velRef.current.y = 0;
        juiceRef.current.squashY = 0.82;
        sound.playLand(supportGroundY > 0.05 ? 'snow' : surface);
        emitSnowVfx(nx, supportGroundY + 0.04, nz, 'land');
      }
    } else if (playerYRef.current < supportGroundY) {
      // Smooth auto-step up small height ledges onto a snow block
      playerYRef.current = supportGroundY;
      velRef.current.y = 0;
    }

    const onSolidGround = Math.abs(playerYRef.current - supportGroundY) < 0.06;
    const nowPerf = performance.now();
    if (moveSpeed > 1.2 && onSolidGround) {
      const stepSurf = supportGroundY > 0.05 ? 'snow' : surface;
      sound.playFootstep(stepSurf);
      if (stepSurf === 'snow' && nowPerf - lastStepVfxRef.current > 240) {
        lastStepVfxRef.current = nowPerf;
        emitSnowVfx(nx, playerYRef.current + 0.02, nz, 'step');
      }
    }

    // 2. Clean, Predictable Snowball Rolling & Solid Rim Collision (even for snowballs made by other players!)
    let pushingId: string | null = null;
    const nowMs = Date.now();

    for (const ball of snowballsRef.current) {
      let dx = ball.x - nx;
      let dz = ball.z - nz;
      let dist = Math.hypot(dx, dz);
      const touchDist = ball.radius + 0.48;

      if (dist < touchDist) {
        if (dist <= 0.001) {
          dx = Math.sin(nRotY) || 1;
          dz = Math.cos(nRotY) || 0;
          dist = Math.hypot(dx, dz) || 1;
        }
        const dirX = dx / dist;
        const dirZ = dz / dist;

        // Roll snowballs when empty-handed & actively steering into them!
        const intentDot = worldDirX * dirX + worldDirZ * dirZ;
        if (!me.carrying && inputMag > 0.08 && intentDot > 0.15) {
          pushingId = ball.id;
          // Strictly verify active real co-op pushers physically beside this snowball right now (no stale IDs!)
          const livePushers: string[] = [me.id];
          for (const [pid, other] of Object.entries(playersRef.current)) {
            if (pid === me.id || pid.startsWith('npc-')) continue;
            if (
              other.pushingSnowballId === ball.id &&
              Math.hypot(other.x - ball.x, other.z - ball.z) < ball.radius + 1.5
            ) {
              livePushers.push(pid);
            }
          }
          ball.pushers = livePushers;
          const isCoop = livePushers.length >= 2;
          const maxR = isCoop ? MAX_COOP_RADIUS : MAX_SOLO_RADIUS;
          const weightFactor = Math.max(0.45, 1.1 - ball.radius * 0.2) * (isCoop ? 1.48 : 1.0);
          const pushSpeed = Math.min(moveSpeed, baseSpeed) * weightFactor;

          // Smooth steering blend so rolling follows your thumb cleanly without wild jumps
          const blendX = dirX * 0.42 + worldDirX * 0.58;
          const blendZ = dirZ * 0.42 + worldDirZ * 0.58;
          const bLen = Math.hypot(blendX, blendZ) || 1;
          const moveX = (blendX / bLen) * pushSpeed * dt;
          const moveZ = (blendZ / bLen) * pushSpeed * dt;

          ball.x += moveX;
          ball.z += moveZ;

          const ballSurf = getSurfaceType(ball.x, ball.z);
          // Only preserve momentum on the frozen skating pond — zero self-drift on snow!
          if (ballSurf === 'ice') {
            ball.vx = (blendX / bLen) * pushSpeed;
            ball.vz = (blendZ / bLen) * pushSpeed;
          } else {
            ball.vx = 0;
            ball.vz = 0;
          }

          const bDist = Math.hypot(ball.x, ball.z);
          if (bDist > ISLAND_RADIUS - 2.0) {
            const s = (ISLAND_RADIUS - 2.0) / bDist;
            ball.x *= s;
            ball.z *= s;
          }

          const rolledDist = Math.hypot(moveX, moveZ);
          ball.rotZ -= moveX / Math.max(ball.radius, 0.2);
          ball.rotX += moveZ / Math.max(ball.radius, 0.2);

          if (ballSurf === 'snow') {
            const growthRate = isCoop ? 0.068 : 0.048;
            ball.radius = Math.min(maxR, ball.radius + rolledDist * growthRate);
            addSnowTrail(ball.x, ball.z, ball.radius * 0.85);
            if (rolledDist > 0.01) sound.playSnowRoll(ball.radius);
          } else if (ballSurf === 'stone') {
            ball.radius = Math.max(0.22, ball.radius - rolledDist * 0.02);
            if (rolledDist > 0.01) sound.playFootstep('stone');
          } else if (ballSurf === 'ice' && rolledDist > 0.01) {
            sound.playFootstep('ice');
          }

          ball.lastRolledAt = nowMs;
          ball.updatedAt = nowMs;
          syncSnowballPush(ball);
        }

        // Solid rim collision (even when carrying props/blocks!) so you NEVER walk straight through a snowball!
        nx = ball.x - dirX * touchDist;
        nz = ball.z - dirZ * touchDist;
      } else if (ball.pushers.includes(me.id)) {
        ball.pushers = ball.pushers.filter((id) => id !== me.id);
        ball.vx = 0;
        ball.vz = 0;
        syncSnowballPush(ball);
      }
    }

    // Passive glide ONLY on Frozen Ice Pond (zero drifting on snow/stone!)
    for (const ball of snowballsRef.current) {
      const spd = Math.hypot(ball.vx, ball.vz);
      if (spd > 0.06 && ball.id !== pushingId) {
        const surf = getSurfaceType(ball.x, ball.z);
        if (surf === 'ice') {
          ball.x += ball.vx * dt;
          ball.z += ball.vz * dt;
          ball.rotZ -= (ball.vx * dt) / Math.max(ball.radius, 0.2);
          ball.rotX += (ball.vz * dt) / Math.max(ball.radius, 0.2);
          const damp = Math.exp(-1.4 * dt);
          ball.vx *= damp;
          ball.vz *= damp;
        } else {
          ball.vx = 0;
          ball.vz = 0;
        }
      }
    }

    // 3. Juicy Thrown Snowballs with multiplayer hit sync, snowman poofs & double splat bursts!
    if (thrownRef.current.length > 0) {
      const alive = [];
      for (const tb of thrownRef.current) {
        const px = tb.x;
        const py = tb.y;
        const pz = tb.z;
        tb.x += tb.vx * dt;
        tb.y += tb.vy * dt;
        tb.z += tb.vz * dt;
        tb.vy -= 12.5 * dt;
        let hit = false;

        // 이번 프레임에 지나간 길을 잘게 나눠 확인 (빠른 공이 블록을 뚫고 지나가지 않게)
        const seg = Math.hypot(tb.x - px, tb.y - py, tb.z - pz);
        const steps = Math.max(1, Math.min(6, Math.ceil(seg / 0.14)));
        for (let k = 1; k <= steps && !hit; k++) {
          const t = k / steps;
          const sx = px + (tb.x - px) * t;
          const sy = py + (tb.y - py) * t;
          const sz = pz + (tb.z - pz) * t;

          // 1) 쌓은 블록 먼저: 블록 뒤에 숨은 사람은 안 맞음
          for (const pb of placedBlocksRef.current) {
            if (snowballHitsBlock(pb, sx, sy, sz)) {
              tb.x = sx;
              tb.y = sy;
              tb.z = sz;
              sound.playSplat();
              emitSnowVfx(sx, sy, sz, 'splat');
              hit = true;
              break;
            }
          }
          if (hit) break;

          // 2) 사람 (던진 사람 화면에서 판정해 한 번만 전송)
          for (const p of Object.values(playersRef.current)) {
            if (
              p.id !== tb.fromId &&
              Math.hypot(p.x - sx, p.z - sz) < 0.85 &&
              sy >= p.y - 0.1 &&
              sy <= p.y + 1.95
            ) {
              emitSnowVfx(sx, sy, sz, 'splat');
              if (tb.fromId === me.id || tb.fromId.startsWith('npc-')) {
                reportSnowballHit({
                  targetId: p.id,
                  fromId: tb.fromId,
                  vx: tb.vx,
                  vz: tb.vz,
                  x: sx,
                  y: sy,
                  z: sz,
                });
              }
              hit = true;
              break;
            }
          }
          if (hit) break;

          // 3) 눈사람에 맞으면 폭신하게 터짐
          for (const sm of snowmenRef.current) {
            const smR = (sm.tiers[0]?.radius ?? 0.7) * (sm.meltScale ?? 1);
            if (Math.hypot(sm.x - sx, sm.z - sz) < smR + 0.25 && sy < smR * 3.2) {
              sound.playHitConfirm();
              emitSnowVfx(sx, sy, sz, 'splat');
              emitSnowVfx(sx, sy + 0.15, sz, 'merge');
              hit = true;
              break;
            }
          }
        }
        if (hit) continue;

        if (tb.y <= 0.14) {
          sound.playSplat();
          emitSnowVfx(tb.x, 0.12, tb.z, 'splat');
          continue;
        }
        if (Date.now() - tb.createdAt < 2800) {
          alive.push(tb);
        }
      }
      thrownRef.current = alive;
    }

    // 4. Very Gentle Melting Over Time (solo mode — snowmen stay proudly for ~75 mins!)
    if (mode === 'solo' && nowMs - lastMeltRef.current > 1000) {
      lastMeltRef.current = nowMs;
      let changed = false;

      const nextBalls: typeof snowballsRef.current = [];
      for (const b of snowballsRef.current) {
        const idleSec = (nowMs - (b.lastRolledAt || b.updatedAt)) / 1000;
        if (idleSec > 60 && b.pushers.length === 0) {
          const shrunk = b.radius - 0.0008;
          changed = true;
          if (shrunk >= MIN_SNOWBALL_RADIUS) {
            nextBalls.push({ ...b, radius: shrunk });
          }
        } else {
          nextBalls.push(b);
        }
      }

      const nextSnowmen: typeof snowmenRef.current = [];
      for (const sm of snowmenRef.current) {
        const nextScale = (sm.meltScale ?? 1) - 0.00014;
        changed = true;
        if (nextScale >= 0.36) {
          nextSnowmen.push({ ...sm, meltScale: nextScale });
        }
      }

      if (changed) {
        syncMeltStep(nextBalls, nextSnowmen);
      }
    }

    // 4b. Smooth Continuous Interpolated Finger Snow Floor Drawing (batched per frame for zero gaps & low bandwidth!)
    if (drawMode && drawStrokeQueueRef.current.length > 0) {
      const queue = drawStrokeQueueRef.current.splice(0, drawStrokeQueueRef.current.length);
      const rc = raycasterRef.current;
      const hitPt = tempHitRef.current;
      const batch: Array<{ x: number; z: number; color: string; r: number; strokeId?: string }> = [];
      const radius = drawSize || 0.28;
      const stepSpacing = Math.max(0.06, radius * 0.38);

      for (const pt of queue) {
        if (pt.isStart) {
          lastDrawWorldRef.current = null;
        }
        tempVec2Ref.current.set(pt.ndcX, pt.ndcY);
        rc.setFromCamera(tempVec2Ref.current, camera);
        if (rc.ray.intersectPlane(groundPlaneRef.current, hitPt)) {
          if (Math.hypot(hitPt.x, hitPt.z) < ISLAND_RADIUS - 1.5) {
            const prev = lastDrawWorldRef.current;
            if (!prev || prev.strokeId !== pt.strokeId) {
              batch.push({ x: hitPt.x, z: hitPt.z, color: drawColor, r: radius, strokeId: pt.strokeId });
              lastDrawWorldRef.current = { x: hitPt.x, z: hitPt.z, strokeId: pt.strokeId };
            } else {
              const dist = Math.hypot(hitPt.x - prev.x, hitPt.z - prev.z);
              if (dist >= stepSpacing * 0.75) {
                const steps = Math.min(20, Math.max(1, Math.ceil(dist / stepSpacing)));
                for (let s = 1; s <= steps; s++) {
                  const t = s / steps;
                  batch.push({
                    x: prev.x + (hitPt.x - prev.x) * t,
                    z: prev.z + (hitPt.z - prev.z) * t,
                    color: drawColor,
                    r: radius,
                    strokeId: pt.strokeId,
                  });
                }
                lastDrawWorldRef.current = { x: hitPt.x, z: hitPt.z, strokeId: pt.strokeId };
              }
            }
          }
        }
      }
      if (batch.length > 0) {
        addDrawBatch(batch);
        const last = batch[batch.length - 1];
        if (Math.random() < 0.35) {
          emitSnowVfx(last.x, 0.04, last.z, 'step');
          sound.playFootstep('snow');
        }
      }
    }

    // 4b. TAP ON GIANT BILLBOARDS / FLOATING BALLOONS / SKY BLIMP -> OPEN AD POPUP!
    const adTap = tapAdRef.current;
    if (adTap && adTap.seq !== lastAdTapSeqRef.current) {
      lastAdTapSeqRef.current = adTap.seq;
      if (!drawMode) {
        const rc = raycasterRef.current;
        tempVec2Ref.current.set(adTap.ndcX, adTap.ndcY);
        rc.setFromCamera(tempVec2Ref.current, camera);
        const adRoots: THREE.Object3D[] = [];
        scene.traverse((obj) => {
          if (obj.userData?.adClick) {
            adRoots.push(obj);
          }
        });
        if (adRoots.length > 0) {
          const hits = rc.intersectObjects(adRoots, true);
          if (hits.length > 0) {
            let cur: THREE.Object3D | null = hits[0].object;
            while (cur && !cur.userData?.adClick) {
              cur = cur.parent;
            }
            if (cur?.userData?.adClick) {
              sound.playUiTick(740);
              setActiveAdPopup(cur.userData.adClick);
            }
          }
        }
      }
    }

    // 5. DIRECT TAP-TO-PLACE + PRECISION MAGNETIC SNAP SOLVER!
    if (me.carrying?.kind === 'snowblock') {
      const p = placementRef.current;

      // 5a. Process fresh screen tap directly onto any placed block face (top/side) OR snow ground!
      const tap = tapPlaceRef.current;
      if (tap && tap.seq !== lastTapSeqRef.current) {
        lastTapSeqRef.current = tap.seq;
        const rc = raycasterRef.current;
        tempVec2Ref.current.set(tap.ndcX, tap.ndcY);
        rc.setFromCamera(tempVec2Ref.current, camera);

        let bestT = Infinity;
        let hitBlock: PlacedSnowBlock | null = null;
        let hitLocalPt = new THREE.Vector3();
        let hitWorldPt = new THREE.Vector3();

        // Exact oriented-box raycast against all placed snow blocks!
        const box = tempBoxRef.current;
        const invMat = tempInvMat4Ref.current;
        const localRay = tempLocalRayRef.current;
        for (const pb of placedBlocksRef.current) {
          if (Math.hypot(pb.x - nx, pb.z - nz) > 12) continue;
          tempPosRef.current.set(pb.x, pb.y, pb.z);
          tempEulerRef.current.set(pb.tiltX || 0, pb.rotY, 0, 'YXZ');
          tempQuatRef.current.setFromEuler(tempEulerRef.current);
          tempMat4Ref.current.compose(tempPosRef.current, tempQuatRef.current, tempScaleRef.current);
          invMat.copy(tempMat4Ref.current).invert();
          localRay.copy(rc.ray).applyMatrix4(invMat);
          const localHit = localRay.intersectBox(box, tempHitRef.current);
          if (localHit) {
            const worldDist = localRay.origin.distanceTo(localHit);
            if (worldDist < bestT) {
              bestT = worldDist;
              hitBlock = pb;
              hitLocalPt = localHit.clone();
              hitWorldPt = localHit.clone().applyMatrix4(tempMat4Ref.current);
            }
          }
        }

        let targetX = p.previewX;
        let targetY = p.previewY;
        let targetZ = p.previewZ;
        let targetRotY = p.previewRotY;
        let didTarget = false;

        if (hitBlock) {
          // Determine which face (top, left/right, front/back) was tapped!
          const nxNorm = hitLocalPt.x / (BLOCK_UNIT.width * 0.5);
          const nyNorm = hitLocalPt.y / (BLOCK_UNIT.height * 0.5);
          const nzNorm = hitLocalPt.z / (BLOCK_UNIT.depth * 0.5);
          const ax = Math.abs(nxNorm);
          const ay = Math.abs(nyNorm);
          const az = Math.abs(nzNorm);

          if (ay >= ax && ay >= az) {
            // Tapped TOP face!
            if (!p.snapAssist) {
              // FREE MODE: place at exact tapped XZ on top of this block!
              targetX = hitWorldPt.x;
              targetY = hitBlock.y + BLOCK_UNIT.height;
              targetZ = hitWorldPt.z;
              targetRotY = hitBlock.rotY;
            } else if (Math.abs(nxNorm) > 0.24) {
              // Tapped LEFT or RIGHT third of top face -> RUNNING-BOND / STAGGERED 2ND-FLOOR STACKING!
              const side: 1 | -1 = nxNorm >= 0 ? 1 : -1;
              const neighbor = findSideNeighbor(hitBlock, side, placedBlocksRef.current);
              if (neighbor) {
                // Bridge cleanly right across the seam between hitBlock and its neighbor!
                const bridge = computeBridgeSpot(hitBlock, neighbor, p.tiltX);
                targetX = bridge.x;
                targetY = bridge.y;
                targetZ = bridge.z;
                targetRotY = bridge.rotY;
              } else {
                // Half-brick overhang stagger even before placing the 2nd lower block!
                const inwardStep = p.tiltX > 0.15 ? Math.sin(p.tiltX) * 0.24 : 0;
                const halfShift = side * BLOCK_UNIT.width * 0.5;
                targetX = hitBlock.x + Math.cos(hitBlock.rotY) * halfShift - Math.sin(hitBlock.rotY) * inwardStep;
                targetZ = hitBlock.z - Math.sin(hitBlock.rotY) * halfShift - Math.cos(hitBlock.rotY) * inwardStep;
                targetY = hitBlock.y + BLOCK_UNIT.height;
                targetRotY = hitBlock.rotY;
              }
            } else {
              // Tapped CENTER of top face -> stack cleanly right on top (with optional dome inward step!)
              const inwardStep = p.tiltX > 0.15 ? Math.sin(p.tiltX) * 0.24 : 0;
              targetX = hitBlock.x - Math.sin(hitBlock.rotY) * inwardStep;
              targetZ = hitBlock.z - Math.cos(hitBlock.rotY) * inwardStep;
              targetY = hitBlock.y + BLOCK_UNIT.height;
              targetRotY = hitBlock.rotY;
            }
          } else if (ax >= az) {
            // Tapped LEFT or RIGHT side!
            const side: 1 | -1 = nxNorm >= 0 ? 1 : -1;
            const existingNeighbor = findSideNeighbor(hitBlock, side, placedBlocksRef.current);
            if (existingNeighbor) {
              // Tapped the seam between two side-by-side blocks -> pop up onto Layer +1 bridging them!
              const bridge = computeBridgeSpot(hitBlock, existingNeighbor, p.tiltX);
              targetX = bridge.x;
              targetY = bridge.y;
              targetZ = bridge.z;
              targetRotY = bridge.rotY;
            } else {
              // Snap seamlessly edge-to-edge along tangent (curved & arch wrap inward toward the player!)
              const spacing = BLOCK_UNIT.width * 0.96;
              const isCurvedWrap = me.carrying.shape === 'curved' || me.carrying.shape === 'arch';
              const curveStep = isCurvedWrap ? side * 0.4 : 0;
              const midRot = hitBlock.rotY + curveStep * 0.5;
              targetX = hitBlock.x + Math.cos(midRot) * spacing * side;
              targetZ = hitBlock.z - Math.sin(midRot) * spacing * side;
              targetY = hitBlock.y;
              targetRotY = hitBlock.rotY + curveStep;
            }
          } else {
            // Tapped FRONT or BACK face -> snap neatly in front/behind (or bridge if occupied)!
            const dir = nzNorm >= 0 ? 1 : -1;
            const adjX = hitBlock.x + Math.sin(hitBlock.rotY) * BLOCK_UNIT.depth * 0.98 * dir;
            const adjZ = hitBlock.z + Math.cos(hitBlock.rotY) * BLOCK_UNIT.depth * 0.98 * dir;
            const blocker = placedBlocksRef.current.find(
              (pb) =>
                pb.id !== hitBlock!.id &&
                Math.abs(pb.y - hitBlock!.y) < 0.25 &&
                Math.hypot(pb.x - adjX, pb.z - adjZ) < 0.45
            );
            if (blocker) {
              const bridge = computeBridgeSpot(hitBlock, blocker, p.tiltX);
              targetX = bridge.x;
              targetY = bridge.y;
              targetZ = bridge.z;
              targetRotY = bridge.rotY;
            } else {
              targetX = adjX;
              targetZ = adjZ;
              targetY = hitBlock.y;
              targetRotY = hitBlock.rotY;
            }
          }
          didTarget = true;
        } else if (rc.ray.intersectPlane(groundPlaneRef.current, tempHitRef.current)) {
          // Tapped open snow ground! Clamp within comfortable 9.5m build radius
          let gx = tempHitRef.current.x;
          let gz = tempHitRef.current.z;
          const distFromMe = Math.hypot(gx - nx, gz - nz);
          if (distFromMe > 9.5) {
            gx = nx + ((gx - nx) / distFromMe) * 9.5;
            gz = nz + ((gz - nz) / distFromMe) * 9.5;
          }
          targetX = gx;
          targetY = BLOCK_UNIT.height * 0.5;
          targetZ = gz;
          targetRotY = Math.atan2(gx - nx, gz - nz);
          if (p.snapAssist) {
            const step = Math.PI / 12;
            targetRotY = Math.round(targetRotY / step) * step;
          }
          didTarget = true;
        }

        if (didTarget) {
          // Double-tap on the SAME already-pinned ghost spot -> immediately place the block!
          const sameSpot =
            p.pinned &&
            Math.hypot(targetX - p.previewX, targetZ - p.previewZ) < 0.36 &&
            Math.abs(targetY - p.previewY) < 0.3;

          if (sameSpot) {
            placeBlockAtPreview();
          } else {
            p.pinned = true;
            p.pinnedX = targetX;
            p.pinnedY = targetY;
            p.pinnedZ = targetZ;
            p.pinnedRotY = targetRotY;
            p.isSnapped = Boolean(hitBlock);
            sound.playUiTick(hitBlock ? 780 : 620);
          }
        }
      }

      // Unpin automatically if player walks far away (> 10.5m)
      if (p.pinned && Math.hypot(p.pinnedX - nx, p.pinnedZ - nz) > 10.5) {
        p.pinned = false;
      }

      if (p.pinned && me.carrying?.kind === 'snowblock') {
        const tiltLift = Math.abs(Math.sin(p.tiltX)) * (BLOCK_UNIT.depth * 0.44);
        p.previewX = p.pinnedX;
        p.previewY = Math.max(BLOCK_UNIT.height * 0.5 + tiltLift, p.pinnedY + p.heightOffset);
        p.previewZ = p.pinnedZ;
        p.previewRotY = p.pinnedRotY + p.rotOffset;
        p.previewTiltX = p.tiltX;
      } else if (me.carrying?.kind === 'snowblock') {
        // Default helpful follow preview right in front of player until they tap any spot/face!
        const dist = p.reachDist || 1.85;
        let gx = nx + Math.sin(nRotY) * dist;
        let gz = nz + Math.cos(nRotY) * dist;
        let gy = BLOCK_UNIT.height * 0.5 + p.heightOffset;
        let rotY = nRotY + p.rotOffset;
        let snapped = false;

        if (p.snapAssist && placedBlocksRef.current.length > 0) {
          let nearest: PlacedSnowBlock | null = null;
          let nearestDist = 1.45;
          for (const pb of placedBlocksRef.current) {
            const hd = Math.hypot(pb.x - gx, pb.z - gz);
            if (hd < nearestDist) {
              nearestDist = hd;
              nearest = pb;
            }
          }
          // 같은 자리에 여러 층이 쌓여 있으면 맨 위 블록을 기준으로 조준 (3층 이상 자동 조준)
          if (nearest) {
            const base = nearest;
            for (const pb of placedBlocksRef.current) {
              if (pb.y > nearest.y && Math.hypot(pb.x - base.x, pb.z - base.z) < 0.35) nearest = pb;
            }
          }

          // 조준점이 기존 블록의 앞/뒤(블록이 바라보는 방향) 쪽인지 옆쪽인지 판단
          const mode = p.attachMode || 'auto';
          let frontSnapDone = false;
          if (nearest && mode !== 'side' && mode !== 'top') {
            const nrmX = Math.sin(nearest.rotY);
            const nrmZ = Math.cos(nearest.rotY);
            const tanX = Math.cos(nearest.rotY);
            const tanZ = -Math.sin(nearest.rotY);
            const relX = gx - nearest.x;
            const relZ = gz - nearest.z;
            const relN = relX * nrmX + relZ * nrmZ;
            const relT = relX * tanX + relZ * tanZ;
            const wantFront =
              mode === 'front' || (Math.abs(relN) > 0.2 && Math.abs(relN) * 1.6 > Math.abs(relT) && nearestDist >= 0.3);
            if (wantFront) {
              const dir = relN >= 0 ? 1 : -1;
              // 앞/뒤 자리가 이미 차 있으면 그 다음 칸으로 이어서 붙이기 (최대 4칸)
              let k = 1;
              for (; k <= 4; k++) {
                const cx = nearest.x + nrmX * BLOCK_UNIT.depth * 0.98 * dir * k;
                const cz = nearest.z + nrmZ * BLOCK_UNIT.depth * 0.98 * dir * k;
                const occupied = placedBlocksRef.current.some(
                  (pb) => Math.abs(pb.y - nearest!.y) < 0.25 && Math.hypot(pb.x - cx, pb.z - cz) < 0.4
                );
                if (!occupied) break;
              }
              gx = nearest.x + nrmX * BLOCK_UNIT.depth * 0.98 * dir * k;
              gz = nearest.z + nrmZ * BLOCK_UNIT.depth * 0.98 * dir * k;
              gy = nearest.y + p.heightOffset;
              rotY = nearest.rotY + p.rotOffset;
              snapped = true;
              frontSnapDone = true;
            }
          }

          if (nearest && !frontSnapDone && mode === 'top') {
            const inwardStep = p.tiltX > 0.15 ? Math.sin(p.tiltX) * 0.24 : 0;
            gx = nearest.x - Math.sin(nearest.rotY) * inwardStep;
            gz = nearest.z - Math.cos(nearest.rotY) * inwardStep;
            // 위가 이미 차 있으면 더 위층으로
            let topY = nearest.y + BLOCK_UNIT.height;
            while (
              placedBlocksRef.current.some(
                (pb) => Math.abs(pb.y - topY) < 0.2 && Math.hypot(pb.x - gx, pb.z - gz) < 0.4
              ) &&
              topY < 20
            ) {
              topY += BLOCK_UNIT.height;
            }
            gy = topY + p.heightOffset;
            rotY = nearest.rotY + p.rotOffset;
            snapped = true;
            frontSnapDone = true;
          }

          if (nearest && !frontSnapDone) {
            // Check if aiming right over the seam between `nearest` and its left/right neighbor -> 2nd-floor bridge snap!
            const leftNb = findSideNeighbor(nearest, -1, placedBlocksRef.current);
            const rightNb = findSideNeighbor(nearest, 1, placedBlocksRef.current);
            let bestBridge: { spot: ReturnType<typeof computeBridgeSpot>; d: number } | null = null;
            for (const nb of [leftNb, rightNb]) {
              if (!nb) continue;
              const spot = computeBridgeSpot(nearest, nb, p.tiltX);
              const d = Math.hypot(spot.x - gx, spot.z - gz);
              if (d < 0.54 && (!bestBridge || d < bestBridge.d)) {
                bestBridge = { spot, d };
              }
            }

            if (bestBridge && (bestBridge.d < nearestDist || bestBridge.d < 0.42)) {
              gx = bestBridge.spot.x;
              gz = bestBridge.spot.z;
              gy = bestBridge.spot.y + p.heightOffset;
              rotY = bestBridge.spot.rotY + p.rotOffset;
              snapped = true;
            } else if (nearestDist < 0.48 && mode !== 'side') {
              const inwardStep = p.tiltX > 0.15 ? Math.sin(p.tiltX) * 0.24 : 0;
              const normX = -Math.sin(nearest.rotY);
              const normZ = -Math.cos(nearest.rotY);
              gx = nearest.x + normX * inwardStep;
              gz = nearest.z + normZ * inwardStep;
              gy = nearest.y + BLOCK_UNIT.height + p.heightOffset;
              rotY = nearest.rotY + p.rotOffset;
              snapped = true;
            } else {
              const tanX = Math.cos(nearest.rotY);
              const tanZ = -Math.sin(nearest.rotY);
              const relX = gx - nearest.x;
              const relZ = gz - nearest.z;
              const side: 1 | -1 = relX * tanX + relZ * tanZ >= 0 ? 1 : -1;
              const sideNeighbor = side > 0 ? rightNb : leftNb;
              if (sideNeighbor) {
                const spot = computeBridgeSpot(nearest, sideNeighbor, p.tiltX);
                gx = spot.x;
                gz = spot.z;
                gy = spot.y + p.heightOffset;
                rotY = spot.rotY + p.rotOffset;
                snapped = true;
              } else {
                const spacing = BLOCK_UNIT.width * 0.96;
                const isCurvedWrap = me.carrying.shape === 'curved' || me.carrying.shape === 'arch';
                const curveStep = isCurvedWrap ? side * 0.4 : 0;
                const midRot = nearest.rotY + curveStep * 0.5;
                gx = nearest.x + Math.cos(midRot) * spacing * side;
                gz = nearest.z - Math.sin(midRot) * spacing * side;
                gy = nearest.y + p.heightOffset;
                rotY = nearest.rotY + curveStep + p.rotOffset;
                snapped = true;
              }
            }
          }
        }

        if (!snapped) {
          let supportTopY = 0;
          for (const pb of placedBlocksRef.current) {
            const dx = gx - pb.x;
            const dz = gz - pb.z;
            const cosR = Math.cos(-pb.rotY);
            const sinR = Math.sin(-pb.rotY);
            const lx = dx * cosR - dz * sinR;
            const lz = dx * sinR + dz * cosR;
            if (Math.abs(lx) < BLOCK_UNIT.width * 0.68 && Math.abs(lz) < BLOCK_UNIT.depth * 0.78) {
              const topY = pb.y + BLOCK_UNIT.height * 0.5;
              if (topY > supportTopY) supportTopY = topY;
            }
          }
          gy = supportTopY + BLOCK_UNIT.height * 0.5 + p.heightOffset;
          if (p.snapAssist) {
            const step = Math.PI / 12;
            rotY = Math.round(rotY / step) * step;
          }
        }

        // 미리보기 자리가 이미 차 있으면 한 층씩 올려서 빈 자리로
        for (let i = 0; i < 16; i++) {
          const yy = gy;
          const occupied = placedBlocksRef.current.some(
            (pb) => Math.hypot(pb.x - gx, pb.z - gz) < 0.3 && Math.abs(pb.y - yy) < 0.2
          );
          if (!occupied) break;
          gy += BLOCK_UNIT.height;
        }

        const tiltLift = Math.abs(Math.sin(p.tiltX)) * (BLOCK_UNIT.depth * 0.44);
        p.previewX = gx;
        p.previewY = Math.max(BLOCK_UNIT.height * 0.5 + tiltLift, gy);
        p.previewZ = gz;
        p.previewRotY = rotY;
        p.previewTiltX = p.tiltX;
        p.isSnapped = snapped;
      }
    }

    syncLocalPlayerTransform(nx, playerYRef.current, nz, nRotY, moveSpeed, pushingId);

    // 6. Smooth Free 3D Orbit Camera — full upward sky tilt (-0.58..1.32 rad) so players can look right up at the sky blimp, balloons & aurora!
    const zoom = cameraZoomRef.current;
    const pitch = THREE.MathUtils.clamp(cameraPitchRef.current, -0.58, 1.32);
    cameraPitchRef.current = pitch;
    const orbitRadius = 13.6 * zoom;
    const effPitch = Math.max(0.06, pitch);
    const horizDist = Math.cos(effPitch) * orbitRadius;
    const vertHeight = Math.sin(effPitch) * orbitRadius + 1.15;
    const desiredCamPos = new THREE.Vector3(
      nx + Math.sin(yaw) * horizDist,
      Math.max(1.05, vertHeight + playerYRef.current * 0.35),
      nz + Math.cos(yaw) * horizDist
    );
    // When pitching below horizontal (pitch < 0.32), keep camera safely above snow while aiming gaze smoothly UP into the sky!
    const upwardTilt = Math.max(0, 0.32 - pitch);
    const skyGazeLift = upwardTilt * upwardTilt * 14.5 + upwardTilt * 7.8;
    const lookAheadDist = upwardTilt * 9.0;
    const desiredLook = new THREE.Vector3(
      nx - Math.sin(yaw) * lookAheadDist,
      1.2 + skyGazeLift + playerYRef.current * 0.35,
      nz - Math.cos(yaw) * lookAheadDist
    );

    camPosRef.current.lerp(desiredCamPos, 1 - Math.exp(-8.5 * dt));
    camLookRef.current.lerp(desiredLook, 1 - Math.exp(-10.5 * dt));
    camera.position.copy(camPosRef.current);
    camera.lookAt(camLookRef.current);

    if (!reducedMotionRef.current) {
      const j = juiceRef.current;
      if (j.trauma > 0.001) {
        j.trauma = Math.max(0, j.trauma - 1.5 * dt);
        const sh = j.trauma * j.trauma;
        const freq = clock.elapsedTime * 28;
        camera.position.x += 0.28 * sh * pseudoNoise(freq, 1);
        camera.position.y += 0.22 * sh * pseudoNoise(freq, 2);
      }
      if (j.fovPunch > 0.01 && camera instanceof THREE.PerspectiveCamera) {
        j.fovPunch *= Math.exp(-dt / 0.2);
        if (j.fovPunch < 0.02) j.fovPunch = 0;
        camera.fov = BASE_FOV + j.fovPunch;
        camera.updateProjectionMatrix();
      }
    }

    // 7. Recompute Smart Mobile Action & Contextual Nearby Placed Block ("회수" button)
    if (nowPerf - lastActionCheckRef.current > 110) {
      lastActionCheckRef.current = nowPerf;
      const nextAct = computeSmartAction(
        me.x,
        me.z,
        me.carrying,
        snowballsRef.current,
        snowmenRef.current,
        snowBlocksRef.current,
        propsRef.current
      );
      const key = `${nextAct.type}|${nextAct.label}|${nextAct.targetId || ''}|${nextAct.secondaryTargetId || ''}|${nextAct.subtext || ''}`;
      if (key !== lastActionKeyRef.current) {
        lastActionKeyRef.current = key;
        setContextAction(nextAct);
      }

      // Check if standing near any placed snow block so contextual "회수" button appears cleanly above main action!
      let nearBlockId: string | null = null;
      let bestBlockDist = 4.2;
      for (const pb of placedBlocksRef.current) {
        const d = Math.hypot(pb.x - me.x, pb.z - me.z);
        if (d < bestBlockDist) {
          bestBlockDist = d;
          nearBlockId = pb.id;
        }
      }
      if (nearBlockId !== lastNearbyBlockRef.current) {
        lastNearbyBlockRef.current = nearBlockId;
        setNearbyPlacedBlockId(nearBlockId);
      }
    }
  });

  return null;
};

function computeSmartAction(
  px: number,
  pz: number,
  carrying: ReturnType<typeof useGame>['localPlayerRef']['current']['carrying'],
  snowballs: ReturnType<typeof useGame>['snowballsRef']['current'],
  snowmen: ReturnType<typeof useGame>['snowmenRef']['current'],
  snowBlocks: ReturnType<typeof useGame>['snowBlocksRef']['current'],
  props: ReturnType<typeof useGame>['propsRef']['current']
): ContextAction {
  if (carrying) {
    if (carrying.kind === 'snowblock') {
      const meta = BLOCK_SHAPE_META[carrying.shape];
      const count = carrying.count ?? 1;
      return {
        type: 'place_free_block',
        label: `블록 놓기 (${count})`,
        accent: '#3ec495',
        subtext: `${meta.shortName} · 화면 터치로 위치 지정`,
      };
    }

    if (carrying.kind === 'prop') {
      for (const sm of snowmen) {
        const smR = (sm.tiers[0]?.radius ?? 0.8) * (sm.meltScale ?? 1);
        if (Math.hypot(sm.x - px, sm.z - pz) < smR + 2.3) {
          return {
            type: 'decorate_snowman',
            label: '눈사람 꾸미기',
            accent: '#f08c4b',
            subtext: PROP_META[carrying.propType].label,
            targetId: sm.id,
          };
        }
      }
      return {
        type: 'drop_item',
        label: '내려놓기',
        accent: '#8a8279',
        subtext: PROP_META[carrying.propType].label,
      };
    }

    if (carrying.kind === 'snowball') {
      return {
        type: 'throw_snowball',
        label: '눈 던지기',
        accent: '#4db8e8',
        subtext: '친구에게 톡!',
      };
    }
  }

  for (let i = 0; i < snowballs.length; i++) {
    for (let j = i + 1; j < snowballs.length; j++) {
      const a = snowballs[i];
      const b = snowballs[j];
      // Prevent accidental micro-snowmen from two tiny throwing snowballs (< 0.44)!
      if (Math.max(a.radius, b.radius) < 0.44) continue;
      const pairDist = Math.hypot(a.x - b.x, a.z - b.z);
      if (pairDist < a.radius + b.radius + 0.68) {
        const nearA = Math.hypot(a.x - px, a.z - pz) < a.radius + 2.3;
        const nearB = Math.hypot(b.x - px, b.z - pz) < b.radius + 2.3;
        if (nearA || nearB) {
          const isGiant = Math.max(a.radius, b.radius) >= 1.25;
          return {
            type: 'merge_snowman',
            label: isGiant ? '초대형 합체!' : '눈사람 합체!',
            accent: '#eb7055',
            subtext: '두 눈덩이를 위로 퐁',
            targetId: a.id,
            secondaryTargetId: b.id,
          };
        }
      }
    }
  }

  let closestCarveBall: (typeof snowballs)[number] | null = null;
  let closestCarveDist = Infinity;
  for (const b of snowballs) {
    const d = Math.hypot(b.x - px, b.z - pz);
    if (b.radius >= CARVE_MIN_RADIUS && d < b.radius + 1.65 && d < closestCarveDist) {
      closestCarveDist = d;
      closestCarveBall = b;
    }
  }
  if (closestCarveBall) {
    const count = getBlocksFromSnowballRadius(closestCarveBall.radius);
    return {
      type: 'carve_block',
      label: '블록 조각',
      accent: '#3ec495',
      subtext: `6가지 모양 · ${count}개 생성`,
      targetId: closestCarveBall.id,
    };
  }

  for (const blk of snowBlocks) {
    if (Math.hypot(blk.x - px, blk.z - pz) < 1.95) {
      const meta = BLOCK_SHAPE_META[blk.shape];
      return {
        type: 'pickup_block',
        label: `${meta.shortName} 들기`,
        accent: '#4db8e8',
        subtext: '자유 각도로 쌓기',
        targetId: blk.id,
      };
    }
  }

  for (const item of props) {
    if (Math.hypot(item.x - px, item.z - pz) < 1.85) {
      return {
        type: 'pickup_prop',
        label: `${PROP_META[item.propType].label}`,
        accent: '#f0a24b',
        subtext: '소품 줍기',
        targetId: item.id,
      };
    }
  }

  for (const b of snowballs) {
    const d = Math.hypot(b.x - px, b.z - pz);
    if (b.radius < 0.36 && d < 1.5) {
      return {
        type: 'pickup_snowball',
        label: '눈덩이 들기',
        accent: '#5caee8',
        subtext: '밀면 더 커져요',
        targetId: b.id,
      };
    }
  }

  // Keep central cobblestone plaza clean & uncluttered — no crafting snowballs on plaza tiles!
  if (Math.hypot(px, pz) < PLAZA_RADIUS) {
    return {
      type: 'none',
      label: '눈밭으로 이동',
      accent: '#7892b0',
      subtext: '타일 밖에서 눈 뭉치기',
    };
  }

  return {
    type: 'make_snowball',
    label: '눈 뭉치기',
    accent: '#4db8e8',
    subtext: '굴릴수록 커져요',
  };
}
