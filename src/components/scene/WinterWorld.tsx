import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TimeOfDay } from '../../types/game';
import {
  CAMPFIRE_POS,
  COTTAGES,
  CottageLandmark,
  FENCES,
  FROZEN_POND,
  HIGHWAY_BILLBOARDS,
  HighwayBillboardSpec,
  ISLAND_RADIUS,
  LAMP_POSTS,
  ROCKS,
  SMALL_POND,
  SNOW_DRIFTS,
  SNOW_LANTERNS,
  STONE_STONES,
  TREES,
  WINTER_BUSHES,
  WOOD_BRIDGE,
} from '../../utils/worldData';
import { getProceduralTextures } from '../../utils/proceduralTextures';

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

  // Project celestial sun/moon onto sky dome radius
  const orbPos = useMemo(() => {
    const v = new THREE.Vector3(...sunPos).normalize().multiplyScalar(118);
    return [v.x, Math.max(18, v.y), v.z] as [number, number, number];
  }, [sunPos]);

  return (
    <group>
      <mesh frustumCulled={false}>
        <sphereGeometry args={[142, 32, 24]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      {/* Glowing Sun / Moon orb visible when pitching camera up toward the sky */}
      <group position={orbPos}>
        <mesh>
          <sphereGeometry args={[4.4, 20, 16]} />
          <meshBasicMaterial color={celestialColor} fog={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[8.2, 16, 12]} />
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
        const r = 128;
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
    <group position={[0, 38, -68]} rotation={[0.16, 0.08, 0.04]}>
      <mesh frustumCulled={false}>
        <planeGeometry args={[140, 26, 48, 8]} />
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

// Upgraded Cozy Animal Crossing Storybook Cottage — crisp zero-z-fighting glass, striped awning, brass lantern & rising smoke!
const StorybookCottage: React.FC<{ cottage: CottageLandmark; lampGlow: number }> = ({
  cottage,
  lampGlow,
}) => {
  const textures = useMemo(() => getProceduralTextures(), []);
  const smoke1 = useRef<THREE.Mesh>(null);
  const smoke2 = useRef<THREE.Mesh>(null);
  const smoke3 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + cottage.x;
    [smoke1, smoke2, smoke3].forEach((ref, idx) => {
      if (!ref.current) return;
      const cycle = (t * 0.38 + idx * 0.33) % 1;
      ref.current.position.set(
        1.15 + Math.sin(t + idx) * 0.2 * cycle,
        4.55 + cycle * 2.3,
        -0.55 + Math.cos(t * 0.8 + idx) * 0.14 * cycle
      );
      const sc = 0.24 + cycle * 0.48;
      ref.current.scale.setScalar(sc);
      (ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.42;
    });
  });

  const isGlowing = lampGlow > 0.25;
  const windowColor = isGlowing ? '#ffe6a3' : '#9ed4f7';
  const windowEmissive = isGlowing ? '#ffa940' : '#4fa3dc';

  return (
    <group position={[cottage.x, 0, cottage.z]} rotation={[0, cottage.rotY, 0]}>
      {/* Cozy foundation stone step */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.45, 0.4, 3.85]} />
        <meshStandardMaterial color="#b7afa4" roughness={0.92} />
      </mesh>
      {/* Warm cream cottage walls */}
      <mesh position={[0, 1.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.05, 2.25, 3.45]} />
        <meshStandardMaterial color={cottage.wallColor} roughness={0.84} />
      </mesh>
      {/* Timber corner posts */}
      {[
        [-2.02, -1.72],
        [2.02, -1.72],
        [-2.02, 1.72],
        [2.02, 1.72],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 1.48, cz]} castShadow>
          <boxGeometry args={[0.19, 2.26, 0.19]} />
          <meshStandardMaterial map={textures.woodAlbedo} color="#8f5f3c" roughness={0.9} />
        </mesh>
      ))}
      {/* Pitched storybook roof */}
      <mesh position={[0, 3.3, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <coneGeometry args={[3.48, 2.1, 4]} />
        <meshStandardMaterial color={cottage.roofColor} roughness={0.76} />
      </mesh>
      {/* Thick rounded white snow cap blanket on roof */}
      <mesh position={[0, 3.52, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[3.18, 1.74, 4]} />
        <meshStandardMaterial color="#fafdff" roughness={0.82} />
      </mesh>
      {/* Brick Chimney with snow cap */}
      <mesh position={[1.15, 3.9, -0.55]} castShadow>
        <boxGeometry args={[0.58, 1.2, 0.58]} />
        <meshStandardMaterial color="#bf6c5a" roughness={0.88} />
      </mesh>
      <mesh position={[1.15, 4.52, -0.55]}>
        <boxGeometry args={[0.7, 0.15, 0.7]} />
        <meshStandardMaterial color="#ffffff" roughness={0.84} />
      </mesh>
      {/* Rising cozy chimney smoke puffs */}
      <mesh ref={smoke1}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
      </mesh>
      <mesh ref={smoke2}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
      </mesh>
      <mesh ref={smoke3}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
      </mesh>

      {/* Cute arched front door with brass handle & holiday wreath */}
      <mesh position={[0, 1.12, 1.76]} castShadow>
        <boxGeometry args={[0.94, 1.5, 0.12]} />
        <meshStandardMaterial color={cottage.doorColor} roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.87, 1.76]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.47, 0.47, 0.12, 14]} />
        <meshStandardMaterial color={cottage.doorColor} roughness={0.78} />
      </mesh>
      {/* Brass doorknob */}
      <mesh position={[0.31, 1.06, 1.85]}>
        <sphereGeometry args={[0.048, 8, 8]} />
        <meshStandardMaterial color="#f5ca4c" roughness={0.32} metalness={0.55} />
      </mesh>
      {/* Evergreen holiday wreath on door */}
      <mesh position={[0, 1.52, 1.86]}>
        <torusGeometry args={[0.21, 0.062, 8, 16]} />
        <meshStandardMaterial color="#348455" roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.31, 1.89]}>
        <sphereGeometry args={[0.065, 8, 8]} />
        <meshStandardMaterial color="#e64e4e" roughness={0.5} />
      </mesh>

      {/* Cute striped doorway awning + snow puff */}
      <mesh position={[0, 2.28, 2.02]} rotation={[0.38, 0, 0]} castShadow>
        <boxGeometry args={[1.38, 0.1, 0.65]} />
        <meshStandardMaterial color={cottage.roofColor} roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.34, 2.0]} rotation={[0.38, 0, 0]}>
        <boxGeometry args={[1.32, 0.07, 0.56]} />
        <meshStandardMaterial color="#ffffff" roughness={0.84} />
      </mesh>

      {/* Warm hanging brass porch lantern */}
      <group position={[0.62, 1.92, 1.94]}>
        <mesh>
          <cylinderGeometry args={[0.09, 0.075, 0.2, 6]} />
          <meshStandardMaterial
            color={isGlowing ? '#fff3be' : '#f0f5fa'}
            emissive="#ffae42"
            emissiveIntensity={lampGlow * 2.2}
          />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <coneGeometry args={[0.13, 0.1, 6]} />
          <meshStandardMaterial color="#49423d" roughness={0.65} />
        </mesh>
      </group>

      {/* Front wooden porch step */}
      <mesh position={[0, 0.16, 2.2]} receiveShadow>
        <boxGeometry args={[1.5, 0.25, 0.74]} />
        <meshStandardMaterial map={textures.woodAlbedo} color="#b78355" roughness={0.88} />
      </mesh>

      {/* Crisp Zero-Z-Fighting Mullioned Cottage Windows (glass & mullions clearly proud!) */}
      {[-1.24, 1.24].map((wx, i) => (
        <group key={i} position={[wx, 1.5, 1.76]}>
          {/* Outer wooden window casing */}
          <mesh>
            <boxGeometry args={[0.88, 0.88, 0.08]} />
            <meshStandardMaterial color="#875838" roughness={0.85} />
          </mesh>
          {/* Bright sky-blue / warm amber glass block cleanly proud of casing */}
          <mesh position={[0, 0, 0.045]}>
            <boxGeometry args={[0.7, 0.7, 0.04]} />
            <meshStandardMaterial
              color={windowColor}
              emissive={windowEmissive}
              emissiveIntensity={isGlowing ? lampGlow * 1.7 : 0.28}
              roughness={0.18}
              metalness={0.08}
            />
          </mesh>
          {/* Crisp white window crossbars sitting cleanly in front of glass */}
          <mesh position={[0, 0, 0.078]}>
            <boxGeometry args={[0.72, 0.065, 0.028]} />
            <meshStandardMaterial color="#fffef8" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0, 0.078]}>
            <boxGeometry args={[0.065, 0.72, 0.028]} />
            <meshStandardMaterial color="#fffef8" roughness={0.75} />
          </mesh>
          {/* Wooden flowerbox sill topped with snow */}
          <mesh position={[0, -0.46, 0.09]} castShadow>
            <boxGeometry args={[0.92, 0.12, 0.18]} />
            <meshStandardMaterial color="#8f5f3c" roughness={0.88} />
          </mesh>
          <mesh position={[0, -0.39, 0.1]}>
            <boxGeometry args={[0.88, 0.07, 0.16]} />
            <meshStandardMaterial color="#ffffff" roughness={0.85} />
          </mesh>
        </group>
      ))}
      {lampGlow > 0.2 && (
        <pointLight
          position={[0, 1.85, 3.0]}
          color="#ffbe6b"
          intensity={lampGlow * 2.6}
          distance={11}
          decay={2}
        />
      )}
    </group>
  );
};

