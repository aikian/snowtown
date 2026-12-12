import { Cull, CULL_FAR, CULL_NEAR } from './DistanceCull';
import { Later, STAGE_SKY, STAGE_SNOW, STAGE_ADS, STAGE_ADS_GAP } from './LoadStages';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BirthdayMessage, GlobalStats, TimeOfDay, SnowmanState } from '../../types/game';
import { useGame } from '../../store/useGameStore';
import { formatKoreanPlayTime, formatKoreanVisits } from '../../utils/formatStats';
import {
  FENCES,
  FESTIVAL_TREE_POS,
  FROZEN_POND,
  HIGHWAY_BILLBOARDS,
  HighwayBillboardSpec,
  ISLAND_RADIUS,
  LAMP_POSTS,
  PLAZA_RADIUS,
  ROCKS,
  SKY_AD_BALLOONS,
  SKY_AD_BLIMP,
  SkyAdBalloonSpec,
  SkyAdBlimpSpec,
  SMALL_POND,
  SNOW_DRIFTS,
  SNOW_LANTERNS,
  STONE_STONES,
  TREES,
  VERTICAL_AD_TOWERS,
  VerticalAdTowerSpec,
  WINTER_BUSHES,
} from '../../utils/worldData';
import { getProceduralTextures } from '../../utils/proceduralTextures';
import {
  renderBalloonBannerCanvas,
  renderHighwayAdCanvas,
  renderSkyBlimpBannerCanvas,
} from '../../utils/festivalAdArt';

interface WinterWorldProps {
  timeOfDay: TimeOfDay;
}

const SNOWFLAKE_COUNT = 380;

// Smooth real-world solar cycle keyframes (inspired by threejs-landscape interpolation)
interface SolarKeyframe {
  hour: number;
  skyStops: [string, string, string, string, string, string]; // zenith -> upper -> mid -> low -> horizon -> nadir
  fog: string;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  groundTint: string;
  hillColor: string;
  peakColor: string;
  starOpacity: number;
  auroraOpacity: number;
  lampGlow: number;
  celestialColor: string;
}

const SOLAR_KEYFRAMES: SolarKeyframe[] = [
  {
    hour: 0,
    skyStops: ['#0b132b', '#132145', '#1d315e', '#263e70', '#2a4373', '#1c2d52'],
    fog: '#243a68',
    sunColor: '#a6ccff',
    sunIntensity: 0.92,
    sunPos: [22, 38, -28],
    hemiSky: '#5d84c4',
    hemiGround: '#32486e',
    hemiIntensity: 0.72,
    rimColor: '#7be3d2',
    rimIntensity: 0.42,
    groundTint: '#dce8f8',
    hillColor: '#526b94',
    peakColor: '#b7cee8',
    starOpacity: 1.0,
    auroraOpacity: 0.95,
    lampGlow: 1.0,
    celestialColor: '#fff8d6',
  },
  {
    hour: 5.5,
    skyStops: ['#16244b', '#273a6d', '#485a8c', '#8a769c', '#d49d9d', '#7a6f8c'],
    fog: '#7f7f9e',
    sunColor: '#ffbe99',
    sunIntensity: 1.05,
    sunPos: [44, 14, -18],
    hemiSky: '#8fa5cf',
    hemiGround: '#8b8ca6',
    hemiIntensity: 0.78,
    rimColor: '#ffb5a7',
    rimIntensity: 0.45,
    groundTint: '#ececf6',
    hillColor: '#8d92b2',
    peakColor: '#e4dce8',
    starOpacity: 0.45,
    auroraOpacity: 0.25,
    lampGlow: 0.7,
    celestialColor: '#ffe0b5',
  },
  {
    hour: 7.5,
    skyStops: ['#6bb7f0', '#8ecdf7', '#b7e1fc', '#e2effa', '#ffe3cf', '#d8eaf8'],
    fog: '#dceefb',
    sunColor: '#fff0d6',
    sunIntensity: 1.55,
    sunPos: [42, 28, 16],
    hemiSky: '#b8e2ff',
    hemiGround: '#c6dced',
    hemiIntensity: 0.92,
    rimColor: '#ffdcb8',
    rimIntensity: 0.48,
    groundTint: '#fbfdff',
    hillColor: '#bdd6ec',
    peakColor: '#f6fbff',
    starOpacity: 0.0,
    auroraOpacity: 0.0,
    lampGlow: 0.0,
    celestialColor: '#fff6d6',
  },
  {
    hour: 12.0,
    skyStops: ['#5aaef0', '#82c8f7', '#addcfc', '#cfeafd', '#e4f4ff', '#d6ecfc'],
    fog: '#d9efff',
    sunColor: '#fffaf0',
    sunIntensity: 1.8,
    sunPos: [26, 46, 28],
    hemiSky: '#bce4ff',
    hemiGround: '#c4daf0',
    hemiIntensity: 0.98,
    rimColor: '#c9e9ff',
    rimIntensity: 0.5,
    groundTint: '#fafdff',
    hillColor: '#bdd8ee',
    peakColor: '#f8fcff',
    starOpacity: 0.0,
    auroraOpacity: 0.0,
    lampGlow: 0.0,
    celestialColor: '#fffbe6',
  },
  {
    hour: 15.8,
    skyStops: ['#63aef0', '#8cc9f5', '#b9defa', '#e0eef8', '#fbe5d0', '#d8e8f5'],
    fog: '#dfeef9',
    sunColor: '#fff0d4',
    sunIntensity: 1.68,
    sunPos: [-16, 36, 26],
    hemiSky: '#c0e1fa',
    hemiGround: '#c8d9e8',
    hemiIntensity: 0.94,
    rimColor: '#ffdfb8',
    rimIntensity: 0.48,
    groundTint: '#fcfcff',
    hillColor: '#c2d7ea',
    peakColor: '#f8fbff',
    starOpacity: 0.0,
    auroraOpacity: 0.0,
    lampGlow: 0.0,
    celestialColor: '#fff0c2',
  },
  {
    hour: 17.6,
    skyStops: ['#5577b8', '#8d8cc4', '#d49cb4', '#f4b39c', '#ffc999', '#e2b5a8'],
    fog: '#f2c2ae',
    sunColor: '#ffb578',
    sunIntensity: 1.55,
    sunPos: [-42, 18, -14],
    hemiSky: '#f5b8a4',
    hemiGround: '#b59ba8',
    hemiIntensity: 0.88,
    rimColor: '#ff9e75',
    rimIntensity: 0.62,
    groundTint: '#fff2ea',
    hillColor: '#ccadb5',
    peakColor: '#ffece2',
    starOpacity: 0.22,
    auroraOpacity: 0.0,
    lampGlow: 0.85,
    celestialColor: '#ffbf70',
  },
  {
    hour: 19.3,
    skyStops: ['#16244b', '#223564', '#384c7d', '#585c87', '#756689', '#384266'],
    fog: '#48567d',
    sunColor: '#9ebfff',
    sunIntensity: 1.0,
    sunPos: [-26, 28, -28],
    hemiSky: '#6d8ac4',
    hemiGround: '#4a5c80',
    hemiIntensity: 0.76,
    rimColor: '#88c5ff',
    rimIntensity: 0.44,
    groundTint: '#e2ecfa',
    hillColor: '#667a9f',
    peakColor: '#c8daf0',
    starOpacity: 0.78,
    auroraOpacity: 0.55,
    lampGlow: 1.0,
    celestialColor: '#fff5cc',
  },
  {
    hour: 21.5,
    skyStops: ['#0b132b', '#132145', '#1d315e', '#263e70', '#2a4373', '#1c2d52'],
    fog: '#243a68',
    sunColor: '#a6ccff',
    sunIntensity: 0.92,
    sunPos: [22, 38, -28],
    hemiSky: '#5d84c4',
    hemiGround: '#32486e',
    hemiIntensity: 0.72,
    rimColor: '#7be3d2',
    rimIntensity: 0.42,
    groundTint: '#dce8f8',
    hillColor: '#526b94',
    peakColor: '#b7cee8',
    starOpacity: 1.0,
    auroraOpacity: 0.95,
    lampGlow: 1.0,
    celestialColor: '#fff8d6',
  },
  {
    hour: 24.0,
    skyStops: ['#0b132b', '#132145', '#1d315e', '#263e70', '#2a4373', '#1c2d52'],
    fog: '#243a68',
    sunColor: '#a6ccff',
    sunIntensity: 0.92,
    sunPos: [22, 38, -28],
    hemiSky: '#5d84c4',
    hemiGround: '#32486e',
    hemiIntensity: 0.72,
    rimColor: '#7be3d2',
    rimIntensity: 0.42,
    groundTint: '#dce8f8',
    hillColor: '#526b94',
    peakColor: '#b7cee8',
    starOpacity: 1.0,
    auroraOpacity: 0.95,
    lampGlow: 1.0,
    celestialColor: '#fff8d6',
  },
];

function lerpHex(a: string, b: string, t: number): string {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, t);
  return `#${ca.getHexString()}`;
}

