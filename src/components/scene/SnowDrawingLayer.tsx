import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../../store/useGameStore';

const MAX_DRAW_DOTS = 1800;

function makeBrushTexture(): THREE.CanvasTexture {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  // Crisp solid snow-paint core with smooth anti-aliased edge for continuous unbroken strokes
  const g = ctx.createRadialGradient(half, half, 4, half, half, half);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.68, 'rgba(255, 255, 255, 0.96)');
  g.addColorStop(0.86, 'rgba(255, 255, 255, 0.48)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const SnowDrawingLayer: React.FC = () => {
  const { drawDotsRef } = useGame();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorObj = useMemo(() => new THREE.Color(), []);
  const brushTex = useMemo(() => makeBrushTexture(), []);
  const lastCountRef = useRef(-1);
  const lastNewestIdRef = useRef('');

  useEffect(() => () => brushTex.dispose(), [brushTex]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dots = drawDotsRef.current;
    const newestId = dots.length > 0 ? dots[dots.length - 1].id : '';
    if (dots.length === lastCountRef.current && newestId === lastNewestIdRef.current) {
      return;
    }
    lastCountRef.current = dots.length;
    lastNewestIdRef.current = newestId;

    const count = Math.min(dots.length, MAX_DRAW_DOTS);
    const startIdx = Math.max(0, dots.length - MAX_DRAW_DOTS);
    for (let i = 0; i < count; i++) {
      const d = dots[startIdx + i];
      dummy.position.set(d.x, 0.032, d.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(d.r, d.r, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      colorObj.set(d.color || '#6cb8eb');
      mesh.setColorAt(i, colorObj);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, MAX_DRAW_DOTS]}
      frustumCulled={false}
      renderOrder={2}
    >
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial
        map={brushTex}
        transparent
        opacity={0.92}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-4}
        polygonOffsetUnits={-4}
      />
    </instancedMesh>
  );
};
