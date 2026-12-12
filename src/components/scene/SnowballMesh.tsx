import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { SnowballState } from '../../types/game';
import { useGame } from '../../store/useGameStore';
import { CARVE_MIN_RADIUS, getBlocksFromSnowballRadius } from '../../utils/blockShapes';
import { getProceduralTextures } from '../../utils/proceduralTextures';

const MAX_TRAILS = 180;

// Soft feathered snow-track CanvasTexture — eliminates hard discs & blends naturally like pressed powder snow!
function makeSoftSnowTrackTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(176, 206, 232, 0.72)');
  grad.addColorStop(0.55, 'rgba(192, 218, 240, 0.42)');
  grad.addColorStop(0.82, 'rgba(218, 236, 250, 0.14)');
  grad.addColorStop(1, 'rgba(235, 246, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const SnowTrailsLayer: React.FC = () => {
  const { trailsRef } = useGame();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const trackTex = useMemo(() => makeSoftSnowTrackTexture(), []);

  useEffect(() => () => trackTex.dispose(), [trackTex]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const now = performance.now();
    const trails = trailsRef.current;
    let count = 0;

    for (let i = 0; i < trails.length && count < MAX_TRAILS; i++) {
      const t = trails[i];
      const age = (now - t.createdAt) / 1000;
      if (age > 24) continue;
      // Smooth shrink near end of lifetime so tracks gently vanish without popping
      const fade = age > 16 ? Math.max(0.01, 1 - (age - 16) / 8) : 1;
      dummy.position.set(t.x, 0.022, t.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(t.r * 1.15 * fade, t.r * 1.15 * fade, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(count++, dummy.matrix);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, MAX_TRAILS]}
      frustumCulled={false}
      renderOrder={1}
    >
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial
        map={trackTex}
        transparent
        opacity={0.44}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-2}
        polygonOffsetUnits={-2}
      />
    </instancedMesh>
  );
};

interface SnowballMeshProps {
  ball: SnowballState;
}

export const SnowballMesh: React.FC<SnowballMeshProps> = ({ ball }) => {
  const { snowballsRef, localPlayerRef, photoMode } = useGame();
  const textures = useMemo(() => getProceduralTextures(), []);
  const groupRef = useRef<THREE.Group>(null);
  const sphereRef = useRef<THREE.Mesh>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const auraMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ballMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const fadeRef = useRef(1);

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
      auraRef.current.position.y = -ball.radius + 0.032;
      auraRef.current.scale.set(ball.radius * 1.24, ball.radius * 1.24, 1);
    }
  }, []);

  useFrame(({ clock, camera }, delta) => {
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

    // 큰 눈덩이가 카메라와 내 캐릭터 사이를 가리면 반투명하게 (밀면서 캐릭터가 안 보이는 문제)
    if (ballMatRef.current) {
      const me = localPlayerRef.current;
      const ax = camera.position.x, ay = camera.position.y, az = camera.position.z;
      const bx = me.x - ax, by = (me.y || 0) + 1.0 - ay, bz = me.z - az;
      const cx = smoothX.current - ax, cy = r - ay, cz = smoothZ.current - az;
      const len2 = bx * bx + by * by + bz * bz || 1;
      const t = (cx * bx + cy * by + cz * bz) / len2;
      let target = 1;
      if (r > 0.45 && t > 0 && t < 0.98) {
        const qx = cx - bx * t, qy = cy - by * t, qz = cz - bz * t;
        if (qx * qx + qy * qy + qz * qz < (r * 0.98) * (r * 0.98)) target = 0.32;
      }
      fadeRef.current += (target - fadeRef.current) * Math.min(1, dt * 10);
      const m = ballMatRef.current;
      const faded = fadeRef.current < 0.985;
      if (m.transparent !== faded) {
        m.transparent = faded;
        m.depthWrite = !faded;
        m.needsUpdate = true;
      }
      m.opacity = faded ? fadeRef.current : 1;
    }

    const isCoop = live.pushers.length >= 2;
    const canCarve = r >= CARVE_MIN_RADIUS;

    if (auraRef.current && auraMatRef.current) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 5) * 0.04;
      auraRef.current.scale.set(r * 1.24 * pulse, r * 1.24 * pulse, 1);
      auraRef.current.position.y = -r + 0.032;
      auraMatRef.current.color.set(isCoop ? '#f2b84b' : canCarve ? '#3ec495' : '#9bb5ce');
      auraMatRef.current.opacity = isCoop ? 0.78 : canCarve ? 0.46 : 0.2;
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
        <meshStandardMaterial
          ref={ballMatRef}
          map={textures.snowAlbedo}
          bumpMap={textures.snowBump}
          bumpScale={0.035}
          color="#ffffff"
          roughness={0.8}
          metalness={0.02}
        />
      </mesh>

      <mesh ref={auraRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 1.0, 24]} />
        <meshBasicMaterial
          ref={auraMatRef}
          color="#9bb5ce"
          transparent
          opacity={0.2}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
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