function evaluateRealWorldSolarState(date: Date = new Date()): SolarKeyframe {
  const h = date.getHours() + date.getMinutes() / 60;
  let a = SOLAR_KEYFRAMES[0];
  let b = SOLAR_KEYFRAMES[SOLAR_KEYFRAMES.length - 1];
  for (let i = 0; i < SOLAR_KEYFRAMES.length - 1; i++) {
    if (h >= SOLAR_KEYFRAMES[i].hour && h <= SOLAR_KEYFRAMES[i + 1].hour) {
      a = SOLAR_KEYFRAMES[i];
      b = SOLAR_KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.001, b.hour - a.hour);
  const rawT = THREE.MathUtils.clamp((h - a.hour) / span, 0, 1);
  // Smoothstep for gentle natural solar transitions
  const t = rawT * rawT * (3 - 2 * rawT);

  return {
    hour: h,
    skyStops: [
      lerpHex(a.skyStops[0], b.skyStops[0], t),
      lerpHex(a.skyStops[1], b.skyStops[1], t),
      lerpHex(a.skyStops[2], b.skyStops[2], t),
      lerpHex(a.skyStops[3], b.skyStops[3], t),
      lerpHex(a.skyStops[4], b.skyStops[4], t),
      lerpHex(a.skyStops[5], b.skyStops[5], t),
    ],
    fog: lerpHex(a.fog, b.fog, t),
    sunColor: lerpHex(a.sunColor, b.sunColor, t),
    sunIntensity: THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t),
    sunPos: [
      THREE.MathUtils.lerp(a.sunPos[0], b.sunPos[0], t),
      THREE.MathUtils.lerp(a.sunPos[1], b.sunPos[1], t),
      THREE.MathUtils.lerp(a.sunPos[2], b.sunPos[2], t),
    ],
    hemiSky: lerpHex(a.hemiSky, b.hemiSky, t),
    hemiGround: lerpHex(a.hemiGround, b.hemiGround, t),
    hemiIntensity: THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t),
    rimColor: lerpHex(a.rimColor, b.rimColor, t),
    rimIntensity: THREE.MathUtils.lerp(a.rimIntensity, b.rimIntensity, t),
    groundTint: lerpHex(a.groundTint, b.groundTint, t),
    hillColor: lerpHex(a.hillColor, b.hillColor, t),
    peakColor: lerpHex(a.peakColor, b.peakColor, t),
    starOpacity: THREE.MathUtils.lerp(a.starOpacity, b.starOpacity, t),
    auroraOpacity: THREE.MathUtils.lerp(a.auroraOpacity, b.auroraOpacity, t),
    lampGlow: THREE.MathUtils.lerp(a.lampGlow, b.lampGlow, t),
    celestialColor: lerpHex(a.celestialColor, b.celestialColor, t),
  };
}

// 6-Stop Canvas Gradient Sky Dome (threejs-landscape technique: seamless horizon-to-fog blend!)
const GradientSkyDome: React.FC<{
  skyStops: [string, string, string, string, string, string];
  sunPos: [number, number, number];
  celestialColor: string;
}> = ({ skyStops, sunPos, celestialColor }) => {
  const skyTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 512;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }, []);

  useEffect(() => {
    const canvas = skyTex.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const grd = ctx.createLinearGradient(0, 0, 0, 512);
    // Horizon stop sits slightly below the geometric equator (0.54) so fog and sky merge seamlessly
    const positions = [0, 0.22, 0.38, 0.49, 0.57, 1.0];
    skyStops.forEach((col, i) => grd.addColorStop(positions[i], col));
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 8, 512);
    skyTex.needsUpdate = true;
  }, [skyStops, skyTex]);

  useEffect(() => () => skyTex.dispose(), [skyTex]);

  // Project celestial sun/moon onto colossal sky dome radius
  const orbPos = useMemo(() => {
    const v = new THREE.Vector3(...sunPos).normalize().multiplyScalar(270);
    return [v.x, Math.max(32, v.y), v.z] as [number, number, number];
  }, [sunPos]);

  return (
    <group>
      <mesh frustumCulled={false}>
        <sphereGeometry args={[320, 32, 24]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      {/* Glowing Sun / Moon orb visible when pitching camera up toward the sky */}
      <group position={orbPos}>
        <mesh>
          <sphereGeometry args={[8.4, 20, 16]} />
          <meshBasicMaterial color={celestialColor} fog={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[15.5, 16, 12]} />
          <meshBasicMaterial
            color={celestialColor}
            transparent
            opacity={0.18}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      </group>
    </group>
  );
};

