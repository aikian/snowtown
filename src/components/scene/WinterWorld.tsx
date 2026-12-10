import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TimeOfDay } from '../../types/game';
import {
  CAMPFIRE_POS,
  COTTAGES,
  CottageLandmark,
  FENCES,
  FROZEN_POND,
  ISLAND_RADIUS,
  LAMP_POSTS,
  ROCKS,
  SMALL_POND,
  STONE_STONES,
  TREES,
  WOOD_BRIDGE,
} from '../../utils/worldData';
import { getProceduralTextures } from '../../utils/proceduralTextures';

interface WinterWorldProps {
  timeOfDay: TimeOfDay;
}

const SNOWFLAKE_COUNT = 340;
const STAR_COUNT = 160;

const FallingSnow: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const flakes = useMemo(() => {
    return Array.from({ length: SNOWFLAKE_COUNT }, () => ({
      x: (Math.random() - 0.5) * 96,
      y: Math.random() * 24 + 1,
      z: (Math.random() - 0.5) * 96,
      speed: 0.75 + Math.random() * 1.15,
      drift: Math.random() * Math.PI * 2,
      scale: 0.05 + Math.random() * 0.065,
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
      const x = f.x + Math.sin(t * 0.65 + f.drift) * 0.9;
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
      <meshBasicMaterial color="#ffffff" transparent opacity={0.88} />
    </instancedMesh>
  );
};

const NightStars: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const stars = useMemo(
    () =>
      Array.from({ length: STAR_COUNT }, () => {
        const theta = Math.random() * Math.PI * 2;
        const phi = 0.22 + Math.random() * 0.95;
        const r = 74;
        return {
          x: Math.sin(phi) * Math.cos(theta) * r,
          y: Math.cos(phi) * r + 14,
          z: Math.sin(phi) * Math.sin(theta) * r,
          phase: Math.random() * Math.PI * 2,
          base: 0.16 + Math.random() * 0.18,
        };
      }),
    []
  );

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = s.base * (0.65 + 0.35 * Math.sin(t * 2.4 + s.phase));
      dummy.position.set(s.x, s.y, s.z);
      dummy.scale.setScalar(twinkle);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, STAR_COUNT]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#fff9db" />
    </instancedMesh>
  );
};

