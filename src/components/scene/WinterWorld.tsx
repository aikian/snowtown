import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TimeOfDay, SnowmanState } from '../../types/game';
import { useGame } from '../../store/useGameStore';
import {
  CAMPFIRE_POS,
  FENCES,
  FESTIVAL_TREE_POS,
  FROZEN_POND,
  HIGHWAY_BILLBOARDS,
  HighwayBillboardSpec,
  ISLAND_RADIUS,
  LAMP_POSTS,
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

  // Project celestial sun/moon onto expanded sky dome radius
  const orbPos = useMemo(() => {
    const v = new THREE.Vector3(...sunPos).normalize().multiplyScalar(185);
    return [v.x, Math.max(24, v.y), v.z] as [number, number, number];
  }, [sunPos]);

  return (
    <group>
      <mesh frustumCulled={false}>
        <sphereGeometry args={[218, 32, 24]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      {/* Glowing Sun / Moon orb visible when pitching camera up toward the sky */}
      <group position={orbPos}>
        <mesh>
          <sphereGeometry args={[6.2, 20, 16]} />
          <meshBasicMaterial color={celestialColor} fog={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[11.6, 16, 12]} />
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
        const r = 195;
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
    <group position={[0, 56, -112]} rotation={[0.16, 0.08, 0.04]}>
      <mesh frustumCulled={false}>
        <planeGeometry args={[210, 36, 48, 8]} />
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

const CozyCampfire: React.FC<{ lampGlow: number }> = ({ lampGlow }) => {
  const flame1Ref = useRef<THREE.Mesh>(null);
  const flame2Ref = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (flame1Ref.current) {
      flame1Ref.current.scale.y = 1 + Math.sin(t * 9) * 0.18;
      flame1Ref.current.rotation.y = t * 1.4;
    }
    if (flame2Ref.current) {
      flame2Ref.current.scale.y = 1 + Math.cos(t * 11) * 0.22;
      flame2Ref.current.rotation.y = -t * 1.8;
    }
    if (lightRef.current) {
      lightRef.current.intensity = 2.0 + lampGlow * 3.0 + Math.sin(t * 10) * 0.45;
    }
  });

  const stones = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return { x: Math.cos(a) * 0.94, z: Math.sin(a) * 0.94, s: 0.22 + (i % 3) * 0.04 };
      }),
    []
  );

  return (
    <group position={[CAMPFIRE_POS.x, 0, CAMPFIRE_POS.z]}>
      {stones.map((s, idx) => (
        <mesh key={idx} position={[s.x, s.s * 0.55, s.z]} castShadow receiveShadow>
          <dodecahedronGeometry args={[s.s, 0]} />
          <meshStandardMaterial color="#9aa4b2" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0.16, 0]} rotation={[0.15, 0.4, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.11, 0.13, 1.15, 8]} />
        <meshStandardMaterial color="#7b5239" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.18, 0]} rotation={[-0.15, -0.8, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.11, 0.13, 1.15, 8]} />
        <meshStandardMaterial color="#6b442e" roughness={0.9} />
      </mesh>
      <mesh ref={flame1Ref} position={[0, 0.56, 0]}>
        <coneGeometry args={[0.38, 0.88, 7]} />
        <meshBasicMaterial color="#ff8533" />
      </mesh>
      <mesh ref={flame2Ref} position={[0.04, 0.46, -0.02]}>
        <coneGeometry args={[0.24, 0.6, 6]} />
        <meshBasicMaterial color="#ffe169" />
      </mesh>
      <pointLight
        ref={lightRef}
        position={[0, 1.35, 0]}
        color="#ffaa55"
        intensity={2.2 + lampGlow * 2.8}
        distance={18}
        decay={1.8}
      />

      {/* Four cozy curved log benches around the campfire */}
      {[0, 1, 2, 3].map((idx) => {
        const a = (idx / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh
            key={idx}
            position={[Math.cos(a) * 2.55, 0.24, Math.sin(a) * 2.55]}
            rotation={[0, -a, Math.PI / 2]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.24, 0.25, 1.55, 10]} />
            <meshStandardMaterial color="#8d5e3c" roughness={0.9} />
          </mesh>
        );
      })}
    </group>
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