// DPR-scaled 3-class Star Field confined to visible upper sky dome (threejs-landscape technique)
const StarField: React.FC<{ opacity: number }> = ({ opacity }) => {
  const { gl } = useThree();
  const dpr = gl.getPixelRatio();

  const layers = useMemo(() => {
    const specs = [
      { count: 420, baseSize: 1.5, color: '#dceaff' },
      { count: 160, baseSize: 2.5, color: '#fff7de' },
      { count: 55, baseSize: 3.7, color: '#ffffff' },
    ];
    return specs.map((spec) => {
      const positions = new Float32Array(spec.count * 3);
      for (let i = 0; i < spec.count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const elev = 0.14 + Math.random() * (Math.PI * 0.46); // Confined cleanly above horizon
        const r = 285;
        positions[i * 3] = Math.cos(elev) * Math.cos(theta) * r;
        positions[i * 3 + 1] = Math.sin(elev) * r;
        positions[i * 3 + 2] = Math.cos(elev) * Math.sin(theta) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      return { geo, baseSize: spec.baseSize, color: spec.color };
    });
  }, []);

  useEffect(() => {
    return () => {
      layers.forEach((l) => l.geo.dispose());
    };
  }, [layers]);

  if (opacity <= 0.02) return null;

  return (
    <group>
      {layers.map((layer, idx) => (
        <points key={idx} geometry={layer.geo} frustumCulled={false}>
          <pointsMaterial
            color={layer.color}
            size={layer.baseSize * dpr}
            sizeAttenuation={false}
            transparent
            opacity={opacity * 0.92}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </points>
      ))}
    </group>
  );
};

// Flowing GLSL Aurora Borealis Ribbons for starry winter nights!
const AuroraRibbons: React.FC<{ opacity: number }> = ({ opacity }) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: opacity },
    }),
    []
  );

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.elapsedTime;
      matRef.current.uniforms.uOpacity.value = opacity;
    }
  });

  if (opacity <= 0.03) return null;

  return (
    <group position={[0, 74, -155]} rotation={[0.16, 0.08, 0.04]}>
      <mesh frustumCulled={false}>
        <planeGeometry args={[290, 48, 48, 8]} />
        <shaderMaterial
          ref={matRef}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          fog={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            varying vec2 vUv;
            uniform float uTime;
            void main() {
              vUv = uv;
              vec3 pos = position;
              pos.z += sin(pos.x * 0.08 + uTime * 0.45) * 4.5 + cos(pos.x * 0.16 - uTime * 0.3) * 2.2;
              pos.y += sin(pos.x * 0.05 + uTime * 0.25) * 1.8;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
          `}
          fragmentShader={`
            varying vec2 vUv;
            uniform float uTime;
            uniform float uOpacity;
            void main() {
              float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
              float edgeY = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
              float curtain = 0.55 + 0.45 * sin(vUv.x * 26.0 + uTime * 0.7 + sin(vUv.x * 9.0 - uTime * 0.4) * 2.0);
              vec3 mint = vec3(0.32, 0.96, 0.74);
              vec3 violet = vec3(0.56, 0.48, 0.98);
              vec3 col = mix(mint, violet, smoothstep(0.25, 0.9, vUv.y + 0.12 * sin(vUv.x * 6.0 + uTime * 0.3)));
              float alpha = edgeX * edgeY * curtain * 0.42 * uOpacity;
              gl_FragColor = vec4(col, alpha);
            }
          `}
        />
      </mesh>
    </group>
  );
};

const FallingSnow: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const flakes = useMemo(() => {
    return Array.from({ length: SNOWFLAKE_COUNT }, () => ({
      x: (Math.random() - 0.5) * 96,
      y: Math.random() * 24 + 1,
      z: (Math.random() - 0.5) * 96,
      speed: 0.7 + Math.random() * 1.1,
      drift: Math.random() * Math.PI * 2,
      scale: 0.045 + Math.random() * 0.065,
    }));
  }, []);

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y -= f.speed * dt;
      if (f.y < 0.1) f.y = 22 + Math.random() * 3;
      const x = f.x + Math.sin(t * 0.65 + f.drift) * 0.95;
      const z = f.z + Math.cos(t * 0.5 + f.drift) * 0.75;
      dummy.position.set(x, f.y, z);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, SNOWFLAKE_COUNT]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.86} />
    </instancedMesh>
  );
};

// Gently Swaying Animal Crossing Snowy Pine & Cedar Trees
const SnowyTree: React.FC<{ x: number; z: number; scale: number; variant: 'pine' | 'cedar' }> = ({
  x,
  z,
  scale,
  variant,
}) => {
  const crownRef = useRef<THREE.Group>(null);
  const phase = useMemo(() => (x * 0.37 + z * 0.23) % (Math.PI * 2), [x, z]);
  const isCedar = variant === 'cedar';

  useFrame(({ clock }) => {
    if (crownRef.current) {
      const t = clock.elapsedTime;
      crownRef.current.rotation.z = Math.sin(t * 0.85 + phase) * 0.022;
      crownRef.current.rotation.x = Math.cos(t * 0.65 + phase) * 0.015;
    }
  });

  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
        <circleGeometry args={[isCedar ? 1.3 : 1.55, 16]} />
        <meshBasicMaterial color="#9eb8d2" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.35, 1.35, 9]} />
        <meshStandardMaterial color="#785036" roughness={0.94} />
      </mesh>

      <group ref={crownRef} position={[0, 1.1, 0]}>
        {isCedar ? (
          <>
            {[
              { y: 0.45, r: 1.28, h: 1.32, c: '#2d6b59' },
              { y: 1.26, r: 1.06, h: 1.22, c: '#377c67' },
              { y: 2.02, r: 0.82, h: 1.1, c: '#438e76' },
              { y: 2.7, r: 0.56, h: 0.96, c: '#509f85' },
            ].map((tier, i) => (
              <React.Fragment key={i}>
                <mesh position={[0, tier.y, 0]} castShadow receiveShadow>
                  <coneGeometry args={[tier.r, tier.h, 10]} />
                  <meshStandardMaterial color={tier.c} roughness={0.86} />
                </mesh>
                <mesh position={[0, tier.y + 0.24, 0]}>
                  <coneGeometry args={[tier.r * 0.84, tier.h * 0.56, 10]} />
                  <meshStandardMaterial color="#f9fcff" roughness={0.8} />
                </mesh>
              </React.Fragment>
            ))}
          </>
        ) : (
          <>
            <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
              <coneGeometry args={[1.56, 1.56, 11]} />
              <meshStandardMaterial color="#387b65" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.78, 0]}>
              <coneGeometry args={[1.34, 0.86, 11]} />
              <meshStandardMaterial color="#f6fbff" roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.48, 0]} castShadow receiveShadow>
              <coneGeometry args={[1.18, 1.36, 11]} />
              <meshStandardMaterial color="#458d74" roughness={0.85} />
            </mesh>
            <mesh position={[0, 1.76, 0]}>
              <coneGeometry args={[0.97, 0.72, 11]} />
              <meshStandardMaterial color="#f9fcff" roughness={0.8} />
            </mesh>
            <mesh position={[0, 2.35, 0]} castShadow receiveShadow>
              <coneGeometry args={[0.8, 1.12, 11]} />
              <meshStandardMaterial color="#539e83" roughness={0.85} />
            </mesh>
            <mesh position={[0, 2.58, 0]}>
              <coneGeometry args={[0.66, 0.62, 11]} />
              <meshStandardMaterial color="#ffffff" roughness={0.75} />
            </mesh>
          </>
        )}
      </group>
    </group>
  );
};

// Plush Animal Crossing Winter Holly Berry Bush with snow cushion
const SnowyHollyBush: React.FC<{ x: number; z: number; scale: number; hasBerries: boolean }> = ({
  x,
  z,
  scale,
  hasBerries,
}) => (
  <group position={[x, 0, z]} scale={scale}>
    <mesh position={[0, 0.34, 0]} scale={[1.15, 0.85, 1.1]} castShadow receiveShadow>
      <sphereGeometry args={[0.52, 12, 10]} />
      <meshStandardMaterial color="#38785c" roughness={0.88} />
    </mesh>
    <mesh position={[0.28, 0.28, 0.14]} scale={[0.85, 0.72, 0.85]} castShadow>
      <sphereGeometry args={[0.38, 10, 8]} />
      <meshStandardMaterial color="#468b6b" roughness={0.88} />
    </mesh>
    {/* Soft pillowy snow cap */}
    <mesh position={[0, 0.66, 0]} scale={[1.05, 0.36, 1.0]}>
      <sphereGeometry args={[0.45, 12, 8]} />
      <meshStandardMaterial color="#ffffff" roughness={0.82} />
    </mesh>
    {/* Cheerful bright red winter holly berries */}
    {hasBerries && (
      <>
        {[
          [-0.24, 0.42, 0.44],
          [-0.14, 0.48, 0.47],
          [0.24, 0.36, 0.42],
          [0.36, 0.42, 0.32],
          [-0.35, 0.34, -0.32],
          [0.12, 0.38, -0.45],
        ].map(([bx, by, bz], idx) => (
          <mesh key={idx} position={[bx, by, bz]}>
            <sphereGeometry args={[0.052, 6, 6]} />
            <meshStandardMaterial color="#e64848" roughness={0.45} />
          </mesh>
        ))}
      </>
    )}
  </group>
);

// Warm Glowing Japanese/Winter Kamakura Snow Lantern ("눈등")
const GlowingSnowLantern: React.FC<{ x: number; z: number; lampGlow: number }> = ({
  x,
  z,
  lampGlow,
}) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
      <sphereGeometry args={[0.42, 12, 10]} />
      <meshStandardMaterial color="#f7fbff" roughness={0.85} />
    </mesh>
    {/* Cozy candle window inside snow dome */}
    <mesh position={[0, 0.25, 0.33]}>
      <boxGeometry args={[0.22, 0.24, 0.12]} />
      <meshStandardMaterial
        color={lampGlow > 0.2 ? '#ffe59c' : '#e6d8be'}
        emissive="#ff9f3b"
        emissiveIntensity={lampGlow * 2.2}
      />
    </mesh>
    <mesh position={[0, 0.25, -0.33]}>
      <boxGeometry args={[0.22, 0.24, 0.12]} />
      <meshStandardMaterial
        color={lampGlow > 0.2 ? '#ffe59c' : '#e6d8be'}
        emissive="#ff9f3b"
        emissiveIntensity={lampGlow * 2.2}
      />
    </mesh>
  </group>
);

const CozyLampPost: React.FC<{ x: number; z: number; lampGlow: number }> = ({ x, z, lampGlow }) => {
  const glowing = lampGlow > 0.2;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 0.28, 8]} />
        <meshStandardMaterial color="#3e4451" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 2.6, 8]} />
        <meshStandardMaterial color="#484f5e" roughness={0.7} />
      </mesh>
      <mesh position={[0, 2.84, 0]}>
        <cylinderGeometry args={[0.24, 0.18, 0.38, 6]} />
        <meshStandardMaterial
          color={glowing ? '#fff2bc' : '#e8eef5'}
          emissive={glowing ? '#ffba52' : '#000000'}
          emissiveIntensity={lampGlow * 2.2}
        />
      </mesh>
      <mesh position={[0, 3.12, 0]}>
        <coneGeometry args={[0.31, 0.26, 6]} />
        <meshStandardMaterial color="#3a404c" roughness={0.7} />
      </mesh>
      <mesh position={[0, 3.24, 0]}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshStandardMaterial color="#ffffff" roughness={0.85} />
      </mesh>
      {glowing && (
        <pointLight position={[0, 2.7, 0]} color="#ffcb77" intensity={lampGlow * 2.5} distance={13} decay={2} />
      )}
    </group>
  );
};

function getSnowmanHeightM(sm: SnowmanState): number {
  const scale = Math.max(0.35, sm.meltScale ?? 1);
  const bottomR = (sm.tiers[0]?.radius ?? 0.8) * scale;
  const topR = (sm.tiers[1]?.radius ?? 0.6) * scale;
  return bottomR * 1.72 + topR * 1.72;
}

// Draw cute festive preset art on the right side of the Birthday Billboard
function drawBirthdayPresetArt(ctx: CanvasRenderingContext2D, preset: string, cx: number, cy: number) {
  ctx.save();
  // Soft radial party glow
  const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 130);
  glow.addColorStop(0, 'rgba(255, 232, 130, 0.45)');
  glow.addColorStop(1, 'rgba(255, 232, 130, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 130, 0, Math.PI * 2);
  ctx.fill();

  if (preset === 'snowman') {
    // Festive snowman with party hat
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy + 44, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 38, 0, Math.PI * 2);
    ctx.fill();
    // Scarf
    ctx.fillStyle = '#ff5e78';
    ctx.beginPath();
    ctx.roundRect(cx - 34, cy + 4, 68, 16, 8);
    ctx.fill();
    // Carrot nose & eyes
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx - 12, cy - 28, 5, 0, Math.PI * 2);
    ctx.arc(cx + 12, cy - 28, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx + 26, cy - 16);
    ctx.lineTo(cx, cy - 12);
    ctx.closePath();
    ctx.fill();
    // Party cone hat
    ctx.fillStyle = '#ffd859';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 102);
    ctx.lineTo(cx - 28, cy - 52);
    ctx.lineTo(cx + 28, cy - 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5e78';
    ctx.beginPath();
    ctx.arc(cx, cy - 104, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (preset === 'fireworks') {
    const bursts = [
      { x: cx - 38, y: cy - 34, r: 52, c: '#ffe066' },
      { x: cx + 44, y: cy - 12, r: 46, c: '#ff7eb6' },
      { x: cx - 8, y: cy + 42, r: 38, c: '#7ce8ff' },
    ];
    for (const b of bursts) {
      ctx.strokeStyle = b.c;
      ctx.lineWidth = 5;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(a) * 12, b.y + Math.sin(a) * 12);
        ctx.lineTo(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (preset === 'gift') {
    // Festive wrapped gift box with big bow
    ctx.fillStyle = '#ff6b8b';
    ctx.beginPath();
    ctx.roundRect(cx - 64, cy - 16, 128, 96, 16);
    ctx.fill();
    ctx.fillStyle = '#ff85a1';
    ctx.beginPath();
    ctx.roundRect(cx - 72, cy - 42, 144, 34, 12);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(cx - 14, cy - 42, 28, 122);
    ctx.fillRect(cx - 64, cy + 20, 128, 22);
    // Bow loops
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(cx - 24, cy - 58, 24, 16, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + 24, cy - 58, 24, 16, 0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Default 'cake': 2-tier strawberry birthday cake with glowing candles!
    ctx.fillStyle = '#fff3e2';
    ctx.beginPath();
    ctx.roundRect(cx - 74, cy + 16, 148, 66, 16);
    ctx.fill();
    ctx.fillStyle = '#ff82a9';
    ctx.beginPath();
    ctx.roundRect(cx - 74, cy + 16, 148, 22, 12);
    ctx.fill();
    ctx.fillStyle = '#fff9f0';
    ctx.beginPath();
    ctx.roundRect(cx - 50, cy - 30, 100, 48, 14);
    ctx.fill();
    ctx.fillStyle = '#ff5e8a';
    ctx.beginPath();
    ctx.roundRect(cx - 50, cy - 30, 100, 18, 10);
    ctx.fill();
    // 3 Glowing Candles
    [-26, 0, 26].forEach((ox, idx) => {
      ctx.fillStyle = idx === 1 ? '#7ce8ff' : '#ffe066';
      ctx.fillRect(cx + ox - 5, cy - 66, 10, 36);
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy - 78, 7, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6b8';
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy - 76, 3.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();
}

// Giant Double-Sided High-Res LED Billboard (Live TOP 5, Live Stats, 6s Birthday Board & HD Ad Banners!)
// 비행선 선체(타원체) 표면을 그대로 따라가는 광고 랩 지오메트리 — 평면이 아니라 굴곡에 딱 맞게 감쌈
function makeBlimpWrapGeometry(side: 1 | -1, rx = 4.4, rz = 10.34, halfLen = 7.2, halfAngle = 0.5, lift = 1.012) {
  const segU = 48;
  const segV = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    const a = (v - 0.5) * 2 * halfAngle; // 옆면 기준 위아래 각도
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      // 보는 사람 기준 왼→오른쪽으로 글자가 읽히도록 방향 설정
      const z = (side === 1 ? 1 - 2 * u : 2 * u - 1) * halfLen;
      const r = rx * Math.sqrt(Math.max(0, 1 - (z / rz) ** 2)) * lift;
      positions.push(side * r * Math.cos(a), r * Math.sin(a), z);
      uvs.push(u, v);
    }
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i;
      const b = a + 1;
      const c = a + segU + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// 광고판·전광판 전용 재질: 안개 영향 없음 + 멀리서도 글자가 뭉개지지 않게 밉맵 LOD 바이어스(선명도 보정)
const AdScreenMaterial: React.FC<{ map: THREE.Texture | null; glow?: number; doubleSide?: boolean }> = ({
  map,
  glow = 1,
  doubleSide = false,
}) => {
  const brightness = Math.min(1, 0.9 + Math.max(0, glow) * 0.08);
  const onBeforeCompile = useCallback((shader: { fragmentShader: string }) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv, -1.0 );
        diffuseColor *= sampledDiffuseColor;
      #endif`
    );
  }, []);
  return (
    <meshBasicMaterial
      map={map}
      color={new THREE.Color(brightness, brightness, brightness)}
      fog={false}
      toneMapped={false}
      side={doubleSide ? THREE.DoubleSide : THREE.FrontSide}
      onBeforeCompile={onBeforeCompile}
      customProgramCacheKey={() => 'ad-screen-sharp'}
    />
  );
};