// Charming Wooden Arch Bridge over an organic rounded frozen brook
const CozyWoodenBridge: React.FC = () => {
  const textures = useMemo(() => getProceduralTextures(), []);
  const planks = useMemo(() => Array.from({ length: 9 }, (_, i) => (i - 4) * 0.56), []);
  const brookGeo = useMemo(() => {
    const s = new THREE.Shape();
    const w = 1.45;
    const h = 4.6;
    s.absarc(0, h, w, 0, Math.PI, false);
    s.absarc(0, -h, w, Math.PI, Math.PI * 2, false);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 20);
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }, []);
  const brookRimGeo = useMemo(() => {
    const s = new THREE.Shape();
    const w = 1.88;
    const h = 4.88;
    s.absarc(0, h, w, 0, Math.PI, false);
    s.absarc(0, -h, w, Math.PI, Math.PI * 2, false);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 20);
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }, []);

  return (
    <group position={[WOOD_BRIDGE.x, 0, WOOD_BRIDGE.z]} rotation={[0, WOOD_BRIDGE.rotY, 0]}>
      <mesh geometry={brookRimGeo} position={[0, 0.014, 0]} receiveShadow>
        <meshStandardMaterial color="#e8f5fd" roughness={0.88} />
      </mesh>
      <mesh geometry={brookGeo} position={[0, 0.028, 0]} receiveShadow>
        <meshPhysicalMaterial
          color="#9fdbfa"
          roughness={0.18}
          metalness={0.04}
          clearcoat={0.7}
          clearcoatRoughness={0.14}
        />
      </mesh>
      {planks.map((px, idx) => {
        const arch = Math.cos((px / 2.6) * (Math.PI / 2)) * 0.38;
        return (
          <mesh key={idx} position={[px, 0.1 + arch, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.14, WOOD_BRIDGE.width]} />
            <meshStandardMaterial map={textures.woodAlbedo} color="#c58f5f" roughness={0.88} />
          </mesh>
        );
      })}
      {[-2.1, -0.7, 0.7, 2.1].map((px, i) => {
        const arch = Math.cos((px / 2.6) * (Math.PI / 2)) * 0.38;
        return (
          <React.Fragment key={i}>
            {[-1.32, 1.32].map((pz, j) => (
              <group key={j} position={[px, 0.52 + arch, pz]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.09, 0.1, 0.85, 8]} />
                  <meshStandardMaterial color="#8c5b37" roughness={0.9} />
                </mesh>
                <mesh position={[0, 0.45, 0]}>
                  <sphereGeometry args={[0.115, 8, 8]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.85} />
                </mesh>
              </group>
            ))}
          </React.Fragment>
        );
      })}
      {[-1.32, 1.32].map((pz, i) => (
        <mesh key={i} position={[0, 1.02, pz]} castShadow>
          <boxGeometry args={[4.5, 0.1, 0.1]} />
          <meshStandardMaterial color="#9c6943" roughness={0.88} />
        </mesh>
      ))}
    </group>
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

