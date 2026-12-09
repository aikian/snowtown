import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GroundSnowBlock, PropType, ThrownSnowball, WorldPropItem } from '../../types/game';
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

export const WorldItemsLayer: React.FC<{
  snowBlocks: GroundSnowBlock[];
  props: WorldPropItem[];
  thrownSnowballs: ThrownSnowball[];
}> = ({ snowBlocks, props, thrownSnowballs }) => {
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

      {/* Flying Playful Thrown Snowballs */}
      {thrownSnowballs.map((tb) => (
        <mesh key={tb.id} position={[tb.x, tb.y, tb.z]} castShadow>
          <sphereGeometry args={[0.18, 10, 8]} />
          <meshStandardMaterial color="#ffffff" roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
};