const HighwayBillboard: React.FC<{
  spec: HighwayBillboardSpec;
  lampGlow: number;
  snowmen: SnowmanState[];
  globalStats: GlobalStats;
  birthdays: BirthdayMessage[];
  featuredBirthdayId: string | null;
  joined: boolean;
}> = ({ spec, lampGlow, snowmen, globalStats, birthdays, featuredBirthdayId, joined }) => {
  const { gl } = useThree();
  const [liveTick, setLiveTick] = useState(0);
  const [bdayIdx, setBdayIdx] = useState(0);

  useEffect(() => {
    if (spec.kind !== 'stats') return;
    const t = window.setInterval(() => setLiveTick((v) => v + 1), 1000);
    return () => window.clearInterval(t);
  }, [spec.kind]);

  // Jump immediately to shared ?bday=<id> slide if present!
  useEffect(() => {
    if (spec.kind !== 'birthday' || !featuredBirthdayId || birthdays.length === 0) return;
    const foundIdx = birthdays.findIndex((b) => b.id === featuredBirthdayId);
    if (foundIdx >= 0) setBdayIdx(foundIdx);
  }, [spec.kind, featuredBirthdayId, birthdays]);

  // 6-second auto-rotation across all approved birthday messages!
  useEffect(() => {
    if (spec.kind !== 'birthday' || birthdays.length <= 1) return;
    const t = window.setInterval(() => {
      setBdayIdx((prev) => (prev + 1) % birthdays.length);
    }, 6000);
    return () => window.clearInterval(t);
  }, [spec.kind, birthdays.length]);

  const adTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 768;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, [gl]);

  useEffect(() => {
    const canvas = adTexture.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Rich diagonal gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, spec.bgFrom);
    grad.addColorStop(1, spec.bgTo);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle LED scanlines / bokeh accents
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(900, 95, 175, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(110, 450, 145, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp outer LED frame
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, 988, 476);

    if (spec.kind === 'leaderboard') {
      // LIVE 3D LED SNOWMAN TOP 5 SCOREBOARD!
      const ranked = [...snowmen]
        .map((sm) => ({
          id: sm.id,
          name: sm.creatorName,
          heightM: getSnowmanHeightM(sm),
          stars: '★'.repeat(sm.rating),
        }))
        .sort((a, b) => b.heightM - a.heightM)
        .slice(0, 5);

      // Header bar
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.roundRect(42, 34, 940, 82, 22);
      ctx.fill();

      // LIVE pill badge
      ctx.fillStyle = '#ff5c5c';
      ctx.beginPath();
      ctx.roundRect(62, 54, 114, 42, 21);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('● LIVE', 79, 76);

      // Title
      ctx.fillStyle = '#ffe173';
      ctx.font = 'bold 46px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.fillText('실시간 눈사람 크기 TOP 5', 196, 77);

      // 5 Scoreboard Rows
      const medalColors = ['#ffd447', '#cfd9e3', '#e09a64', '#5c7aa3', '#5c7aa3'];
      for (let i = 0; i < 5; i++) {
        const y = 136 + i * 68;
        const row = ranked[i];

        ctx.fillStyle = row ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.05)';
        ctx.beginPath();
        ctx.roundRect(44, y, 936, 56, 16);
        ctx.fill();

        // Rank Circle
        ctx.fillStyle = medalColors[i];
        ctx.beginPath();
        ctx.arc(84, y + 28, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i < 3 ? '#1a2436' : '#ffffff';
        ctx.font = 'bold 26px "Outfit", "IBM Plex Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(i + 1), 84, y + 29);

        // Name
        ctx.textAlign = 'left';
        ctx.fillStyle = row ? '#ffffff' : 'rgba(255, 255, 255, 0.36)';
        ctx.font = row ? 'bold 34px "Outfit", "IBM Plex Sans KR", sans-serif' : '28px "Outfit", "IBM Plex Sans KR", sans-serif';
        ctx.fillText(row ? row.name : '눈을 굴려 랭킹에 도전해보세요!', 126, y + 29);

        // Stars + Height (right-aligned)
        ctx.textAlign = 'right';
        if (row) {
          ctx.fillStyle = '#ffe173';
          ctx.font = 'bold 28px "Outfit", "IBM Plex Sans KR", sans-serif';
          ctx.fillText(row.stars, 780, y + 29);

          ctx.fillStyle = '#6cf0c8';
          ctx.font = 'bold 38px "Outfit", "IBM Plex Sans KR", monospace';
          ctx.fillText(`${row.heightM.toFixed(2)}m`, 956, y + 29);
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.font = 'bold 30px "Outfit", "IBM Plex Sans KR", monospace';
          ctx.fillText('—', 956, y + 29);
        }
        ctx.textAlign = 'left';
      }

      adTexture.needsUpdate = true;
      ctx.restore();
      return;
    }

    if (spec.kind === 'stats') {
      // LIVE 3D LED CUMULATIVE VISITORS & CUMULATIVE PLAY TIME SCOREBOARD!
      const extraSec = joined
        ? Math.max(0, Math.min(3600, Math.floor((Date.now() - (globalStats.updatedAt || Date.now())) / 1000)))
        : 0;
      const totalVisits = Math.max(globalStats.totalVisits, joined ? 1 : 0);
      const totalPlaySec = globalStats.totalPlaySeconds + extraSec;

      // Top LED header bar
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.roundRect(42, 34, 940, 82, 22);
      ctx.fill();

      // Blinking LIVE badge
      ctx.fillStyle = liveTick % 2 === 0 ? '#36d39e' : '#58f0bc';
      ctx.beginPath();
      ctx.roundRect(58, 52, 162, 46, 23);
      ctx.fill();
      ctx.fillStyle = '#08251c';
      ctx.font = 'bold 26px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('● LIVE', 139, 76);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.fillText('스노우타운 실시간 누적 기록', 240, 77);

      // Two large frosted glass metric panels
      const cardY = 140;
      const cardH = 248;

      // Left Card: 누적 방문자 수
      ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.beginPath();
      ctx.roundRect(46, cardY, 444, cardH, 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(124, 232, 255, 0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#8ee4ff';
      ctx.font = 'bold 30px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👥 누적 방문자 수', 268, cardY + 62);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 78px "Outfit", "IBM Plex Sans KR", monospace';
      ctx.fillText(formatKoreanVisits(totalVisits), 268, cardY + 158);

      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = '22px "Noto Sans KR", sans-serif';
      ctx.fillText('함께 겨울을 즐긴 모험가들', 268, cardY + 216);

      // Right Card: 누적 플레이 시간
      ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.beginPath();
      ctx.roundRect(534, cardY, 444, cardH, 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(108, 240, 200, 0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#7bf5ce';
      ctx.font = 'bold 30px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⏱️ 누적 플레이 시간', 756, cardY + 62);

      const timeStr = formatKoreanPlayTime(totalPlaySec);
      ctx.fillStyle = '#ffe57a';
      ctx.font = timeStr.length > 12 ? 'bold 46px "Outfit", "IBM Plex Sans KR", monospace' : 'bold 58px "Outfit", "IBM Plex Sans KR", monospace';
      ctx.fillText(timeStr, 756, cardY + 158);

      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = '22px "Noto Sans KR", sans-serif';
      ctx.fillText('지금 이 순간에도 실시간 기록 중', 756, cardY + 216);

      // Bottom interactive CTA strip
      ctx.fillStyle = 'rgba(108, 240, 200, 0.2)';
      ctx.beginPath();
      ctx.roundRect(46, 412, 932, 60, 18);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👆 전광판을 누르면 스노우타운 소개 & 협업 문의(uxostd@gmail.com)를 볼 수 있어요!', 512, 443);

      adTexture.needsUpdate = true;
      ctx.restore();
      return;
    }

    if (spec.kind === 'birthday') {
      // 6-SECOND AUTO-ROTATING BIRTHDAY CELEBRATION LED BILLBOARD!
      const list = birthdays;
      const active = list.length > 0 ? list[bdayIdx % list.length] : null;
      const preset = active?.bgPreset || 'cake';

      const presetThemes: Record<string, [string, string]> = {
        cake: ['#4c1d69', '#a62c6c'],
        snowman: ['#143866', '#2a7da6'],
        fireworks: ['#151b47', '#4e2778'],
        gift: ['#6e1f45', '#c44b5e'],
      };
      const [c1, c2] = presetThemes[preset] || presetThemes.cake;
      const bgGrad = ctx.createLinearGradient(0, 0, 1024, 512);
      bgGrad.addColorStop(0, c1);
      bgGrad.addColorStop(1, c2);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1024, 512);

      // Confetti sparkles
      const confettiCols = ['#ffe066', '#7ce8ff', '#ff85b3', '#8bf5c8', '#ffffff'];
      for (let i = 0; i < 34; i++) {
        ctx.fillStyle = confettiCols[i % confettiCols.length];
        ctx.globalAlpha = 0.25 + (i % 3) * 0.18;
        const cx = ((i * 173 + 61) % 980) + 22;
        const cy = ((i * 97 + 43) % 440) + 28;
        ctx.beginPath();
        ctx.arc(cx, cy, 4 + (i % 4) * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.strokeStyle = 'rgba(255, 224, 102, 0.55)';
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, 988, 476);

      // Top badge bar
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(42, 34, 940, 74, 20);
      ctx.fill();

      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.roundRect(56, 48, 220, 46, 23);
      ctx.fill();
      ctx.fillStyle = '#3b154d';
      ctx.font = 'bold 25px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎂 HAPPY BIRTHDAY', 166, 72);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = 'bold 24px "Outfit", "IBM Plex Sans KR", sans-serif';
      const slideText =
        list.length > 0
          ? `${(bdayIdx % list.length) + 1} / ${list.length} · 6초마다 전환`
          : '지금 첫 축하 주인공이 되어보세요!';
      ctx.fillText(slideText, 956, 72);

      // Left side: Message + Recipient + Sender
      ctx.textAlign = 'left';
      if (active) {
        ctx.fillStyle = '#ffe57a';
        ctx.font = 'bold 30px "Outfit", "IBM Plex Sans KR", sans-serif';
        ctx.fillText(`TO. ${active.recipient}`, 54, 154);

        // Wrap long celebration message gracefully across up to 2 lines
        const msg = active.message;
        ctx.fillStyle = '#ffffff';
        const fontSize = msg.length > 18 ? 44 : 56;
        ctx.font = `bold ${fontSize}px "Outfit", "IBM Plex Sans KR", sans-serif`;
        const maxW = 560;
        if (ctx.measureText(msg).width <= maxW) {
          ctx.fillText(msg, 54, 236);
        } else {
          const mid = Math.ceil(msg.length / 2);
          ctx.fillText(msg.slice(0, mid), 54, 214);
          ctx.fillText(msg.slice(mid), 54, 276);
        }

        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.font = 'bold 26px "Outfit", "IBM Plex Sans KR", sans-serif';
        ctx.fillText(`FROM. ${active.sender || '익명의 친구'}`, 54, 344);
      } else {
        ctx.fillStyle = '#ffe57a';
        ctx.font = 'bold 30px "Outfit", "IBM Plex Sans KR", sans-serif';
        ctx.fillText('SNOWTOWN BIRTHDAY BOARD', 54, 154);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 48px "Outfit", "IBM Plex Sans KR", sans-serif';
        ctx.fillText('소중한 친구의 생일을', 54, 224);
        ctx.fillText('대형 전광판에 띄워보세요! 🎉', 54, 286);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.font = '24px "Noto Sans KR", sans-serif';
        ctx.fillText('기본 일러스트 선택 · 직접 그림 그리기 · 바로 공유까지!', 54, 346);
      }

      // Right visual frame: Custom Drawing OR Festive Preset Art!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(646, 130, 326, 252, 24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Bottom interactive CTA strip
      ctx.fillStyle = 'rgba(255, 224, 102, 0.24)';
      ctx.beginPath();
      ctx.roundRect(46, 410, 932, 62, 18);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 27px "Outfit", "IBM Plex Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👆 전광판을 누르면 생일 축하 신청 · 그림 그리기 · 공유 링크 바로 생성!', 512, 442);

      if (active?.drawingDataUrl) {
        const drawImg = new Image();
        drawImg.onload = () => {
          ctx.save();
          ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(654, 138, 310, 236, 18);
          ctx.fill();
          ctx.clip();
          ctx.drawImage(drawImg, 654, 138, 310, 236);
          ctx.restore();
          adTexture.needsUpdate = true;
        };
        drawImg.src = active.drawingDataUrl;
      } else {
        drawBirthdayPresetArt(ctx, preset, 809, 258);
      }

      adTexture.needsUpdate = true;
      ctx.restore();
      return;
    }

    // DYNAMIC ILLUSTRATED HIGHWAY GAME-ACTIVITY AD BANNER (with actual SnowTown characters & scenes!)
    renderHighwayAdCanvas(ctx, spec);

    adTexture.needsUpdate = true;
    ctx.restore();

    if (spec.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, 1536, 768);
        ctx.restore();
        adTexture.needsUpdate = true;
      };
      img.src = spec.imageUrl;
    }
  }, [adTexture, snowmen, spec, globalStats, birthdays, bdayIdx, joined, liveTick]);

  useEffect(() => () => adTexture.dispose(), [adTexture]);

  const screenEmissive = 0.34 + lampGlow * 0.68;
  const adClickPayload = useMemo(
    () => ({
      id: spec.id,
      source: 'billboard' as const,
      kind: spec.kind,
      badge: spec.badge,
      headline: spec.headline,
      subline: spec.subline,
      cta: spec.cta,
      imageUrl: spec.imageUrl || '/snowtown/og-snowtown.png',
      accent: spec.accent,
    }),
    [spec]
  );

  return (
    <group
      position={[spec.x, 0, spec.z]}
      rotation={[0, spec.rotY, 0]}
      scale={1.68}
      userData={{ adClick: adClickPayload }}
    >
      {/* Concrete highway foundation & snow skirt centered cleanly beneath double-sided cabinet */}
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.92, 0.7, 12]} />
        <meshStandardMaterial color="#9aa3ad" roughness={0.92} fog={false} />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.82, 0.84, 0.12, 12]} />
        <meshStandardMaterial color="#f8fcff" roughness={0.86} fog={false} />
      </mesh>

      {/* Heavy steel monopole tower seated cleanly underneath the double-sided LED cabinet */}
      <mesh position={[0, 2.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.44, 4.4, 14]} />
        <meshStandardMaterial color="#4c5563" roughness={0.55} metalness={0.45} fog={false} />
      </mesh>
      {/* Steel crosshead T-beam right beneath the cabinet (never blocks front or back LED screen!) */}
      <mesh position={[0, 4.32, 0]} castShadow>
        <boxGeometry args={[7.4, 0.38, 0.48]} />
        <meshStandardMaterial color="#3c4452" roughness={0.55} metalness={0.45} fog={false} />
      </mesh>

      {/* Main Giant Double-Sided Billboard Steel Cabinet (8.6m x 4.4m) */}
      <group position={[0, 6.65, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[8.6, 4.4, 0.48]} />
          <meshStandardMaterial color="#2c3340" roughness={0.6} metalness={0.38} fog={false} />
        </mesh>

        {/* Crisp Illuminated FRONT Ad Screen */}
        <mesh position={[0, 0, 0.27]}>
          <planeGeometry args={[8.12, 3.98]} />
          <AdScreenMaterial map={adTexture} glow={screenEmissive} />
        </mesh>

        {/* Crisp Illuminated BACK Ad Screen (full 360° readability front & back!) */}
        <mesh position={[0, 0, -0.27]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[8.12, 3.98]} />
          <AdScreenMaterial map={adTexture} glow={screenEmissive} />
        </mesh>

        {/* Twin Front & Back Maintenance Catwalks + Overhanging Highway Spotlights */}
        {([1, -1] as const).map((side) => (
          <group key={side} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
            <mesh position={[0, -2.32, 0.64]} castShadow>
              <boxGeometry args={[8.4, 0.09, 0.72]} />
              <meshStandardMaterial color="#4c5666" roughness={0.65} metalness={0.4} fog={false} />
            </mesh>
            <mesh position={[0, -1.78, 0.96]}>
              <boxGeometry args={[8.4, 0.07, 0.07]} />
              <meshStandardMaterial color="#677385" roughness={0.55} metalness={0.45} fog={false} />
            </mesh>
            {[-3.9, -1.95, 0, 1.95, 3.9].map((px, idx) => (
              <mesh key={idx} position={[px, -2.04, 0.96]}>
                <boxGeometry args={[0.07, 0.56, 0.07]} />
                <meshStandardMaterial color="#677385" roughness={0.55} metalness={0.45} fog={false} />
              </mesh>
            ))}
            {[-2.7, 0, 2.7].map((lx, idx) => (
              <group key={idx} position={[lx, 2.28, 0.52]}>
                <mesh position={[0, 0.06, 0]} rotation={[0.2, 0, 0]}>
                  <boxGeometry args={[0.1, 0.09, 1.25]} />
                  <meshStandardMaterial color="#37404e" roughness={0.55} metalness={0.5} fog={false} />
                </mesh>
                <mesh position={[0, -0.05, 0.58]} rotation={[0.45, 0, 0]}>
                  <boxGeometry args={[0.56, 0.14, 0.34]} />
                  <meshStandardMaterial
                    color="#fff8e0"
                    emissive="#ffdf94"
                    emissiveIntensity={0.4 + lampGlow * 2.2} fog={false} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* Soft Winter Snow Pillow resting along the top rim of the billboard */}
        <mesh position={[0, 2.27, 0]} scale={[1, 0.45, 1]}>
          <boxGeometry args={[8.5, 0.36, 0.54]} />
          <meshStandardMaterial color="#ffffff" roughness={0.85} fog={false} />
        </mesh>
      </group>
    </group>
  );
};

// Sleek Tall Vertical Double-Sided HD LED Ad Tower (4.8m x 11.4m illuminated totem!)
const VerticalAdTower: React.FC<{ spec: VerticalAdTowerSpec; lampGlow: number }> = ({
  spec,
  lampGlow,
}) => {
  const { gl } = useThree();
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1536;
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }, [gl]);

  useEffect(() => {
    const canvas = tex.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 1024, 1536);
    grad.addColorStop(0, '#102447');
    grad.addColorStop(1, '#264f8a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1536);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 68px "Outfit", "IBM Plex Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.headline, 512, 760);
    tex.needsUpdate = true;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, 1024, 1536);
      tex.needsUpdate = true;
    };
    img.src = spec.imageUrl;
  }, [tex, spec]);

  useEffect(() => () => tex.dispose(), [tex]);

  const adClickPayload = useMemo(
    () => ({
      id: spec.id,
      source: 'billboard' as const,
      kind: 'ad' as const,
      badge: spec.badge,
      headline: spec.headline,
      subline: spec.subline,
      imageUrl: spec.imageUrl,
      accent: spec.accent,
    }),
    [spec]
  );

  const glow = 0.34 + lampGlow * 0.68;

  return (
    <group
      position={[spec.x, 0, spec.z]}
      rotation={[0, spec.rotY, 0]}
      userData={{ adClick: adClickPayload }}
    >
      {/* Concrete & snow architectural base */}
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.6, 1.1, 1.7]} />
        <meshStandardMaterial color="#8d99a8" roughness={0.88} fog={false} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <boxGeometry args={[5.72, 0.14, 1.8]} />
        <meshStandardMaterial color="#f8fcff" roughness={0.84} fog={false} />
      </mesh>
      {/* Sleek Tall Vertical Cabinet (5.2m x 12.2m) */}
      <group position={[0, 7.3, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[5.2, 12.2, 0.72]} />
          <meshStandardMaterial color="#252f40" roughness={0.5} metalness={0.42} fog={false} />
        </mesh>
        {/* Front HD Vertical Screen */}
        <mesh position={[0, 0, 0.39]}>
          <planeGeometry args={[4.76, 11.4]} />
          <AdScreenMaterial map={tex} glow={glow} />
        </mesh>
        {/* Back HD Vertical Screen (360° Double-Sided!) */}
        <mesh position={[0, 0, -0.39]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[4.76, 11.4]} />
          <AdScreenMaterial map={tex} glow={glow} />
        </mesh>
        {/* Top glowing accent crown + snow cap */}
        <mesh position={[0, 6.26, 0]}>
          <boxGeometry args={[5.35, 0.24, 0.82]} />
          <meshStandardMaterial color="#ffffff" roughness={0.84} fog={false} />
        </mesh>
      </group>
    </group>
  );
};

