import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { SnowballState } from '../../types/game';
import { useGame } from '../../store/useGameStore';
import { CARVE_MIN_RADIUS, getBlocksFromSnowballRadius } from '../../utils/blockShapes';

const MAX_TRAILS = 160;

export const SnowTrailsLayer: React.FC = () => {
  const { trailsRef } = useGame();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const now = performance.now();
    const trails = trailsRef.current;
    let count = 0;

    for (let i = 0; i < trails.length && count < MAX_TRAILS; i++) {
      const t = trails[i];
      const age = (now - t.createdAt) / 1000;
      if (age > 18) continue;
      const fade = Math.max(0.01, 1 - age / 18);
      dummy.position.set(t.x, 0.016, t.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(t.r * 0.9 * fade, t.r * 0.9 * fade, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(count++, dummy.matrix);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_TRAILS]} frustumCulled={false}>
      <circleGeometry args={[1, 12]} />
      <meshBasicMaterial color="#d2e4f4" transparent opacity={0.55} />
    </instancedMesh>
  );
};

interface SnowballMeshProps {
  ball: SnowballState;
}

export const SnowballMesh: React.FC<SnowballMeshProps> = ({ ball }) => {
  const { snowballsRef, localPlayerRef, photoMode } = useGame();
  const groupRef = useRef<THREE.Group>(null);
  const sphereRef = useRef<THREE.Mesh>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const auraMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const smoothX = useRef(ball.x);
  const smoothZ = useRef(ball.z);
  const smoothR = useRef(ball.radius);

  const [badgeState, setBadgeState] = useState<{
    show: boolean;
    text: string;
    cls: string;
    y: number;
  }>({ show: false, text: '', cls: '', y: ball.radius + 0.5 });
  const lastUiSyncRef = useRef(0);

  // Set initial transform once on mount — NEVER re-apply stale JSX position/scale on React re-render!
  useLayoutEffect(() => {
    if (groupRef.current) groupRef.current.position.set(ball.x, ball.radius, ball.z);
    if (sphereRef.current) sphereRef.current.scale.setScalar(ball.radius);
    if (auraRef.current) {
      auraRef.current.position.y = -ball.radius + 0.03;
      auraRef.current.scale.set(ball.radius * 1.24, ball.radius * 1.24, 1);
    }
  }, []);

  useFrame(({ clock }, delta) => {
    const live = snowballsRef.current.find((b) => b.id === ball.id);
    if (!live || !groupRef.current || !sphereRef.current) return;

    const dt = Math.min(delta, 0.05);
    const isLocalPushing = localPlayerRef.current.pushingSnowballId === live.id;
    const lerpRate = isLocalPushing ? 1 : 1 - Math.exp(-16 * dt);

    smoothX.current += (live.x - smoothX.current) * lerpRate;
    smoothZ.current += (live.z - smoothZ.current) * lerpRate;
    smoothR.current += (live.radius - smoothR.current) * lerpRate;

    const r = smoothR.current;
    groupRef.current.position.set(smoothX.current, r, smoothZ.current);
    sphereRef.current.scale.setScalar(r);
    sphereRef.current.rotation.set(live.rotX, 0, live.rotZ);

    const isCoop = live.pushers.length >= 2;
    const canCarve = r >= CARVE_MIN_RADIUS;

    if (auraRef.current && auraMatRef.current) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 5) * 0.05;
      auraRef.current.scale.set(r * 1.24 * pulse, r * 1.24 * pulse, 1);
      auraRef.current.position.y = -r + 0.03;
      auraMatRef.current.color.set(isCoop ? '#f2b84b' : canCarve ? '#3ec495' : '#9bb5ce');
      auraMatRef.current.opacity = isCoop ? 0.85 : canCarve ? 0.52 : 0.25;
    }

    const now = clock.elapsedTime;
    if (now - lastUiSyncRef.current > 0.22) {
      lastUiSyncRef.current = now;
      const me = localPlayerRef.current;
      const near = Math.hypot(live.x - me.x, live.z - me.z) < r + 3.6;
      const show = !photoMode && (isCoop || (canCarve && near));
      const carveCount = getBlocksFromSnowballRadius(r);
      const isGiant = r >= 1.25;
      const text = isCoop
        ? `협동 가속 x${live.pushers.length}`
        : isGiant
        ? `초대형 · 블록 ${carveCount}개`
        : `블록 ${carveCount}개 가능`;
      const cls = isCoop ? 'coop' : isGiant ? 'giant' : '';
      const y = r + 0.48;
      setBadgeState((prev) =>
        prev.show === show && prev.text === text && prev.cls === cls && Math.abs(prev.y - y) < 0.05
          ? prev
          : { show, text, cls, y }
      );
    }
  });

  return (
    <group ref={groupRef}>
      <mesh ref={sphereRef} castShadow receiveShadow>
        <icosahedronGeometry args={[1, 3]} />
        <meshStandardMaterial color="#ffffff" roughness={0.82} metalness={0.02} />
      </mesh>

      <mesh ref={auraRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 1.0, 24]} />
        <meshBasicMaterial ref={auraMatRef} color="#9bb5ce" transparent opacity={0.25} side={THREE.DoubleSide} />
      </mesh>

      {badgeState.show && (
        <Html
          position={[0, badgeState.y, 0]}
          center
          distanceFactor={14}
          zIndexRange={[1, 8]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={`ball-badge ${badgeState.cls}`}>{badgeState.text}</div>
        </Html>
      )}
    </group>
  );
};
