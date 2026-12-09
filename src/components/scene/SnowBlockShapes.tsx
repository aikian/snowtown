import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BlockShape, IglooGuide, PlacedSnowBlock } from '../../types/game';
import { BLOCK_UNIT } from '../../utils/blockShapes';
import { getProceduralTextures } from '../../utils/proceduralTextures';
import { useGame } from '../../store/useGameStore';

const cachedGeos: Partial<Record<BlockShape, THREE.BufferGeometry>> = {};

export function getBlockGeometry(shape: BlockShape): THREE.BufferGeometry {
  if (cachedGeos[shape]) return cachedGeos[shape]!;

  const { width: W, height: H, depth: D } = BLOCK_UNIT;

  if (shape === 'straight') {
    const s = new THREE.Shape();
    const hw = W / 2 - 0.03;
    const hh = H / 2 - 0.03;
    s.moveTo(-hw, -hh);
    s.lineTo(hw, -hh);
    s.lineTo(hw, hh);
    s.lineTo(-hw, hh);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: D - 0.06,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    g.translate(0, 0, -(D - 0.06) / 2);
    g.computeVertexNormals();
    cachedGeos.straight = g;
    return g;
  }

  if (shape === 'curved') {
    const outerR = 2.45;
    const innerR = outerR - D;
    const halfAngle = W / (2 * ((outerR + innerR) / 2));
    const s = new THREE.Shape();
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const a = -halfAngle + (i / segs) * (halfAngle * 2);
      const x = Math.sin(a) * outerR;
      const y = Math.cos(a) * outerR - (outerR - D * 0.5);
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    for (let i = segs; i >= 0; i--) {
      const a = -halfAngle + (i / segs) * (halfAngle * 2);
      const x = Math.sin(a) * innerR;
      const y = Math.cos(a) * innerR - (outerR - D * 0.5);
      s.lineTo(x, y);
    }
    s.closePath();

    const g = new THREE.ExtrudeGeometry(s, {
      depth: H - 0.05,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -(H - 0.05) / 2, 0);
    g.computeVertexNormals();
    cachedGeos.curved = g;
    return g;
  }

  if (shape === 'slope') {
    const s = new THREE.Shape();
    s.moveTo(-D / 2, -H / 2);
    s.lineTo(D / 2, -H / 2);
    s.lineTo(D / 2, H * 0.08);
    s.lineTo(-D * 0.12, H / 2);
    s.lineTo(-D / 2, H / 2);
    s.closePath();

    const g = new THREE.ExtrudeGeometry(s, {
      depth: W - 0.05,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    g.rotateY(Math.PI / 2);
    g.translate(-(W - 0.05) / 2, 0, 0);
    g.computeVertexNormals();
    cachedGeos.slope = g;
    return g;
  }

  const s = new THREE.Shape();
  const hw = W / 2;
  const hh = H / 2;
  const archR = W * 0.31;
  s.moveTo(-hw, -hh);
  s.lineTo(-archR, -hh);
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI - (i / steps) * Math.PI;
    s.lineTo(Math.cos(a) * archR, -hh + Math.sin(a) * (H * 0.56));
  }
  s.lineTo(hw, -hh);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.closePath();

  const g = new THREE.ExtrudeGeometry(s, {
    depth: D - 0.05,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  g.translate(0, 0, -(D - 0.05) / 2);
  g.computeVertexNormals();
  cachedGeos.arch = g;
  return g;
}

export const SnowBlockShapeMesh: React.FC<{
  shape: BlockShape;
  ghost?: boolean;
  scale?: number;
}> = ({ shape, ghost = false, scale = 1 }) => {
  const geo = useMemo(() => getBlockGeometry(shape), [shape]);
  const textures = useMemo(() => getProceduralTextures(), []);
  return (
    <mesh geometry={geo} scale={scale} castShadow={!ghost} receiveShadow={!ghost}>
      {ghost ? (
        <meshStandardMaterial
          color="#67e8c3"
          emissive="#2cc99b"
          emissiveIntensity={0.48}
          transparent
          opacity={0.62}
          roughness={0.35}
        />
      ) : (
        <meshStandardMaterial
          color="#f6fbff"
          bumpMap={textures.brickSnowBump}
          bumpScale={0.02}
          roughness={0.78}
          metalness={0.02}
        />
      )}
    </mesh>
  );
};

export const BlockPlacementGhost: React.FC = () => {
  const { localPlayerRef, placementRef, players } = useGame();
  const groupRef = useRef<THREE.Group>(null);
  const tiltRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const me = players[localPlayerRef.current.id];
  const carrying = me?.carrying;

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const p = placementRef.current;
    groupRef.current.position.set(p.previewX, p.previewY, p.previewZ);
    groupRef.current.rotation.set(0, p.previewRotY, 0);
    if (tiltRef.current) {
      tiltRef.current.rotation.set(p.previewTiltX, 0, 0);
    }
    if (ringRef.current) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 5) * 0.06;
      ringRef.current.scale.set(pulse, pulse, 1);
      ringRef.current.position.set(p.previewX, 0.04, p.previewZ);
    }
  });

  if (carrying?.kind !== 'snowblock') return null;

  return (
    <>
      <group ref={groupRef}>
        <group ref={tiltRef}>
          <SnowBlockShapeMesh shape={carrying.shape} ghost />
        </group>
      </group>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.38, 0.56, 20]} />
        <meshBasicMaterial color="#3ec495" transparent opacity={0.7} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
};

export const PlacedBlocksLayer: React.FC<{ blocks: PlacedSnowBlock[] }> = ({ blocks }) => {
  return (
    <group>
      {blocks.map((b) => (
        <group key={b.id} position={[b.x, b.y, b.z]} rotation={[0, b.rotY, 0]}>
          <group rotation={[b.tiltX, 0, 0]}>
            <SnowBlockShapeMesh shape={b.shape} />
          </group>
        </group>
      ))}
    </group>
  );
};

export const IglooGuidesLayer: React.FC<{ guides: IglooGuide[] }> = ({ guides }) => {
  return (
    <group>
      {guides.map((g) => (
        <group key={g.id} position={[g.x, 0.036, g.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[g.radius - 0.22, g.radius + 0.22, 40]} />
            <meshBasicMaterial color="#67c7f2" transparent opacity={0.38} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <circleGeometry args={[g.radius * 0.54, 24]} />
            <meshStandardMaterial color="#f2c8a2" roughness={0.95} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
            <circleGeometry args={[g.radius * 0.35, 20]} />
            <meshStandardMaterial color="#e68a6e" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.16, 0.3, 8]} />
            <meshStandardMaterial color="#ffe8a3" emissive="#ffb347" emissiveIntensity={1.3} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <coneGeometry args={[0.2, 0.14, 8]} />
            <meshStandardMaterial color="#5c4b51" />
          </mesh>
          <pointLight position={[0, 0.68, 0]} color="#ffbe6b" intensity={1.7} distance={7.5} decay={2} />
        </group>
      ))}
    </group>
  );
};
