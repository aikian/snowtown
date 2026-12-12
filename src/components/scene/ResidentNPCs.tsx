import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { EmoteType, PlayerAppearance, PlayerState } from '../../types/game';
import { useGame } from '../../store/useGameStore';
import {
  FENCES,
  FESTIVAL_TREE_POS,
  FROZEN_POND,
  HIGHWAY_BILLBOARDS,
  ISLAND_RADIUS,
  ROCKS,
  TREES,
  VERTICAL_AD_TOWERS,
} from '../../utils/worldData';
import { PlayerAvatar } from './PlayerAvatar';
import { emitSnowVfx } from './SnowVfxSystem';
import { sound } from '../../utils/sound';

interface NpcProfile {
  id: string;
  name: string;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  speed: number;
  appearance: PlayerAppearance;
  behavior: 'snowball_roller' | 'igloo_builder' | 'ice_skater' | 'plaza_host';
  chatLines: string[];
}

export const RESIDENT_NPCS: NpcProfile[] = [
  {
    id: 'npc-1',
    name: '포근한눈토끼',
    homeX: -3.5,
    homeZ: 17.5,
    patrolRadius: 11,
    speed: 3.6,
    behavior: 'snowball_roller',
    appearance: {
      hatStyle: 'bunny',
      hatColor: '#f285a7',
      scarfColor: '#4aab7a',
      coatColor: '#fff5e4',
      skinColor: '#ffe0c4',
    },
    chatLines: [
      '같이 초대형 눈사람 만들어볼래? ☃️',
      '눈덩이 오래 굴리면 전광판 1위 가능!',
      '우와 여기 눈 진짜 푹신해~',
      '눈싸움 한판 어때? ❄️',
    ],
  },
  {
    id: 'npc-2',
    name: '신나는북극곰',
    homeX: 0,
    homeZ: 0,
    patrolRadius: 72,
    speed: 4.3,
    behavior: 'igloo_builder',
    appearance: {
      hatStyle: 'bear',
      hatColor: '#f0b443',
      scarfColor: '#e85d46',
      coatColor: '#d8e6de',
      skinColor: '#f7cba2',
    },
    chatLines: [
      '와~ 맵 저 끝까지 엄청 넓다! 탐험 중 🧭',
      '북동쪽 구석 대형 트리 구경 가볼래? 🎄',
      '전광판 앞뒤로 다 보이네! 눌러봐 👀',
      '이글루 2층은 두 블록 사이를 터치해봐!',
    ],
  },
  {
    id: 'npc-3',
    name: '반짝이는펭귄',
    homeX: FROZEN_POND.x,
    homeZ: FROZEN_POND.z,
    patrolRadius: FROZEN_POND.radius - 1.4,
    speed: 4.5,
    behavior: 'ice_skater',
    appearance: {
      hatStyle: 'beanie',
      hatColor: '#58a4e3',
      scarfColor: '#eb6e8a',
      coatColor: '#dce8f7',
      skinColor: '#ffe0c4',
    },
    chatLines: [
      '얼음 호수 위 씽씽 미끄러진다~ ⛸️',
      '하늘 올려다봐! 비행선 지나간다!',
      '빙판 위에서 눈싸움하면 꿀잼!',
      '이야~ 겨울 바람 상쾌하다!',
    ],
  },
  {
    id: 'npc-4',
    name: '말랑한여우',
    homeX: 4.2,
    homeZ: 5.5,
    patrolRadius: 12,
    speed: 3.4,
    behavior: 'plaza_host',
    appearance: {
      hatStyle: 'cat',
      hatColor: '#a682e3',
      scarfColor: '#eb9852',
      coatColor: '#ffe5d9',
      skinColor: '#ffe0c4',
    },
    chatLines: [
      '스노우타운에 온 걸 환영해! ✨',
      '위 연필 버튼으로 눈밭에 그림 그려봐!',
      '중앙 대형 트리 앞에서 사진 찍자 🎄',
      '친구 초대해서 같이 놀자~',
    ],
  },
];

interface NpcRuntime {
  targetX: number;
  targetZ: number;
  waitUntil: number;
  nextChatAt: number;
  nextHopAt: number;
  nextThrowAt: number;
  vy: number;
  lastHitUntil: number;
  retaliateAt: number;
  skateAngle: number;
  stuckTime: number;
  lastProgressX: number;
  lastProgressZ: number;
  waypointStartedAt: number;
}