// Cozy Animal Crossing Storybook Cottage with glowing windows & animated chimney smoke!
const StorybookCottage: React.FC<{ cottage: CottageLandmark; isDark: boolean }> = ({
  cottage,
  isDark,
}) => {
  const textures = useMemo(() => getProceduralTextures(), []);
  const smoke1 = useRef<THREE.Mesh>(null);
  const smoke2 = useRef<THREE.Mesh>(null);
  const smoke3 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + cottage.x;
    [smoke1, smoke2, smoke3].forEach((ref, idx) => {
      if (!ref.current) return;
      const cycle = ((t * 0.42 + idx * 0.33) % 1);
      ref.current.position.set(
        1.15 + Math.sin(t + idx) * 0.16 * cycle,
        4.45 + cycle * 2.1,
        -0.55 + Math.cos(t * 0.8 + idx) * 0.12 * cycle
      );
      const sc = 0.22 + cycle * 0.45;
      ref.current.scale.setScalar(sc);
      (ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.45;
    });
  });

  const windowColor = isDark ? '#ffe49e' : '#b8dff7';
  const windowEmissive = isDark ? '#ffae42' : '#000000';

  return (
    <group position={[cottage.x, 0, cottage.z]} rotation={[0, cottage.rotY, 0]}>
      {/* Cozy foundation stone step */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 0.4, 3.8]} />
        <meshStandardMaterial color="#b4aba0" roughness={0.92} />
      </mesh>
      {/* Warm cream cottage walls */}
      <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.05, 2.2, 3.45]} />
        <meshStandardMaterial color={cottage.wallColor} roughness={0.86} />
      </mesh>
      {/* Timber corner posts */}
      {[
        [-2.02, -1.72],
        [2.02, -1.72],
        [-2.02, 1.72],
        [2.02, 1.72],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 1.45, cz]} castShadow>
          <boxGeometry args={[0.18, 2.22, 0.18]} />
          <meshStandardMaterial map={textures.woodAlbedo} color="#8f5f3c" roughness={0.9} />
        </mesh>
      ))}
      {/* Pitched storybook roof */}
      <mesh position={[0, 3.25, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <coneGeometry args={[3.45, 2.05, 4]} />
        <meshStandardMaterial color={cottage.roofColor} roughness={0.78} />
      </mesh>
      {/* Thick rounded white snow cap blanket on the roof */}
      <mesh position={[0, 3.46, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[3.15, 1.72, 4]} />
        <meshStandardMaterial color="#f9fcff" roughness={0.82} />
      </mesh>
      {/* Chimney with snow rim */}
      <mesh position={[1.15, 3.85, -0.55]} castShadow>
        <boxGeometry args={[0.56, 1.15, 0.56]} />
        <meshStandardMaterial color="#b96d5c" roughness={0.9} />
      </mesh>
      <mesh position={[1.15, 4.44, -0.55]}>
        <boxGeometry args={[0.66, 0.14, 0.66]} />
        <meshStandardMaterial color="#ffffff" roughness={0.85} />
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

      {/* Cute arched front door with winter wreath */}
      <mesh position={[0, 1.1, 1.74]} castShadow>
        <boxGeometry args={[0.92, 1.48, 0.1]} />
        <meshStandardMaterial color={cottage.doorColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.84, 1.74]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.46, 0.46, 0.1, 12]} />
        <meshStandardMaterial color={cottage.doorColor} roughness={0.8} />
      </mesh>
      {/* Wreath on door */}
      <mesh position={[0, 1.48, 1.82]}>
        <torusGeometry args={[0.2, 0.06, 8, 14]} />
        <meshStandardMaterial color="#3c8d5e" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.28, 1.85]}>
        <sphereGeometry args={[0.06, 6, 6]} />
        <meshStandardMaterial color="#e64e4e" />
      </mesh>
      {/* Front wooden porch step */}
      <mesh position={[0, 0.16, 2.18]} receiveShadow>
        <boxGeometry args={[1.45, 0.24, 0.72]} />
        <meshStandardMaterial map={textures.woodAlbedo} color="#b78355" roughness={0.9} />
      </mesh>

      {/* Warm mullioned cottage windows with crisp glass & white crossbars */}
      {[-1.22, 1.22].map((wx, i) => (
        <group key={i} position={[wx, 1.48, 1.74]}>
          <mesh>
            <boxGeometry args={[0.8, 0.8, 0.08]} />
            <meshStandardMaterial color="#8f5f3c" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.046]}>
            <planeGeometry args={[0.66, 0.66]} />
            <meshStandardMaterial
              color={windowColor}
              emissive={windowEmissive}
              emissiveIntensity={isDark ? 1.55 : 0}
              roughness={0.22}
            />
          </mesh>
          {/* Crisp white window mullions */}
          <mesh position={[0, 0, 0.054]}>
            <boxGeometry args={[0.66, 0.055, 0.015]} />
            <meshStandardMaterial color="#fffdf4" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0, 0.054]}>
            <boxGeometry args={[0.055, 0.66, 0.015]} />
            <meshStandardMaterial color="#fffdf4" roughness={0.8} />
          </mesh>
          {/* Little snow sill under window */}
          <mesh position={[0, -0.42, 0.07]}>
            <boxGeometry args={[0.86, 0.09, 0.14]} />
            <meshStandardMaterial color="#ffffff" roughness={0.85} />
          </mesh>
        </group>
      ))}
      {isDark && (
        <pointLight position={[0, 1.8, 2.9]} color="#ffbe6b" intensity={2.2} distance={10} decay={2} />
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
    const w = 1.85;
    const h = 4.85;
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
      {/* Soft snow bank rim around brook */}
      <mesh geometry={brookRimGeo} position={[0, 0.014, 0]} receiveShadow>
        <meshStandardMaterial color="#e8f5fd" roughness={0.88} />
      </mesh>
      {/* Rounded organic frozen brook */}
      <mesh geometry={brookGeo} position={[0, 0.028, 0]} receiveShadow>
        <meshStandardMaterial color="#a6dcf9" roughness={0.24} metalness={0.04} />
      </mesh>
      {/* Arched wooden deck planks */}
      {planks.map((px, idx) => {
        const arch = Math.cos((px / 2.6) * (Math.PI / 2)) * 0.38;
        return (
          <mesh key={idx} position={[px, 0.1 + arch, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.14, WOOD_BRIDGE.width]} />
            <meshStandardMaterial map={textures.woodAlbedo} color="#c58f5f" roughness={0.88} />
          </mesh>
        );
      })}
      {/* Railing posts with tiny snow caps */}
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
                  <sphereGeometry args={[0.11, 8, 8]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.85} />
                </mesh>
              </group>
            ))}
          </React.Fragment>
        );
      })}
      {/* Side handrails */}
      {[-1.32, 1.32].map((pz, i) => (
        <mesh key={i} position={[0, 1.02, pz]} castShadow>
          <boxGeometry args={[4.5, 0.1, 0.1]} />
          <meshStandardMaterial color="#9c6943" roughness={0.88} />
        </mesh>
      ))}
    </group>
  );
};