// Giant Highway-Style LED Billboard (supports both live Snowman TOP 5 Scoreboard & customizable AD banners!)
const HighwayBillboard: React.FC<{
  spec: HighwayBillboardSpec;
  lampGlow: number;
  snowmen: SnowmanState[];
}> = ({ spec, lampGlow, snowmen }) => {
  const adTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);

  useEffect(() => {
    const canvas = adTexture.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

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
      ctx.font = 'bold 24px "Jua", "Noto Sans KR", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('● LIVE', 79, 76);

      // Title
      ctx.fillStyle = '#ffe173';
      ctx.font = 'bold 46px "Jua", "Noto Sans KR", sans-serif';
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
        ctx.font = 'bold 26px "Jua", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(i + 1), 84, y + 29);

        // Name
        ctx.textAlign = 'left';
        ctx.fillStyle = row ? '#ffffff' : 'rgba(255, 255, 255, 0.36)';
        ctx.font = row ? 'bold 34px "Jua", "Noto Sans KR", sans-serif' : '28px "Jua", "Noto Sans KR", sans-serif';
        ctx.fillText(row ? row.name : '눈을 굴려 랭킹에 도전해보세요!', 126, y + 29);

        // Stars + Height (right-aligned)
        ctx.textAlign = 'right';
        if (row) {
          ctx.fillStyle = '#ffe173';
          ctx.font = 'bold 28px "Jua", sans-serif';
          ctx.fillText(row.stars, 780, y + 29);

          ctx.fillStyle = '#6cf0c8';
          ctx.font = 'bold 38px "Jua", monospace';
          ctx.fillText(`${row.heightM.toFixed(2)}m`, 956, y + 29);
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.font = 'bold 30px "Jua", monospace';
          ctx.fillText('—', 956, y + 29);
        }
        ctx.textAlign = 'left';
      }

      adTexture.needsUpdate = true;
      return;
    }

    // DYNAMIC ILLUSTRATED HIGHWAY GAME-ACTIVITY AD BANNER (with actual SnowTown characters & scenes!)
    renderHighwayAdCanvas(ctx, spec);

    adTexture.needsUpdate = true;

    if (spec.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, 0, 0, 1024, 512);
        adTexture.needsUpdate = true;
      };
      img.src = spec.imageUrl;
    }
  }, [adTexture, snowmen, spec]);

  useEffect(() => () => adTexture.dispose(), [adTexture]);

  const screenEmissive = 0.34 + lampGlow * 0.68;

  return (
    <group position={[spec.x, 0, spec.z]} rotation={[0, spec.rotY, 0]} scale={1.52}>
      {/* Concrete highway foundation & snow skirt (aligned under rear monopole) */}
      <mesh position={[0, 0.35, -0.32]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.92, 0.7, 12]} />
        <meshStandardMaterial color="#9aa3ad" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.72, -0.32]}>
        <cylinderGeometry args={[0.82, 0.84, 0.12, 12]} />
        <meshStandardMaterial color="#f8fcff" roughness={0.86} />
      </mesh>

      {/* Heavy steel monopole tower seated cleanly behind the LED cabinet */}
      <mesh position={[0, 2.65, -0.32]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.44, 4.6, 14]} />
        <meshStandardMaterial color="#4c5563" roughness={0.55} metalness={0.45} />
      </mesh>
      {/* Steel crosshead T-beam behind cabinet */}
      <mesh position={[0, 5.1, -0.36]} castShadow>
        <boxGeometry args={[7.4, 0.42, 0.42]} />
        <meshStandardMaterial color="#3c4452" roughness={0.55} metalness={0.45} />
      </mesh>

      {/* Main Giant Billboard Steel Cabinet (8.6m x 4.4m) */}
      <group position={[0, 6.65, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[8.6, 4.4, 0.48]} />
          <meshStandardMaterial color="#2c3340" roughness={0.6} metalness={0.38} />
        </mesh>

        {/* Crisp Illuminated Front Ad Screen (cleanly proud of cabinet — zero z-fighting!) */}
        <mesh position={[0, 0, 0.27]}>
          <planeGeometry args={[8.12, 3.98]} />
          <meshStandardMaterial
            map={adTexture}
            emissiveMap={adTexture}
            emissive="#ffffff"
            emissiveIntensity={screenEmissive}
            roughness={0.32}
            metalness={0.05}
          />
        </mesh>

        {/* Rear structural steel ribs */}
        {[-2.8, 0, 2.8].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0, -0.3]} castShadow>
            <boxGeometry args={[0.22, 4.1, 0.2]} />
            <meshStandardMaterial color="#3b4352" roughness={0.6} metalness={0.45} />
          </mesh>
        ))}

        {/* Front steel maintenance catwalk deck + handrail */}
        <mesh position={[0, -2.32, 0.64]} castShadow>
          <boxGeometry args={[8.4, 0.09, 0.72]} />
          <meshStandardMaterial color="#4c5666" roughness={0.65} metalness={0.4} />
        </mesh>
        <mesh position={[0, -1.78, 0.96]}>
          <boxGeometry args={[8.4, 0.07, 0.07]} />
          <meshStandardMaterial color="#677385" roughness={0.55} metalness={0.45} />
        </mesh>
        {[-3.9, -1.95, 0, 1.95, 3.9].map((px, idx) => (
          <mesh key={idx} position={[px, -2.04, 0.96]}>
            <boxGeometry args={[0.07, 0.56, 0.07]} />
            <meshStandardMaterial color="#677385" roughness={0.55} metalness={0.45} />
          </mesh>
        ))}

        {/* 3 Overhanging Highway Spotlight Arms + Glowing Floodlight Heads */}
        {[-2.7, 0, 2.7].map((lx, idx) => (
          <group key={idx} position={[lx, 2.28, 0.52]}>
            <mesh position={[0, 0.06, 0]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[0.1, 0.09, 1.25]} />
              <meshStandardMaterial color="#37404e" roughness={0.55} metalness={0.5} />
            </mesh>
            <mesh position={[0, -0.05, 0.58]} rotation={[0.45, 0, 0]}>
              <boxGeometry args={[0.56, 0.14, 0.34]} />
              <meshStandardMaterial
                color="#fff8e0"
                emissive="#ffdf94"
                emissiveIntensity={0.4 + lampGlow * 2.2}
              />
            </mesh>
          </group>
        ))}

        {/* Soft Winter Snow Pillow resting along the top rim of the billboard */}
        <mesh position={[0, 2.27, 0]} scale={[1, 0.45, 1]}>
          <boxGeometry args={[8.5, 0.36, 0.54]} />
          <meshStandardMaterial color="#ffffff" roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
};