function pickNextWaypoint(profile: NpcProfile): { x: number; z: number } {
  const angle = Math.random() * Math.PI * 2;
  const dist = (0.35 + Math.random() * 0.65) * profile.patrolRadius;
  let x = profile.homeX + Math.cos(angle) * dist;
  let z = profile.homeZ + Math.sin(angle) * dist;
  // Avoid giant centerpiece tree
  if (Math.hypot(x - FESTIVAL_TREE_POS.x, z - FESTIVAL_TREE_POS.z) < 4.2) {
    x += 4.6;
  }
  const r = Math.hypot(x, z);
  if (r > ISLAND_RADIUS - 8) {
    const k = (ISLAND_RADIUS - 8) / r;
    x *= k;
    z *= k;
  }
  return { x, z };
}

function pickTurnAroundWaypoint(px: number, pz: number, curRotY: number): { x: number; z: number } {
  // Turn ~180 degrees around (+/- 45 deg) and walk 9-16m clear of the obstacle!
  const backAngle = curRotY + Math.PI + (Math.random() - 0.5) * 1.4;
  const dist = 9 + Math.random() * 7;
  let x = px + Math.sin(backAngle) * dist;
  let z = pz + Math.cos(backAngle) * dist;
  const r = Math.hypot(x, z);
  if (r > ISLAND_RADIUS - 10) {
    const k = (ISLAND_RADIUS - 10) / r;
    x *= k;
    z *= k;
  }
  return { x, z };
}

