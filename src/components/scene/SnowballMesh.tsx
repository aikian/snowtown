import React, { useMemo, useRef, useState } from 'react';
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
  const [isNearby, setIsNearby] = useState(false);
  const lastCheckRef = useRef(0);

  useFrame(({ clock }) => {
    const live = snowballsRef.current.find((b) => b.id === ball.id);
    if (!live || !groupRef.current || !sphereRef.current) return;
    groupRef.current.position.set(live.x, live.radius, live.z);
    sphereRef.current.scale.setScalar(live.radius);
    sphereRef.current.rotation.set(live.rotX, 0, live.rotZ);

    if (auraRef.current) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 5) * 0.06;
      auraRef.current.scale.set(live.radius * 1.25 * pulse, live.radius * 1.25 * pulse, 1);
      auraRef.current.position.y = -live.radius + 0.03;
    }

    const now = clock.elapsedTime;
    if (now - lastCheckRef.current > 0.2) {
      lastCheckRef.current = now;
      const me = localPlayerRef.current;
      const near = Math.hypot(live.x - me.x, live.z - me.z) < live.radius + 3.6;
      setIsNearby((prev) => (prev === near ? prev : near));
    }
  });

  const isCoop = ball.pushers.length >= 2;
  const carveCount = getBlocksFromSnowballRadius(ball.radius);
  const canCarve = ball.radius >= CARVE_MIN_RADIUS;
  const isGiant = ball.radius >= 1.25;

  return (
    <group ref={groupRef} position={[ball.x, ball.radius, ball.z]}>
      <mesh ref={sphereRef} castShadow receiveShadow scale={ball.radius}>
        <icosahedronGeometry args={[1, 3]} />
        <meshStandardMaterial color="#ffffff" roughness={0.82} metalness={0.02} />
      </mesh>

      <mesh
        ref={auraRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -ball.radius + 0.03, 0]}
      >
        <ringGeometry args={[0.78, 1.0, 24]} />
        <meshBasicMaterial
          color={isCoop ? '#f2b84b' : canCarve ? '#3ec495' : '#9bb5ce'}
          transparent
          opacity={isCoop ? 0.85 : canCarve ? 0.52 : 0.25}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Only show floating label when player is nearby or co-op boosting — zero screen clutter! */}
      {!photoMode && (isCoop || (canCarve && isNearby)) && (
        <Html
          position={[0, ball.radius + 0.48, 0]}
          center
          distanceFactor={14}
          zIndexRange={[1, 8]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={`ball-badge ${isCoop ? 'coop' : isGiant ? 'giant' : ''}`}>
            {isCoop
              ? `협동 가속 x${ball.pushers.length}`
              : isGiant
              ? `초대형 · 블록 ${carveCount}개`
              : `블록 ${carveCount}개 가능`}
          </div>
        </Html>
      )}
    </group>
  );
};