// Free-Floating Giant Sky Festival Air Balloon with HD double-sided illuminated vertical ad banner!
const TetheredSkyAdBalloon: React.FC<{ spec: SkyAdBalloonSpec; lampGlow: number }> = ({
  spec,
  lampGlow,
}) => {
  const { gl } = useThree();
  const floatRef = useRef<THREE.Group>(null);
  const phase = useMemo(() => (spec.x * 0.17 + spec.z * 0.23) % (Math.PI * 2), [spec.x, spec.z]);

  const bannerTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1536;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, [gl]);

  const balloonTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const stripes = 12;
    const sw = 512 / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? spec.mainColor : spec.stripeColor;
      ctx.fillRect(i * sw, 0, sw + 1, 256);
    }
    // Decorative gold equator band
    ctx.fillStyle = spec.accentColor;
    ctx.fillRect(0, 114, 512, 28);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }, [spec.accentColor, spec.mainColor, spec.stripeColor]);

  useEffect(() => {
    const canvas = bannerTex.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    renderBalloonBannerCanvas(ctx, spec);
    ctx.restore();
    bannerTex.needsUpdate = true;

    if (spec.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, 1024, 1536);
        ctx.restore();
        bannerTex.needsUpdate = true;
      };
      img.src = spec.imageUrl;
    }
  }, [bannerTex, spec]);

  useEffect(() => () => {
    bannerTex.dispose();
    balloonTex.dispose();
  }, [balloonTex, bannerTex]);

  useFrame(({ clock }) => {
    if (!floatRef.current) return;
    const t = clock.elapsedTime;
    floatRef.current.position.y = spec.altitude + Math.sin(t * 0.72 + phase) * 0.85;
    floatRef.current.position.x = Math.sin(t * 0.42 + phase) * 0.55;
    floatRef.current.position.z = Math.cos(t * 0.36 + phase) * 0.45;
    floatRef.current.rotation.y = Math.atan2(-spec.x, -spec.z) + Math.sin(t * 0.35 + phase) * 0.22;
    floatRef.current.rotation.z = Math.sin(t * 0.55 + phase) * 0.045;
  });

  const bannerH = 13.6;
  const bannerW = 6.2;
  const emissiveStrength = 0.28 + lampGlow * 0.65;
  const adClickPayload = useMemo(
    () => ({
      id: spec.id,
      source: 'balloon' as const,
      kind: 'ad' as const,
      badge: spec.badge,
      headline: spec.headline,
      subline: spec.subline,
      imageUrl: spec.imageUrl || '/snowtown/og-snowtown.png',
      accent: spec.accentColor,
    }),
    [spec]
  );

  return (
    <group position={[spec.x, 0, spec.z]}>
      {/* Free-Floating Sky Festival Air Balloon + Hanging Vertical Ad Banner (no ground cable!) */}
      <group ref={floatRef} position={[0, spec.altitude, 0]} userData={{ adClick: adClickPayload }}>
        {/* Giant striped hot-air/festival balloon envelope */}
        <mesh scale={[1, 1.12, 1]}>
          <sphereGeometry args={[spec.radius, 22, 16]} />
          <meshStandardMaterial
            map={balloonTex}
            fog={false}
            emissive={spec.mainColor}
            emissiveIntensity={0.12 + lampGlow * 0.35}
            roughness={0.42}
          />
        </mesh>
        {/* Lower tapered collar + glowing burner ring */}
        <mesh position={[0, -spec.radius * 1.08, 0]}>
          <cylinderGeometry args={[spec.radius * 0.38, spec.radius * 0.22, 1.1, 14]} />
          <meshStandardMaterial color="#f2f6fb" roughness={0.65} fog={false} />
        </mesh>
        <mesh position={[0, -spec.radius * 1.28, 0]}>
          <sphereGeometry args={[0.45, 10, 8]} />
          <meshBasicMaterial color="#ffcf6b" fog={false} />
        </mesh>
        {/* Cozy wicker basket */}
        <mesh position={[0, -spec.radius * 1.56, 0]}>
          <boxGeometry args={[1.45, 1.05, 1.45]} />
          <meshStandardMaterial color="#8f603e" roughness={0.9} fog={false} />
        </mesh>

        {/* Double-Sided Hanging Vertical Festival Ad Banner */}
        <group position={[0, -spec.radius * 1.65 - bannerH * 0.56, 0]}>
          {/* Top & bottom aluminum spreader bars */}
          <mesh position={[0, bannerH * 0.5 + 0.1, 0]}>
            <boxGeometry args={[bannerW + 0.35, 0.22, 0.22]} />
            <meshStandardMaterial color="#3c4657" metalness={0.5} roughness={0.5} fog={false} />
          </mesh>
          <mesh position={[0, -bannerH * 0.5 - 0.1, 0]}>
            <boxGeometry args={[bannerW + 0.35, 0.22, 0.22]} />
            <meshStandardMaterial color="#3c4657" metalness={0.5} roughness={0.5} fog={false} />
          </mesh>
          {/* Front banner face */}
          <mesh position={[0, 0, 0.06]}>
            <planeGeometry args={[bannerW, bannerH]} />
            <AdScreenMaterial map={bannerTex} glow={emissiveStrength} />
          </mesh>
          {/* Back banner face (readable from 360° across the park!) */}
          <mesh position={[0, 0, -0.06]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[bannerW, bannerH]} />
            <AdScreenMaterial map={bannerTex} glow={emissiveStrength} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

// Slow-Cruising Giant Festival Sky Blimp with ENLARGED HD twin glowing LED side advertising panels!
const CruisingSkyAdBlimp: React.FC<{ spec: SkyAdBlimpSpec; lampGlow: number }> = ({
  spec,
  lampGlow,
}) => {
  const { gl } = useThree();
  const blimpRef = useRef<THREE.Group>(null);
  const propLRef = useRef<THREE.Mesh>(null);
  const propRRef = useRef<THREE.Mesh>(null);

  const sideTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 512;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, [gl]);

  useEffect(() => {
    const canvas = sideTex.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    renderSkyBlimpBannerCanvas(ctx, spec);
    ctx.restore();
    sideTex.needsUpdate = true;

    if (spec.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, 2048, 512);
        ctx.restore();
        sideTex.needsUpdate = true;
      };
      img.src = spec.imageUrl;
    }
  }, [sideTex, spec]);

  useEffect(() => () => sideTex.dispose(), [sideTex]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (blimpRef.current) {
      const a = t * spec.speed;
      const x = Math.cos(a) * spec.orbitRadius;
      const z = Math.sin(a) * spec.orbitRadius;
      const y = spec.altitude + Math.sin(t * 0.45) * 1.4;
      blimpRef.current.position.set(x, y, z);
      // Point nose smoothly along the circular flight path tangent!
      const dx = -Math.sin(a);
      const dz = Math.cos(a);
      blimpRef.current.rotation.y = Math.atan2(dx, dz);
      blimpRef.current.rotation.z = 0.08 + Math.sin(t * 0.5) * 0.03;
    }
    if (propLRef.current) propLRef.current.rotation.z = t * 18;
    if (propRRef.current) propRRef.current.rotation.z = -t * 18;
  });

  const screenGlow = 0.4 + lampGlow * 0.7;
  const wrapGeoR = useMemo(() => makeBlimpWrapGeometry(1), []);
  const wrapGeoL = useMemo(() => makeBlimpWrapGeometry(-1), []);
  useEffect(
    () => () => {
      wrapGeoR.dispose();
      wrapGeoL.dispose();
    },
    [wrapGeoR, wrapGeoL]
  );
  const adClickPayload = useMemo(
    () => ({
      id: 'sky-blimp',
      source: 'blimp' as const,
      kind: 'ad' as const,
      badge: 'SKY BLIMP',
      headline: spec.headline,
      subline: spec.subline,
      imageUrl: spec.imageUrl || '/snowtown/og-snowtown.png',
      accent: spec.accent,
    }),
    [spec]
  );

  return (
    <group ref={blimpRef} position={[spec.orbitRadius, spec.altitude, 0]} userData={{ adClick: adClickPayload }}>
      {/* Sleek airship hull aligned along +Z */}
      <mesh scale={[1.0, 1.0, 2.35]}>
        <sphereGeometry args={[4.4, 24, 18]} />
        <meshStandardMaterial color="#f2f7fd" roughness={0.35} metalness={0.1} fog={false} />
      </mesh>
      {/* Nose cone accent cap */}
      <mesh position={[0, 0, 9.8]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[1.65, 2.0, 16]} />
        <meshStandardMaterial color="#ff6b6b" roughness={0.4} fog={false} />
      </mesh>
      {/* 4 Rear stabilizer tail fins */}
      <mesh position={[0, 3.6, -7.8]}>
        <boxGeometry args={[0.25, 3.4, 4.2]} />
        <meshStandardMaterial color="#2586c8" roughness={0.5} fog={false} />
      </mesh>
      <mesh position={[0, -3.4, -7.8]}>
        <boxGeometry args={[0.25, 3.0, 4.0]} />
        <meshStandardMaterial color="#2586c8" roughness={0.5} fog={false} />
      </mesh>
      <mesh position={[3.5, 0, -7.8]}>
        <boxGeometry args={[3.4, 0.25, 4.0]} />
        <meshStandardMaterial color="#ff6b6b" roughness={0.5} fog={false} />
      </mesh>
      <mesh position={[-3.5, 0, -7.8]}>
        <boxGeometry args={[3.4, 0.25, 4.0]} />
        <meshStandardMaterial color="#ff6b6b" roughness={0.5} fog={false} />
      </mesh>

      {/* Passenger gondola cabin underneath */}
      <mesh position={[0, -4.7, 0.6]}>
        <boxGeometry args={[2.2, 1.5, 5.2]} />
        <meshStandardMaterial color="#2c3e58" roughness={0.45} metalness={0.3} fog={false} />
      </mesh>
      <mesh position={[0, -4.65, 1.2]}>
        <boxGeometry args={[2.28, 0.65, 3.6]} />
        <meshStandardMaterial
          color="#ffeaa7"
          emissive="#ffca57"
          emissiveIntensity={0.45 + lampGlow * 1.4} fog={false} />
      </mesh>

      {/* Twin spinning propeller blades */}
      <mesh ref={propLRef} position={[-1.9, -4.6, -1.6]}>
        <boxGeometry args={[0.14, 1.8, 0.14]} />
        <meshStandardMaterial color="#ffd866" fog={false} />
      </mesh>
      <mesh ref={propRRef} position={[1.9, -4.6, -1.6]}>
        <boxGeometry args={[0.14, 1.8, 0.14]} />
        <meshStandardMaterial color="#ffd866" fog={false} />
      </mesh>

      {/* Enlarged Twin Giant HD Illuminated Side LED Ad Screens (Left & Right flanks) */}
      <mesh geometry={wrapGeoR}>
        <AdScreenMaterial map={sideTex} glow={screenGlow} doubleSide />
      </mesh>
      <mesh geometry={wrapGeoL}>
        <AdScreenMaterial map={sideTex} glow={screenGlow} doubleSide />
      </mesh>
    </group>
  );
};

