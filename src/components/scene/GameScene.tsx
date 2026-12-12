import React from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../../store/useGameStore';
import { WinterWorld } from './WinterWorld';
import { PlayerAvatar } from './PlayerAvatar';
import { SnowballMesh, SnowTrailsLayer } from './SnowballMesh';
import { SnowmanMesh } from './SnowmanMesh';
import { BlockPlacementGhost, IglooGuidesLayer, PlacedBlocksLayer } from './SnowBlockShapes';
import { WorldItemsLayer } from './WorldItems';
import { GameController } from './GameController';
import { SnowVfxSystem } from './SnowVfxSystem';
import { SnowDrawingLayer } from './SnowDrawingLayer';
import { ResidentNPCs } from './ResidentNPCs';

export const GameScene: React.FC = () => {
  const {
    myId,
    timeOfDay,
    players,
    snowballs,
    snowmen,
    placedBlocks,
    iglooGuides,
    snowBlocks,
    props,
    thrownSnowballs,
  } = useGame();

  // Filter out client-side resident NPCs here so they are NEVER rendered twice (ResidentNPCs owns npc-* avatars!)
  const playerIds = Object.keys(players).filter((pid) => !pid.startsWith('npc-'));

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.75]}
      camera={{ fov: 45, near: 0.25, far: 540, position: [0, 10, 17] }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      <WinterWorld timeOfDay={timeOfDay} />
      <SnowTrailsLayer />
      <SnowDrawingLayer />
      <SnowVfxSystem />
      <IglooGuidesLayer guides={iglooGuides} />
      <PlacedBlocksLayer blocks={placedBlocks} />
      <BlockPlacementGhost />

      {snowballs.map((b) => (
        <SnowballMesh key={b.id} ball={b} />
      ))}

      {snowmen.map((sm) => (
        <SnowmanMesh key={sm.id} snowman={sm} />
      ))}

      <WorldItemsLayer
        snowBlocks={snowBlocks}
        props={props}
        thrownSnowballs={thrownSnowballs}
      />

      {playerIds.map((pid) => (
        <PlayerAvatar key={pid} playerId={pid} isLocal={pid === myId} />
      ))}

      {/* 4 Lively Autonomous Resident Winter Villager NPCs (0 server quota cost!) */}
      <ResidentNPCs />

      <GameController />
    </Canvas>
  );
};
