import { Cull, CULL_MID } from './DistanceCull';
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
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
    // Curve inward toward the player (-Z) right from the start!
    g.rotateY(Math.PI);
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

  if (shape === 'arch') {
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
    // Subdivide top edge so the arch curves smoothly inward toward the player (-Z)
    for (let i = 1; i <= 8; i++) {
      s.lineTo(hw - (i / 8) * W, hh);
    }
    s.closePath();

    const g = new THREE.ExtrudeGeometry(s, {
      depth: D - 0.05,
      bevelEnabled: true,
      bevelThickness: 0.026,
      bevelSize: 0.022,
      bevelSegments: 2,
    });
    g.translate(0, 0, -(D - 0.05) / 2);

    // Bend the arch doorway gently inward toward the player (-Z) matching the curved igloo wall!
    const bendR = 2.45;
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const theta = vx / bendR;
      const r = bendR + vz;
      pos.setX(i, Math.sin(theta) * r);
      pos.setZ(i, Math.cos(theta) * r - bendR);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    cachedGeos.arch = g;
    return g;
  }

  if (shape === 'window') {
    // Cozy snow wall block with a round porthole window cutout in the center!
    const s = new THREE.Shape();
    const hw = W / 2 - 0.02;
    const hh = H / 2 - 0.02;
    s.moveTo(-hw, -hh);
    s.lineTo(hw, -hh);
    s.lineTo(hw, hh);
    s.lineTo(-hw, hh);
    s.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, H * 0.28, 0, Math.PI * 2, true);
    s.holes.push(hole);

    const g = new THREE.ExtrudeGeometry(s, {
      depth: D - 0.05,
      bevelEnabled: true,
      bevelThickness: 0.026,
      bevelSize: 0.022,
      bevelSegments: 2,
    });
    g.translate(0, 0, -(D - 0.05) / 2);
    g.computeVertexNormals();
    cachedGeos.window = g;
    return g;
  }

  // 'dome': Rounded convex igloo capstone / dome roof tile!
  const g = new THREE.SphereGeometry(W * 0.55, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
  g.scale(1, 0.85, 1);
  g.translate(0, -H * 0.35, 0);
  g.computeVertexNormals();
  cachedGeos.dome = g;
  return g;
}

export const SnowBlockShapeMesh: React.FC<{
  shape: BlockShape;
  ghost?: boolean;
  scale?: number;
  snapped?: boolean;
}> = ({ shape, ghost = false, scale = 1, snapped = false }) => {
  const geo = useMemo(() => getBlockGeometry(shape), [shape]);
  const textures = useMemo(() => getProceduralTextures(), []);
  return (
    <mesh geometry={geo} scale={scale} castShadow={!ghost} receiveShadow={!ghost}>
      {ghost ? (
        <meshStandardMaterial
          color={snapped ? '#52e3aa' : '#6ccfff'}
          emissive={snapped ? '#24b882' : '#2a9ae0'}
          emissiveIntensity={0.55}
          transparent
          opacity={0.65}
          roughness={0.3}
        />
      ) : (
        <meshStandardMaterial
          color="#f6fbff"
          bumpMap={textures.brickSnowBump}
          bumpScale={0.022}
          roughness={0.78}
          metalness={0.02}
        />
      )}
    </mesh>
  );
};