// Sparkling Giant Winter Festival Christmas Tree with glowing fairy ornaments & golden star topper!
const GiantFestivalTree: React.FC<{ lampGlow: number }> = ({ lampGlow }) => {
  const starRef = useRef<THREE.Mesh>(null);
  const ornaments = useMemo(() => {
    const colors = ['#ff5e78', '#ffd859', '#5ce1e6', '#ffffff', '#ff9f43'];
    const items: Array<{ x: number; y: number; z: number; color: string }> = [];
    for (let i = 0; i < 28; i++) {
      const t = i / 28;
      const y = 1.9 + t * 6.4;
      const r = (1 - t * 0.82) * 2.55;
      const a = i * 2.25;
      items.push({
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        color: colors[i % colors.length],
      });
    }
    return items;
  }, []);

  useFrame(({ clock }) => {
    if (starRef.current) {
      starRef.current.rotation.y = clock.elapsedTime * 1.1;
    }
  });

  return (
    <group position={[FESTIVAL_TREE_POS.x, 0, FESTIVAL_TREE_POS.z]} scale={1.32}>
      {/* Snow ring & stone planter base */}
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.85, 0.64, 16]} />
        <meshStandardMaterial color="#8f6749" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.45, 0.62, 1.5, 10]} />
        <meshStandardMaterial color="#6e4830" roughness={0.94} />
      </mesh>
      {/* 5 Lush snowy evergreen tiers */}
      {[
        { y: 2.3, r: 2.9, h: 2.4, c: '#23664e' },
        { y: 3.7, r: 2.45, h: 2.2, c: '#2b775b' },
        { y: 5.0, r: 1.95, h: 2.0, c: '#338868' },
        { y: 6.2, r: 1.45, h: 1.8, c: '#3d9976' },
        { y: 7.3, r: 0.95, h: 1.6, c: '#48ab85' },
      ].map((tier, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[0, tier.y, 0]} castShadow receiveShadow>
            <coneGeometry args={[tier.r, tier.h, 12]} />
            <meshStandardMaterial color={tier.c} roughness={0.84} />
          </mesh>
          <mesh position={[0, tier.y + 0.34, 0]}>
            <coneGeometry args={[tier.r * 0.82, tier.h * 0.48, 12]} />
            <meshStandardMaterial color="#f8fcff" roughness={0.8} />
          </mesh>
        </React.Fragment>
      ))}
      {/* Glowing colorful ornaments */}
      {ornaments.map((o, idx) => (
        <mesh key={idx} position={[o.x, o.y, o.z]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial
            color={o.color}
            emissive={o.color}
            emissiveIntensity={0.45 + lampGlow * 1.8}
            roughness={0.25}
          />
        </mesh>
      ))}
      {/* Rotating Golden Star Topper */}
      <mesh ref={starRef} position={[0, 8.65, 0]}>
        <octahedronGeometry args={[0.56, 0]} />
        <meshStandardMaterial
          color="#ffe36e"
          emissive="#ffba33"
          emissiveIntensity={0.8 + lampGlow * 2.2}
          roughness={0.2}
        />
      </mesh>
      <pointLight
        position={[0, 5.2, 0]}
        color="#ffd478"
        intensity={1.2 + lampGlow * 3.2}
        distance={22}
        decay={2}
      />
    </group>
  );
};