// Tethered Giant Sky Festival Air Balloon with double-sided illuminated vertical ad banner!
const TetheredSkyAdBalloon: React.FC<{ spec: SkyAdBalloonSpec; lampGlow: number }> = ({
  spec,
  lampGlow,
}) => {
  const floatRef = useRef<THREE.Group>(null);
  const phase = useMemo(() => (spec.x * 0.17 + spec.z * 0.23) % (Math.PI * 2), [spec.x, spec.z]);

  const bannerTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 768;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);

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
    renderBalloonBannerCanvas(ctx, spec);
    bannerTex.needsUpdate = true;

    if (spec.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, 0, 0, 512, 768);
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

  const bannerH = 7.4;
  const bannerW = 4.9;
  const emissiveStrength = 0.26 + lampGlow * 0.65;

  return (
    <group position={[spec.x, 0, spec.z]}>
      {/* Snow-dusted ground mooring anchor pedestal */}
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.62, 0.85, 0.7, 12]} />
        <meshStandardMaterial color="#6e7c91" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.74, 0]}>
        <cylinderGeometry args={[0.68, 0.7, 0.14, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.86} />
      </mesh>
      {/* Taut vertical mooring tether cable up to the balloon */}
      <mesh position={[0, spec.altitude * 0.5, 0]}>
        <cylinderGeometry args={[0.045, 0.045, spec.altitude, 6]} />
        <meshBasicMaterial color="#d8e6f5" transparent opacity={0.72} />
      </mesh>

      {/* Swaying Floating Air Balloon + Hanging Vertical Ad Banner */}
      <group ref={floatRef} position={[0, spec.altitude, 0]}>
        {/* Giant striped hot-air/festival balloon envelope */}
        <mesh scale={[1, 1.12, 1]}>
          <sphereGeometry args={[spec.radius, 22, 16]} />
          <meshStandardMaterial
            map={balloonTex}
            emissive={spec.mainColor}
            emissiveIntensity={0.12 + lampGlow * 0.35}
            roughness={0.42}
          />
        </mesh>
        {/* Lower tapered collar + glowing burner ring */}
        <mesh position={[0, -spec.radius * 1.08, 0]}>
          <cylinderGeometry args={[spec.radius * 0.38, spec.radius * 0.22, 1.1, 14]} />
          <meshStandardMaterial color="#f2f6fb" roughness={0.65} />
        </mesh>
        <mesh position={[0, -spec.radius * 1.28, 0]}>
          <sphereGeometry args={[0.45, 10, 8]} />
          <meshBasicMaterial color="#ffcf6b" />
        </mesh>
        {/* Cozy wicker basket */}
        <mesh position={[0, -spec.radius * 1.56, 0]}>
          <boxGeometry args={[1.45, 1.05, 1.45]} />
          <meshStandardMaterial color="#8f603e" roughness={0.9} />
        </mesh>

        {/* Double-Sided Hanging Vertical Festival Ad Banner */}
        <group position={[0, -spec.radius * 1.65 - bannerH * 0.56, 0]}>
          {/* Top & bottom aluminum spreader bars */}
          <mesh position={[0, bannerH * 0.5 + 0.1, 0]}>
            <boxGeometry args={[bannerW + 0.35, 0.22, 0.22]} />
            <meshStandardMaterial color="#3c4657" metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[0, -bannerH * 0.5 - 0.1, 0]}>
            <boxGeometry args={[bannerW + 0.35, 0.22, 0.22]} />
            <meshStandardMaterial color="#3c4657" metalness={0.5} roughness={0.5} />
          </mesh>
          {/* Front banner face */}
          <mesh position={[0, 0, 0.06]}>
            <planeGeometry args={[bannerW, bannerH]} />
            <meshStandardMaterial
              map={bannerTex}
              emissiveMap={bannerTex}
              emissive="#ffffff"
              emissiveIntensity={emissiveStrength}
              roughness={0.35}
            />
          </mesh>
          {/* Back banner face (readable from 360° across the park!) */}
          <mesh position={[0, 0, -0.06]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[bannerW, bannerH]} />
            <meshStandardMaterial
              map={bannerTex}
              emissiveMap={bannerTex}
              emissive="#ffffff"
              emissiveIntensity={emissiveStrength}
              roughness={0.35}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
};