const CozyCampfire: React.FC<{ isDark: boolean }> = ({ isDark }) => {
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
      lightRef.current.intensity = (isDark ? 4.4 : 1.9) + Math.sin(t * 10) * 0.4;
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
        intensity={isDark ? 4.4 : 1.9}
        distance={17}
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

const SnowyTree: React.FC<{ x: number; z: number; scale: number; variant: 'pine' | 'cedar' }> = ({
  x,
  z,
  scale,
  variant,
}) => {
  const isCedar = variant === 'cedar';
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <circleGeometry args={[isCedar ? 1.25 : 1.5, 14]} />
        <meshBasicMaterial color="#aec5db" transparent opacity={0.32} />
      </mesh>
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.21, 0.34, 1.3, 8]} />
        <meshStandardMaterial color="#7a5237" roughness={0.95} />
      </mesh>

      {isCedar ? (
        <>
          {[
            { y: 1.55, r: 1.25, h: 1.3, c: '#2f6d5c' },
            { y: 2.35, r: 1.05, h: 1.2, c: '#397d69' },
            { y: 3.1, r: 0.82, h: 1.1, c: '#448f78' },
            { y: 3.78, r: 0.56, h: 0.95, c: '#4f9f85' },
          ].map((tier, i) => (
            <React.Fragment key={i}>
              <mesh position={[0, tier.y, 0]} castShadow receiveShadow>
                <coneGeometry args={[tier.r, tier.h, 9]} />
                <meshStandardMaterial color={tier.c} roughness={0.86} />
              </mesh>
              <mesh position={[0, tier.y + 0.24, 0]}>
                <coneGeometry args={[tier.r * 0.84, tier.h * 0.55, 9]} />
                <meshStandardMaterial color="#f8fcff" roughness={0.8} />
              </mesh>
            </React.Fragment>
          ))}
        </>
      ) : (
        <>
          <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
            <coneGeometry args={[1.55, 1.55, 10]} />
            <meshStandardMaterial color="#3c7d68" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.88, 0]}>
            <coneGeometry args={[1.32, 0.85, 10]} />
            <meshStandardMaterial color="#f6fbff" roughness={0.8} />
          </mesh>
          <mesh position={[0, 2.58, 0]} castShadow receiveShadow>
            <coneGeometry args={[1.18, 1.35, 10]} />
            <meshStandardMaterial color="#488f76" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.86, 0]}>
            <coneGeometry args={[0.96, 0.72, 10]} />
            <meshStandardMaterial color="#f9fcff" roughness={0.8} />
          </mesh>
          <mesh position={[0, 3.45, 0]} castShadow receiveShadow>
            <coneGeometry args={[0.8, 1.1, 10]} />
            <meshStandardMaterial color="#55a085" roughness={0.85} />
          </mesh>
          <mesh position={[0, 3.68, 0]}>
            <coneGeometry args={[0.65, 0.62, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.75} />
          </mesh>
        </>
      )}
    </group>
  );
};

