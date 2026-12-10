import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  BlockPlacementState,
  BlockShape,
  CarryItem,
  ContextAction,
  EmoteType,
  GroundSnowBlock,
  IglooGuide,
  IglooSize,
  PlacedSnowBlock,
  PlayerAppearance,
  PlayerState,
  PropType,
  RoomSnapshot,
  SnowballState,
  SnowmanState,
  ThrownSnowball,
  TimeOfDay,
  ToastMessage,
  WorldPropItem,
} from '../types/game';
import { BLOCK_SHAPE_META, BLOCK_UNIT, CARVE_MIN_RADIUS, getBlocksFromSnowballRadius } from '../utils/blockShapes';
import { evaluateSnowman, getInitialWorldProps, PROP_META } from '../utils/worldData';
import { sound } from '../utils/sound';
import { hapticTap } from '../utils/haptic';

export interface JoyInput {
  x: number;
  y: number;
  active: boolean;
}

export interface SnowTrailDot {
  x: number;
  z: number;
  r: number;
  createdAt: number;
}

interface GameContextValue {
  joined: boolean;
  mode: 'solo' | 'online';
  connected: boolean;
  roomCode: string;
  myId: string;
  timeOfDay: TimeOfDay;
  players: Record<string, PlayerState>;
  snowballs: SnowballState[];
  snowmen: SnowmanState[];
  placedBlocks: PlacedSnowBlock[];
  iglooGuides: IglooGuide[];
  snowBlocks: GroundSnowBlock[];
  props: WorldPropItem[];
  thrownSnowballs: ThrownSnowball[];
  contextAction: ContextAction;
  toasts: ToastMessage[];
  photoMode: boolean;
  carveModalBallId: string | null;
  placementUI: {
    rotDeg: number;
    tiltDeg: number;
    heightOffset: number;
    snapAssist: boolean;
    selectedShape: BlockShape;
  };

  joyRef: React.MutableRefObject<JoyInput>;
  cameraYawRef: React.MutableRefObject<number>;
  cameraZoomRef: React.MutableRefObject<number>;
  localPlayerRef: React.MutableRefObject<PlayerState>;
  snowballsRef: React.MutableRefObject<SnowballState[]>;
  trailsRef: React.MutableRefObject<SnowTrailDot[]>;
  thrownRef: React.MutableRefObject<ThrownSnowball[]>;
  playersRef: React.MutableRefObject<Record<string, PlayerState>>;
  snowmenRef: React.MutableRefObject<SnowmanState[]>;
  placedBlocksRef: React.MutableRefObject<PlacedSnowBlock[]>;
  iglooGuidesRef: React.MutableRefObject<IglooGuide[]>;
  snowBlocksRef: React.MutableRefObject<GroundSnowBlock[]>;
  propsRef: React.MutableRefObject<WorldPropItem[]>;
  placementRef: React.MutableRefObject<BlockPlacementState>;

  joinGame: (opts: {
    name: string;
    appearance: PlayerAppearance;
    mode: 'solo' | 'online';
    roomCode?: string;
  }) => void;
  setTimeOfDay: (t: TimeOfDay) => void;
  setContextAction: (a: ContextAction) => void;
  setPhotoMode: (v: boolean) => void;
  setCarveModalBallId: (id: string | null) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  triggerPrimaryAction: () => void;
  carveSnowball: (ballId: string, shape: BlockShape) => void;
  rotatePlacement: (deltaDeg: number) => void;
  tiltPlacement: (deltaDeg: number) => void;
  setTiltPreset: (deg: number) => void;
  adjustHeightPlacement: (deltaMeters: number) => void;
  toggleSnapAssist: () => void;
  resetPlacementAngles: () => void;
  changeHeldBlockShape: (shape: BlockShape) => void;
  undoNearestPlacedBlock: () => void;
  placeIglooGuide: (size: IglooSize) => boolean;
  recenterCamera: () => void;
  sendEmote: (emote: EmoteType) => void;
  sendChat: (text: string) => void;
  dropCarrying: () => void;
  syncLocalPlayerTransform: (
    x: number,
    y: number,
    z: number,
    rotY: number,
    speed: number,
    pushingSnowballId: string | null
  ) => void;
  syncSnowballPush: (ball: SnowballState) => void;
  syncMeltStep: (nextBalls: SnowballState[], nextSnowmen: SnowmanState[]) => void;
  addSnowTrail: (x: number, z: number, r: number) => void;
}

