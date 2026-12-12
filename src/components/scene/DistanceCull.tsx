import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

// 멀리 있는 소품은 그리지 않기 (전광판·광고물은 여기 넣지 않아 멀리서도 보임)
type Entry = { obj: THREE.Object3D; x: number; z: number; d2: number };
const entries = new Set<Entry>();

export const Cull: React.FC<{ x: number; z: number; dist: number; children: React.ReactNode }> = ({
  x,
  z,
  dist,
  children,
}) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const e: Entry = { obj: ref.current, x, z, d2: dist * dist };
    entries.add(e);
    return () => {
      entries.delete(e);
    };
  }, [x, z, dist]);
  return <group ref={ref}>{children}</group>;
};

// 카메라 기준으로 8프레임마다 한 번씩만 거리 확인 (가벼움)
export const CullManager: React.FC = () => {
  const frame = useRef(0);
  useFrame(({ camera }) => {
    if (++frame.current % 8 !== 0) return;
    const cx = camera.position.x;
    const cz = camera.position.z;
    for (const e of entries) {
      const dx = e.x - cx;
      const dz = e.z - cz;
      const vis = dx * dx + dz * dz < e.d2;
      if (e.obj.visible !== vis) e.obj.visible = vis;
    }
  });
  return null;
};

// 거리 기준 (안개와 맞춰 갑자기 툭 사라지지 않게)
export const CULL_FAR = 125; // 나무·바위·가로등처럼 큰 것
export const CULL_MID = 110; // 쌓은 블록
export const CULL_NEAR = 65; // 덤불·등불·울타리·눈더미·돌길처럼 작은 것
