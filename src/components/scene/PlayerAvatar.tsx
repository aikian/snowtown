import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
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
        <mesh position={[0, 0.14, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.355, 0.065, 8, 18]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
        <group ref={earsRef}>
          {[-0.14, 0.14].map((ex, idx) => (
            <group key={idx} position={[ex, 0.56, -0.02]} rotation={[0.08, 0, idx === 0 ? 0.14 : -0.14]}>
              <mesh castShadow>
                <capsuleGeometry args={[0.085, 0.34, 6, 10]} />
                <meshStandardMaterial color="#fffdf9" roughness={0.9} />
              </mesh>
              <mesh position={[0, -0.02, 0.045]}>
                <capsuleGeometry args={[0.045, 0.22, 6, 8]} />
                <meshStandardMaterial color="#ffb7c5" roughness={0.9} />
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
        <mesh position={[0, 0.1, -0.02]} castShadow>
          <sphereGeometry args={[0.378, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color={color} roughness={0.92} />
        </mesh>
        <group ref={earsRef}>
          {[-0.24, 0.24].map((ex, idx) => (
            <group key={idx} position={[ex, 0.42, -0.02]}>
              <mesh castShadow>
                <sphereGeometry args={[0.125, 10, 10]} />
                <meshStandardMaterial color={color} roughness={0.92} />
              </mesh>
              <mesh position={[0, 0, 0.06]}>
                <sphereGeometry args={[0.072, 8, 8]} />
                <meshStandardMaterial color="#fff0dc" roughness={0.92} />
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
        <mesh position={[0, 0.1, -0.02]} castShadow>
          <sphereGeometry args={[0.376, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
        <group ref={earsRef}>
          {[-0.22, 0.22].map((ex, idx) => (
            <group key={idx} position={[ex, 0.44, -0.02]} rotation={[0, 0, idx === 0 ? 0.24 : -0.24]}>
              <mesh castShadow>
                <coneGeometry args={[0.12, 0.26, 4]} />
                <meshStandardMaterial color={color} roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    );
  }

  return (
    <group>
      <mesh position={[0, 0.1, -0.02]} castShadow>
        <sphereGeometry args={[0.378, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.11, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.365, 0.068, 8, 18]} />
        <meshStandardMaterial color="#fffdf9" roughness={0.95} />
      </mesh>
      <group ref={earsRef}>
        <mesh position={[0, 0.53, -0.04]} castShadow>
          <sphereGeometry args={[0.115, 10, 10]} />
          <meshStandardMaterial color="#fffdf9" roughness={0.95} />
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
            <coneGeometry args={[0.1, 0.42, 8]} />
            <meshStandardMaterial color="#ff8533" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, -0.22]}>
            <sphereGeometry args={[0.07, 6, 6]} />
            <meshStandardMaterial color="#52b788" />
          </mesh>
        </group>
      );
    case 'branches':
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.045, 0.72, 6]} />
          <meshStandardMaterial color="#7b5239" roughness={0.9} />
        </mesh>
      );
    case 'bucket':
      return (
        <mesh>
          <cylinderGeometry args={[0.2, 0.16, 0.3, 10]} />
          <meshStandardMaterial color="#e65353" roughness={0.5} />
        </mesh>
      );
    case 'beanie':
      return (
        <group>
          <mesh>
            <sphereGeometry args={[0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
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
          <torusGeometry args={[0.18, 0.065, 8, 14]} />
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
  const leftFootRef = useRef<THREE.Mesh>(null);
  const rightFootRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const earsRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Mesh>(null);
  const breathRef = useRef<THREE.Mesh>(null);

  const smoothPos = useRef(new THREE.Vector3());
  const smoothRot = useRef(0);
  const prevRot = useRef(0);
  const bankRoll = useRef(0);
  const walkPhase = useRef(0);
  const initialized = useRef(false);

  const player: PlayerState | undefined = isLocal
    ? localPlayerRef.current
    : playersRef.current[playerId];

  useFrame(({ clock }, delta) => {
    const p = isLocal ? localPlayerRef.current : playersRef.current[playerId];
    if (!p || !groupRef.current) return;

    const dt = Math.min(delta, 0.05);
    if (!initialized.current) {
      smoothPos.current.set(p.x, p.y, p.z);
      smoothRot.current = p.rotY;
      prevRot.current = p.rotY;
      initialized.current = true;
    } else if (isLocal) {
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
    const isAirborne = p.y > 0.06;
    const isPushing = Boolean(p.pushingSnowballId);
    const isCarrying = Boolean(p.carrying);
    const activeEmote = p.emote && p.emote.until > Date.now() ? p.emote.type : null;

    // Velocity-proportional walk cycle phase (smoothly accelerates/decelerates!)
    walkPhase.current += dt * (4.5 + speedRatio * 8.5);
    const wp = walkPhase.current;

    // Banking lean into turns
    let rotDelta = smoothRot.current - prevRot.current;
    while (rotDelta > Math.PI) rotDelta -= Math.PI * 2;
    while (rotDelta < -Math.PI) rotDelta += Math.PI * 2;
    prevRot.current = smoothRot.current;
    const targetBank = THREE.MathUtils.clamp(-rotDelta * 1.4, -0.22, 0.22) * speedRatio;
    bankRoll.current += (targetBank - bankRoll.current) * (1 - Math.exp(-10 * dt));

    groupRef.current.position.set(smoothPos.current.x, 0, smoothPos.current.z);
    groupRef.current.rotation.y = smoothRot.current;

    // Contact shadow shrinks softly as player hops into the air!
    if (shadowRef.current) {
      const shScale = Math.max(0.55, 1 - smoothPos.current.y * 0.28);
      shadowRef.current.scale.setScalar(shScale);
    }

    // Volume-preserving squash & stretch spring on local character!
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

    // Expressive body bob, forward push lean & turning bank
    if (bodyRef.current) {
      if (p.sitting) {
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

    // Waddling / hopping boots
    if (leftFootRef.current && rightFootRef.current) {
      if (p.sitting) {
        leftFootRef.current.position.set(-0.14, 0.14, 0.22);
        rightFootRef.current.position.set(0.14, 0.14, 0.22);
      } else if (isAirborne) {
        leftFootRef.current.position.set(-0.15, 0.16, 0.12);
        rightFootRef.current.position.set(0.15, 0.16, -0.1);
      } else {
        leftFootRef.current.position.set(
          -0.14,
          0.12 + Math.max(0, Math.cos(wp)) * 0.09 * speedRatio,
          Math.sin(wp) * 0.17 * speedRatio
        );
        rightFootRef.current.position.set(
          0.14,
          0.12 + Math.max(0, -Math.cos(wp)) * 0.09 * speedRatio,
          -Math.sin(wp) * 0.17 * speedRatio
        );
      }
    }

    // Smooth blended arm poses
    if (leftArmRef.current && rightArmRef.current) {
      let lx = 0, lz = 0.22, rx = 0, rz = -0.22;
      if (isCarrying) {
        lx = -1.28; lz = 0.18; rx = -1.28; rz = -0.18;
      } else if (isPushing) {
        lx = -1.18 + Math.sin(wp) * 0.12 * speedRatio;
        rx = -1.18 - Math.sin(wp) * 0.12 * speedRatio;
        lz = -0.08; rz = 0.08;
      } else if (isAirborne) {
        lx = -2.1; lz = 0.42; rx = -2.1; rz = -0.42;
      } else if (activeEmote === 'wave') {
        rx = -2.45; rz = -0.35 + Math.sin(t * 14) * 0.38;
      } else if (activeEmote === 'cheer') {
        lx = -2.65; lz = 0.32; rx = -2.65; rz = -0.32;
      } else if (activeEmote === 'clap') {
        lx = -1.0; rx = -1.0;
        lz = -0.35 + Math.abs(Math.sin(t * 14)) * 0.32;
        rz = 0.35 - Math.abs(Math.sin(t * 14)) * 0.32;
      } else {
        lx = -Math.sin(wp) * 0.62 * speedRatio;
        rx = Math.sin(wp) * 0.62 * speedRatio;
        lz = 0.2; rz = -0.2;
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

    // Secondary bouncy motion on ears & scarf tail!
    if (earsRef.current) {
      earsRef.current.rotation.x = -speedRatio * 0.24 - Math.sin(wp) * 0.08 * speedRatio;
    }
    if (scarfTailRef.current) {
      scarfTailRef.current.rotation.x = 0.16 + speedRatio * 0.45 + Math.sin(wp * 1.2) * 0.12 * speedRatio;
    }

    // Cozy cold winter breath vapor puff every 2.8s
    if (breathRef.current) {
      const cycle = (t + (playerId.charCodeAt(0) % 7) * 0.35) % 2.8;
      if (cycle < 0.75) {
        const prog = cycle / 0.75;
        breathRef.current.visible = true;
        breathRef.current.position.set(0, -0.08 + prog * 0.16, 0.42 + prog * 0.32);
        breathRef.current.scale.setScalar(0.035 + prog * 0.065);
        (breathRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.38;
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
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]}>
        <circleGeometry args={[0.45, 16]} />
        <meshBasicMaterial color="#7e9bb8" transparent opacity={0.35} />
      </mesh>

      {isLocal && !photoMode && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0.56]}>
          <coneGeometry args={[0.12, 0.2, 3]} />
          <meshBasicMaterial color="#3ec495" transparent opacity={0.78} />
        </mesh>
      )}

      <group ref={rigRef}>
        <mesh ref={leftFootRef} position={[-0.14, 0.12, 0]} castShadow>
          <sphereGeometry args={[0.135, 10, 8]} />
          <meshStandardMaterial color="#6e4b3a" roughness={0.85} />
        </mesh>
        <mesh ref={rightFootRef} position={[0.14, 0.12, 0]} castShadow>
          <sphereGeometry args={[0.135, 10, 8]} />
          <meshStandardMaterial color="#6e4b3a" roughness={0.85} />
        </mesh>

        <group ref={bodyRef}>
          <mesh position={[0, 0.52, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.36, 0.64, 16]} />
            <meshStandardMaterial color={appearance.coatColor} roughness={0.85} />
          </mesh>
          {[0.58, 0.42].map((by, i) => (
            <mesh key={i} position={[0, by, 0.3]}>
              <sphereGeometry args={[0.035, 6, 6]} />
              <meshStandardMaterial color="#7b5a42" roughness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.34, 0.062, 8, 16]} />
            <meshStandardMaterial color="#ffffff" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.56, -0.32]} castShadow>
            <boxGeometry args={[0.34, 0.34, 0.16]} />
            <meshStandardMaterial color="#b97a52" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.64, -0.39]}>
            <boxGeometry args={[0.14, 0.07, 0.04]} />
            <meshStandardMaterial color="#f2c94c" roughness={0.5} />
          </mesh>

          <mesh position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.24, 0.088, 8, 16]} />
            <meshStandardMaterial color={appearance.scarfColor} roughness={0.85} />
          </mesh>
          <mesh ref={scarfTailRef} position={[0.16, 0.66, 0.2]} rotation={[0.15, 0, -0.15]} castShadow>
            <boxGeometry args={[0.12, 0.3, 0.06]} />
            <meshStandardMaterial color={appearance.scarfColor} roughness={0.85} />
          </mesh>

          <group ref={leftArmRef} position={[-0.31, 0.72, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[0.085, 0.2, 6, 8]} />
              <meshStandardMaterial color={appearance.coatColor} roughness={0.85} />
            </mesh>
            <mesh position={[0, -0.28, 0]}>
              <sphereGeometry args={[0.095, 8, 8]} />
              <meshStandardMaterial color={appearance.hatColor} roughness={0.85} />
            </mesh>
          </group>
          <group ref={rightArmRef} position={[0.31, 0.72, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[0.085, 0.2, 6, 8]} />
              <meshStandardMaterial color={appearance.coatColor} roughness={0.85} />
            </mesh>
            <mesh position={[0, -0.28, 0]}>
              <sphereGeometry args={[0.095, 8, 8]} />
              <meshStandardMaterial color={appearance.hatColor} roughness={0.85} />
            </mesh>
            {activeEmote === 'cocoa' && (
              <mesh position={[0, -0.28, 0.16]}>
                <cylinderGeometry args={[0.08, 0.07, 0.14, 10]} />
                <meshStandardMaterial color="#e76f51" />
              </mesh>
            )}
          </group>

          <group ref={headRef} position={[0, 1.16, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.365, 18, 16]} />
              <meshStandardMaterial color={appearance.skinColor} roughness={0.8} />
            </mesh>

            <group ref={eyesRef}>
              {[-0.125, 0.125].map((ex, i) => (
                <group key={i} position={[ex, 0.025, 0.325]}>
                  <mesh>
                    <sphereGeometry args={[0.048, 8, 8]} />
                    <meshStandardMaterial color="#2b2421" roughness={0.18} />
                  </mesh>
                  <mesh position={[0.015, 0.016, 0.038]}>
                    <sphereGeometry args={[0.014, 6, 6]} />
                    <meshBasicMaterial color="#ffffff" />
                  </mesh>
                </group>
              ))}
            </group>

            <mesh position={[0, -0.02, 0.36]}>
              <sphereGeometry args={[0.032, 6, 6]} />
              <meshStandardMaterial color="#f2a68d" roughness={0.75} />
            </mesh>

            <mesh position={[-0.215, -0.055, 0.27]}>
              <sphereGeometry args={[0.058, 8, 8]} />
              <meshBasicMaterial color="#ff99a8" transparent opacity={0.62} />
            </mesh>
            <mesh position={[0.215, -0.055, 0.27]}>
              <sphereGeometry args={[0.058, 8, 8]} />
              <meshBasicMaterial color="#ff99a8" transparent opacity={0.62} />
            </mesh>

            {/* Winter Breath Vapor Puff */}
            <mesh ref={breathRef} visible={false}>
              <sphereGeometry args={[1, 7, 7]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
            </mesh>

            <HatAndEars
              style={appearance.hatStyle || 'beanie'}
              color={appearance.hatColor}
              earsRef={earsRef}
            />

            {isSnowHit && (
              <mesh position={[0, 0.02, 0.37]}>
                <dodecahedronGeometry args={[0.17, 1]} />
                <meshStandardMaterial color="#ffffff" roughness={0.8} />
              </mesh>
            )}
          </group>

          {carrying && (
            <group position={[0, 0.82, 0.56]}>
              {carrying.kind === 'snowblock' && (
                <SnowBlockShapeMesh shape={carrying.shape} scale={0.56} />
              )}
              {carrying.kind === 'snowball' && (
                <mesh castShadow>
                  <sphereGeometry args={[Math.min(0.28, carrying.radius), 12, 10]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.78} />
                </mesh>
              )}
              {carrying.kind === 'prop' && <CarriedPropMesh propType={carrying.propType} />}
            </group>
          )}
        </group>

        {!photoMode && (
          <Html
            position={[0, 2.08, 0]}
            center
            distanceFactor={13}
            zIndexRange={[1, 8]}
            style={{ pointerEvents: 'none' }}
          >
            <div className="avatar-overhead">
              {activeChat && <div className="ac-speech-mini">{activeChat}</div>}
              {!activeChat && activeEmote && (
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
