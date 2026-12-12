import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { SnowmanState } from '../../types/game';
import { useGame } from '../../store/useGameStore';

interface SnowmanMeshProps {
  snowman: SnowmanState;
}

export const SnowmanMesh: React.FC<SnowmanMeshProps> = ({ snowman }) => {
  const { photoMode } = useGame();
  const groupRef = useRef<THREE.Group>(null);
  const scale = Math.max(0.35, snowman.meltScale ?? 1);

  const bottomR = (snowman.tiers[0]?.radius ?? 0.8) * scale;
  const topR = (snowman.tiers[1]?.radius ?? 0.6) * scale;
  const topY = bottomR * 1.72 + topR * 0.72;

  // 멀리 있는 눈사람은 이름표 대신 머리 위 색 점만 표시 (플레이어와 같은 거리 기준)
  const [isFar, setIsFar] = useState(false);
  const isFarRef = useRef(false);

  useFrame(({ clock, camera }) => {
    const d = Math.hypot(camera.position.x - snowman.x, camera.position.z - snowman.z);
    const nextFar = isFarRef.current ? d > 19 : d > 22;
    if (nextFar !== isFarRef.current) {
      isFarRef.current = nextFar;
      setIsFar(nextFar);
    }
    if (groupRef.current) {
      // Subtle cheerful breathing bounce
      const t = clock.elapsedTime + snowman.x;
      groupRef.current.rotation.z = Math.sin(t * 2.1) * 0.025;
    }
  });

  const hasCarrot = snowman.props.includes('carrot');
  const hasBranches = snowman.props.includes('branches');
  const hasBucket = snowman.props.includes('bucket');
  const hasBeanie = snowman.props.includes('beanie');
  const hasScarf = snowman.props.includes('scarf');

  const meltPct = Math.round(scale * 100);

  return (
    <group ref={groupRef} position={[snowman.x, 0, snowman.z]} rotation={[0, snowman.rotY, 0]}>
      {/* Soft melt puddle ring appears as snowman slowly melts */}
      {scale < 0.92 && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
          <circleGeometry args={[bottomR * (1.28 + (1 - scale) * 0.6), 20]} />
          <meshStandardMaterial color="#a8daf5" roughness={0.2} transparent opacity={0.55} />
        </mesh>
      )}

      {/* Bottom tier (body) */}
      <mesh position={[0, bottomR * 0.94, 0]} castShadow receiveShadow>
        <sphereGeometry args={[bottomR, 18, 16]} />
        <meshStandardMaterial color="#ffffff" roughness={0.82} />
      </mesh>

      {/* Cute pebble coat buttons */}
      {[0.15, -0.18].map((dy, i) => (
        <mesh key={i} position={[0, bottomR * (1.02 + dy), bottomR * 0.95]}>
          <sphereGeometry args={[Math.max(0.045, bottomR * 0.08), 8, 8]} />
          <meshStandardMaterial color="#3c3739" roughness={0.6} />
        </mesh>
      ))}

      {/* Top tier (head) */}
      <group position={[0, topY, 0]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[topR, 18, 16]} />
          <meshStandardMaterial color="#ffffff" roughness={0.8} />
        </mesh>

        {/* Coal eyes */}
        <mesh position={[-topR * 0.34, topR * 0.16, topR * 0.88]}>
          <sphereGeometry args={[Math.max(0.045, topR * 0.11), 8, 8]} />
          <meshStandardMaterial color="#2b2628" roughness={0.25} />
        </mesh>
        <mesh position={[topR * 0.34, topR * 0.16, topR * 0.88]}>
          <sphereGeometry args={[Math.max(0.045, topR * 0.11), 8, 8]} />
          <meshStandardMaterial color="#2b2628" roughness={0.25} />
        </mesh>
        {/* Rosy winter cheeks */}
        <mesh position={[-topR * 0.56, -topR * 0.04, topR * 0.74]}>
          <sphereGeometry args={[Math.max(0.05, topR * 0.13), 8, 8]} />
          <meshBasicMaterial color="#ff9eaa" transparent opacity={0.55} />
        </mesh>
        <mesh position={[topR * 0.56, -topR * 0.04, topR * 0.74]}>
          <sphereGeometry args={[Math.max(0.05, topR * 0.13), 8, 8]} />
          <meshBasicMaterial color="#ff9eaa" transparent opacity={0.55} />
        </mesh>

        {/* Carrot nose (either decorated prop or tiny default button nose) */}
        {hasCarrot ? (
          <mesh position={[0, 0.02, topR * 1.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <coneGeometry args={[topR * 0.16, topR * 0.75, 10]} />
            <meshStandardMaterial color="#ff7f2a" roughness={0.6} />
          </mesh>
        ) : (
          <mesh position={[0, 0.0, topR * 0.96]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[topR * 0.09, topR * 0.3, 8]} />
            <meshStandardMaterial color="#ff9f54" roughness={0.7} />
          </mesh>
        )}

        {/* Bucket hat */}
        {hasBucket && (
          <group position={[0, topR * 0.92, 0]} rotation={[0.08, 0, 0.12]}>
            <mesh castShadow>
              <cylinderGeometry args={[topR * 0.56, topR * 0.74, topR * 0.78, 14]} />
              <meshStandardMaterial color="#e65353" roughness={0.45} />
            </mesh>
          </group>
        )}

        {/* Knit Beanie hat */}
        {hasBeanie && !hasBucket && (
          <group position={[0, topR * 0.32, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[topR * 1.02, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
              <meshStandardMaterial color={snowman.hatColor} roughness={0.9} />
            </mesh>
            <mesh position={[0, topR * 1.06, 0]}>
              <sphereGeometry args={[topR * 0.24, 8, 8]} />
              <meshStandardMaterial color="#fffdf9" />
            </mesh>
          </group>
        )}
      </group>

      {/* Knit Scarf around neck */}
      {hasScarf && (
        <group position={[0, bottomR * 1.66, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[topR * 0.85, Math.max(0.08, topR * 0.19), 8, 18]} />
            <meshStandardMaterial color={snowman.scarfColor} roughness={0.85} />
          </mesh>
          <mesh position={[topR * 0.5, -topR * 0.55, topR * 0.65]} rotation={[0.1, 0, -0.2]} castShadow>
            <boxGeometry args={[topR * 0.34, topR * 0.95, topR * 0.16]} />
            <meshStandardMaterial color={snowman.scarfColor} roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* Branch Arms */}
      {hasBranches && (
        <>
          <mesh
            position={[-bottomR * 1.15, bottomR * 1.25, 0]}
            rotation={[0, 0, 0.72]}
            castShadow
          >
            <cylinderGeometry args={[0.045 * scale, 0.065 * scale, bottomR * 1.4, 7]} />
            <meshStandardMaterial color="#7b5239" roughness={0.92} />
          </mesh>
          <mesh
            position={[bottomR * 1.15, bottomR * 1.25, 0]}
            rotation={[0, 0, -0.72]}
            castShadow
          >
            <cylinderGeometry args={[0.045 * scale, 0.065 * scale, bottomR * 1.4, 7]} />
            <meshStandardMaterial color="#7b5239" roughness={0.92} />
          </mesh>
        </>
      )}

      {!photoMode && isFar && (
        <mesh position={[0, topY + topR + 0.45, 0]} renderOrder={10}>
          <sphereGeometry args={[0.18, 10, 8]} />
          <meshBasicMaterial color={snowman.scarfColor || '#e85d46'} depthTest={false} transparent opacity={0.95} />
        </mesh>
      )}

      {/* Speech bubble & gentle melt indicator */}
      {!photoMode && !isFar && (
        <Html
          position={[0, topY + topR + 0.55, 0]}
          center
          distanceFactor={14}
          zIndexRange={[1, 8]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="snowman-label">
            <span className="snowman-stars">{snowman.ratingLabel}</span>
            {meltPct < 96 && <span className="snowman-melt">💧 {meltPct}%</span>}
          </div>
        </Html>
      )}
    </group>
  );
};