// Cozy Warm Festival String Lights connecting the 4 central campfire plaza lamp posts!
const CampfireGarlandLights: React.FC<{ lampGlow: number }> = ({ lampGlow }) => {
  const bulbs = useMemo(() => {
    const corners: Array<[number, number]> = [
      [-7.8, 7.8],
      [7.8, 7.8],
      [7.8, -7.8],
      [-7.8, -7.8],
    ];
    const pts: Array<{ x: number; y: number; z: number; color: string }> = [];
    const palette = ['#ffe28a', '#ff9aa2', '#9be7ff', '#a8f0c6'];
    for (let e = 0; e < 4; e++) {
      const [x1, z1] = corners[e];
      const [x2, z2] = corners[(e + 1) % 4];
      for (let i = 1; i <= 7; i++) {
        const t = i / 8;
        const sag = Math.sin(t * Math.PI) * 0.55;
        pts.push({
          x: x1 + (x2 - x1) * t,
          y: 2.95 - sag,
          z: z1 + (z2 - z1) * t,
          color: palette[(e * 7 + i) % palette.length],
        });
      }
    }
    return pts;
  }, []);

  return (
    <group>
      {bulbs.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]}>
          <sphereGeometry args={[0.1, 7, 7]} />
          <meshStandardMaterial
            color={b.color}
            emissive={b.color}
            emissiveIntensity={0.4 + lampGlow * 2.1}
          />
        </mesh>
      ))}
    </group>
  );
};

