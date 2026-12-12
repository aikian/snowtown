import { CullManager } from './DistanceCull';
import React, { useEffect, useState } from 'react';
import { PerformanceMonitor } from '@react-three/drei';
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

  // 기기 성능에 따라 해상도 자동 조절: 버벅이면 낮추고, 여유 생기면 원래 화질로 복귀
  const maxDpr = typeof window !== 'undefined' ? Math.min(1.75, window.devicePixelRatio || 1) : 1.5;
  // 처음 3초는 화질을 조금 낮춰 시작하고, 그다음 원래 화질로 (기기가 버거우면 자동으로 다시 낮춤)
  const [dpr, setDpr] = useState(() => Math.min(maxDpr, 1.15));
  useEffect(() => {
    const t = window.setTimeout(() => setDpr((d) => (d < maxDpr ? maxDpr : d)), 3000);
    return () => window.clearTimeout(t);
  }, [maxDpr]);

  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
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
      <PerformanceMonitor
        flipflops={3}
        onDecline={() => setDpr((d) => Math.max(1, Math.round((d - 0.25) * 100) / 100))}
        onIncline={() => setDpr((d) => Math.min(maxDpr, Math.round((d + 0.25) * 100) / 100))}
        onFallback={() => setDpr(1)}
      />
      <CullManager />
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