// Giant Highway-Style LED Billboard (monopole tower, catwalk, overhanging floodlights & high-res ad banner)
const HighwayBillboard: React.FC<{ spec: HighwayBillboardSpec; lampGlow: number }> = ({
  spec,
  lampGlow,
}) => {
  const adTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Rich diagonal gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, spec.bgFrom);
    grad.addColorStop(1, spec.bgTo);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Decorative glowing bokeh circles & modern graphic stripes
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(880, 110, 185, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(130, 440, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.08;
    ctx.beginPath();
    ctx.moveTo(640, 0);
    ctx.lineTo(820, 0);
    ctx.lineTo(590, 512);
    ctx.lineTo(410, 512);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Crisp inner border frame
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, 984, 472);

    // Top-left accent badge pill
    ctx.font = 'bold 28px "Jua", "Noto Sans KR", sans-serif';
    const badgeW = Math.max(220, ctx.measureText(spec.badge).width + 54);
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.roundRect(56, 52, badgeW, 54, 27);
    ctx.fill();
    ctx.fillStyle = '#142033';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.badge, 83, 80);

    // Big bold Korean highway headline
    ctx.fillStyle = spec.textColor;
    ctx.font = 'bold 84px "Jua", "Noto Sans KR", sans-serif';
    ctx.fillText(spec.headline, 56, 204);

    // Clear subline copy
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '600 36px "Jua", "Noto Sans KR", sans-serif';
    ctx.fillText(spec.subline, 56, 294);

    // Bottom highlighted CTA bar
    ctx.font = 'bold 34px "Jua", "Noto Sans KR", sans-serif';
    const ctaW = Math.max(300, ctx.measureText(spec.cta).width + 64);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(56, 368, ctaW, 74, 20);
    ctx.fill();
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = spec.accent;
    ctx.fillText(spec.cta, 88, 406);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    // Optional drop-in custom image banner support
    if (spec.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, 0, 0, 1024, 512);
        tex.needsUpdate = true;
      };
      img.src = spec.imageUrl;
    }

    return tex;
  }, [spec]);

  useEffect(() => () => adTexture.dispose(), [adTexture]);

  const screenEmissive = 0.28 + lampGlow * 0.72;

  return (
    <group position={[spec.x, 0, spec.z]} rotation={[0, spec.rotY, 0]}>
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

// Layered 12-Peak Stylized Alpine Horizon surrounding the 360° perimeter for scenic low-pitch views!
const DistantMountains: React.FC<{ hillColor: string; peakColor: string }> = ({
  hillColor,
  peakColor,
}) => {
  const peaks = useMemo(
    () => [
      { x: -72, z: -56, r: 28, h: 30 },
      { x: -34, z: -82, r: 34, h: 38 },
      { x: 10, z: -86, r: 32, h: 34 },
      { x: 52, z: -68, r: 30, h: 32 },
      { x: 80, z: -26, r: 28, h: 28 },
      { x: 78, z: 24, r: 30, h: 27 },
      { x: 52, z: 68, r: 29, h: 29 },
      { x: 6, z: 84, r: 34, h: 33 },
      { x: -42, z: 76, r: 30, h: 31 },
      { x: -76, z: 42, r: 29, h: 28 },
      { x: -84, z: -6, r: 32, h: 32 },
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
      <fog attach="fog" args={[solar.fog, 44, 134]} />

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
        shadow-camera-far={130}
        shadow-camera-left={-44}
        shadow-camera-right={44}
        shadow-camera-top={44}
        shadow-camera-bottom={-44}
        shadow-normalBias={0.03}
        shadow-bias={-0.0002}
        shadow-radius={2.5}
      />
      <directionalLight position={rimPos} intensity={solar.rimIntensity} color={solar.rimColor} />

      {/* Main Huge Sparkling Snow Island */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[ISLAND_RADIUS + 6, 72]} />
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
        <ringGeometry args={[ISLAND_RADIUS + 4, 138, 64]} />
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

      {/* Charming Wooden Arch Bridge */}
      <CozyWoodenBridge />

      {/* 3 Upgraded Storybook Animal Crossing Cottages */}
      {COTTAGES.map((c) => (
        <StorybookCottage key={c.id} cottage={c} lampGlow={solar.lampGlow} />
      ))}

      {/* 4 Giant Highway-Style LED Billboards */}
      {HIGHWAY_BILLBOARDS.map((bb) => (
        <HighwayBillboard key={bb.id} spec={bb} lampGlow={solar.lampGlow} />
      ))}

      {/* Central Campfire Plaza */}
      <CozyCampfire lampGlow={solar.lampGlow} />

      {/* Nook-Style Village Bulletin Board with Pinned Notes */}
      <group position={[-4.2, 0, -3.4]} rotation={[0, 0.62, 0]}>
        <mesh position={[-0.62, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.085, 1.8, 8]} />
          <meshStandardMaterial color="#875938" roughness={0.9} />
        </mesh>
        <mesh position={[0.62, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.085, 1.8, 8]} />
          <meshStandardMaterial color="#875938" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.25, 0]} castShadow>
          <boxGeometry args={[1.45, 0.88, 0.12]} />
          <meshStandardMaterial color="#c99567" roughness={0.85} />
        </mesh>
        <mesh position={[-0.34, 1.32, 0.075]} rotation={[0, 0, 0.06]}>
          <planeGeometry args={[0.38, 0.42]} />
          <meshBasicMaterial color="#fffbe6" />
        </mesh>
        <mesh position={[0.26, 1.22, 0.075]} rotation={[0, 0, -0.08]}>
          <planeGeometry args={[0.36, 0.36]} />
          <meshBasicMaterial color="#dff7ec" />
        </mesh>
        <mesh position={[0, 1.82, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[1.15, 0.46, 4]} />
          <meshStandardMaterial color="#5c9f7e" roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.9, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[1.02, 0.34, 4]} />
          <meshStandardMaterial color="#ffffff" roughness={0.85} />
        </mesh>
      </group>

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