export const ResidentNPCs: React.FC = () => {
  const { joined, mode, playersRef, localPlayerRef, snowballsRef, thrownRef, placedBlocksRef } = useGame();
  const runtimeRef = useRef<Record<string, NpcRuntime>>({});

  // Register all 4 resident NPCs into playersRef so they render via PlayerAvatar & participate in snowball fights!
  useEffect(() => {
    const now = Date.now();
    for (let i = 0; i < RESIDENT_NPCS.length; i++) {
      const npc = RESIDENT_NPCS[i];
      if (!playersRef.current[npc.id]) {
        const initState: PlayerState = {
          id: npc.id,
          name: npc.name,
          x: npc.homeX,
          y: 0,
          z: npc.homeZ,
          rotY: Math.random() * Math.PI * 2,
          speed: 0,
          appearance: npc.appearance,
          carrying: null,
          pushingSnowballId: null,
          emote: null,
          chat: null,
          sitting: false,
        };
        playersRef.current[npc.id] = initState;
      }
      if (!runtimeRef.current[npc.id]) {
        const wp = pickNextWaypoint(npc);
        runtimeRef.current[npc.id] = {
          targetX: wp.x,
          targetZ: wp.z,
          waitUntil: now + 1200 + i * 900,
          nextChatAt: now + 4500 + i * 3800,
          nextHopAt: now + 3500 + i * 2400,
          nextThrowAt: now + 10000 + i * 4500,
          vy: 0,
          lastHitUntil: 0,
          retaliateAt: 0,
          skateAngle: i * 1.4,
          stuckTime: 0,
          lastProgressX: npc.homeX,
          lastProgressZ: npc.homeZ,
          waypointStartedAt: now,
        };
      }
    }
  }, [joined, playersRef]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = Date.now();
    const me = localPlayerRef.current;

    for (let idx = 0; idx < RESIDENT_NPCS.length; idx++) {
      const profile = RESIDENT_NPCS[idx];
      let p = playersRef.current[profile.id];
      if (!p) {
        // Re-inject seamlessly after any room snapshot refresh!
        p = {
          id: profile.id,
          name: profile.name,
          x: profile.homeX,
          y: 0,
          z: profile.homeZ,
          rotY: 0,
          speed: 0,
          appearance: profile.appearance,
          carrying: null,
          pushingSnowballId: null,
          emote: null,
          chat: null,
          sitting: false,
        };
        playersRef.current[profile.id] = p;
      }

      const rt = runtimeRef.current[profile.id];
      if (!rt) continue;

      // Detect if just hit by a snowball -> jump back comically & plan a playful snowball toss back!
      if ((p.snowHitUntil || 0) > rt.lastHitUntil) {
        rt.lastHitUntil = p.snowHitUntil || 0;
        rt.vy = 4.6;
        p.chat = { text: '앗 차가워! 복수한다~ ❄️', until: now + 3200 };
        rt.retaliateAt = now + 2600;
      }

      // Playful snowball counter-throw when hit!
      if (rt.retaliateAt > 0 && now >= rt.retaliateAt && joined) {
        rt.retaliateAt = 0;
        const dx = me.x - p.x;
        const dz = me.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.2 && d < 22) {
          const dirX = dx / d;
          const dirZ = dz / d;
          p.rotY = Math.atan2(dirX, dirZ);
          thrownRef.current.push({
            id: `tb-npc-${now}-${idx}`,
            fromId: p.id,
            x: p.x + dirX * 0.65,
            y: p.y + 1.15,
            z: p.z + dirZ * 0.65,
            vx: dirX * 11.8,
            vy: 3.9,
            vz: dirZ * 11.8,
            createdAt: now,
          });
          sound.playThrow();
        }
      }

      // Vertical hop physics
      if (p.y > 0 || rt.vy > 0) {
        p.y += rt.vy * dt;
        rt.vy -= 20 * dt;
        if (p.y <= 0) {
          p.y = 0;
          rt.vy = 0;
        }
      } else if (now > rt.nextHopAt) {
        rt.nextHopAt = now + 4500 + Math.random() * 6500;
        if (Math.random() < 0.65) {
          rt.vy = 5.4;
          emitSnowVfx(p.x, 0.06, p.z, 'step');
        }
      }

      // Behavior movement
      if (profile.behavior === 'ice_skater') {
        // Smooth figure-8 / orbital ice skating on the eastern frozen lake!
        rt.skateAngle += dt * 0.52;
        const tx = FROZEN_POND.x + Math.cos(rt.skateAngle) * (FROZEN_POND.radius * 0.64);
        const tz = FROZEN_POND.z + Math.sin(rt.skateAngle * 2) * (FROZEN_POND.radius * 0.44);
        const dx = tx - p.x;
        const dz = tz - p.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.05) {
          const step = Math.min(d, profile.speed * dt);
          p.x += (dx / d) * step;
          p.z += (dz / d) * step;
          const targetRot = Math.atan2(dx, dz);
          let diff = targetRot - p.rotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.rotY += diff * (1 - Math.exp(-9 * dt));
          p.speed = profile.speed;
        }
      } else if (now >= rt.waitUntil) {
        // Snowball roller tries walking toward a nearby snowball playfully!
        if (profile.behavior === 'snowball_roller' && snowballsRef.current.length > 0 && Math.random() < 0.015) {
          const ball = snowballsRef.current[0];
          if (Math.hypot(ball.x - profile.homeX, ball.z - profile.homeZ) < 18) {
            rt.targetX = ball.x;
            rt.targetZ = ball.z;
          }
        }

        const dx = rt.targetX - p.x;
        const dz = rt.targetZ - p.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.55) {
          p.speed = 0;
          rt.waitUntil = now + 1800 + Math.random() * 2800;
          const wp = pickNextWaypoint(profile);
          rt.targetX = wp.x;
          rt.targetZ = wp.z;
          // Playful wave or cheer emote while pausing
          if (Math.random() < 0.55) {
            const emotes: EmoteType[] = ['wave', 'cheer', 'clap'];
            p.emote = { type: emotes[Math.floor(Math.random() * emotes.length)], until: now + 2600 };
          }
        } else {
          const dirX = dx / dist;
          const dirZ = dz / dist;
          const move = Math.min(dist, profile.speed * dt);
          p.x += dirX * move;
          p.z += dirZ * move;
          p.speed = profile.speed;

          // Resolve collisions against fences, giant tree, rocks, trees, billboards, towers & placed igloo blocks!
          let bumped = false;
          const pushOut = (ox: number, oz: number, minR: number) => {
            const odx = p.x - ox;
            const odz = p.z - oz;
            const od = Math.hypot(odx, odz);
            if (od < minR && od > 0.001) {
              p.x = ox + (odx / od) * minR;
              p.z = oz + (odz / od) * minR;
              bumped = true;
            }
          };

          pushOut(FESTIVAL_TREE_POS.x, FESTIVAL_TREE_POS.z, FESTIVAL_TREE_POS.radius + 0.65);
          for (const f of FENCES) pushOut(f.x, f.z, 1.35);
          for (const r of ROCKS) pushOut(r.x, r.z, r.radius + 0.65);
          for (const tr of TREES) pushOut(tr.x, tr.z, tr.radius + 0.65);
          for (const bb of HIGHWAY_BILLBOARDS) pushOut(bb.x, bb.z, 2.1);
          for (const vt of VERTICAL_AD_TOWERS) pushOut(vt.x, vt.z, 2.7);
          for (const pb of placedBlocksRef.current) {
            if (pb.y < 1.2) pushOut(pb.x, pb.z, 0.95);
          }

          // Anti-stuck detector: if blocked by logs/fences/structures or stalling, immediately turn around!
          const progDist = Math.hypot(p.x - rt.lastProgressX, p.z - rt.lastProgressZ);
          if (progDist > 0.45 && !bumped) {
            rt.lastProgressX = p.x;
            rt.lastProgressZ = p.z;
            rt.stuckTime = 0;
          } else {
            rt.stuckTime += dt * (bumped ? 2.4 : 1.0);
          }

          if (rt.stuckTime > 0.55 || now - rt.waypointStartedAt > 18000) {
            const turnWp = pickTurnAroundWaypoint(p.x, p.z, p.rotY);
            rt.targetX = turnWp.x;
            rt.targetZ = turnWp.z;
            rt.stuckTime = 0;
            rt.lastProgressX = p.x;
            rt.lastProgressZ = p.z;
            rt.waypointStartedAt = now;
          }

          const targetRot = Math.atan2(dirX, dirZ);
          let diff = targetRot - p.rotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.rotY += diff * (1 - Math.exp(-10 * dt));

          // Gently nudge nearby snowball in Solo mode so NPC visibly rolls snowballs!
          if (mode === 'solo' && profile.behavior === 'snowball_roller') {
            for (const ball of snowballsRef.current) {
              const bdx = ball.x - p.x;
              const bdz = ball.z - p.z;
              const bd = Math.hypot(bdx, bdz);
              if (bd < ball.radius + 0.55 && bd > 0.01) {
                ball.x += (bdx / bd) * move * 0.7;
                ball.z += (bdz / bd) * move * 0.7;
                ball.radius = Math.min(1.45, ball.radius + move * 0.012);
                ball.rotZ -= ((bdx / bd) * move * 0.7) / Math.max(ball.radius, 0.2);
                ball.rotX += ((bdz / bd) * move * 0.7) / Math.max(ball.radius, 0.2);
                ball.lastRolledAt = now;
              }
            }
          }
        }
      } else {
        p.speed = 0;
        // Turn & wave warmly if local player walks right next to this NPC!
        if (joined) {
          const pd = Math.hypot(me.x - p.x, me.z - p.z);
          if (pd < 5.5) {
            const lookAngle = Math.atan2(me.x - p.x, me.z - p.z);
            let diff = lookAngle - p.rotY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            p.rotY += diff * (1 - Math.exp(-8 * dt));
            if (!p.emote || p.emote.until < now) {
              p.emote = { type: 'wave', until: now + 2400 };
            }
          }
        }
      }

      // Friendly ambient Korean winter chatter
      if (joined && now > rt.nextChatAt) {
        rt.nextChatAt = now + 11000 + Math.random() * 14000;
        const distToMe = Math.hypot(me.x - p.x, me.z - p.z);
        if (distToMe < 32) {
          const line = profile.chatLines[Math.floor(Math.random() * profile.chatLines.length)];
          p.chat = { text: line, until: now + 4500 };
        }
      }

      // Occasional playful snowball toss toward another NPC so the park feels super lively!
      if (joined && now > rt.nextThrowAt) {
        rt.nextThrowAt = now + 14000 + Math.random() * 14000;
        const other = RESIDENT_NPCS[(idx + 1) % RESIDENT_NPCS.length];
        const op = playersRef.current[other.id];
        if (op && Math.hypot(op.x - p.x, op.z - p.z) < 22 && Math.hypot(me.x - p.x, me.z - p.z) < 30) {
          const dx = op.x - p.x;
          const dz = op.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          thrownRef.current.push({
            id: `tb-npc-play-${now}-${idx}`,
            fromId: p.id,
            x: p.x + (dx / d) * 0.6,
            y: 1.15,
            z: p.z + (dz / d) * 0.6,
            vx: (dx / d) * 11.2,
            vy: 4.0,
            vz: (dz / d) * 11.2,
            createdAt: now,
          });
        }
      }
    }
  });

  return (
    <group>
      {RESIDENT_NPCS.map((npc) => (
        <PlayerAvatar key={npc.id} playerId={npc.id} isLocal={false} />
      ))}
    </group>
  );
};
