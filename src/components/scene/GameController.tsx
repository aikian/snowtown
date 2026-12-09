import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../../store/useGameStore';
import { ContextAction } from '../../types/game';
import {
  CAMPFIRE_POS,
  COTTAGES,
  getSurfaceType,
  ISLAND_RADIUS,
  PROP_META,
  ROCKS,
  TREES,
} from '../../utils/worldData';
import { BLOCK_SHAPE_META, BLOCK_UNIT, CARVE_MIN_RADIUS, getBlocksFromSnowballRadius } from '../../utils/blockShapes';
import { sound } from '../../utils/sound';

const MAX_SOLO_RADIUS = 1.9;
const MAX_COOP_RADIUS = 2.45;
const MIN_SNOWBALL_RADIUS = 0.16;

export const GameController: React.FC = () => {
  const {
    joined,
    mode,
    joyRef,
    cameraYawRef,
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
    setContextAction,
    syncLocalPlayerTransform,
    syncSnowballPush,
    syncMeltStep,
    addSnowTrail,
    triggerPrimaryAction,
    rotatePlacement,
    tiltPlacement,
    adjustHeightPlacement,
  } = useGame();

  const { camera } = useThree();
  const keysRef = useRef<Record<string, boolean>>({});
  const velRef = useRef({ x: 0, z: 0 });
  const camPosRef = useRef(new THREE.Vector3(0, 10, 16));
  const camLookRef = useRef(new THREE.Vector3(0, 1.2, 4));
  const lastActionCheckRef = useRef(0);
  const lastActionKeyRef = useRef('');
  const lastMeltRef = useRef(0);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keysRef.current[e.code] = true;
      if (e.code === 'Space' || e.code === 'KeyE') {
        e.preventDefault();
        triggerPrimaryAction();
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
  }, [adjustHeightPlacement, joyRef, rotatePlacement, tiltPlacement, triggerPrimaryAction]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const me = localPlayerRef.current;

    if (!joined) {
      // Sweeping scenic Animal Crossing village panorama on title screen
      const t = clock.elapsedTime * 0.11;
      camera.position.set(Math.sin(t) * 24, 11.2, Math.cos(t) * 24);
      camera.lookAt(-2, 1.8, -4);
      return;
    }

    // 1. Movement input (Virtual Joystick + Keyboard)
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
    // Breezier walk speed for the bigger 50m winter town!
    const baseSpeed = me.carrying ? 4.4 : 5.7;
    const targetVx = worldDirX * baseSpeed;
    const targetVz = worldDirZ * baseSpeed;

    const accel = surface === 'ice' ? 2.5 : 14.5;
    velRef.current.x += (targetVx - velRef.current.x) * (1 - Math.exp(-accel * dt));
    velRef.current.z += (targetVz - velRef.current.z) * (1 - Math.exp(-accel * dt));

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

    // Island boundary clamp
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

    resolveCircle(CAMPFIRE_POS.x, CAMPFIRE_POS.z, CAMPFIRE_POS.radius);
    for (const c of COTTAGES) resolveCircle(c.x, c.z, c.radius);
    for (const t of TREES) resolveCircle(t.x, t.z, t.radius);
    for (const r of ROCKS) resolveCircle(r.x, r.z, r.radius);
    for (const sm of snowmenRef.current) {
      const smR = (sm.tiers[0]?.radius ?? 0.7) * (sm.meltScale ?? 1);
      resolveCircle(sm.x, sm.z, smR * 0.86);
    }
    for (const pb of placedBlocksRef.current) {
      if (pb.y < 1.0 && pb.shape !== 'arch') {
        resolveCircle(pb.x, pb.z, 0.36);
      }
    }

    if (moveSpeed > 1.2 && surface === 'snow') {
      sound.playSnowCrunch(false);
    }

    // 2. Super Smooth Soft-Magnet Snowball Rolling (effortless on mobile joystick!)
    let pushingId: string | null = null;
    const nowMs = Date.now();

    if (!me.carrying) {
      for (const ball of snowballsRef.current) {
        const dx = ball.x - nx;
        const dz = ball.z - nz;
        const dist = Math.hypot(dx, dz);
        const touchDist = ball.radius + 0.54;

        if (dist < touchDist && dist > 0.001) {
          pushingId = ball.id;
          const dirX = dx / dist;
          const dirZ = dz / dist;

          const pushDot = velRef.current.x * dirX + velRef.current.z * dirZ;
          if (pushDot > 0.05 || inputMag > 0.1) {
            const isCoop = ball.pushers.length >= 2;
            const maxR = isCoop ? MAX_COOP_RADIUS : MAX_SOLO_RADIUS;
            const weightFactor = Math.max(0.52, 1.16 - ball.radius * 0.24) * (isCoop ? 1.45 : 1.0);
            const pushSpeed = Math.max(moveSpeed, 1.8) * weightFactor;

            // Strong steering follow makes steering snowballs with a thumbstick super intuitive!
            const blendX = dirX * 0.32 + worldDirX * 0.68;
            const blendZ = dirZ * 0.32 + worldDirZ * 0.68;
            const bLen = Math.hypot(blendX, blendZ) || 1;
            const moveX = (blendX / bLen) * pushSpeed * dt;
            const moveZ = (blendZ / bLen) * pushSpeed * dt;

            ball.x += moveX;
            ball.z += moveZ;
            ball.vx = moveX / Math.max(dt, 0.01);
            ball.vz = moveZ / Math.max(dt, 0.01);

            const bDist = Math.hypot(ball.x, ball.z);
            if (bDist > ISLAND_RADIUS - 2.0) {
              const s = (ISLAND_RADIUS - 2.0) / bDist;
              ball.x *= s;
              ball.z *= s;
            }

            const rolledDist = Math.hypot(moveX, moveZ);
            ball.rotZ -= moveX / Math.max(ball.radius, 0.2);
            ball.rotX += moveZ / Math.max(ball.radius, 0.2);

            const ballSurf = getSurfaceType(ball.x, ball.z);
            if (ballSurf === 'snow') {
              const growthRate = isCoop ? 0.068 : 0.046;
              ball.radius = Math.min(maxR, ball.radius + rolledDist * growthRate);
              addSnowTrail(ball.x, ball.z, ball.radius * 0.85);
              if (rolledDist > 0.01) sound.playSnowCrunch(ball.radius > 0.8);
            } else if (ballSurf === 'stone') {
              ball.radius = Math.max(0.22, ball.radius - rolledDist * 0.02);
            }

            ball.lastRolledAt = nowMs;
            ball.updatedAt = nowMs;
            if (!ball.pushers.includes(me.id)) {
              ball.pushers = [...ball.pushers, me.id];
            }
            syncSnowballPush(ball);
          }

          nx = ball.x - dirX * touchDist;
          nz = ball.z - dirZ * touchDist;
        } else if (ball.pushers.includes(me.id)) {
          ball.pushers = ball.pushers.filter((id) => id !== me.id);
          syncSnowballPush(ball);
        }
      }
    }

    // Passive ice glide
    for (const ball of snowballsRef.current) {
      if (Math.hypot(ball.vx, ball.vz) > 0.05 && ball.id !== pushingId) {
        const surf = getSurfaceType(ball.x, ball.z);
        const drag = surf === 'ice' ? 0.85 : 6.0;
        ball.x += ball.vx * dt;
        ball.z += ball.vz * dt;
        ball.rotZ -= (ball.vx * dt) / Math.max(ball.radius, 0.2);
        ball.rotX += (ball.vz * dt) / Math.max(ball.radius, 0.2);
        const damp = Math.exp(-drag * dt);
        ball.vx *= damp;
        ball.vz *= damp;
      }
    }

    // 3. Thrown snowballs
    if (thrownRef.current.length > 0) {
      const alive = [];
      for (const tb of thrownRef.current) {
        tb.x += tb.vx * dt;
        tb.y += tb.vy * dt;
        tb.z += tb.vz * dt;
        tb.vy -= 14 * dt;
        let hit = false;
        for (const p of Object.values(playersRef.current)) {
          if (p.id !== tb.fromId && Math.hypot(p.x - tb.x, p.z - tb.z) < 0.65 && tb.y < 1.8) {
            p.snowHitUntil = Date.now() + 2600;
            sound.playPop(340);
            hit = true;
            break;
          }
        }
        if (!hit && tb.y > 0.1 && Date.now() - tb.createdAt < 2500) {
          alive.push(tb);
        }
      }
      thrownRef.current = alive;
    }

    // 4. Slow Melting Over Time (solo mode; online mode melts authoritatively on server)
    if (mode === 'solo' && nowMs - lastMeltRef.current > 1000) {
      lastMeltRef.current = nowMs;
      let changed = false;

      const nextBalls: typeof snowballsRef.current = [];
      for (const b of snowballsRef.current) {
        const idleSec = (nowMs - (b.lastRolledAt || b.updatedAt)) / 1000;
        if (idleSec > 6 && b.pushers.length === 0) {
          const shrunk = b.radius - 0.007;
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
        const nextScale = (sm.meltScale ?? 1) - 0.0014;
        changed = true;
        if (nextScale >= 0.36) {
          nextSnowmen.push({ ...sm, meltScale: nextScale });
        }
      }

      if (changed) {
        syncMeltStep(nextBalls, nextSnowmen);
      }
    }

    // 5. Freeform Snow Block Live Ghost Preview (with optional gentle Snap Assist!)
    if (me.carrying?.kind === 'snowblock') {
      const p = placementRef.current;
      const dist = 1.75;
      let gx = nx + Math.sin(nRotY) * dist;
      let gz = nz + Math.cos(nRotY) * dist;
      let rotY = nRotY + p.rotOffset;

      if (p.snapAssist) {
        gx = Math.round(gx * 4) / 4;
        gz = Math.round(gz * 4) / 4;
        const step = Math.PI / 12; // clean 15-deg snap when snapAssist is active!
        rotY = Math.round(rotY / step) * step;
      }

      let supportTopY = 0;
      for (const pb of placedBlocksRef.current) {
        const hDist = Math.hypot(pb.x - gx, pb.z - gz);
        if (hDist < 0.72) {
          const topY = pb.y + BLOCK_UNIT.height * 0.5;
          if (topY > supportTopY) supportTopY = topY;
        }
      }

      p.previewX = gx;
      p.previewZ = gz;
      p.previewY = supportTopY + BLOCK_UNIT.height * 0.5 + p.heightOffset;
      p.previewRotY = rotY;
      p.previewTiltX = p.tiltX;
    }

    syncLocalPlayerTransform(nx, 0, nz, nRotY, moveSpeed, pushingId);

    // 6. Smooth Follow Camera
    const zoom = cameraZoomRef.current;
    const camDist = 11.6 * zoom;
    const camHeight = 7.6 * zoom;
    const desiredCamPos = new THREE.Vector3(
      nx + Math.sin(yaw) * camDist,
      camHeight,
      nz + Math.cos(yaw) * camDist
    );
    const desiredLook = new THREE.Vector3(nx, 1.15, nz);

    camPosRef.current.lerp(desiredCamPos, 1 - Math.exp(-7.5 * dt));
    camLookRef.current.lerp(desiredLook, 1 - Math.exp(-9.5 * dt));
    camera.position.copy(camPosRef.current);
    camera.lookAt(camLookRef.current);

    // 7. Recompute Smart Mobile Action
    const nowPerf = performance.now();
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
      const key = `${nextAct.type}|${nextAct.targetId || ''}|${nextAct.secondaryTargetId || ''}|${nextAct.subtext || ''}`;
      if (key !== lastActionKeyRef.current) {
        lastActionKeyRef.current = key;
        setContextAction(nextAct);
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
      return {
        type: 'place_free_block',
        label: '블록 놓기',
        accent: '#3ec495',
        subtext: `${meta.shortName} 블록 배치`,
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
      subtext: `4모양 · ${count}개 생성`,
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

  return {
    type: 'make_snowball',
    label: '눈 뭉치기',
    accent: '#4db8e8',
    subtext: '굴릴수록 커져요',
  };
}