const GameContext = createContext<GameContextValue | null>(null);

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function makeDefaultPlayer(id: string): PlayerState {
  return {
    id,
    name: '눈토끼',
    x: 0,
    y: 0,
    z: 6.4,
    rotY: Math.PI,
    speed: 0,
    appearance: {
      hatStyle: 'beanie',
      hatColor: '#e76f6f',
      scarfColor: '#469ad4',
      coatColor: '#fff5e4',
      skinColor: '#ffe0c4',
    },
    carrying: null,
    pushingSnowballId: null,
    emote: null,
    chat: null,
  };
}

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [joined, setJoined] = useState(false);
  const [mode, setMode] = useState<'solo' | 'online'>('solo');
  const [connected, setConnected] = useState(false);
  const [roomCode, setRoomCode] = useState('SOLO');
  const [myId, setMyId] = useState(() => uid('p'));
  const [timeOfDay, setTimeOfDayState] = useState<TimeOfDay>('morning');
  const [players, setPlayers] = useState<Record<string, PlayerState>>({});
  const [snowballs, setSnowballs] = useState<SnowballState[]>([]);
  const [snowmen, setSnowmen] = useState<SnowmanState[]>([]);
  const [placedBlocks, setPlacedBlocks] = useState<PlacedSnowBlock[]>([]);
  const [iglooGuides, setIglooGuides] = useState<IglooGuide[]>([]);
  const [snowBlocks, setSnowBlocks] = useState<GroundSnowBlock[]>([]);
  const [props, setProps] = useState<WorldPropItem[]>(() => getInitialWorldProps());
  const [thrownSnowballs, setThrownSnowballs] = useState<ThrownSnowball[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [photoMode, setPhotoMode] = useState(false);
  const [carveModalBallId, setCarveModalBallId] = useState<string | null>(null);
  const [placementUI, setPlacementUI] = useState<{
    rotDeg: number;
    tiltDeg: number;
    heightOffset: number;
    snapAssist: boolean;
    selectedShape: BlockShape;
  }>({
    rotDeg: 0,
    tiltDeg: 0,
    heightOffset: 0,
    snapAssist: true,
    selectedShape: 'curved',
  });
  const [contextAction, setContextAction] = useState<ContextAction>({
    type: 'make_snowball',
    label: '눈 뭉치기',
    accent: '#4db8e8',
    subtext: '굴릴수록 커져요',
  });

  const socketRef = useRef<Socket | null>(null);
  const joyRef = useRef<JoyInput>({ x: 0, y: 0, active: false });
  const cameraYawRef = useRef<number>(0);
  const cameraZoomRef = useRef<number>(1);
  const localPlayerRef = useRef<PlayerState>(makeDefaultPlayer(myId));
  const playersRef = useRef<Record<string, PlayerState>>({});
  const snowballsRef = useRef<SnowballState[]>([]);
  const snowmenRef = useRef<SnowmanState[]>([]);
  const placedBlocksRef = useRef<PlacedSnowBlock[]>([]);
  const iglooGuidesRef = useRef<IglooGuide[]>([]);
  const snowBlocksRef = useRef<GroundSnowBlock[]>([]);
  const propsRef = useRef<WorldPropItem[]>(props);
  const trailsRef = useRef<SnowTrailDot[]>([]);
  const thrownRef = useRef<ThrownSnowball[]>([]);
  const contextActionRef = useRef<ContextAction>(contextAction);

  const placementRef = useRef<BlockPlacementState>({
    rotOffset: 0,
    tiltX: 0,
    heightOffset: 0,
    snapAssist: true,
    selectedShape: 'curved',
    previewX: 0,
    previewY: BLOCK_UNIT.height / 2,
    previewZ: 0,
    previewRotY: 0,
    previewTiltX: 0,
  });

  const lastNetMoveRef = useRef<number>(0);
  const lastBallEmitRef = useRef<Record<string, number>>({});

  useEffect(() => {
    contextActionRef.current = contextAction;
  }, [contextAction]);

  const setPlayersSynced = useCallback(
    (updater: (prev: Record<string, PlayerState>) => Record<string, PlayerState>) => {
      setPlayers((prev) => {
        const next = updater(prev);
        playersRef.current = next;
        return next;
      });
    },
    []
  );

  const setSnowballsSynced = useCallback((updater: (prev: SnowballState[]) => SnowballState[]) => {
    setSnowballs((prev) => {
      const next = updater(prev);
      snowballsRef.current = next;
      return next;
    });
  }, []);

  const setSnowmenSynced = useCallback((updater: (prev: SnowmanState[]) => SnowmanState[]) => {
    setSnowmen((prev) => {
      const next = updater(prev);
      snowmenRef.current = next;
      return next;
    });
  }, []);

  const setPlacedBlocksSynced = useCallback(
    (updater: (prev: PlacedSnowBlock[]) => PlacedSnowBlock[]) => {
      setPlacedBlocks((prev) => {
        const next = updater(prev);
        placedBlocksRef.current = next;
        return next;
      });
    },
    []
  );

  const setIglooGuidesSynced = useCallback((updater: (prev: IglooGuide[]) => IglooGuide[]) => {
    setIglooGuides((prev) => {
      const next = updater(prev);
      iglooGuidesRef.current = next;
      return next;
    });
  }, []);

  const setSnowBlocksSynced = useCallback(
    (updater: (prev: GroundSnowBlock[]) => GroundSnowBlock[]) => {
      setSnowBlocks((prev) => {
        const next = updater(prev);
        snowBlocksRef.current = next;
        return next;
      });
    },
    []
  );

  const setPropsSynced = useCallback((updater: (prev: WorldPropItem[]) => WorldPropItem[]) => {
    setProps((prev) => {
      const next = updater(prev);
      propsRef.current = next;
      return next;
    });
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-1), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const addSnowTrail = useCallback((x: number, z: number, r: number) => {
    const arr = trailsRef.current;
    const last = arr[arr.length - 1];
    if (last && (last.x - x) ** 2 + (last.z - z) ** 2 < 0.14) return;
    arr.push({ x, z, r: Math.min(1.5, Math.max(0.24, r)), createdAt: performance.now() });
    if (arr.length > 160) arr.shift();
  }, []);

  const applySnapshot = useCallback(
    (snap: RoomSnapshot, selfId?: string) => {
      setRoomCode(snap.roomCode);
      setTimeOfDayState(snap.timeOfDay);
      playersRef.current = snap.players;
      setPlayers(snap.players);
      snowballsRef.current = snap.snowballs;
      setSnowballs(snap.snowballs);
      snowmenRef.current = snap.snowmen;
      setSnowmen(snap.snowmen);
      placedBlocksRef.current = snap.placedBlocks || [];
      setPlacedBlocks(snap.placedBlocks || []);
      iglooGuidesRef.current = snap.iglooGuides || [];
      setIglooGuides(snap.iglooGuides || []);
      snowBlocksRef.current = snap.snowBlocks;
      setSnowBlocks(snap.snowBlocks);
      propsRef.current = snap.props;
      setProps(snap.props);
      const idToUse = selfId || myId;
      if (snap.players[idToUse]) {
        localPlayerRef.current = { ...snap.players[idToUse] };
      }
    },
    [myId]
  );

  const spawnStarterDemo = useCallback(() => {
    const now = Date.now();
    const starterBalls: SnowballState[] = [
      {
        id: uid('sb'),
        x: -3.4,
        z: 9.2,
        vx: 0,
        vz: 0,
        radius: 0.58,
        rotX: 0,
        rotZ: 0,
        pushers: [],
        lastRolledAt: now,
        updatedAt: now,
      },
      {
        id: uid('sb'),
        x: 3.4,
        z: 9.5,
        vx: 0,
        vz: 0,
        radius: 0.38,
        rotX: 0,
        rotZ: 0,
        pushers: [],
        lastRolledAt: now,
        updatedAt: now,
      },
    ];
    snowballsRef.current = starterBalls;
    setSnowballs(starterBalls);

    const guide: IglooGuide = {
      id: uid('guide'),
      x: -10.5,
      z: -8.5,
      radius: 2.8,
      size: 'party',
      label: '자유 이글루 광장',
    };
    iglooGuidesRef.current = [guide];
    setIglooGuides([guide]);

    const starterPlaced: PlacedSnowBlock[] = [0, 1, 2, 3, 4].map((i) => {
      const angle = Math.PI * 0.55 + i * 0.39;
      return {
        id: uid('pb'),
        shape: 'curved',
        x: guide.x + Math.sin(angle) * guide.radius,
        y: BLOCK_UNIT.height / 2,
        z: guide.z + Math.cos(angle) * guide.radius,
        rotY: angle,
        tiltX: 0.08,
        builderName: '마을안내',
        createdAt: now,
      };
    });
    placedBlocksRef.current = starterPlaced;
    setPlacedBlocks(starterPlaced);

    const starterGroundBlocks: GroundSnowBlock[] = [
      { id: uid('blk'), shape: 'curved', x: -7.2, z: -6.8, rotY: 0.3, createdAt: now },
      { id: uid('blk'), shape: 'slope', x: -6.5, z: -7.5, rotY: 1.0, createdAt: now },
      { id: uid('blk'), shape: 'arch', x: -7.6, z: -5.9, rotY: 0.7, createdAt: now },
    ];
    snowBlocksRef.current = starterGroundBlocks;
    setSnowBlocks(starterGroundBlocks);
  }, []);

  const joinGame = useCallback(
    ({
      name,
      appearance,
      mode: chosenMode,
      roomCode: requestedCode,
    }: {
      name: string;
      appearance: PlayerAppearance;
      mode: 'solo' | 'online';
      roomCode?: string;
    }) => {
      sound.unlock();
      hapticTap(18);
      setMode(chosenMode);
      const cleanName = name.trim() || '눈토끼';

      if (chosenMode === 'solo') {
        const localId = uid('solo');
        setMyId(localId);
        const me: PlayerState = {
          ...makeDefaultPlayer(localId),
          name: cleanName,
          appearance,
        };
        localPlayerRef.current = me;
        playersRef.current = { [localId]: me };
        setPlayers({ [localId]: me });
        setRoomCode('SOLO');
        setConnected(false);
        const initialProps = getInitialWorldProps();
        propsRef.current = initialProps;
        setProps(initialProps);
        spawnStarterDemo();
        setJoined(true);
        pushToast({
          speaker: '마을 안내',
          title: `${cleanName}님, 스노우타운에 어서 오세요!`,
          subtitle: '눈을 오래 굴리면 초대형 눈사람 · 큰 눈덩이는 4가지 블록으로 자유 건축!',
          accent: '#3ec495',
        });
        sound.playFanfare(false);
        return;
      }

      if (socketRef.current) {
        socketRef.current.disconnect();
      }

      // Behind Coolify Traefik stripprefix=/snowtown, client uses /snowtown/socket.io -> server receives /socket.io
      const socketPath = window.location.pathname.startsWith('/snowtown')
        ? '/snowtown/socket.io'
        : '/socket.io';

      const socket = io({
        path: socketPath,
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
        timeout: 5000,
      });
      socketRef.current = socket;

      let fallbackTimer: number | null = window.setTimeout(() => {
        if (!socket.connected) {
          pushToast({
            speaker: '통신 안내',
            title: '협동 서버 연결이 지연되어 솔로 마을로 입장했어요',
            subtitle: '잠시 후 다시 시도해 주세요.',
            accent: '#f0a24b',
          });
          socket.disconnect();
          joinGame({ name: cleanName, appearance, mode: 'solo' });
        }
      }, 4000);

      socket.on('connect', () => {
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        setConnected(true);
        const sid = socket.id || uid('net');
        setMyId(sid);
        socket.emit('room:join', {
          roomCode: requestedCode?.trim().toUpperCase() || '',
          name: cleanName,
          appearance,
        });
      });

      socket.on('room:snapshot', (snap: RoomSnapshot) => {
        const sid = socket.id || myId;
        setMyId(sid);
        applySnapshot(snap, sid);
        setJoined(true);
        sound.playFanfare(false);
        pushToast({
          speaker: '마을 방송',
          title: `방 [${snap.roomCode}]에 도착했어요!`,
          subtitle: '초대 링크를 친구에게 보내 함께 이글루 마을을 지어보세요.',
          accent: '#3ec495',
        });
      });

      socket.on('player:joined', (p: PlayerState) => {
        setPlayersSynced((prev) => ({ ...prev, [p.id]: p }));
        if (p.id !== socket.id) {
          sound.playPop(540);
          pushToast({
            speaker: '마을 방송',
            title: `${p.name}님이 마을에 놀러 왔어요!`,
            accent: '#4db8e8',
          });
        }
      });

      socket.on('player:left', ({ id }: { id: string }) => {
        setPlayersSynced((prev) => {
          const copy = { ...prev };
          const leaver = copy[id];
          delete copy[id];
          if (leaver) {
            pushToast({
              speaker: '마을 방송',
              title: `${leaver.name}님이 마을을 떠났어요.`,
              accent: '#988c80',
            });
          }
          return copy;
        });
      });

      socket.on('player:moved', (p: Partial<PlayerState> & { id: string }) => {
        if (p.id === socket.id) return;
        const existing = playersRef.current[p.id];
        if (existing) {
          playersRef.current[p.id] = { ...existing, ...p };
        }
      });

      socket.on('player:updated', (p: PlayerState) => {
        if (p.id === socket.id) {
          localPlayerRef.current.carrying = p.carrying;
          localPlayerRef.current.emote = p.emote;
          localPlayerRef.current.chat = p.chat;
          localPlayerRef.current.snowHitUntil = p.snowHitUntil;
          localPlayerRef.current.sitting = p.sitting;
        }
        setPlayersSynced((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] || p), ...p } }));
      });

      socket.on('snowball:upserted', (ball: SnowballState) => {
        const idx = snowballsRef.current.findIndex((b) => b.id === ball.id);
        if (idx >= 0) {
          const cur = snowballsRef.current[idx];
          const isLocalPushing = localPlayerRef.current.pushingSnowballId === ball.id;
          const merged: SnowballState = isLocalPushing
            ? { ...cur, radius: Math.max(cur.radius, ball.radius), pushers: ball.pushers }
            : ball;
          const next = [...snowballsRef.current];
          next[idx] = merged;
          snowballsRef.current = next;
          setSnowballs(next);
        } else {
          setSnowballsSynced((prev) => [...prev, ball]);
        }
      });

      socket.on('snowball:removed', ({ id }: { id: string }) => {
        setSnowballsSynced((prev) => prev.filter((b) => b.id !== id));
      });

      socket.on('snowman:created', (sm: SnowmanState) => {
        setSnowmenSynced((prev) => [...prev.filter((s) => s.id !== sm.id), sm]);
        sound.playFanfare(sm.rating === 3);
        hapticTap([20, 40, 30]);
        const isGiant = sm.tiers[0].radius >= 1.25;
        pushToast({
          speaker: isGiant ? '초대형 눈사람' : '눈사람',
          title: `${sm.creatorName}님의 눈사람 완성! (${sm.ratingLabel})`,
          subtitle: `"${sm.dialogue}"`,
          accent: '#eb7055',
        });
      });

      socket.on('snowman:updated', (sm: SnowmanState) => {
        setSnowmenSynced((prev) => prev.map((s) => (s.id === sm.id ? sm : s)));
      });

      socket.on('snowman:removed', ({ id }: { id: string }) => {
        setSnowmenSynced((prev) => prev.filter((s) => s.id !== id));
      });

      socket.on('placedBlock:added', (pb: PlacedSnowBlock) => {
        setPlacedBlocksSynced((prev) => {
          const next = [...prev.filter((b) => b.id !== pb.id), pb];
          sound.playBlockPlace(next.length);
          if (next.length > 0 && next.length % 15 === 0) {
            pushToast({
              speaker: '이글루 DIY',
              title: `마을 눈 블록 ${next.length}개 적립!`,
              subtitle: `${pb.builderName}님이 ${BLOCK_SHAPE_META[pb.shape].name}을(를) 쌓았어요.`,
              accent: '#3ec495',
            });
          }
          return next;
        });
      });

      socket.on('placedBlock:removed', ({ id }: { id: string }) => {
        setPlacedBlocksSynced((prev) => prev.filter((b) => b.id !== id));
      });

      socket.on('guide:added', (guide: IglooGuide) => {
        setIglooGuidesSynced((prev) => [...prev.filter((g) => g.id !== guide.id), guide]);
        sound.playPop(480);
        pushToast({
          speaker: '이글루 DIY',
          title: `${guide.label} 바닥 가이드가 그려졌어요!`,
          subtitle: '원하는 각도와 모양으로 자유롭게 쌓아보세요.',
          accent: '#4db8e8',
        });
      });

      socket.on('blocks:synced', (blocks: GroundSnowBlock[]) => {
        snowBlocksRef.current = blocks;
        setSnowBlocks(blocks);
      });

      socket.on('props:synced', (nextProps: WorldPropItem[]) => {
        propsRef.current = nextProps;
        setProps(nextProps);
      });

      socket.on('snowball:thrown', (tb: ThrownSnowball) => {
        thrownRef.current = [...thrownRef.current, tb];
        setThrownSnowballs([...thrownRef.current]);
        sound.playPop(560);
      });

      socket.on('world:time', ({ timeOfDay: t }: { timeOfDay: TimeOfDay }) => {
        setTimeOfDayState(t);
      });

      socket.on('disconnect', () => {
        setConnected(false);
      });
    },
    [
      applySnapshot,
      myId,
      pushToast,
      setIglooGuidesSynced,
      setPlacedBlocksSynced,
      setPlayersSynced,
      setSnowballsSynced,
      setSnowmenSynced,
      spawnStarterDemo,
    ]
  );

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const setTimeOfDay = useCallback(
    (t: TimeOfDay) => {
      setTimeOfDayState(t);
      sound.playPop(460);
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('world:time', { timeOfDay: t });
      }
    },
    [mode]
  );

  const updateLocalCarrying = useCallback(
    (carrying: CarryItem | null) => {
      localPlayerRef.current.carrying = carrying;
      setPlayersSynced((prev) => ({
        ...prev,
        [localPlayerRef.current.id]: { ...localPlayerRef.current },
      }));
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('player:carry', { carrying });
      }
    },
    [mode, setPlayersSynced]
  );

  const syncLocalPlayerTransform = useCallback(
    (
      x: number,
      y: number,
      z: number,
      rotY: number,
      speed: number,
      pushingSnowballId: string | null
    ) => {
      const me = localPlayerRef.current;
      me.x = x;
      me.y = y;
      me.z = z;
      me.rotY = rotY;
      me.speed = speed;
      me.pushingSnowballId = pushingSnowballId;
      if (speed > 0.15) me.sitting = false;
      playersRef.current[me.id] = me;

      if (mode === 'online' && socketRef.current?.connected) {
        const now = performance.now();
        if (now - lastNetMoveRef.current > 55) {
          lastNetMoveRef.current = now;
          socketRef.current.emit('player:move', {
            x,
            y,
            z,
            rotY,
            speed,
            pushingSnowballId,
            sitting: me.sitting,
          });
        }
      }
    },
    [mode]
  );

  const syncSnowballPush = useCallback(
    (ball: SnowballState) => {
      if (mode === 'online' && socketRef.current?.connected) {
        const now = performance.now();
        const prev = lastBallEmitRef.current[ball.id] || 0;
        if (now - prev > 65) {
          lastBallEmitRef.current[ball.id] = now;
          socketRef.current.emit('snowball:update', ball);
        }
      }
    },
    [mode]
  );

  const syncMeltStep = useCallback((nextBalls: SnowballState[], nextSnowmen: SnowmanState[]) => {
    snowballsRef.current = nextBalls;
    setSnowballs(nextBalls);
    snowmenRef.current = nextSnowmen;
    setSnowmen(nextSnowmen);
  }, []);

  const rotatePlacement = useCallback((deltaDeg: number) => {
    sound.unlock();
    hapticTap(8);
    placementRef.current.rotOffset += (deltaDeg * Math.PI) / 180;
    const deg = ((Math.round((placementRef.current.rotOffset * 180) / Math.PI) % 360) + 360) % 360;
    setPlacementUI((prev) => ({ ...prev, rotDeg: deg }));
  }, []);

  const tiltPlacement = useCallback((deltaDeg: number) => {
    sound.unlock();
    hapticTap(8);
    const nextRad = Math.max(-0.9, Math.min(1.25, placementRef.current.tiltX + (deltaDeg * Math.PI) / 180));
    placementRef.current.tiltX = nextRad;
    setPlacementUI((prev) => ({ ...prev, tiltDeg: Math.round((nextRad * 180) / Math.PI) }));
  }, []);

  const setTiltPreset = useCallback((deg: number) => {
    sound.unlock();
    hapticTap(10);
    const rad = (deg * Math.PI) / 180;
    placementRef.current.tiltX = rad;
    setPlacementUI((prev) => ({ ...prev, tiltDeg: deg }));
  }, []);

  const adjustHeightPlacement = useCallback((deltaMeters: number) => {
    sound.unlock();
    hapticTap(8);
    const nextH = Math.max(0, Math.min(4.5, +(placementRef.current.heightOffset + deltaMeters).toFixed(2)));
    placementRef.current.heightOffset = nextH;
    setPlacementUI((prev) => ({ ...prev, heightOffset: nextH }));
  }, []);

  const toggleSnapAssist = useCallback(() => {
    hapticTap(10);
    const next = !placementRef.current.snapAssist;
    placementRef.current.snapAssist = next;
    setPlacementUI((prev) => ({ ...prev, snapAssist: next }));
  }, []);

  const resetPlacementAngles = useCallback(() => {
    hapticTap(10);
    placementRef.current.rotOffset = 0;
    placementRef.current.tiltX = 0;
    placementRef.current.heightOffset = 0;
    setPlacementUI((prev) => ({ ...prev, rotDeg: 0, tiltDeg: 0, heightOffset: 0 }));
  }, []);

  const recenterCamera = useCallback(() => {
    hapticTap(10);
    cameraYawRef.current = localPlayerRef.current.rotY + Math.PI;
    cameraZoomRef.current = 1;
  }, []);

  const changeHeldBlockShape = useCallback(
    (shape: BlockShape) => {
      sound.playPop(520);
      hapticTap(10);
      placementRef.current.selectedShape = shape;
      setPlacementUI((prev) => ({ ...prev, selectedShape: shape }));
      if (localPlayerRef.current.carrying?.kind === 'snowblock') {
        updateLocalCarrying({ kind: 'snowblock', shape });
      }
    },
    [updateLocalCarrying]
  );

  const carveSnowball = useCallback(
    (ballId: string, shape: BlockShape) => {
      const ball = snowballsRef.current.find((b) => b.id === ballId);
      setCarveModalBallId(null);
      if (!ball || ball.radius < CARVE_MIN_RADIUS) return;

      const count = getBlocksFromSnowballRadius(ball.radius);
      const me = localPlayerRef.current;
      placementRef.current.selectedShape = shape;
      setPlacementUI((prev) => ({ ...prev, selectedShape: shape }));

      const putInHands = !me.carrying;
      const groundCount = putInHands ? Math.max(0, count - 1) : count;

      const newBlocks: GroundSnowBlock[] = [];
      for (let i = 0; i < groundCount; i++) {
        const angle = (i / Math.max(1, groundCount)) * Math.PI * 2 + 0.35;
        const dist = groundCount === 1 ? 0.35 : 0.68;
        newBlocks.push({
          id: uid('blk'),
          shape,
          x: ball.x + Math.cos(angle) * dist,
          z: ball.z + Math.sin(angle) * dist,
          rotY: Math.random() * Math.PI,
          createdAt: Date.now(),
        });
      }

      sound.playPop(340);
      hapticTap([16, 24, 16]);

      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('snowball:compress', {
          ballId: ball.id,
          blocks: newBlocks,
        });
      } else {
        setSnowballsSynced((prev) => prev.filter((b) => b.id !== ball.id));
        if (newBlocks.length > 0) {
          setSnowBlocksSynced((prev) => [...prev, ...newBlocks]);
        }
      }

      if (putInHands) {
        updateLocalCarrying({ kind: 'snowblock', shape });
      }

      pushToast({
        speaker: '이글루 DIY',
        title: `${BLOCK_SHAPE_META[shape].name} ${count}개 조각 완료!`,
        subtitle:
          count > 1
            ? `1개는 손에 들었고, ${groundCount}개는 친구도 쓰도록 땅에 놓였어요.`
            : '회전·기울기·높이를 자유롭게 조절해 쌓아보세요.',
        accent: '#3ec495',
      });
    },
    [mode, pushToast, setSnowBlocksSynced, setSnowballsSynced, updateLocalCarrying]
  );

  const undoNearestPlacedBlock = useCallback(() => {
    const me = localPlayerRef.current;
    let best: PlacedSnowBlock | null = null;
    let bestD = 3.4;
    for (const pb of placedBlocksRef.current) {
      const d = Math.hypot(pb.x - me.x, pb.z - me.z);
      if (d < bestD) {
        bestD = d;
        best = pb;
      }
    }
    if (!best) {
      pushToast({
        speaker: '이글루 DIY',
        title: '가까이 회수할 눈 블록이 없어요.',
        accent: '#8a8279',
      });
      return;
    }

    sound.playPop(380);
    hapticTap(14);
    if (mode === 'online' && socketRef.current?.connected) {
      socketRef.current.emit('placedBlock:remove', { id: best.id });
    } else {
      setPlacedBlocksSynced((prev) => prev.filter((b) => b.id !== best!.id));
    }

    if (!me.carrying) {
      updateLocalCarrying({ kind: 'snowblock', shape: best.shape });
    } else {
      const groundBlk: GroundSnowBlock = {
        id: uid('blk'),
        shape: best.shape,
        x: best.x,
        z: best.z,
        rotY: best.rotY,
        createdAt: Date.now(),
      };
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('block:drop', groundBlk);
      } else {
        setSnowBlocksSynced((prev) => [...prev, groundBlk]);
      }
    }
    pushToast({
      speaker: '이글루 DIY',
      title: '눈 블록을 다시 회수했어요.',
      accent: '#4db8e8',
    });
  }, [mode, pushToast, setPlacedBlocksSynced, setSnowBlocksSynced, updateLocalCarrying]);

  const placeIglooGuide = useCallback(
    (size: IglooSize): boolean => {
      const me = localPlayerRef.current;
      const radius = size === 'party' ? 3.5 : 2.5;
      const gx = me.x + Math.sin(me.rotY) * (radius + 1.3);
      const gz = me.z + Math.cos(me.rotY) * (radius + 1.3);

      if (Math.hypot(gx, gz) < 6.0 || Math.hypot(gx, gz) > 42) {
        pushToast({
          speaker: '이글루 DIY',
          title: '넓은 눈밭으로 조금 더 이동해 주세요!',
          accent: '#f0a24b',
        });
        return false;
      }

      const guide: IglooGuide = {
        id: uid('guide'),
        x: gx,
        z: gz,
        radius,
        size,
        label: size === 'party' ? '대형 파티 이글루 가이드' : '아담한 이글루 가이드',
      };

      sound.playPop(500);
      hapticTap(16);
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('guide:add', guide);
      } else {
        setIglooGuidesSynced((prev) => [...prev, guide]);
        pushToast({
          speaker: '이글루 DIY',
          title: `${guide.label}를 바닥에 그렸어요!`,
          subtitle: '선을 따라 원하는 각도와 모양으로 블록을 쌓아보세요.',
          accent: '#3ec495',
        });
      }
      return true;
    },
    [mode, pushToast, setIglooGuidesSynced]
  );

  const dropCarrying = useCallback(() => {
    const me = localPlayerRef.current;
    if (!me.carrying) return;
    const fx = me.x + Math.sin(me.rotY) * 0.95;
    const fz = me.z + Math.cos(me.rotY) * 0.95;

    if (me.carrying.kind === 'snowblock') {
      const blk: GroundSnowBlock = {
        id: uid('blk'),
        shape: me.carrying.shape,
        x: fx,
        z: fz,
        rotY: me.rotY,
        createdAt: Date.now(),
      };
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('block:drop', blk);
      } else {
        setSnowBlocksSynced((prev) => [...prev, blk]);
      }
    } else if (me.carrying.kind === 'prop') {
      const prop: WorldPropItem = {
        id: uid('prop'),
        propType: me.carrying.propType,
        x: fx,
        z: fz,
      };
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('prop:drop', prop);
      } else {
        setPropsSynced((prev) => [...prev, prop]);
      }
    } else if (me.carrying.kind === 'snowball') {
      const sb: SnowballState = {
        id: uid('sb'),
        x: fx,
        z: fz,
        vx: 0,
        vz: 0,
        radius: me.carrying.radius,
        rotX: 0,
        rotZ: 0,
        pushers: [],
        lastRolledAt: Date.now(),
        updatedAt: Date.now(),
      };
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('snowball:create', sb);
      } else {
        setSnowballsSynced((prev) => [...prev, sb]);
      }
    }

    updateLocalCarrying(null);
    sound.playPop(340);
  }, [mode, setPropsSynced, setSnowBlocksSynced, setSnowballsSynced, updateLocalCarrying]);

  const sendEmote = useCallback(
    (emoteType: EmoteType) => {
      sound.unlock();
      sound.playChatter(3);
      hapticTap(12);
      const until = Date.now() + 3600;
      localPlayerRef.current.emote = { type: emoteType, until };
      if (emoteType === 'sit') {
        localPlayerRef.current.sitting = !localPlayerRef.current.sitting;
      }
      setPlayersSynced((prev) => ({
        ...prev,
        [localPlayerRef.current.id]: { ...localPlayerRef.current },
      }));
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('player:emote', {
          type: emoteType,
          sitting: localPlayerRef.current.sitting,
        });
      }
    },
    [mode, setPlayersSynced]
  );

  const sendChat = useCallback(
    (text: string) => {
      const clean = text.trim().slice(0, 48);
      if (!clean) return;
      sound.unlock();
      sound.playChatter(Math.min(6, Math.ceil(clean.length / 3)));
      const until = Date.now() + 5000;
      localPlayerRef.current.chat = { text: clean, until };
      setPlayersSynced((prev) => ({
        ...prev,
        [localPlayerRef.current.id]: { ...localPlayerRef.current },
      }));
      if (mode === 'online' && socketRef.current?.connected) {
        socketRef.current.emit('player:chat', { text: clean });
      }
    },
    [mode, setPlayersSynced]
  );

  const triggerPrimaryAction = useCallback(() => {
    sound.unlock();
    const action = contextActionRef.current;
    const me = localPlayerRef.current;

    switch (action.type) {
      case 'make_snowball': {
        const fx = me.x + Math.sin(me.rotY) * 0.95;
        const fz = me.z + Math.cos(me.rotY) * 0.95;
        const now = Date.now();
        const ball: SnowballState = {
          id: uid('sb'),
          x: fx,
          z: fz,
          vx: 0,
          vz: 0,
          radius: 0.25,
          rotX: 0,
          rotZ: 0,
          pushers: [],
          lastRolledAt: now,
          updatedAt: now,
        };
        sound.playPop(440);
        hapticTap(15);
        if (mode === 'online' && socketRef.current?.connected) {
          socketRef.current.emit('snowball:create', ball);
        } else {
          setSnowballsSynced((prev) => [...prev.slice(-22), ball]);
        }
        break;
      }

      case 'merge_snowman': {
        const b1 = snowballsRef.current.find((b) => b.id === action.targetId);
        const b2 = snowballsRef.current.find((b) => b.id === action.secondaryTargetId);
        if (!b1 || !b2) return;
        const [bottom, top] = b1.radius >= b2.radius ? [b1, b2] : [b2, b1];
        const tiers = [{ radius: bottom.radius }, { radius: top.radius }];
        const evalRes = evaluateSnowman(tiers);
        const isGiant = bottom.radius >= 1.25;
        const snowman: SnowmanState = {
          id: uid('sm'),
          x: bottom.x,
          z: bottom.z,
          rotY: Math.atan2(me.x - bottom.x, me.z - bottom.z),
          tiers,
          meltScale: 1.0,
          rating: evalRes.rating,
          ratingLabel: isGiant ? `초대형 ${evalRes.ratingLabel}` : evalRes.ratingLabel,
          dialogue: isGiant ? '우와! 내가 스노우타운에서 제일 거대한 눈사람이야!' : evalRes.dialogue,
          props: [],
          scarfColor: me.appearance.scarfColor,
          hatColor: me.appearance.hatColor,
          creatorName: me.name,
          createdAt: Date.now(),
        };
        hapticTap([20, 40, 30]);
        if (mode === 'online' && socketRef.current?.connected) {
          socketRef.current.emit('snowman:create', {
            snowman,
            removeBallIds: [b1.id, b2.id],
          });
        } else {
          setSnowballsSynced((prev) => prev.filter((b) => b.id !== b1.id && b.id !== b2.id));
          setSnowmenSynced((prev) => [...prev, snowman]);
          sound.playFanfare(snowman.rating === 3 || isGiant);
          pushToast({
            speaker: isGiant ? '초대형 눈사람' : '눈사람',
            title: `${snowman.ratingLabel} 완성!`,
            subtitle: `"${snowman.dialogue}" (시간이 지나면 서서히 녹아요)`,
            accent: '#eb7055',
          });
        }
        break;
      }

      case 'carve_block': {
        if (!action.targetId) return;
        sound.playPop(460);
        hapticTap(12);
        setCarveModalBallId(action.targetId);
        break;
      }

      case 'place_free_block': {
        if (me.carrying?.kind !== 'snowblock') return;
        const p = placementRef.current;
        const newBlock: PlacedSnowBlock = {
          id: uid('pb'),
          shape: me.carrying.shape,
          x: p.previewX,
          y: p.previewY,
          z: p.previewZ,
          rotY: p.previewRotY,
          tiltX: p.previewTiltX,
          builderName: me.name,
          createdAt: Date.now(),
        };
        hapticTap(20);
        if (mode === 'online' && socketRef.current?.connected) {
          socketRef.current.emit('placedBlock:add', newBlock);
          updateLocalCarrying(null);
        } else {
          setPlacedBlocksSynced((prev) => {
            const next = [...prev, newBlock];
            sound.playBlockPlace(next.length);
            if (next.length % 10 === 0) {
              pushToast({
                speaker: '이글루 DIY',
                title: `눈 블록 ${next.length}개 쌓기 달성!`,
                subtitle: '근사한 이글루가 되어가고 있어요.',
                accent: '#3ec495',
              });
            }
            return next;
          });
          updateLocalCarrying(null);
        }
        break;
      }

      case 'pickup_block': {
        const blk = snowBlocksRef.current.find((b) => b.id === action.targetId);
        if (!blk) return;
        sound.playPop(480);
        hapticTap(14);
        if (mode === 'online' && socketRef.current?.connected) {
          socketRef.current.emit('block:pickup', { blockId: blk.id });
        } else {
          setSnowBlocksSynced((prev) => prev.filter((b) => b.id !== blk.id));
        }
        placementRef.current.selectedShape = blk.shape;
        setPlacementUI((prev) => ({ ...prev, selectedShape: blk.shape }));
        updateLocalCarrying({ kind: 'snowblock', shape: blk.shape });
        break;
      }

      case 'pickup_prop': {
        const item = propsRef.current.find((p) => p.id === action.targetId);
        if (!item) return;
        sound.playPop(580);
        hapticTap(12);
        if (mode === 'online' && socketRef.current?.connected) {
          socketRef.current.emit('prop:pickup', { propId: item.id });
        } else {
          setPropsSynced((prev) => prev.filter((p) => p.id !== item.id));
          window.setTimeout(() => {
            setPropsSynced((prev) => [...prev, { ...item, id: uid('prop') }]);
          }, 18000);
        }
        updateLocalCarrying({ kind: 'prop', propType: item.propType });
        break;
      }

      case 'decorate_snowman': {
        const sm = snowmenRef.current.find((s) => s.id === action.targetId);
        if (!sm || me.carrying?.kind !== 'prop') return;
        const propType: PropType = me.carrying.propType;
        const nextProps = sm.props.includes(propType) ? sm.props : [...sm.props, propType];
        const updated: SnowmanState = {
          ...sm,
          props: nextProps,
          scarfColor: propType === 'scarf' ? me.appearance.scarfColor : sm.scarfColor,
          hatColor: propType === 'beanie' ? me.appearance.hatColor : sm.hatColor,
        };
        sound.playFanfare(false);
        hapticTap(18);
        if (mode === 'online' && socketRef.current?.connected) {
          socketRef.current.emit('snowman:decorate', updated);
        } else {
          setSnowmenSynced((prev) => prev.map((s) => (s.id === sm.id ? updated : s)));
        }
        updateLocalCarrying(null);
        pushToast({
          speaker: '눈사람',
          title: `${PROP_META[propType].label} 장착 완료!`,
          subtitle: '훨씬 더 귀여워졌어! 고마워~',
          accent: '#f08c4b',
        });
        break;
      }

      case 'pickup_snowball': {
        const ball = snowballsRef.current.find((b) => b.id === action.targetId);
        if (!ball) return;
        sound.playPop(500);
        hapticTap(12);
        if (mode === 'online' && socketRef.current?.connected) {
          socketRef.current.emit('snowball:remove', { id: ball.id });
        } else {
          setSnowballsSynced((prev) => prev.filter((b) => b.id !== ball.id));
        }
        updateLocalCarrying({ kind: 'snowball', radius: ball.radius });
        break;
      }

      case 'throw_snowball': {
        if (me.carrying?.kind !== 'snowball') return;
        const speed = 11.5;
        const tb: ThrownSnowball = {
          id: uid('tb'),
          fromId: me.id,
          x: me.x + Math.sin(me.rotY) * 0.6,
          y: 1.05,
          z: me.z + Math.cos(me.rotY) * 0.6,
          vx: Math.sin(me.rotY) * speed,
          vy: 3.4,
          vz: Math.cos(me.rotY) * speed,
          createdAt: Date.now(),
        };
        sound.playPop(640);
        hapticTap(14);
        updateLocalCarrying(null);
        if (mode === 'online' && socketRef.current?.connected) {
          socketRef.current.emit('snowball:throw', tb);
        } else {
          thrownRef.current = [...thrownRef.current, tb];
          setThrownSnowballs([...thrownRef.current]);
        }
        break;
      }

      case 'drop_item': {
        dropCarrying();
        break;
      }
    }
  }, [
    dropCarrying,
    mode,
    pushToast,
    setPlacedBlocksSynced,
    setPropsSynced,
    setSnowBlocksSynced,
    setSnowballsSynced,
    setSnowmenSynced,
    updateLocalCarrying,
  ]);

  return (
    <GameContext.Provider
      value={{
        joined,
        mode,
        connected,
        roomCode,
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
        contextAction,
        toasts,
        photoMode,
        carveModalBallId,
        placementUI,
        joyRef,
        cameraYawRef,
        cameraZoomRef,
        localPlayerRef,
        snowballsRef,
        trailsRef,
        thrownRef,
        playersRef,
        snowmenRef,
        placedBlocksRef,
        iglooGuidesRef,
        snowBlocksRef,
        propsRef,
        placementRef,
        joinGame,
        setTimeOfDay,
        setContextAction,
        setPhotoMode,
        setCarveModalBallId,
        pushToast,
        triggerPrimaryAction,
        carveSnowball,
        rotatePlacement,
        tiltPlacement,
        setTiltPreset,
        adjustHeightPlacement,
        toggleSnapAssist,
        resetPlacementAngles,
        changeHeldBlockShape,
        undoNearestPlacedBlock,
        placeIglooGuide,
        recenterCamera,
        sendEmote,
        sendChat,
        dropCarrying,
        syncLocalPlayerTransform,
        syncSnowballPush,
        syncMeltStep,
        addSnowTrail,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