// Slow-Cruising Giant Festival Sky Blimp with twin glowing LED side advertising panels!
const CruisingSkyAdBlimp: React.FC<{ spec: SkyAdBlimpSpec; lampGlow: number }> = ({
  spec,
  lampGlow,
}) => {
  const blimpRef = useRef<THREE.Group>(null);
  const propLRef = useRef<THREE.Mesh>(null);
  const propRRef = useRef<THREE.Mesh>(null);

  const sideTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);

  useEffect(() => {
    const canvas = sideTex.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderSkyBlimpBannerCanvas(ctx, spec);
    sideTex.needsUpdate = true;

    if (spec.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, 0, 0, 1024, 256);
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

  return (
    <group ref={blimpRef} position={[spec.orbitRadius, spec.altitude, 0]}>
      {/* Sleek airship hull aligned along +Z */}
      <mesh scale={[1.0, 1.0, 2.35]}>
        <sphereGeometry args={[4.4, 24, 18]} />
        <meshStandardMaterial color="#f2f7fd" roughness={0.35} metalness={0.1} />
      </mesh>
      {/* Nose cone accent cap */}
      <mesh position={[0, 0, 9.8]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[1.65, 2.0, 16]} />
        <meshStandardMaterial color="#ff6b6b" roughness={0.4} />
      </mesh>
      {/* 4 Rear stabilizer tail fins */}
      <mesh position={[0, 3.6, -7.8]}>
        <boxGeometry args={[0.25, 3.4, 4.2]} />
        <meshStandardMaterial color="#2586c8" roughness={0.5} />
      </mesh>
      <mesh position={[0, -3.4, -7.8]}>
        <boxGeometry args={[0.25, 3.0, 4.0]} />
        <meshStandardMaterial color="#2586c8" roughness={0.5} />
      </mesh>
      <mesh position={[3.5, 0, -7.8]}>
        <boxGeometry args={[3.4, 0.25, 4.0]} />
        <meshStandardMaterial color="#ff6b6b" roughness={0.5} />
      </mesh>
      <mesh position={[-3.5, 0, -7.8]}>
        <boxGeometry args={[3.4, 0.25, 4.0]} />
        <meshStandardMaterial color="#ff6b6b" roughness={0.5} />
      </mesh>

      {/* Passenger gondola cabin underneath */}
      <mesh position={[0, -4.7, 0.6]}>
        <boxGeometry args={[2.2, 1.5, 5.2]} />
        <meshStandardMaterial color="#2c3e58" roughness={0.45} metalness={0.3} />
      </mesh>
      <mesh position={[0, -4.65, 1.2]}>
        <boxGeometry args={[2.28, 0.65, 3.6]} />
        <meshStandardMaterial
          color="#ffeaa7"
          emissive="#ffca57"
          emissiveIntensity={0.45 + lampGlow * 1.4}
        />
      </mesh>

      {/* Twin spinning propeller blades */}
      <mesh ref={propLRef} position={[-1.9, -4.6, -1.6]}>
        <boxGeometry args={[0.14, 1.8, 0.14]} />
        <meshStandardMaterial color="#ffd866" />
      </mesh>
      <mesh ref={propRRef} position={[1.9, -4.6, -1.6]}>
        <boxGeometry args={[0.14, 1.8, 0.14]} />
        <meshStandardMaterial color="#ffd866" />
      </mesh>

      {/* Twin Giant Illuminated Side LED Ad Screens (Left & Right flanks) */}
      <mesh position={[4.55, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[12.8, 3.2]} />
        <meshStandardMaterial
          map={sideTex}
          emissiveMap={sideTex}
          emissive="#ffffff"
          emissiveIntensity={screenGlow}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[-4.55, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[12.8, 3.2]} />
        <meshStandardMaterial
          map={sideTex}
          emissiveMap={sideTex}
          emissive="#ffffff"
          emissiveIntensity={screenGlow}
          roughness={0.28}
        />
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
    <group position={[FESTIVAL_TREE_POS.x, 0, FESTIVAL_TREE_POS.z]}>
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
      [-4.8, 4.8],
      [4.8, 4.8],
      [4.8, -4.8],
      [-4.8, -4.8],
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

// Layered 12-Peak Stylized Alpine Horizon surrounding the expanded 78m perimeter!
const DistantMountains: React.FC<{ hillColor: string; peakColor: string }> = ({
  hillColor,
  peakColor,
}) => {
  const peaks = useMemo(
    () => [
      { x: -112, z: -88, r: 42, h: 46 },
      { x: -52, z: -126, r: 50, h: 56 },
      { x: 16, z: -132, r: 48, h: 52 },
      { x: 82, z: -104, r: 44, h: 48 },
      { x: 124, z: -40, r: 42, h: 44 },
      { x: 120, z: 38, r: 44, h: 42 },
      { x: 80, z: 104, r: 44, h: 44 },
      { x: 10, z: 130, r: 50, h: 50 },
      { x: -64, z: 118, r: 46, h: 46 },
      { x: -118, z: 64, r: 44, h: 44 },
      { x: -130, z: -10, r: 48, h: 48 },
    ],
    []
  );
  return (
    <group>
      {peaks.map((m, i) => (
        <group key={i} position={[m.x, -3.5, m.z]} rotation={[0, i * 0.7, 0]}>
          <mesh position={[0, m.h * 0.45, 0]}>
            <coneGeometry args={[m.r, m.h, 7]} />
            <meshStandardMaterial color={hillColor} roughness={0.94} flatShading />
          </mesh>
          <mesh position={[0, m.h * 0.69, 0]}>
            <coneGeometry args={[m.r * 0.56, m.h * 0.52, 7]} />
            <meshStandardMaterial color={peakColor} roughness={0.86} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const WinterWorld: React.FC<WinterWorldProps> = () => {
  const { snowmen } = useGame();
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
      <fog attach="fog" args={[solar.fog, 84, 235]} />

      {/* 6-Stop Real-Time Gradient Sky Dome + Sun/Moon + Stars + Aurora */}
      <GradientSkyDome
        skyStops={solar.skyStops}
        sunPos={solar.sunPos}
        celestialColor={solar.celestialColor}
      />
      <StarField opacity={solar.starOpacity} />
      <AuroraRibbons opacity={solar.auroraOpacity} />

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
        shadow-camera-far={180}
        shadow-camera-left={-64}
        shadow-camera-right={64}
        shadow-camera-top={64}
        shadow-camera-bottom={-64}
        shadow-normalBias={0.055}
        shadow-bias={-0.0004}
        shadow-radius={3.0}
      />
      <directionalLight position={rimPos} intensity={solar.rimIntensity} color={solar.rimColor} />

      {/* Main Huge Sparkling Snow Island (radius 78m — 2.4x playable area!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[ISLAND_RADIUS + 8, 84]} />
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
        <ringGeometry args={[ISLAND_RADIUS + 6, 210, 64]} />
        <meshStandardMaterial color={solar.hillColor} roughness={0.98} />
      </mesh>
      <DistantMountains hillColor={solar.hillColor} peakColor={solar.peakColor} />

      {/* Sculpted Soft Snowdrifts around meadow perimeter */}
      {SNOW_DRIFTS.map((d, idx) => (
        <mesh
          key={idx}
          position={[d.x, -0.08, d.z]}
          rotation={[0, d.rotY, 0]}
          scale={[d.sx, d.sy, d.sz]}
          receiveShadow
        >
          <sphereGeometry args={[1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#f9fcff" roughness={0.86} />
        </mesh>
      ))}

      {/* Animal Crossing Cobblestone Central Town Plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} receiveShadow>
        <circleGeometry args={[5.2, 40]} />
        <meshStandardMaterial map={textures.plazaAlbedo} roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <ringGeometry args={[5.1, 5.65, 40]} />
        <meshStandardMaterial color="#d8cec0" roughness={0.94} />
      </mesh>

      {/* Stepping Stone Village Paths */}
      {STONE_STONES.map((s, idx) => (
        <mesh key={idx} position={[s.x, 0.025, s.z]} rotation={[0, idx * 0.7, 0]} receiveShadow>
          <cylinderGeometry args={[s.r, s.r * 1.08, 0.05, 9]} />
          <meshStandardMaterial color="#dfd4c5" roughness={0.9} />
        </mesh>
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

      {/* 1 Live Snowman TOP 5 LED Scoreboard + 3 Giant Dynamic Activity Billboards */}
      {HIGHWAY_BILLBOARDS.map((bb) => (
        <HighwayBillboard key={bb.id} spec={bb} lampGlow={solar.lampGlow} snowmen={snowmen} />
      ))}

      {/* 4 Giant Tethered Sky Festival Air Balloons + 1 Cruising Sky Ad Blimp! */}
      {SKY_AD_BALLOONS.map((balloon) => (
        <TetheredSkyAdBalloon key={balloon.id} spec={balloon} lampGlow={solar.lampGlow} />
      ))}
      <CruisingSkyAdBlimp spec={SKY_AD_BLIMP} lampGlow={solar.lampGlow} />

      {/* Giant Sparkling Winter Festival Christmas Tree + Campfire Plaza Garlands */}
      <GiantFestivalTree lampGlow={solar.lampGlow} />
      <CampfireGarlandLights lampGlow={solar.lampGlow} />

      {/* Central Campfire Plaza */}
      <CozyCampfire lampGlow={solar.lampGlow} />

      {/* Split-Rail Wooden Fences */}
      {FENCES.map((f, idx) => (
        <group key={idx} position={[f.x, 0, f.z]} rotation={[0, f.rotY, 0]}>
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
      ))}

      {/* Plush Winter Holly Berry Bushes */}
      {WINTER_BUSHES.map((b, idx) => (
        <SnowyHollyBush key={idx} x={b.x} z={b.z} scale={b.scale} hasBerries={b.hasBerries} />
      ))}

      {/* Glowing Kamakura Snow Lanterns along village paths */}
      {SNOW_LANTERNS.map((l, idx) => (
        <GlowingSnowLantern key={idx} x={l.x} z={l.z} lampGlow={solar.lampGlow} />
      ))}

      {/* Gently Swaying Snowy Pine & Cedar Groves */}
      {TREES.map((t) => (
        <SnowyTree key={t.id} x={t.x} z={t.z} scale={t.scale} variant={t.variant} />
      ))}

      {/* Snow-Dusted Round Boulders */}
      {ROCKS.map((r) => (
        <group key={r.id} position={[r.x, 0, r.z]} scale={r.scale}>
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
      ))}

      {/* Cozy Glowing Vintage Lamp Posts */}
      {LAMP_POSTS.map((l) => (
        <CozyLampPost key={l.id} x={l.x} z={l.z} lampGlow={solar.lampGlow} />
      ))}

      <FallingSnow />
    </group>
  );
};
