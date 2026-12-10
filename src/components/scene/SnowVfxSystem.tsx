import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface VfxBurstEvent {
  x: number;
  y: number;
  z: number;
  count: number;
  speed: number;
  size: number;
  color: string;
  upward: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
}

const MAX_PARTICLES = 150;

// Global zero-alloc event queue consumed inside useFrame (1 single InstancedMesh draw call!)
const burstQueue: VfxBurstEvent[] = [];

export function emitSnowVfx(
  x: number,
  y: number,
  z: number,
  preset: 'step' | 'place' | 'carve' | 'merge' | 'land' | 'splat' = 'place'
) {
  if (preset === 'step') {
    burstQueue.push({ x, y: y + 0.08, z, count: 2, speed: 0.9, size: 0.07, color: '#ffffff', upward: 1.2 });
  } else if (preset === 'land') {
    burstQueue.push({ x, y: y + 0.06, z, count: 7, speed: 1.9, size: 0.095, color: '#f2f9ff', upward: 1.6 });
  } else if (preset === 'place') {
    burstQueue.push({ x, y, z, count: 10, speed: 2.2, size: 0.105, color: '#ffffff', upward: 2.1 });
  } else if (preset === 'carve') {
    burstQueue.push({ x, y: y + 0.35, z, count: 14, speed: 2.8, size: 0.12, color: '#e8f8ff', upward: 3.1 });
  } else if (preset === 'merge') {
    burstQueue.push({ x, y: y + 0.8, z, count: 22, speed: 3.6, size: 0.14, color: '#fff7d6', upward: 4.5 });
  } else {
    burstQueue.push({ x, y, z, count: 9, speed: 2.4, size: 0.09, color: '#ffffff', upward: 2.2 });
  }
}

export const SnowVfxSystem: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorObj = useMemo(() => new THREE.Color(), []);

  const pool = useMemo<Particle[]>(
    () =>
      Array.from({ length: MAX_PARTICLES }, () => ({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.5,
        size: 0.1,
      })),
    []
  );

  const cursorRef = useRef(0);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(delta, 0.05);

    // Drain burst queue into ring-buffer pool (zero allocations)
    while (burstQueue.length > 0) {
      const ev = burstQueue.shift()!;
      colorObj.set(ev.color);
      for (let i = 0; i < ev.count; i++) {
        const idx = cursorRef.current;
        cursorRef.current = (cursorRef.current + 1) % MAX_PARTICLES;
        const p = pool[idx];
        const angle = (i / Math.max(1, ev.count)) * Math.PI * 2 + (idx % 7) * 0.41;
        const radial = ev.speed * (0.45 + ((idx * 17) % 10) * 0.08);
        p.active = true;
        p.x = ev.x + Math.cos(angle) * 0.12;
        p.y = ev.y;
        p.z = ev.z + Math.sin(angle) * 0.12;
        p.vx = Math.cos(angle) * radial;
        p.vy = ev.upward * (0.65 + ((idx * 13) % 10) * 0.06);
        p.vz = Math.sin(angle) * radial;
        p.age = 0;
        p.life = 0.36 + ((idx * 11) % 7) * 0.05;
        p.size = ev.size * (0.75 + ((idx * 5) % 6) * 0.08);
        mesh.setColorAt(idx, colorObj);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    let visibleCount = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 8.8 * dt;
      if (p.y < 0.04) {
        p.y = 0.04;
        p.vy *= -0.22;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }

      const progress = p.age / p.life;
      // Pop-in then smooth shrink out
      const scale = p.size * (progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.age * 4, p.age * 3, 0);
      dummy.scale.setScalar(Math.max(0.001, scale));
      dummy.updateMatrix();
      mesh.setMatrixAt(visibleCount++, dummy.matrix);
    }

    mesh.count = visibleCount;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_PARTICLES]} frustumCulled={false}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#ffffff" roughness={0.75} />
    </instancedMesh>
  );
};