// Layered 12-Peak Stylized Alpine Horizon surrounding the colossal 115m 100-player perimeter!
const DistantMountains: React.FC<{ hillColor: string; peakColor: string }> = ({
  hillColor,
  peakColor,
}) => {
  const peaks = useMemo(
    () => [
      { x: -165, z: -130, r: 58, h: 64 },
      { x: -78, z: -186, r: 68, h: 76 },
      { x: 24, z: -195, r: 66, h: 72 },
      { x: 122, z: -154, r: 60, h: 66 },
      { x: 184, z: -60, r: 58, h: 60 },
      { x: 178, z: 56, r: 60, h: 58 },
      { x: 118, z: 154, r: 60, h: 62 },
      { x: 16, z: 192, r: 68, h: 70 },
      { x: -94, z: 174, r: 64, h: 64 },
      { x: -174, z: 94, r: 60, h: 60 },
      { x: -192, z: -14, r: 66, h: 66 },
    ],
    []
  );
  return (
    <group>
      {peaks.map((m, i) => (
        <group key={i} position={[m.x, -3.5, m.z]} rotation={[0, i * 0.7, 0]}>
          <mesh position={[0, m.h * 0.45, 0]}>
            <coneGeometry args={[m.r, m.h, 7]} />
            <meshStandardMaterial color={hillColor} roughness={0.94} flatShading fog={false} />
          </mesh>
          <mesh position={[0, m.h * 0.69, 0]}>
            <coneGeometry args={[m.r * 0.56, m.h * 0.52, 7]} />
            <meshStandardMaterial color={peakColor} roughness={0.86} flatShading fog={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// 광고물은 광장(시작 위치)에서 가까운 것부터 차례로 띄우기
type AdItem = { kind: 'billboard' | 'tower' | 'balloon' | 'blimp'; spec: unknown; d: number };
const adDist = (o: any) => {
  const x = Number(o?.x ?? o?.position?.[0] ?? 0);
  const z = Number(o?.z ?? o?.position?.[2] ?? 0);
  return Math.hypot(x, z);
};
const AD_LOAD_ORDER: AdItem[] = [
  ...HIGHWAY_BILLBOARDS.map((s) => ({ kind: 'billboard' as const, spec: s, d: adDist(s) })),
  ...VERTICAL_AD_TOWERS.map((s) => ({ kind: 'tower' as const, spec: s, d: adDist(s) })),
  ...SKY_AD_BALLOONS.map((s) => ({ kind: 'balloon' as const, spec: s, d: adDist(s) + 20 })),
  { kind: 'blimp' as const, spec: SKY_AD_BLIMP, d: 999 },
].sort((a, b) => a.d - b.d);

export const WinterWorld: React.FC<WinterWorldProps> = () => {
  const { snowmen, globalStats, birthdays, featuredBirthdayId, joined } = useGame();
  const textures = useMemo(() => getProceduralTextures(), []);
  const [solar, setSolar] = useState<SolarKeyframe>(() => evaluateRealWorldSolarState());

  // Continuously follow real-world local time with smooth transitions
  useEffect(() => {
    const refresh = () => setSolar(evaluateRealWorldSolarState());
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Opposite-side rim backlight position for crisp silhouette definition
  const rimPos: [number, number, number] = [
    -solar.sunPos[0] * 0.75,
    Math.max(16, solar.sunPos[1] * 0.6),
    -solar.sunPos[2] * 0.75,
  ];

  return (
    <group>
      <color attach="background" args={[solar.fog]} />
      <fog attach="fog" args={[solar.fog, 50, 140]} />

      {/* 6-Stop Real-Time Gradient Sky Dome + Sun/Moon + Stars + Aurora */}
      <GradientSkyDome
        skyStops={solar.skyStops}
        sunPos={solar.sunPos}
        celestialColor={solar.celestialColor}
      />
      <Later ms={STAGE_SKY}>
        <StarField opacity={solar.starOpacity} />
        <AuroraRibbons opacity={solar.auroraOpacity} />
      </Later>

      {/* 3-Point Outdoor Winter Lighting Rig (Hemisphere + Shadow Key + Rim Backlight) */}
      <hemisphereLight args={[solar.hemiSky, solar.hemiGround, solar.hemiIntensity]} />
      <directionalLight
        position={solar.sunPos}
        intensity={solar.sunIntensity}
        color={solar.sunColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={4}
        shadow-camera-far={220}
        shadow-camera-left={-82}
        shadow-camera-right={82}
        shadow-camera-top={82}
        shadow-camera-bottom={-82}
        shadow-normalBias={0.055}
        shadow-bias={-0.0004}
        shadow-radius={3.0}
      />
      <directionalLight position={rimPos} intensity={solar.rimIntensity} color={solar.rimColor} />

      {/* Main Colossal 100-Player Sparkling Snow Island (radius 115m!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[ISLAND_RADIUS + 10, 96]} />
        <meshStandardMaterial
          map={textures.snowAlbedo}
          bumpMap={textures.snowBump}
          bumpScale={0.045}
          color={solar.groundTint}
          roughness={0.9}
        />
      </mesh>

      {/* Outer winter plain & 360-degree snowy alpine peaks */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]}>
        <ringGeometry args={[ISLAND_RADIUS + 8, 305, 72]} />
        <meshStandardMaterial color={solar.hillColor} roughness={0.98} />
      </mesh>
      <Later ms={STAGE_SKY}>
        <DistantMountains hillColor={solar.hillColor} peakColor={solar.peakColor} />
      </Later>

      {/* Sculpted Soft Snowdrifts around meadow perimeter */}
      {SNOW_DRIFTS.map((d, idx) => (
        <Cull key={idx} x={d.x} z={d.z} dist={CULL_NEAR}>
        <mesh
          position={[d.x, -0.08, d.z]}
          rotation={[0, d.rotY, 0]}
          scale={[d.sx, d.sy, d.sz]}
          receiveShadow
        >
          <sphereGeometry args={[1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#f9fcff" roughness={0.86} />
        </mesh>
        </Cull>
      ))}

      {/* Spacious Cobblestone Central Town Plaza (r = 10.5m — clean, uncluttered gathering plaza!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} receiveShadow>
        <circleGeometry args={[PLAZA_RADIUS, 56]} />
        <meshStandardMaterial map={textures.plazaAlbedo} roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <ringGeometry args={[PLAZA_RADIUS - 0.15, PLAZA_RADIUS + 0.55, 56]} />
        <meshStandardMaterial color="#d8cec0" roughness={0.94} />
      </mesh>

      {/* Stepping Stone Village Paths */}
      {STONE_STONES.map((s, idx) => (
        <Cull key={idx} x={s.x} z={s.z} dist={CULL_NEAR}>
        <mesh position={[s.x, 0.025, s.z]} rotation={[0, idx * 0.7, 0]} receiveShadow>
          <cylinderGeometry args={[s.r, s.r * 1.08, 0.05, 9]} />
          <meshStandardMaterial color="#dfd4c5" roughness={0.9} />
        </mesh>
        </Cull>
      ))}

      {/* Physical Clearcoat Frosted Skating Ponds */}
      {[FROZEN_POND, SMALL_POND].map((pond, idx) => (
        <group key={idx} position={[pond.x, 0, pond.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]} receiveShadow>
            <circleGeometry args={[pond.radius + 0.75, 40]} />
            <meshStandardMaterial color="#e9f6fe" roughness={0.86} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]} receiveShadow>
            <circleGeometry args={[pond.radius, 40]} />
            <meshPhysicalMaterial
              map={textures.iceAlbedo}
              color="#a6ddf9"
              roughness={0.16}
              metalness={0.08}
              clearcoat={0.75}
              clearcoatRoughness={0.14}
            />
          </mesh>
        </group>
      ))}

      {/* Double-Sided Giant HD LED Scoreboards, 6s Birthday Board & Activity Billboards */}
      {AD_LOAD_ORDER.map((item, n) => {
        const ms = STAGE_ADS + n * STAGE_ADS_GAP;
        if (item.kind === 'billboard') {
          const bb = item.spec as (typeof HIGHWAY_BILLBOARDS)[number];
          return (
            <Later key={bb.id} ms={ms}>
              <HighwayBillboard
                spec={bb}
                lampGlow={solar.lampGlow}
                snowmen={snowmen}
                globalStats={globalStats}
                birthdays={birthdays}
                featuredBirthdayId={featuredBirthdayId}
                joined={joined}
              />
            </Later>
          );
        }
        if (item.kind === 'tower') {
          const vt = item.spec as (typeof VERTICAL_AD_TOWERS)[number];
          return (
            <Later key={vt.id} ms={ms}>
              <VerticalAdTower spec={vt} lampGlow={solar.lampGlow} />
            </Later>
          );
        }
        if (item.kind === 'balloon') {
          const balloon = item.spec as (typeof SKY_AD_BALLOONS)[number];
          return (
            <Later key={balloon.id} ms={ms}>
              <TetheredSkyAdBalloon spec={balloon} lampGlow={solar.lampGlow} />
            </Later>
          );
        }
        return (
          <Later key="blimp" ms={ms}>
            <CruisingSkyAdBlimp spec={SKY_AD_BLIMP} lampGlow={solar.lampGlow} />
          </Later>
        );
      })}

      {/* Grand Centerpiece Sparkling Winter Festival Christmas Tree + Plaza Garlands (campfire removed!) */}
      <GiantFestivalTree lampGlow={solar.lampGlow} />
      <CampfireGarlandLights lampGlow={solar.lampGlow} />

      {/* Split-Rail Wooden Fences */}
      {FENCES.map((f, idx) => (
        <Cull key={idx} x={f.x} z={f.z} dist={CULL_NEAR}>
        <group position={[f.x, 0, f.z]} rotation={[0, f.rotY, 0]}>
          {[-0.7, 0.7].map((px, i) => (
            <group key={i} position={[px, 0.42, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.08, 0.09, 0.84, 7]} />
                <meshStandardMaterial color="#966541" roughness={0.92} />
              </mesh>
              <mesh position={[0, 0.44, 0]}>
                <sphereGeometry args={[0.095, 7, 7]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[1.55, 0.1, 0.08]} />
            <meshStandardMaterial color="#aa764f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.28, 0]} castShadow>
            <boxGeometry args={[1.55, 0.1, 0.08]} />
            <meshStandardMaterial color="#aa764f" roughness={0.9} />
          </mesh>
        </group>
        </Cull>
      ))}

      {/* Plush Winter Holly Berry Bushes */}
      {WINTER_BUSHES.map((b, idx) => (
        <Cull key={idx} x={b.x} z={b.z} dist={CULL_NEAR}>
          <SnowyHollyBush x={b.x} z={b.z} scale={b.scale} hasBerries={b.hasBerries} />
        </Cull>
      ))}

      {/* Glowing Kamakura Snow Lanterns along village paths */}
      {SNOW_LANTERNS.map((l, idx) => (
        <Cull key={idx} x={l.x} z={l.z} dist={CULL_NEAR}>
          <GlowingSnowLantern x={l.x} z={l.z} lampGlow={solar.lampGlow} />
        </Cull>
      ))}

      {/* Gently Swaying Snowy Pine & Cedar Groves */}
      {TREES.map((t) => (
        <Cull key={t.id} x={t.x} z={t.z} dist={CULL_FAR}>
          <SnowyTree x={t.x} z={t.z} scale={t.scale} variant={t.variant} />
        </Cull>
      ))}

      {/* Snow-Dusted Round Boulders */}
      {ROCKS.map((r) => (
        <Cull key={r.id} x={r.x} z={r.z} dist={CULL_FAR}>
        <group position={[r.x, 0, r.z]} scale={r.scale}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <circleGeometry args={[0.92, 14]} />
            <meshBasicMaterial color="#aec5db" transparent opacity={0.3} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.4, 0]} scale={[1.05, 0.78, 0.96]} castShadow receiveShadow>
            <icosahedronGeometry args={[0.74, 2]} />
            <meshStandardMaterial color="#8d9bae" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.76, 0]} scale={[0.94, 0.34, 0.88]} castShadow>
            <sphereGeometry args={[0.66, 14, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.84} />
          </mesh>
        </group>
        </Cull>
      ))}

      {/* Cozy Glowing Vintage Lamp Posts */}
      {LAMP_POSTS.map((l) => (
        <Cull key={l.id} x={l.x} z={l.z} dist={CULL_FAR}>
          <CozyLampPost x={l.x} z={l.z} lampGlow={solar.lampGlow} />
        </Cull>
      ))}

      <Later ms={STAGE_SNOW}>
        <FallingSnow />
      </Later>
    </group>
  );
};
