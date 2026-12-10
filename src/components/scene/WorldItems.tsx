import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GroundSnowBlock, PropType, ThrownSnowball, WorldPropItem } from '../../types/game';
import { useGame } from '../../store/useGameStore';
import { SnowBlockShapeMesh } from './SnowBlockShapes';

const PropMeshVisual: React.FC<{ propType: PropType }> = ({ propType }) => {
  switch (propType) {
    case 'carrot':
      return (
        <group rotation={[0, 0, -0.45]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <coneGeometry args={[0.12, 0.52, 9]} />
            <meshStandardMaterial color="#ff8533" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, -0.26]}>
            <sphereGeometry args={[0.09, 6, 6]} />
            <meshStandardMaterial color="#52b788" />
          </mesh>
        </group>
      );
    case 'branches':
      return (
        <group rotation={[0, 0.4, 0.25]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 0.88, 7]} />
            <meshStandardMaterial color="#7b5239" roughness={0.9} />
          </mesh>
        </group>
      );
    case 'bucket':
      return (
        <mesh castShadow>
          <cylinderGeometry args={[0.24, 0.19, 0.34, 12]} />
          <meshStandardMaterial color="#e65353" roughness={0.45} />
        </mesh>
      );
    case 'beanie':
      return (
        <group>
          <mesh castShadow>
            <sphereGeometry args={[0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#5da9e9" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <meshStandardMaterial color="#fffdf9" />
          </mesh>
        </group>
      );
    case 'scarf':
      return (
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.22, 0.08, 8, 16]} />
          <meshStandardMaterial color="#ef6c6c" roughness={0.85} />
        </mesh>
      );
  }
};

const FloatingProp: React.FC<{ item: WorldPropItem }> = ({ item }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.elapsedTime + item.x;
      ref.current.position.y = 0.36 + Math.sin(t * 2.6) * 0.09;
      ref.current.rotation.y = t * 0.9;
    }
  });
  return (
    <group position={[item.x, 0, item.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[0.3, 0.42, 16]} />
        <meshBasicMaterial color="#ffe066" transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>
      <group ref={ref}>
        <PropMeshVisual propType={item.propType} />
      </group>
    </group>
  );
};

// Butter-smooth 60fps Flying Snowballs with stretched flight motion, glowing trail puffs & moving ground shadow!
const MAX_FLIGHT_BALLS = 20;

const FlyingSnowballsRenderer: React.FC = () => {
  const { thrownRef } = useGame();
  const ballMeshRef = useRef<THREE.InstancedMesh>(null);
  const trail1Ref = useRef<THREE.InstancedMesh>(null);
  const trail2Ref = useRef<THREE.InstancedMesh>(null);
  const shadowRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const dirVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);

  useFrame(() => {
    const balls = thrownRef.current;
    const bMesh = ballMeshRef.current;
    const t1 = trail1Ref.current;
    const t2 = trail2Ref.current;
    const sh = shadowRef.current;
    if (!bMesh || !t1 || !t2 || !sh) return;

    const count = Math.min(balls.length, MAX_FLIGHT_BALLS);
    for (let i = 0; i < MAX_FLIGHT_BALLS; i++) {
      if (i < count) {
        const tb = balls[i];
        const spd = Math.hypot(tb.vx, tb.vy, tb.vz) || 1;
        dirVec.set(tb.vx / spd, tb.vy / spd, tb.vz / spd);
        quat.setFromUnitVectors(upVec, dirVec);

        // Main flying snowball (slightly stretched along velocity for snappy cartoon speed!)
        dummy.position.set(tb.x, tb.y, tb.z);
        dummy.quaternion.copy(quat);
        dummy.scale.set(0.19, 0.25, 0.19);
        dummy.updateMatrix();
        bMesh.setMatrixAt(i, dummy.matrix);

        // Trail puff 1 (just behind)
        dummy.position.set(tb.x - tb.vx * 0.035, tb.y - tb.vy * 0.035, tb.z - tb.vz * 0.035);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.14);
        dummy.updateMatrix();
        t1.setMatrixAt(i, dummy.matrix);

        // Trail puff 2 (further behind)
        dummy.position.set(tb.x - tb.vx * 0.075, tb.y - tb.vy * 0.075, tb.z - tb.vz * 0.075);
        dummy.scale.setScalar(0.09);
        dummy.updateMatrix();
        t2.setMatrixAt(i, dummy.matrix);

        // Ground shadow directly underneath flying snowball
        const shadowScale = Math.max(0.12, 0.28 - tb.y * 0.03);
        dummy.position.set(tb.x, 0.035, tb.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(shadowScale, shadowScale, 1);
        dummy.updateMatrix();
        sh.setMatrixAt(i, dummy.matrix);
      } else {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        bMesh.setMatrixAt(i, dummy.matrix);
        t1.setMatrixAt(i, dummy.matrix);
        t2.setMatrixAt(i, dummy.matrix);
        sh.setMatrixAt(i, dummy.matrix);
      }
    }

    bMesh.instanceMatrix.needsUpdate = true;
    t1.instanceMatrix.needsUpdate = true;
    t2.instanceMatrix.needsUpdate = true;
    sh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={ballMeshRef} args={[undefined, undefined, MAX_FLIGHT_BALLS]} frustumCulled={false} castShadow>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#ffffff" emissive="#c6ebff" emissiveIntensity={0.28} roughness={0.68} />
      </instancedMesh>
      <instancedMesh ref={trail1Ref} args={[undefined, undefined, MAX_FLIGHT_BALLS]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#e6f7ff" transparent opacity={0.65} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={trail2Ref} args={[undefined, undefined, MAX_FLIGHT_BALLS]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#d2f0ff" transparent opacity={0.38} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={shadowRef} args={[undefined, undefined, MAX_FLIGHT_BALLS]} frustumCulled={false}>
        <circleGeometry args={[1, 12]} />
        <meshBasicMaterial color="#5f7e9c" transparent opacity={0.32} depthWrite={false} />
      </instancedMesh>
    </group>
  );
};

export const WorldItemsLayer: React.FC<{
  snowBlocks: GroundSnowBlock[];
  props: WorldPropItem[];
  thrownSnowballs: ThrownSnowball[];
}> = ({ snowBlocks, props }) => {
  return (
    <group>
      {/* Carved snow blocks resting on the snow, ready for any co-op friend to pick up & stack! */}
      {snowBlocks.map((b) => (
        <group key={b.id} position={[b.x, 0.22, b.z]} rotation={[0, b.rotY, 0]}>
          <SnowBlockShapeMesh shape={b.shape} scale={0.78} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.19, 0]}>
            <ringGeometry args={[0.42, 0.56, 16]} />
            <meshBasicMaterial color="#72c7f5" transparent opacity={0.55} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {/* Collectible Snowman Decorating Props */}
      {props.map((item) => (
        <FloatingProp key={item.id} item={item} />
      ))}

      {/* 60fps Juicy Flying Snowballs with speed-stretch, trails & shadows */}
      <FlyingSnowballsRenderer />
    </group>
  );
};
