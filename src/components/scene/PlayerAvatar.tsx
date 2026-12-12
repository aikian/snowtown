import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';

const FAR_LABEL_OUT = 22; // 이 거리보다 멀어지면 점으로
const FAR_LABEL_IN = 19; // 이 거리보다 가까워지면 다시 이름표로
import * as THREE from 'three';
import { EmoteType, HatStyle, PlayerState, PropType } from '../../types/game';
import { useGame } from '../../store/useGameStore';
import { SnowBlockShapeMesh } from './SnowBlockShapes';

interface PlayerAvatarProps {
  playerId: string;
  isLocal: boolean;
}

const EMOTE_LABEL: Record<EmoteType, string> = {
  wave: '안녕!',
  clap: '짝짝짝!',
  cheer: '만세!',
  cocoa: '핫초코~',
  here: '여기로 와요!',
  sit: '휴식 중',
};

const HatAndEars: React.FC<{ style: HatStyle; color: string; earsRef: React.RefObject<THREE.Group> }> = ({
  style,
  color,
  earsRef,
}) => {
  if (style === 'bunny') {
    return (
      <group>
        {/* Plush winter bunny hood cap */}
        <mesh position={[0, 0.12, -0.02]} castShadow>
          <sphereGeometry args={[0.382, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
          <meshPhysicalMaterial color={color} roughness={0.86} sheen={0.55} sheenColor="#ffffff" sheenRoughness={0.75} />
        </mesh>
        {/* Cozy fluffy fur trim band */}
        <mesh position={[0, 0.13, -0.015]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.368, 0.064, 10, 22]} />
          <meshPhysicalMaterial color="#fffdf9" roughness={0.92} sheen={0.45} sheenColor="#ffffff" />
        </mesh>
        {/* Articulated plush bunny ears with soft pink inner lining */}
        <group ref={earsRef}>
          {[-0.145, 0.145].map((ex, idx) => (
            <group key={idx} position={[ex, 0.56, -0.02]} rotation={[0.08, 0, idx === 0 ? 0.15 : -0.15]}>
              <mesh castShadow>
                <capsuleGeometry args={[0.09, 0.36, 8, 12]} />
                <meshPhysicalMaterial color="#fffdf9" roughness={0.88} sheen={0.5} sheenColor="#ffeaf0" />
              </mesh>
              <mesh position={[0, -0.02, 0.05]}>
                <capsuleGeometry args={[0.048, 0.24, 6, 10]} />
                <meshStandardMaterial color="#ffb4c4" roughness={0.88} />
              </mesh>
              {/* Soft curved ear tip */}
              <mesh position={[0, 0.21, 0.025]} rotation={[0.38, 0, 0]} castShadow>
                <sphereGeometry args={[0.072, 10, 8]} />
                <meshStandardMaterial color="#fffdf9" roughness={0.88} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    );
  }

  if (style === 'bear') {
    return (
      <group>
        <mesh position={[0, 0.11, -0.02]} castShadow>
          <sphereGeometry args={[0.386, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          <meshPhysicalMaterial color={color} roughness={0.9} sheen={0.6} sheenColor="#fff7ec" sheenRoughness={0.8} />
        </mesh>
        {/* Sherpa hood rim */}
        <mesh position={[0, 0.12, -0.015]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.372, 0.058, 10, 22]} />
          <meshStandardMaterial color="#fff3e2" roughness={0.92} />
        </mesh>
        <group ref={earsRef}>
          {[-0.25, 0.25].map((ex, idx) => (
            <group key={idx} position={[ex, 0.43, -0.02]}>
              <mesh castShadow>
                <sphereGeometry args={[0.135, 14, 12]} />
                <meshPhysicalMaterial color={color} roughness={0.9} sheen={0.55} sheenColor="#ffffff" />
              </mesh>
              <mesh position={[0, -0.005, 0.072]}>
                <sphereGeometry args={[0.078, 10, 10]} />
                <meshStandardMaterial color="#fff1dc" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    );
  }

  if (style === 'cat') {
    return (
      <group>
        <mesh position={[0, 0.11, -0.02]} castShadow>
          <sphereGeometry args={[0.384, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshPhysicalMaterial color={color} roughness={0.88} sheen={0.55} sheenColor="#ffffff" />
        </mesh>
        <mesh position={[0, 0.12, -0.015]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.37, 0.055, 10, 22]} />
          <meshStandardMaterial color="#fffdf9" roughness={0.92} />
        </mesh>
        <group ref={earsRef}>
          {[-0.22, 0.22].map((ex, idx) => (
            <group key={idx} position={[ex, 0.45, -0.02]} rotation={[0.06, 0, idx === 0 ? 0.24 : -0.24]}>
              <mesh castShadow>
                <coneGeometry args={[0.125, 0.28, 6]} />
                <meshPhysicalMaterial color={color} roughness={0.88} sheen={0.5} sheenColor="#ffffff" />
              </mesh>
              <mesh position={[0, -0.02, 0.058]}>
                <coneGeometry args={[0.068, 0.17, 5]} />
                <meshStandardMaterial color="#ffb7c5" roughness={0.88} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    );
  }

  // Classic Cozy Ribbed Knit Beanie with Fluffy Pom-Pom & Earflaps
  return (
    <group>
      <mesh position={[0, 0.11, -0.02]} castShadow>
        <sphereGeometry args={[0.386, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.57]} />
        <meshPhysicalMaterial color={color} roughness={0.88} sheen={0.6} sheenColor="#ffffff" sheenRoughness={0.75} />
      </mesh>
      {/* Knit crown stripe band */}
      <mesh position={[0, 0.26, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.32, 0.032, 8, 22]} />
        <meshStandardMaterial color="#fffdf7" roughness={0.9} />
      </mesh>
      {/* Thick ribbed cream brim */}
      <mesh position={[0, 0.115, -0.015]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.372, 0.072, 10, 22]} />
        <meshPhysicalMaterial color="#fffdf9" roughness={0.94} sheen={0.5} sheenColor="#ffffff" />
      </mesh>
      <group ref={earsRef}>
        <mesh position={[0, 0.54, -0.04]} castShadow>
          <sphereGeometry args={[0.125, 14, 12]} />
          <meshPhysicalMaterial color="#fffdf9" roughness={0.94} sheen={0.65} sheenColor="#ffffff" />
        </mesh>
      </group>
    </group>
  );
};

const CarriedPropMesh: React.FC<{ propType: PropType }> = ({ propType }) => {
  switch (propType) {
    case 'carrot':
      return (
        <group rotation={[0, 0, -0.4]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.1, 0.42, 10]} />
            <meshStandardMaterial color="#ff8533" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0, -0.22]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial color="#52b788" />
          </mesh>
        </group>
      );
    case 'branches':
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.045, 0.72, 8]} />
          <meshStandardMaterial color="#7b5239" roughness={0.9} />
        </mesh>
      );
    case 'bucket':
      return (
        <mesh>
          <cylinderGeometry args={[0.2, 0.16, 0.3, 12]} />
          <meshStandardMaterial color="#e65353" roughness={0.45} metalness={0.12} />
        </mesh>
      );
    case 'beanie':
      return (
        <group>
          <mesh>
            <sphereGeometry args={[0.2, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#5da9e9" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial color="#fffdf9" />
          </mesh>
        </group>
      );
    case 'scarf':
      return (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.18, 0.065, 10, 16]} />
          <meshStandardMaterial color="#ef6c6c" roughness={0.85} />
        </mesh>
      );
  }
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({ playerId, isLocal }) => {
  const { playersRef, localPlayerRef, juiceRef, photoMode } = useGame();
  const groupRef = useRef<THREE.Group>(null);
  const rigRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const leftFootRef = useRef<THREE.Group>(null);
  const rightFootRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const earsRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Group>(null);
  const breathRef = useRef<THREE.Mesh>(null);
  const dizzyStarsRef = useRef<THREE.Group>(null);

  const smoothPos = useRef(new THREE.Vector3());
  const prevYRef = useRef(0);
  const smoothRot = useRef(0);
  const prevRot = useRef(0);
  const bankRoll = useRef(0);
  const walkPhase = useRef(0);
  const initialized = useRef(false);

  const player: PlayerState | undefined = isLocal
    ? localPlayerRef.current
    : playersRef.current[playerId];

  // 멀리 있는 플레이어는 이름표·말풍선 대신 머리 위 색 점만 표시 (히스테리시스로 깜빡임 방지)
  const [isFar, setIsFar] = useState(false);
  const isFarRef = useRef(false);

  useFrame(({ clock, camera }, delta) => {
    const p = isLocal ? localPlayerRef.current : playersRef.current[playerId];
    if (!p || !groupRef.current) return;

    if (!isLocal) {
      const d = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
      const nextFar = isFarRef.current ? d > FAR_LABEL_IN : d > FAR_LABEL_OUT;
      if (nextFar !== isFarRef.current) {
        isFarRef.current = nextFar;
        setIsFar(nextFar);
      }
    }

    const dt = Math.min(delta, 0.05);
    if (!initialized.current) {
      smoothPos.current.set(p.x, p.y, p.z);
      smoothRot.current = p.rotY;
      prevRot.current = p.rotY;
      initialized.current = true;
    } else if (isLocal || playerId.startsWith('npc-')) {
      smoothPos.current.set(p.x, p.y, p.z);
      smoothRot.current = p.rotY;
    } else {
      smoothPos.current.lerp(new THREE.Vector3(p.x, p.y, p.z), 1 - Math.exp(-12 * dt));
      let diff = p.rotY - smoothRot.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      smoothRot.current += diff * (1 - Math.exp(-12 * dt));
    }

    const t = clock.elapsedTime;
    const speedRatio = Math.min(1, p.speed / 5.4);
    const vyApprox = (smoothPos.current.y - prevYRef.current) / Math.max(dt, 0.008);
    prevYRef.current = smoothPos.current.y;
    const isAirborne = Math.abs(vyApprox) > 0.65;
    const isPushing = Boolean(p.pushingSnowballId);
    const isCarrying = Boolean(p.carrying);
    const isHitNow = Boolean(p.snowHitUntil && p.snowHitUntil > Date.now());
    const activeEmote = p.emote && p.emote.until > Date.now() ? p.emote.type : null;

    walkPhase.current += dt * (4.5 + speedRatio * 8.5);
    const wp = walkPhase.current;

    let rotDelta = smoothRot.current - prevRot.current;
    while (rotDelta > Math.PI) rotDelta -= Math.PI * 2;
    while (rotDelta < -Math.PI) rotDelta += Math.PI * 2;
    prevRot.current = smoothRot.current;
    const targetBank = THREE.MathUtils.clamp(-rotDelta * 1.4, -0.22, 0.22) * speedRatio;
    bankRoll.current += (targetBank - bankRoll.current) * (1 - Math.exp(-10 * dt));

    groupRef.current.position.set(smoothPos.current.x, 0, smoothPos.current.z);
    groupRef.current.rotation.y = smoothRot.current;

    if (shadowRef.current) {
      shadowRef.current.position.y = isAirborne ? 0.024 : smoothPos.current.y + 0.024;
      const shScale = isAirborne ? Math.max(0.55, 1 - Math.min(1.4, smoothPos.current.y) * 0.25) : 1;
      shadowRef.current.scale.setScalar(shScale);
    }

    if (dizzyStarsRef.current) {
      dizzyStarsRef.current.visible = isHitNow;
      if (isHitNow) {
        dizzyStarsRef.current.rotation.y = t * 5.2;
        dizzyStarsRef.current.position.y = 0.68 + Math.sin(t * 7) * 0.04;
      }
    }

    if (rigRef.current) {
      rigRef.current.position.y = smoothPos.current.y;
      if (isLocal) {
        const j = juiceRef.current;
        const stiffness = 190;
        const damping = 16;
        const force = (1 - j.squashY) * stiffness;
        j.squashVel = (j.squashVel + force * dt) * Math.exp(-damping * dt);
        j.squashY = THREE.MathUtils.clamp(j.squashY + j.squashVel * dt, 0.72, 1.32);
        const sy = j.squashY;
        const sxz = 1 / Math.sqrt(sy);
        rigRef.current.scale.set(sxz, sy, sxz);
      }
    }

    if (bodyRef.current) {
      if (isHitNow) {
        bodyRef.current.position.y = Math.abs(Math.sin(t * 14)) * 0.08;
        bodyRef.current.rotation.set(-0.22, 0, Math.sin(t * 15) * 0.24);
      } else if (p.sitting) {
        bodyRef.current.position.y += (-0.18 - bodyRef.current.position.y) * (1 - Math.exp(-12 * dt));
        bodyRef.current.rotation.set(0, 0, 0);
      } else if (activeEmote === 'cheer') {
        bodyRef.current.position.y = Math.abs(Math.sin(t * 9.5)) * 0.26;
        bodyRef.current.rotation.set(0, 0, Math.sin(t * 9.5) * 0.09);
      } else if (isAirborne) {
        bodyRef.current.position.y = 0.04;
        bodyRef.current.rotation.set(0.08, 0, bankRoll.current);
      } else {
        const bob = Math.abs(Math.sin(wp)) * 0.1 * speedRatio + Math.sin(t * 2.5) * 0.022 * (1 - speedRatio);
        bodyRef.current.position.y = bob;
        const targetLeanX = isPushing ? 0.26 : speedRatio * 0.1;
        const targetWaddleZ = Math.sin(wp) * 0.085 * speedRatio + bankRoll.current;
        bodyRef.current.rotation.x += (targetLeanX - bodyRef.current.rotation.x) * (1 - Math.exp(-12 * dt));
        bodyRef.current.rotation.z += (targetWaddleZ - bodyRef.current.rotation.z) * (1 - Math.exp(-12 * dt));
      }
    }

    if (leftFootRef.current && rightFootRef.current) {
      if (p.sitting) {
        leftFootRef.current.position.set(-0.14, 0.14, 0.22);
        rightFootRef.current.position.set(0.14, 0.14, 0.22);
      } else if (isAirborne) {
        leftFootRef.current.position.set(-0.15, 0.16, 0.12);
        rightFootRef.current.position.set(0.15, 0.16, -0.1);
      } else {
        leftFootRef.current.position.set(
          -0.145,
          0.11 + Math.max(0, Math.cos(wp)) * 0.09 * speedRatio,
          Math.sin(wp) * 0.17 * speedRatio
        );
        rightFootRef.current.position.set(
          0.145,
          0.11 + Math.max(0, -Math.cos(wp)) * 0.09 * speedRatio,
          -Math.sin(wp) * 0.17 * speedRatio
        );
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      let lx = 0,
        lz = 0.22,
        rx = 0,
        rz = -0.22;
      if (isHitNow) {
        lx = -2.25 + Math.sin(t * 18) * 0.45;
        rx = -2.25 - Math.sin(t * 18) * 0.45;
        lz = 0.45;
        rz = -0.45;
      } else if (isCarrying) {
        lx = -1.28;
        lz = 0.18;
        rx = -1.28;
        rz = -0.18;
      } else if (isPushing) {
        lx = -1.18 + Math.sin(wp) * 0.12 * speedRatio;
        rx = -1.18 - Math.sin(wp) * 0.12 * speedRatio;
        lz = -0.08;
        rz = 0.08;
      } else if (isAirborne) {
        lx = -2.1;
        lz = 0.42;
        rx = -2.1;
        rz = -0.42;
      } else if (activeEmote === 'wave') {
        rx = -2.45;
        rz = -0.35 + Math.sin(t * 14) * 0.38;
      } else if (activeEmote === 'cheer') {
        lx = -2.65;
        lz = 0.32;
        rx = -2.65;
        rz = -0.32;
      } else if (activeEmote === 'clap') {
        lx = -1.0;
        rx = -1.0;
        lz = -0.35 + Math.abs(Math.sin(t * 14)) * 0.32;
        rz = 0.35 - Math.abs(Math.sin(t * 14)) * 0.32;
      } else {
        lx = -Math.sin(wp) * 0.62 * speedRatio;
        rx = Math.sin(wp) * 0.62 * speedRatio;
        lz = 0.2;
        rz = -0.2;
      }
      const k = 1 - Math.exp(-15 * dt);
      leftArmRef.current.rotation.x += (lx - leftArmRef.current.rotation.x) * k;
      leftArmRef.current.rotation.z += (lz - leftArmRef.current.rotation.z) * k;
      rightArmRef.current.rotation.x += (rx - rightArmRef.current.rotation.x) * k;
      rightArmRef.current.rotation.z += (rz - rightArmRef.current.rotation.z) * k;
    }

    if (headRef.current) {
      headRef.current.rotation.z = Math.sin(t * 2.2) * 0.03 - bankRoll.current * 0.4;
    }

    if (earsRef.current) {
      earsRef.current.rotation.x = -speedRatio * 0.24 - Math.sin(wp) * 0.08 * speedRatio;
    }
    if (scarfTailRef.current) {
      scarfTailRef.current.rotation.x = 0.14 + speedRatio * 0.52 + Math.sin(wp * 1.2) * 0.13 * speedRatio;
    }

    if (breathRef.current) {
      const cycle = (t + (playerId.charCodeAt(0) % 7) * 0.35) % 2.8;
      if (cycle < 0.75) {
        const prog = cycle / 0.75;
        breathRef.current.visible = true;
        breathRef.current.position.set(0, -0.07 + prog * 0.16, 0.42 + prog * 0.32);
        breathRef.current.scale.setScalar(0.035 + prog * 0.065);
        (breathRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.36;
      } else {
        breathRef.current.visible = false;
      }
    }

    if (eyesRef.current) {
      const blinkCycle = (t + (playerId.charCodeAt(0) % 5)) % 4.2;
      eyesRef.current.scale.y = blinkCycle > 4.08 ? 0.12 : 1;
    }
  });

  if (!player) return null;

  const { appearance, carrying, name, emote, chat, snowHitUntil } = player;
  const now = Date.now();
  const activeEmote = emote && emote.until > now ? emote.type : null;
  const activeChat = chat && chat.until > now ? chat.text : null;
  const isSnowHit = Boolean(snowHitUntil && snowHitUntil > now);

  return (
    <group ref={groupRef}>
      {/* Soft grounded contact shadow */}
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]}>
        <circleGeometry args={[0.48, 20]} />
        <meshBasicMaterial color="#6e8ca8" transparent opacity={0.34} depthWrite={false} />
      </mesh>

      {isLocal && !photoMode && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0.58]}>
          <coneGeometry args={[0.12, 0.2, 3]} />
          <meshBasicMaterial color="#3ec495" transparent opacity={0.78} />
        </mesh>
      )}

      <group ref={rigRef}>
        {/* Fur-trimmed Laced Snow Boots with dark soles */}
        {[
          { ref: leftFootRef, x: -0.145 },
          { ref: rightFootRef, x: 0.145 },
        ].map((boot, idx) => (
          <group key={idx} ref={boot.ref} position={[boot.x, 0.11, 0]}>
            {/* Rubber tread sole */}
            <mesh position={[0, -0.085, 0.02]} castShadow>
              <cylinderGeometry args={[0.115, 0.12, 0.045, 12]} />
              <meshStandardMaterial color="#3e2d24" roughness={0.92} />
            </mesh>
            {/* Warm leather snow boot */}
            <mesh position={[0, -0.01, 0.02]} scale={[0.92, 0.88, 1.18]} castShadow>
              <sphereGeometry args={[0.122, 12, 10]} />
              <meshStandardMaterial color="#7a4f38" roughness={0.78} />
            </mesh>
            {/* Plush cream fur ankle cuff */}
            <mesh position={[0, 0.075, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.095, 0.036, 8, 14]} />
              <meshStandardMaterial color="#fff9ef" roughness={0.95} />
            </mesh>
          </group>
        ))}

        <group ref={bodyRef}>
          {/* Cozy Quilted Puffer Winter Coat with plush fabric sheen */}
          <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.255, 0.375, 0.65, 22]} />
            <meshPhysicalMaterial
              color={appearance.coatColor}
              roughness={0.82}
              sheen={0.55}
              sheenColor="#ffffff"
              sheenRoughness={0.72}
            />
          </mesh>

          {/* Subtle quilted puffer seams */}
          {[0.4, 0.6].map((qy, i) => (
            <mesh key={i} position={[0, qy, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.33 - i * 0.035, 0.018, 6, 22]} />
              <meshStandardMaterial color={appearance.coatColor} roughness={0.92} />
            </mesh>
          ))}

          {/* Wooden duffle toggle buttons + cord loops */}
          {[0.61, 0.45, 0.31].map((by, i) => (
            <group key={i} position={[0, by, 0.305 + i * 0.02]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <capsuleGeometry args={[0.018, 0.065, 4, 8]} />
                <meshStandardMaterial color="#7c5236" roughness={0.68} />
              </mesh>
              <mesh position={[0, 0, -0.012]}>
                <boxGeometry args={[0.14, 0.018, 0.016]} />
                <meshStandardMaterial color="#b99a7c" roughness={0.85} />
              </mesh>
            </group>
          ))}

          {/* Fluffy white sherpa coat hem trim */}
          <mesh position={[0, 0.23, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.352, 0.064, 10, 22]} />
            <meshPhysicalMaterial color="#fffdf9" roughness={0.92} sheen={0.5} sheenColor="#ffffff" />
          </mesh>

          {/* Detailed Adventurer Leather Backpack with top flap, straps & brass buckle */}
          <group position={[0, 0.55, -0.32]}>
            <mesh castShadow>
              <boxGeometry args={[0.36, 0.36, 0.17]} />
              <meshStandardMaterial color="#b4754d" roughness={0.84} />
            </mesh>
            {/* Rounded top flap */}
            <mesh position={[0, 0.16, 0.01]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.088, 0.22, 6, 10]} />
              <meshStandardMaterial color="#9c603d" roughness={0.82} />
            </mesh>
            {/* Brass buckle clasp */}
            <mesh position={[0, 0.06, -0.095]}>
              <boxGeometry args={[0.11, 0.075, 0.032]} />
              <meshStandardMaterial color="#f5ca4c" roughness={0.35} metalness={0.45} />
            </mesh>
            {/* Front pocket */}
            <mesh position={[0, -0.07, -0.082]}>
              <boxGeometry args={[0.25, 0.14, 0.04]} />
              <meshStandardMaterial color="#c4855b" roughness={0.86} />
            </mesh>
          </group>

          {/* Plush Knit Scarf Collar + Striped Fluttering Tail */}
          <mesh position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.245, 0.092, 10, 22]} />
            <meshPhysicalMaterial
              color={appearance.scarfColor}
              roughness={0.86}
              sheen={0.55}
              sheenColor="#ffffff"
            />
          </mesh>
          <group ref={scarfTailRef} position={[0.16, 0.74, 0.21]} rotation={[0.15, 0, -0.14]}>
            <mesh position={[0, -0.12, 0]} castShadow>
              <boxGeometry args={[0.125, 0.31, 0.056]} />
              <meshPhysicalMaterial color={appearance.scarfColor} roughness={0.86} sheen={0.5} sheenColor="#ffffff" />
            </mesh>
            {/* Cream knit stripe near scarf tip */}
            <mesh position={[0, -0.21, 0.002]}>
              <boxGeometry args={[0.128, 0.045, 0.058]} />
              <meshStandardMaterial color="#fff9eb" roughness={0.9} />
            </mesh>
            {/* Cute tassel fringe */}
            {[-0.04, 0, 0.04].map((fx, i) => (
              <mesh key={i} position={[fx, -0.295, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.06, 6]} />
                <meshStandardMaterial color="#fff9eb" roughness={0.9} />
              </mesh>
            ))}
          </group>

          {/* Cozy Sleeves + Fluffy White Cuffs + Mittens */}
          <group ref={leftArmRef} position={[-0.315, 0.72, 0]}>
            <mesh position={[0, -0.13, 0]} castShadow>
              <capsuleGeometry args={[0.092, 0.19, 8, 12]} />
              <meshPhysicalMaterial color={appearance.coatColor} roughness={0.82} sheen={0.5} sheenColor="#ffffff" />
            </mesh>
            <mesh position={[0, -0.23, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.088, 0.028, 8, 14]} />
              <meshStandardMaterial color="#fffdf9" roughness={0.94} />
            </mesh>
            <mesh position={[0, -0.295, 0]} castShadow>
              <sphereGeometry args={[0.1, 12, 10]} />
              <meshPhysicalMaterial color={appearance.hatColor} roughness={0.86} sheen={0.5} sheenColor="#ffffff" />
            </mesh>
          </group>

          <group ref={rightArmRef} position={[0.315, 0.72, 0]}>
            <mesh position={[0, -0.13, 0]} castShadow>
              <capsuleGeometry args={[0.092, 0.19, 8, 12]} />
              <meshPhysicalMaterial color={appearance.coatColor} roughness={0.82} sheen={0.5} sheenColor="#ffffff" />
            </mesh>
            <mesh position={[0, -0.23, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.088, 0.028, 8, 14]} />
              <meshStandardMaterial color="#fffdf9" roughness={0.94} />
            </mesh>
            <mesh position={[0, -0.295, 0]} castShadow>
              <sphereGeometry args={[0.1, 12, 10]} />
              <meshPhysicalMaterial color={appearance.hatColor} roughness={0.86} sheen={0.5} sheenColor="#ffffff" />
            </mesh>
            {activeEmote === 'cocoa' && (
              <mesh position={[0, -0.29, 0.16]}>
                <cylinderGeometry args={[0.08, 0.07, 0.14, 12]} />
                <meshStandardMaterial color="#e76f51" roughness={0.45} />
              </mesh>
            )}
          </group>

          {/* Expressive Animal Crossing Head */}
          <group ref={headRef} position={[0, 1.17, 0]}>
            <mesh castShadow receiveShadow>
              <sphereGeometry args={[0.368, 24, 20]} />
              <meshStandardMaterial color={appearance.skinColor} roughness={0.76} />
            </mesh>

            {/* Cozy soft hair bangs peeking gently beneath hat rim */}
            <mesh position={[0, 0.16, 0.25]} rotation={[0.45, 0, 0]} scale={[1.1, 0.55, 0.7]}>
              <sphereGeometry args={[0.16, 12, 8]} />
              <meshStandardMaterial color="#573d2c" roughness={0.88} />
            </mesh>
            {[-0.22, 0.22].map((hx, i) => (
              <mesh key={i} position={[hx, 0.08, 0.18]} scale={[0.55, 0.85, 0.6]}>
                <sphereGeometry args={[0.13, 10, 8]} />
                <meshStandardMaterial color="#573d2c" roughness={0.88} />
              </mesh>
            ))}

            {/* Glossy Animated Blinking Eyes with double catchlights */}
            <group ref={eyesRef}>
              {[-0.125, 0.125].map((ex, i) => (
                <group key={i} position={[ex, 0.02, 0.328]}>
                  <mesh scale={[0.92, 1.12, 0.8]}>
                    <sphereGeometry args={[0.05, 12, 10]} />
                    <meshStandardMaterial color="#271f1c" roughness={0.14} metalness={0.05} />
                  </mesh>
                  <mesh position={[0.016, 0.02, 0.036]}>
                    <sphereGeometry args={[0.016, 8, 8]} />
                    <meshBasicMaterial color="#ffffff" />
                  </mesh>
                  <mesh position={[-0.012, -0.014, 0.036]}>
                    <sphereGeometry args={[0.008, 6, 6]} />
                    <meshBasicMaterial color="#ffffff" />
                  </mesh>
                </group>
              ))}
            </group>

            {/* Cute rosy button nose */}
            <mesh position={[0, -0.025, 0.365]}>
              <sphereGeometry args={[0.032, 8, 8]} />
              <meshStandardMaterial color="#f2a288" roughness={0.7} />
            </mesh>

            {/* Cheerful tiny curved smile */}
            <mesh position={[0, -0.09, 0.345]} rotation={[0.15, 0, Math.PI]}>
              <torusGeometry args={[0.044, 0.011, 6, 12, Math.PI * 0.85]} />
              <meshStandardMaterial color="#8f5048" roughness={0.8} />
            </mesh>

            {/* Soft warm winter blush cheeks */}
            <mesh position={[-0.215, -0.055, 0.275]}>
              <sphereGeometry args={[0.06, 10, 8]} />
              <meshBasicMaterial color="#ff93a4" transparent opacity={0.58} />
            </mesh>
            <mesh position={[0.215, -0.055, 0.275]}>
              <sphereGeometry args={[0.06, 10, 8]} />
              <meshBasicMaterial color="#ff93a4" transparent opacity={0.58} />
            </mesh>

            {/* Winter Breath Vapor Puff */}
            <mesh ref={breathRef} visible={false}>
              <sphereGeometry args={[1, 8, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
            </mesh>

            <HatAndEars
              style={appearance.hatStyle || 'beanie'}
              color={appearance.hatColor}
              earsRef={earsRef}
            />

            {/* Comedic Spinning Golden Dizzy Stars when struck by a snowball! */}
            <group ref={dizzyStarsRef} position={[0, 0.68, 0]} visible={false}>
              {[0, 1, 2].map((idx) => {
                const a = (idx / 3) * Math.PI * 2;
                return (
                  <mesh key={idx} position={[Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36]}>
                    <octahedronGeometry args={[0.075, 0]} />
                    <meshStandardMaterial color="#ffe047" emissive="#ffb703" emissiveIntensity={1.2} roughness={0.25} />
                  </mesh>
                );
              })}
            </group>

            {isSnowHit && (
              <group position={[0, 0.02, 0.37]}>
                <mesh>
                  <dodecahedronGeometry args={[0.19, 1]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.78} />
                </mesh>
                <mesh position={[0.12, -0.09, -0.03]}>
                  <sphereGeometry args={[0.085, 8, 8]} />
                  <meshStandardMaterial color="#f2f9ff" roughness={0.8} />
                </mesh>
                <mesh position={[-0.11, 0.08, -0.03]}>
                  <sphereGeometry args={[0.072, 8, 8]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.8} />
                </mesh>
              </group>
            )}
          </group>

          {carrying && (
            <group position={[0, 0.82, 0.56]}>
              {carrying.kind === 'snowblock' && (
                <SnowBlockShapeMesh shape={carrying.shape} scale={0.56} />
              )}
              {carrying.kind === 'snowball' && (
                <mesh castShadow>
                  <sphereGeometry args={[Math.min(0.28, carrying.radius), 14, 12]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.78} />
                </mesh>
              )}
              {carrying.kind === 'prop' && <CarriedPropMesh propType={carrying.propType} />}
            </group>
          )}
        </group>

        {!photoMode && isFar && (
          <mesh position={[0, 2.05, 0]} renderOrder={10}>
            <sphereGeometry args={[0.16, 10, 8]} />
            {/* 사람마다 다른 모자 색으로 점 표시 (코트는 흰/파스텔 계열이라 구분이 안 됨) */}
            <meshBasicMaterial color={appearance.hatColor || appearance.scarfColor} depthTest={false} transparent opacity={0.95} />
          </mesh>
        )}

        {!photoMode && !isFar && (
          <Html
            position={[0, 2.12, 0]}
            center
            distanceFactor={13}
            zIndexRange={[1, 8]}
            style={{ pointerEvents: 'none' }}
          >
            <div className="avatar-overhead">
              {isSnowHit && <div className="ac-speech-mini hit">앗 차가워!</div>}
              {!isSnowHit && activeChat && (
                <div className="ac-speech-stack">
                  {(() => {
                    const pieces = activeChat.split('¦').filter(Boolean).slice(-3);
                    const seen: Record<string, number> = {};
                    return pieces.map((t, i) => {
                      seen[t] = (seen[t] || 0) + 1;
                      const age = pieces.length - 1 - i; // 0 = 방금 보낸 것
                      return (
                        <div
                          key={`${t}#${seen[t]}`}
                          className={`ac-speech-mini chat-piece ${age === 0 ? 'is-new' : ''}`}
                          style={{ opacity: age === 0 ? 1 : age === 1 ? 0.82 : 0.6 }}
                        >
                          {t}
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
              {!isSnowHit && !activeChat && activeEmote && (
                <div className="ac-speech-mini emote">{EMOTE_LABEL[activeEmote]}</div>
              )}
              <div className={`ac-name-tag ${isLocal ? 'is-local' : ''}`}>{name}</div>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
};