const CozyLampPost: React.FC<{ x: number; z: number; glowing: boolean }> = ({ x, z, glowing }) => (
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
        emissiveIntensity={glowing ? 2.0 : 0}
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
    {glowing && <pointLight position={[0, 2.7, 0]} color="#ffcb77" intensity={2.4} distance={12} decay={2} />}
  </group>
);

const AuroraRibbons: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.1) * 0.18;
    }
  });
  return (
    <group ref={groupRef} position={[0, 26, -42]}>
      <mesh rotation={[0.22, 0.1, 0.08]}>
        <planeGeometry args={[86, 11, 18, 1]} />
        <meshBasicMaterial color="#64f4c8" transparent opacity={0.22} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[6, 3.5, -4]} rotation={[0.18, -0.1, -0.05]}>
        <planeGeometry args={[76, 9, 18, 1]} />
        <meshBasicMaterial color="#9c89ff" transparent opacity={0.18} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const DistantMountains: React.FC<{ hillColor: string; peakColor: string }> = ({
  hillColor,
  peakColor,
}) => {
  const hills = useMemo(
    () => [
      { x: -64, z: -48, r: 26, sy: 0.52 },
      { x: -24, z: -72, r: 32, sy: 0.6 },
      { x: 24, z: -68, r: 28, sy: 0.56 },
      { x: 66, z: -36, r: 25, sy: 0.48 },
      { x: 64, z: 36, r: 27, sy: 0.45 },
      { x: -62, z: 42, r: 28, sy: 0.48 },
      { x: 4, z: 72, r: 30, sy: 0.44 },
    ],
    []
  );
  return (
    <group>
      {hills.map((h, i) => (
        <group key={i} position={[h.x, -4, h.z]}>
          <mesh scale={[1, h.sy, 1]}>
            <sphereGeometry args={[h.r, 18, 12]} />
            <meshStandardMaterial color={hillColor} roughness={0.95} />
          </mesh>
          <mesh position={[0, h.r * h.sy * 0.46, 0]} scale={[0.72, h.sy * 0.55, 0.72]}>
            <sphereGeometry args={[h.r * 0.75, 14, 10]} />
            <meshStandardMaterial color={peakColor} roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const WinterWorld: React.FC<WinterWorldProps> = ({ timeOfDay }) => {
  const textures = useMemo(() => getProceduralTextures(), []);

  const theme = useMemo(() => {
    if (timeOfDay === 'sunset') {
      return {
        sky: '#f8c3b0',
        fog: '#f6cab8',
        sunColor: '#ffbc82',
        sunIntensity: 1.55,
        sunPos: [-36, 22, -26] as [number, number, number],
        ambientColor: '#ffd8cb',
        ambientIntensity: 0.85,
        groundColor: '#fff5ee',
        hillColor: '#e9c8c4',
        peakColor: '#fff2ec',
        isDark: true,
      };
    }
    if (timeOfDay === 'night') {
      return {
        sky: '#182848',
        fog: '#1e3054',
        sunColor: '#9bc4ff',
        sunIntensity: 0.82,
        sunPos: [26, 36, -24] as [number, number, number],
        ambientColor: '#7698d0',
        ambientIntensity: 0.65,
        groundColor: '#d9e7f8',
        hillColor: '#7f99be',
        peakColor: '#c9dcf2',
        isDark: true,
      };
    }
    return {
      sky: '#bde4ff',
      fog: '#d4ecff',
      sunColor: '#fff8ea',
      sunIntensity: 1.7,
      sunPos: [30, 42, 26] as [number, number, number],
      ambientColor: '#ebf6ff',
      ambientIntensity: 0.95,
      groundColor: '#f8fcff',
      hillColor: '#cde3f5',
      peakColor: '#f5fbff',
      isDark: false,
    };
  }, [timeOfDay]);

  return (
    <group>
      <color attach="background" args={[theme.sky]} />
      <fog attach="fog" args={[theme.fog, 42, 118]} />

      <hemisphereLight args={[theme.sky, '#bdd4e8', theme.ambientIntensity]} />
      <directionalLight
        position={theme.sunPos}
        intensity={theme.sunIntensity}
        color={theme.sunColor}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={4}
        shadow-camera-far={120}
        shadow-camera-left={-44}
        shadow-camera-right={44}
        shadow-camera-top={44}
        shadow-camera-bottom={-44}
        shadow-bias={-0.0005}
      />

      {/* Main Huge Sparkling Snow Island */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[ISLAND_RADIUS + 6, 64]} />
        <meshStandardMaterial
          map={textures.snowAlbedo}
          bumpMap={textures.snowBump}
          bumpScale={0.04}
          color={theme.groundColor}
          roughness={0.92}
        />
      </mesh>

      {/* Outer winter plain & storybook mountain horizon */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]}>
        <ringGeometry args={[ISLAND_RADIUS + 4, 128, 64]} />
        <meshStandardMaterial color={theme.hillColor} roughness={0.98} />
      </mesh>
      <DistantMountains hillColor={theme.hillColor} peakColor={theme.peakColor} />

      {/* Animal Crossing Cobblestone Central Town Plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} receiveShadow>
        <circleGeometry args={[5.2, 36]} />
        <meshStandardMaterial map={textures.plazaAlbedo} roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <ringGeometry args={[5.1, 5.65, 36]} />
        <meshStandardMaterial color="#d8cec0" roughness={0.95} />
      </mesh>

      {/* Stepping Stone Village Paths */}
      {STONE_STONES.map((s, idx) => (
        <mesh key={idx} position={[s.x, 0.025, s.z]} rotation={[0, idx * 0.7, 0]} receiveShadow>
          <cylinderGeometry args={[s.r, s.r * 1.08, 0.05, 8]} />
          <meshStandardMaterial color="#dfd4c5" roughness={0.9} />
        </mesh>
      ))}

      {/* Large Eastern Frozen Skating Lake + Southwest Pond */}
      {[FROZEN_POND, SMALL_POND].map((pond, idx) => (
        <group key={idx} position={[pond.x, 0, pond.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]} receiveShadow>
            <circleGeometry args={[pond.radius + 0.7, 36]} />
            <meshStandardMaterial color="#e8f5fd" roughness={0.85} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]} receiveShadow>
            <circleGeometry args={[pond.radius, 36]} />
            <meshStandardMaterial
              map={textures.iceAlbedo}
              color="#a8defa"
              roughness={0.14}
              metalness={0.1}
            />
          </mesh>
        </group>
      ))}

      {/* Charming Wooden Arch Bridge */}
      <CozyWoodenBridge />

      {/* 3 Storybook Animal Crossing Cottages */}
      {COTTAGES.map((c) => (
        <StorybookCottage key={c.id} cottage={c} isDark={theme.isDark} />
      ))}

      {/* Central Campfire Plaza */}
      <CozyCampfire isDark={theme.isDark} />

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
        {/* Pinned cream/mint paper notes */}
        <mesh position={[-0.34, 1.32, 0.07]} rotation={[0, 0, 0.06]}>
          <planeGeometry args={[0.38, 0.42]} />
          <meshBasicMaterial color="#fffbe6" />
        </mesh>
        <mesh position={[0.26, 1.22, 0.07]} rotation={[0, 0, -0.08]}>
          <planeGeometry args={[0.36, 0.36]} />
          <meshBasicMaterial color="#dff7ec" />
        </mesh>
        {/* Cute snow-topped gable roof over notice board */}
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

      {/* Lush Snowy Pine & Cedar Groves */}
      {TREES.map((t) => (
        <SnowyTree key={t.id} x={t.x} z={t.z} scale={t.scale} variant={t.variant} />
      ))}

      {/* Snow-Dusted Round Boulders (clean snow pillow with zero z-fighting) */}
      {ROCKS.map((r) => (
        <group key={r.id} position={[r.x, 0, r.z]} scale={r.scale}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <circleGeometry args={[0.92, 14]} />
            <meshBasicMaterial color="#aec5db" transparent opacity={0.3} />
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
        <CozyLampPost key={l.id} x={l.x} z={l.z} glowing={theme.isDark} />
      ))}

      {/* Twinkling Starfield & Aurora Borealis at Night */}
      {timeOfDay === 'night' && (
        <>
          <NightStars />
          <AuroraRibbons />
        </>
      )}

      {/* Gentle Falling Snowflakes */}
      <FallingSnow />
    </group>
  );
};