// Live glowing preview with vertical plumb-line laser + magnetic snap feedback!
export const BlockPlacementGhost: React.FC = () => {
  const { localPlayerRef, placementRef, players } = useGame();
  const groupRef = useRef<THREE.Group>(null);
  const tiltRef = useRef<THREE.Group>(null);
  const meshMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const plumbRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const me = players[localPlayerRef.current.id];
  const carrying = me?.carrying;
  const geo = useMemo(
    () => (carrying?.kind === 'snowblock' ? getBlockGeometry(carrying.shape) : null),
    [carrying]
  );

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const p = placementRef.current;
    groupRef.current.position.set(p.previewX, p.previewY, p.previewZ);
    groupRef.current.rotation.set(0, p.previewRotY, 0);
    if (tiltRef.current) {
      tiltRef.current.rotation.set(p.previewTiltX, 0, 0);
    }

    const snapped = p.isSnapped;
    const t = clock.elapsedTime;
    const pulse = 1 + Math.sin(t * (snapped ? 7 : 4.5)) * (snapped ? 0.05 : 0.03);

    if (meshMatRef.current) {
      meshMatRef.current.color.set(snapped ? '#52e3aa' : '#6ccfff');
      meshMatRef.current.emissive.set(snapped ? '#1fb37d' : '#2a9ae0');
      meshMatRef.current.opacity = snapped ? 0.72 : 0.56;
    }

    if (ringRef.current && ringMatRef.current) {
      ringRef.current.scale.set(pulse, pulse, 1);
      ringRef.current.position.set(p.previewX, 0.04, p.previewZ);
      ringMatRef.current.color.set(snapped ? '#3ec495' : '#4db8e8');
    }

    // Plumb-line laser connecting elevated block directly down to the snow so height is 100% readable!
    if (plumbRef.current) {
      const h = Math.max(0.02, p.previewY - 0.04);
      plumbRef.current.visible = h > 0.32;
      plumbRef.current.position.set(p.previewX, 0.04 + h * 0.5, p.previewZ);
      plumbRef.current.scale.set(1, h, 1);
    }
  });

  if (carrying?.kind !== 'snowblock' || !geo) return null;

  return (
    <>
      <group ref={groupRef}>
        <group ref={tiltRef}>
          <mesh geometry={geo} renderOrder={5}>
            <meshStandardMaterial
              ref={meshMatRef}
              color="#6ccfff"
              emissive="#2a9ae0"
              emissiveIntensity={0.55}
              transparent
              opacity={0.58}
              depthWrite={false}
              polygonOffset
              polygonOffsetFactor={-1}
              polygonOffsetUnits={-1}
              roughness={0.3}
            />
            <Edges threshold={20} color="#ffffff" />
          </mesh>
        </group>
      </group>
      <mesh ref={plumbRef} visible={false}>
        <cylinderGeometry args={[0.025, 0.025, 1, 6]} />
        <meshBasicMaterial color="#3ec495" transparent opacity={0.55} />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.38, 0.56, 20]} />
        <meshBasicMaterial ref={ringMatRef} color="#3ec495" transparent opacity={0.72} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
};

// Solid opaque snow block with crisp easeOutBack pop-in bounce (never turns transparent when stacked or overlapping!)
const PlacedBlockItem: React.FC<{ block: PlacedSnowBlock }> = ({ block }) => {
  const groupRef = useRef<THREE.Group>(null);
  const geo = useMemo(() => getBlockGeometry(block.shape), [block.shape]);
  const textures = useMemo(() => getProceduralTextures(), []);

  useFrame(() => {
    if (!groupRef.current) return;
    // Bouncy volume-preserving easeOutBack pop-in over 260ms
    const age = (Date.now() - block.createdAt) / 1000;
    if (age < 0.26) {
      const k = Math.max(0, Math.min(1, age / 0.26));
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const eased = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
      const sy = 0.65 + 0.35 * eased;
      const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
      groupRef.current.scale.set(sxz, sy, sxz);
    } else if (groupRef.current.scale.y !== 1) {
      groupRef.current.scale.set(1, 1, 1);
    }
  });

  return (
    <group position={[block.x, block.y, block.z]} rotation={[0, block.rotY, 0]}>
      <group ref={groupRef} rotation={[block.tiltX, 0, 0]}>
        <mesh geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#f6fbff"
            bumpMap={textures.brickSnowBump}
            bumpScale={0.022}
            roughness={0.78}
            metalness={0.02}
          />
        </mesh>
      </group>
    </group>
  );
};

export const PlacedBlocksLayer: React.FC<{ blocks: PlacedSnowBlock[] }> = ({ blocks }) => {
  return (
    <group>
      {blocks.map((b) => (
        <Cull key={b.id} x={b.x} z={b.z} dist={CULL_MID}>
          <PlacedBlockItem block={b} />
        </Cull>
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
