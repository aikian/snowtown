import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createRealtimeClient, RealtimeClient } from '../lib/realtimeClient';
import {
  AttachMode,
  BirthdayMessage,
  BlockPlacementState,
  BlockShape,
  CarryItem,
  ContextAction,
  EmoteType,
  GlobalStats,
  GroundSnowBlock,
  IglooGuide,
  IglooSize,
  NetworkMode,
  PlacedSnowBlock,
  PlayerAppearance,
  PlayerState,
  PropType,
  QueueState,
  RoomSnapshot,
  SnowballState,
  SnowDrawDot,
  SnowmanState,
  ThrownSnowball,
  TimeOfDay,
  ToastMessage,
  WorldPropItem,
} from '../types/game';
import { BLOCK_SHAPE_META, BLOCK_UNIT, CARVE_MIN_RADIUS, getBlocksFromSnowballRadius } from '../utils/blockShapes';
import { evaluateSnowman, getInitialWorldProps, PLAZA_RADIUS, PROP_META } from '../utils/worldData';
import { makeShowcaseIgloo } from '../utils/showcaseIgloo';
import { sound } from '../utils/sound';
import { hapticTap } from '../utils/haptic';
import { emitSnowVfx } from '../components/scene/SnowVfxSystem';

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

export interface CameraJuiceState {
  trauma: number;
  fovPunch: number;
  jumpRequested: boolean;
  squashY: number;
  squashVel: number;
  knockVx: number;
  knockVy: number;
  knockVz: number;
}

export interface AdPopupPayload {
  id: string;
  source: 'billboard' | 'balloon' | 'blimp';
  kind?: 'ad' | 'leaderboard' | 'stats' | 'birthday';
  badge: string;
  headline: string;
  subline: string;
  cta?: string;
  imageUrl?: string;
  accent?: string;
}

interface GameContextValue {
  joined: boolean;
  mode: NetworkMode;
  connected: boolean;
  connecting: boolean;
  roomCode: string;
  roomLabel: string;
  inviteToken: string;
  hostName: string;
  onlineServerPlayers: number;
  maxServerPlayers: number;
  globalStats: GlobalStats;
  birthdays: BirthdayMessage[];
  featuredBirthdayId: string | null;
  queueState: QueueState | null;
  joinError: string | null;
  p2pCount: number;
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
  nearbyPlacedBlockId: string | null;
  snowHitFlashUntil: number;
  drawMode: boolean;
  drawColor: string;
  drawSize: number;
  toasts: ToastMessage[];
  photoMode: boolean;
  carveModalBallId: string | null;
  activeAdPopup: AdPopupPayload | null;
  aboutOpen: boolean;
  placementUI: {
    rotDeg: number;
    tiltDeg: number;
    heightOffset: number;
    reachDist: number;
    snapAssist: boolean;
    selectedShape: BlockShape;
    attachMode: AttachMode;
  };

  joyRef: React.MutableRefObject<JoyInput>;
  cameraYawRef: React.MutableRefObject<number>;
  cameraPitchRef: React.MutableRefObject<number>;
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
  tapPlaceRef: React.MutableRefObject<{ ndcX: number; ndcY: number; seq: number } | null>;
  tapAdRef: React.MutableRefObject<{ ndcX: number; ndcY: number; seq: number } | null>;
  drawDotsRef: React.MutableRefObject<SnowDrawDot[]>;
  drawStrokeQueueRef: React.MutableRefObject<Array<{ ndcX: number; ndcY: number; isStart?: boolean; strokeId?: string }>>;
  juiceRef: React.MutableRefObject<CameraJuiceState>;

  joinGame: (opts: {
    name: string;
    appearance: PlayerAppearance;
    mode: NetworkMode;
    action?: 'create' | 'join';
    inviteToken?: string;
  }) => void;
  cancelQueue: () => void;
  clearJoinError: () => void;
  setTimeOfDay: (t: TimeOfDay) => void;
  setContextAction: (a: ContextAction) => void;
  setNearbyPlacedBlockId: (id: string | null) => void;
  setDrawMode: (v: boolean) => void;
  setDrawColor: (c: string) => void;
  setDrawSize: (s: number) => void;
  addDrawDot: (x: number, z: number, color: string, r?: number, strokeId?: string) => void;
  addDrawBatch: (dots: Array<{ x: number; z: number; color: string; r: number; strokeId?: string }>) => void;
  undoSnowDrawStroke: () => void;
  clearSnowDrawing: () => void;
  setPhotoMode: (v: boolean) => void;
  setCarveModalBallId: (id: string | null) => void;
  setActiveAdPopup: (ad: AdPopupPayload | null) => void;
  setBirthdays: (items: BirthdayMessage[]) => void;
  openAboutPage: () => void;
  closeAboutPage: () => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  triggerPrimaryAction: () => void;
  placeBlockAtPreview: () => void;
  carveSnowball: (ballId: string, shape: BlockShape) => void;
  rotatePlacement: (deltaDeg: number) => void;
  tiltPlacement: (deltaDeg: number) => void;
  setTiltPreset: (deg: number) => void;
  cycleTiltQuick: () => void;
  adjustHeightPlacement: (deltaMeters: number) => void;
  adjustReachPlacement: (deltaMeters: number) => void;
  nudgePlacementSide: (halfSteps: number) => void;
  nudgePlacementForward: (halfSteps: number) => void;
  cycleAttachMode: () => void;
  toggleSnapAssist: () => void;
  resetPlacementAngles: () => void;
  changeHeldBlockShape: (shape: BlockShape) => void;
  undoNearestPlacedBlock: () => void;
  placeIglooGuide: (size: IglooSize) => boolean;
  recenterCamera: () => void;
  triggerJump: () => void;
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
  reportSnowballHit: (payload: {
    targetId: string;
    fromId: string;
    vx: number;
    vz: number;
    x: number;
    y: number;
    z: number;
  }) => void;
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
      hatStyle: 'bunny',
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

export function getRealTimeOfDay(date: Date = new Date()): TimeOfDay {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 6 && hour < 16.5) return 'morning';
  if (hour >= 16.5 && hour < 19.2) return 'sunset';
  return 'night';
}

export function getApiBase() {
  return window.location.pathname.startsWith('/snowtown') ? '/snowtown' : '';
}

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [joined, setJoined] = useState(false);
  const [mode, setMode] = useState<NetworkMode>('solo');
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [roomCode, setRoomCode] = useState('SOLO');
  const [roomLabel, setRoomLabel] = useState('혼자 산책');
  const [inviteToken, setInviteToken] = useState('');
  const [hostName, setHostName] = useState('');
  const [onlineServerPlayers, setOnlineServerPlayers] = useState(0);
  const [maxServerPlayers, setMaxServerPlayers] = useState(40);
  const [globalStats, setGlobalStats] = useState<GlobalStats>({
    totalVisits: 0,
    totalPlaySeconds: 0,
    updatedAt: Date.now(),
  });
  const [birthdays, setBirthdays] = useState<BirthdayMessage[]>([]);
  const [featuredBirthdayId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const p = new URLSearchParams(window.location.search).get('bday');
    return p ? p.trim().slice(0, 32) : null;
  });
  const [queueState, setQueueState] = useState<QueueState | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [p2pCount, setP2pCount] = useState(0);
  const [myId, setMyId] = useState(() => uid('p'));
  const [timeOfDay, setTimeOfDayState] = useState<TimeOfDay>(() => getRealTimeOfDay());
  const [nearbyPlacedBlockId, setNearbyPlacedBlockId] = useState<string | null>(null);
  const [snowHitFlashUntil, setSnowHitFlashUntil] = useState<number>(0);
  const [drawMode, setDrawMode] = useState<boolean>(false);
  const [drawColor, setDrawColor] = useState<string>('#6cb8eb');
  const [drawSize, setDrawSize] = useState<number>(0.28);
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
  const [activeAdPopup, setActiveAdPopup] = useState<AdPopupPayload | null>(null);
  const [aboutOpen, setAboutOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return /\/about\/?$/.test(window.location.pathname);
  });
  const [placementUI, setPlacementUI] = useState<{
    rotDeg: number;
    tiltDeg: number;
    heightOffset: number;
    reachDist: number;
    snapAssist: boolean;
    selectedShape: BlockShape;
    attachMode: AttachMode;
  }>({
    rotDeg: 0,
    tiltDeg: 0,
    heightOffset: 0,
    reachDist: 1.85,
    snapAssist: true,
    selectedShape: 'curved',
    attachMode: 'auto',
  });
  const [contextAction, setContextAction] = useState<ContextAction>({
    type: 'make_snowball',
    label: '눈 뭉치기',
    accent: '#4db8e8',
    subtext: '굴릴수록 커져요',
  });

  const socketRef = useRef<RealtimeClient | null>(null);
  const peersRef = useRef<Map<string, { pc: RTCPeerConnection; dc?: RTCDataChannel; chain?: Promise<void>; pending?: RTCIceCandidateInit[] }>>(new Map());
  const lastSentMoveRef = useRef<{
    x: number;
    y: number;
    z: number;
    rotY: number;
    speed: number;
    pushingSnowballId: string | null;
    sitting: boolean;
  } | null>(null);
  const joyRef = useRef<JoyInput>({ x: 0, y: 0, active: false });
  const cameraYawRef = useRef<number>(0);
  const cameraPitchRef = useRef<number>(0.54);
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
    reachDist: 1.85,
    snapAssist: true,
    attachMode: 'auto',
    isSnapped: false,
    pinned: false,
    pinnedX: 0,
    pinnedY: BLOCK_UNIT.height / 2,
    pinnedZ: 0,
    pinnedRotY: 0,
    selectedShape: 'curved',
    previewX: 0,
    previewY: BLOCK_UNIT.height / 2,
    previewZ: 0,
    previewRotY: 0,
    previewTiltX: 0,
  });
  const recentPlacedRef = useRef<Array<{ x: number; y: number; z: number; at: number }>>([]);

  const moveSeqRef = useRef(Date.now());
  const tapPlaceRef = useRef<{ ndcX: number; ndcY: number; seq: number } | null>(null);
  const tapAdRef = useRef<{ ndcX: number; ndcY: number; seq: number } | null>(null);
  const drawDotsRef = useRef<SnowDrawDot[]>([]);
  const drawStrokeQueueRef = useRef<Array<{ ndcX: number; ndcY: number; isStart?: boolean; strokeId?: string }>>([]);

  const juiceRef = useRef<CameraJuiceState>({
    trauma: 0,
    fovPunch: 0,
    jumpRequested: false,
    squashY: 1,
    squashVel: 0,
    knockVx: 0,
    knockVy: 0,
    knockVz: 0,
  });

  const lastNetMoveRef = useRef<number>(0);
  const lastServerMoveRef = useRef<number>(0);
  const serverMoveDirtyRef = useRef(false);
  const lastBallEmitRef = useRef<Record<string, number>>({});
  const lastLocalPushAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    contextActionRef.current = contextAction;
  }, [contextAction]);

  // Sync /snowtown/about route with browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setAboutOpen(/\/about\/?$/.test(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openAboutPage = useCallback(() => {
    setActiveAdPopup(null);
    setAboutOpen(true);
    try {
      const base = window.location.pathname.startsWith('/snowtown') ? '/snowtown' : '';
      const targetPath = `${base}/about`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ snowtownAbout: true }, '', targetPath);
      }
    } catch {
      // Ignore history API errors in restricted contexts
    }
  }, []);

  const closeAboutPage = useCallback(() => {
    setAboutOpen(false);
    try {
      if (/\/about\/?$/.test(window.location.pathname)) {
        const base = window.location.pathname.startsWith('/snowtown') ? '/snowtown/' : '/';
        window.history.pushState({}, '', base);
      }
    } catch {
      // Ignore
    }
  }, []);

  // Automatically follow real-world local clock for sky, lighting, and atmosphere
  useEffect(() => {
    const syncClock = () => setTimeOfDayState(getRealTimeOfDay());
    syncClock();
    const timer = window.setInterval(syncClock, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const isOnline = mode === 'server' || mode === 'local';

  const setPlayersSynced = useCallback(
    (updater: (prev: Record<string, PlayerState>) => Record<string, PlayerState>) => {
      // React state가 아니라 항상 최신 위치를 가진 ref를 기준으로 갱신해야
      // 다른 플레이어·NPC가 옛 위치로 튀었다 돌아오는(두 명처럼 보이는) 현상이 없음
      const next = updater(playersRef.current);
      playersRef.current = next;
      setPlayers(next);
    },
    []
  );

  const setSnowballsSynced = useCallback((updater: (prev: SnowballState[]) => SnowballState[]) => {
    const next = updater(snowballsRef.current);
snowballsRef.current = next;
setSnowballs(next);
  }, []);

  const setSnowmenSynced = useCallback((updater: (prev: SnowmanState[]) => SnowmanState[]) => {
    const next = updater(snowmenRef.current);
snowmenRef.current = next;
setSnowmen(next);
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
    const next = updater(propsRef.current);
propsRef.current = next;
setProps(next);
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = uid('toast');
    setToasts([{ ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const addSnowTrail = useCallback((x: number, z: number, r: number) => {
    const arr = trailsRef.current;
    const last = arr[arr.length - 1];
    if (last && (last.x - x) ** 2 + (last.z - z) ** 2 < 0.14) return;
    arr.push({ x, z, r: Math.min(1.5, Math.max(0.24, r)), createdAt: performance.now() });
    if (arr.length > 160) arr.shift();
  }, []);

  const addDrawDot = useCallback(
    (x: number, z: number, color: string, r = 0.28, strokeId?: string) => {
      const arr = drawDotsRef.current;
      const last = arr[arr.length - 1];
      if (last && last.strokeId === strokeId && (last.x - x) ** 2 + (last.z - z) ** 2 < (r * 0.28) ** 2) return;
      const dot: SnowDrawDot = {
        id: uid('dr'),
        strokeId,
        x: Math.round(x * 100) / 100,
        z: Math.round(z * 100) / 100,
        color,
        r,
        createdAt: Date.now(),
      };
      arr.push(dot);
      if (arr.length > 1800) arr.shift();
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('snowdraw:dot', dot);
      }
    },
    [isOnline]
  );

  const addDrawBatch = useCallback(
    (dots: Array<{ x: number; z: number; color: string; r: number; strokeId?: string }>) => {
      if (dots.length === 0) return;
      const arr = drawDotsRef.current;
      const now = Date.now();
      const created: SnowDrawDot[] = [];
      for (const item of dots) {
        const dot: SnowDrawDot = {
          id: uid('dr'),
          strokeId: item.strokeId,
          x: Math.round(item.x * 100) / 100,
          z: Math.round(item.z * 100) / 100,
          color: item.color,
          r: item.r,
          createdAt: now,
        };
        arr.push(dot);
        created.push(dot);
      }
      if (arr.length > 1800) {
        arr.splice(0, arr.length - 1800);
      }
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('snowdraw:batch', created);
      }
    },
    [isOnline]
  );

  const undoSnowDrawStroke = useCallback(() => {
    const arr = drawDotsRef.current;
    if (arr.length === 0) return;
    const lastStrokeId = arr[arr.length - 1].strokeId;
    sound.playUiTick(520);
    if (lastStrokeId) {
      drawDotsRef.current = arr.filter((d) => d.strokeId !== lastStrokeId);
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('snowdraw:undo', { strokeId: lastStrokeId });
      }
    } else {
      drawDotsRef.current = arr.slice(0, -1);
    }
  }, [isOnline]);

  const clearSnowDrawing = useCallback(() => {
    drawDotsRef.current = [];
    sound.playUiTick(480);
    if (isOnline && socketRef.current?.connected) {
      socketRef.current.emit('snowdraw:clear');
    }
  }, [isOnline]);

  const cleanupPeers = useCallback(() => {
    for (const entry of peersRef.current.values()) {
      try {
        entry.dc?.close();
        entry.pc.close();
      } catch {
        // ignore
      }
    }
    peersRef.current.clear();
    setP2pCount(0);
  }, []);

  const refreshP2pCount = useCallback(() => {
    let open = 0;
    for (const entry of peersRef.current.values()) {
      if (entry.dc && entry.dc.readyState === 'open') open++;
    }
    setP2pCount(open);
  }, []);

  // Direct LAN WebRTC P2P DataChannel setup for Same Wi-Fi / Hotspot mode!
  const setupWebRtcPeer = useCallback(
    (remoteId: string, initiator: boolean, socket: RealtimeClient) => {
      if (typeof RTCPeerConnection === 'undefined') return;
      if (peersRef.current.has(remoteId)) return;
      try {
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        const entry: { pc: RTCPeerConnection; dc?: RTCDataChannel; chain?: Promise<void>; pending?: RTCIceCandidateInit[] } = { pc, pending: [] };
        peersRef.current.set(remoteId, entry);

        const attachChannel = (dc: RTCDataChannel) => {
          entry.dc = dc;
          dc.onopen = () => refreshP2pCount();
          dc.onclose = () => refreshP2pCount();
          dc.onmessage = (ev) => {
            try {
              const msg = JSON.parse(ev.data);
              const cur = playersRef.current[remoteId] as (PlayerState & { seq?: number }) | undefined;
              if (msg.type === 'move' && cur) {
                if (msg.data?.seq && cur.seq && msg.data.seq <= cur.seq) return; // 순서 뒤바뀐 패킷 무시
                playersRef.current[remoteId] = { ...cur, ...msg.data };
              }
            } catch {
              // ignore malformed packet
            }
          };
        };

        if (initiator) {
          const dc = pc.createDataChannel('snowtown-lan', { ordered: false, maxRetransmits: 0 });
          attachChannel(dc);
          pc.createOffer()
            .then((offer) => pc.setLocalDescription(offer))
            .then(() => {
              socket.emit('webrtc:signal', { to: remoteId, data: { sdp: pc.localDescription } });
            })
            .catch(() => {});
        } else {
          pc.ondatachannel = (ev) => attachChannel(ev.channel);
        }

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            socket.emit('webrtc:signal', { to: remoteId, data: { candidate: ev.candidate } });
          }
        };
      } catch {
        // Fallback smoothly to Socket.IO relay
      }
    },
    [refreshP2pCount]
  );

  const applySnapshot = useCallback(
    (snap: RoomSnapshot, selfId?: string) => {
      setRoomCode(snap.roomCode);
      setRoomLabel(
        snap.roomLabel ||
          (snap.networkMode === 'local'
            ? '같은 네트워크 방'
            : snap.roomCode === 'OPEN'
              ? '1번 방'
              : /^OPEN-(\d+)$/.test(snap.roomCode)
                ? `${snap.roomCode.replace('OPEN-', '')}번 방`
                : '1번 방')
      );
      setInviteToken(snap.inviteToken || '');
      setHostName(snap.hostName || '');
      setMode(snap.networkMode || 'server');
      setOnlineServerPlayers(snap.onlineServerPlayers ?? 0);
      setMaxServerPlayers(snap.maxServerPlayers ?? 40);
      if (snap.globalStats) {
        setGlobalStats(snap.globalStats);
      }
      if (Array.isArray(snap.birthdays)) {
        setBirthdays(snap.birthdays);
      }
      // 스냅샷 갱신 시에도 NPC 현재 위치를 유지 (집으로 순간이동 방지)
      const keptNpcs: Record<string, PlayerState> = {};
      for (const [id, pl] of Object.entries(playersRef.current)) {
        if (id.startsWith('npc-')) keptNpcs[id] = pl;
      }
      const mergedPlayers = { ...snap.players, ...keptNpcs };
      playersRef.current = mergedPlayers;
      setPlayers(mergedPlayers);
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
      drawDotsRef.current = snap.drawDots || [];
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
        z: 14.2,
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
        z: 14.5,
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
    const withShowcase = [...starterPlaced, ...(makeShowcaseIgloo(now) as PlacedSnowBlock[])];
    placedBlocksRef.current = withShowcase;
    setPlacedBlocks(withShowcase);

    const starterGroundBlocks: GroundSnowBlock[] = [
      { id: uid('blk'), shape: 'curved', x: -7.2, z: -6.8, rotY: 0.3, createdAt: now },
      { id: uid('blk'), shape: 'slope', x: -6.5, z: -7.5, rotY: 1.0, createdAt: now },
      { id: uid('blk'), shape: 'arch', x: -7.6, z: -5.9, rotY: 0.7, createdAt: now },
    ];
    snowBlocksRef.current = starterGroundBlocks;
    setSnowBlocks(starterGroundBlocks);
  }, []);

  const cancelQueue = useCallback(() => {
    socketRef.current?.emit('queue:leave');
    socketRef.current?.disconnect();
    setQueueState(null);
    setConnecting(false);
    setConnected(false);
  }, []);

  const clearJoinError = useCallback(() => setJoinError(null), []);

  const joinGame = useCallback(
    ({
      name,
      appearance,
      mode: chosenMode,
      action = 'create',
      inviteToken: reqInvite,
    }: {
      name: string;
      appearance: PlayerAppearance;
      mode: NetworkMode;
      action?: 'create' | 'join';
      inviteToken?: string;
    }) => {
      sound.unlock();
      hapticTap(18);
      setJoinError(null);
      setQueueState(null);
      const cleanName = name.trim() || '눈토끼';

      if (chosenMode === 'solo') {
        // 100% local on-device execution — zero server connection or server CPU/RAM usage!
        if (socketRef.current) {
          socketRef.current.disconnect();
          socketRef.current = null;
        }
        cleanupPeers();
        setMode('solo');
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
        setInviteToken('');
        setHostName(cleanName);
        setConnected(false);
        const initialProps = getInitialWorldProps();
        propsRef.current = initialProps;
        setProps(initialProps);
        drawDotsRef.current = [];
        spawnStarterDemo();
        setJoined(true);
        pushToast({
          speaker: '로컬 산책 모드',
          title: `${cleanName}님, 내 기기에서 바로 스노우타운을 열었어요!`,
          subtitle: '서버 없이 내 기기 자원으로 쾌적하게 눈사람·이글루·눈 그림을 즐겨요.',
          accent: '#3ec495',
        });
        sound.playFanfare(false);
        return;
      }

      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      cleanupPeers();
      setMode(chosenMode);
      setConnecting(true);

      // Native WebSocket directly to Cloudflare Workers + Durable Objects (0ms Hibernation wakeup!)
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsBase = window.location.pathname.startsWith('/snowtown')
        ? `${wsProto}//${window.location.host}/snowtown/ws`
        : `${wsProto}//${window.location.host}/ws`;

      let hasJoinedSession = false;
      let joinedRoomCode = '';

      const socket = createRealtimeClient((isReconn) => {
        const qp = new URLSearchParams();
        qp.set('mode', chosenMode === 'local' ? 'local' : 'server');
        if (reqInvite?.trim()) qp.set('invite', reqInvite.trim().toUpperCase());
        if (isReconn && joinedRoomCode) {
          qp.set('reconnect', '1');
          qp.set('room', joinedRoomCode);
        }
        return `${wsBase}?${qp.toString()}`;
      });
      socketRef.current = socket;

      socket.on('connect_error', () => {
        if (!hasJoinedSession) {
          setConnecting(false);
          setJoinError('서버에 연결하지 못했어요. 네트워크 상태를 확인하고 다시 눌러주세요.');
        }
      });

      socket.on('connect', () => {
        setConnected(true);
        const sid = socket.id || uid('net');
        setMyId(sid);
        const cur = localPlayerRef.current;
        if (hasJoinedSession) {
          // Seamless silent reconnect: keep exact position, rotation & carried item with ZERO re-entry popup!
          socket.emit('room:join', {
            action,
            networkMode: chosenMode === 'local' ? 'local' : 'server',
            roomCode: joinedRoomCode,
            isReconnect: true,
            resumeState: {
              x: cur.x,
              y: cur.y,
              z: cur.z,
              rotY: cur.rotY,
              carrying: cur.carrying,
            },
            name: cleanName,
            appearance,
          });
        } else {
          socket.emit('room:join', {
            action,
            networkMode: chosenMode === 'local' ? 'local' : 'server',
            inviteToken: reqInvite?.trim().toUpperCase() || '',
            isReconnect: false,
            name: cleanName,
            appearance,
          });
        }
      });

      socket.on('room:error', ({ message }: { code?: string; message: string }) => {
        if (!hasJoinedSession) {
          setConnecting(false);
          setQueueState(null);
          setJoinError(message);
          socket.disconnect();
        }
      });

      socket.on('queue:update', (q: QueueState) => {
        setConnecting(false);
        setQueueState(q);
      });

      socket.on(
        'server:capacity',
        (cap: { onlineServerPlayers: number; maxServerPlayers: number }) => {
          setOnlineServerPlayers(cap.onlineServerPlayers);
          setMaxServerPlayers(cap.maxServerPlayers);
        }
      );

      socket.on('stats:update', (st: GlobalStats) => {
        if (st && typeof st.totalVisits === 'number') {
          setGlobalStats(st);
        }
      });

      socket.on('birthdays:synced', (items: BirthdayMessage[]) => {
        if (Array.isArray(items)) {
          setBirthdays(items);
        }
      });

      socket.on('room:snapshot', (snap: RoomSnapshot) => {
        setConnecting(false);
        setQueueState(null);
        const sid = socket.id || myId;
        setMyId(sid);
        joinedRoomCode = snap.roomCode;
        const silentRestore = Boolean(snap.isReconnect || hasJoinedSession);

        if (silentRestore) {
          // Preserve exact local player state while refreshing world snapshot seamlessly
          const prevLocal = { ...localPlayerRef.current, id: sid };
          applySnapshot(snap, sid);
          localPlayerRef.current = prevLocal;
          playersRef.current[sid] = prevLocal;
        } else {
          applySnapshot(snap, sid);
          setJoined(true);
          sound.playFanfare(false);
        }

        // In Same Wi-Fi / Hotspot mode, initiate direct LAN WebRTC DataChannels to existing peers!
        if (snap.networkMode === 'local') {
          Object.keys(snap.players).forEach((pid) => {
            if (pid !== sid) setupWebRtcPeer(pid, true, socket);
          });
        }

        if (!silentRestore) {
          hasJoinedSession = true;
          pushToast({
            speaker: snap.networkMode === 'local' ? '네트워크 서버' : '오픈 서버',
            title:
              snap.networkMode === 'local'
                ? '우리 와이파이·핫스팟 마을에 도착했어요!'
                : '스노우타운 오픈 서버에 입장했어요!',
            subtitle: '상단 공유 버튼으로 초대장을 보내 친구와 함께 놀아요!',
            accent: '#3ec495',
          });
        }
      });

      socket.on('webrtc:signal', async ({ from, data }: { from: string; data: any }) => {
        let entry = peersRef.current.get(from);
        if (!entry) {
          setupWebRtcPeer(from, false, socket);
          entry = peersRef.current.get(from);
        }
        if (!entry) return;
        const e = entry;
        // 신호는 도착 순서대로 처리하고, 상대 설명 전에 온 후보는 모아뒀다가 넣기 (안 하면 연결이 안 됨)
        e.chain = (e.chain || Promise.resolve()).then(async () => {
          try {
            if (data.sdp) {
              await e.pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
              if (data.sdp.type === 'offer') {
                const ans = await e.pc.createAnswer();
                await e.pc.setLocalDescription(ans);
                socket.emit('webrtc:signal', { to: from, data: { sdp: e.pc.localDescription } });
              }
              const queued = e.pending || [];
              e.pending = [];
              for (const c of queued) {
                try {
                  await e.pc.addIceCandidate(new RTCIceCandidate(c));
                } catch {}
              }
            } else if (data.candidate) {
              if (!e.pc.remoteDescription) {
                (e.pending ||= []).push(data.candidate);
              } else {
                await e.pc.addIceCandidate(new RTCIceCandidate(data.candidate));
              }
            }
          } catch {
            // ignore ICE race, server relay stays active
          }
        });
      });

      socket.on('player:joined', (p: PlayerState) => {
        setPlayersSynced((prev) => ({ ...prev, [p.id]: p }));
        if (p.id !== socket.id) {
          sound.playPop(540);
          pushToast({
            speaker: '초대 손님',
            title: `${p.name}님이 초대장을 들고 도착했어요!`,
            accent: '#4db8e8',
          });
        }
      });

      socket.on('player:left', ({ id }: { id: string }) => {
        const peer = peersRef.current.get(id);
        if (peer) {
          try {
            peer.dc?.close();
            peer.pc.close();
          } catch {
            // ignore
          }
          peersRef.current.delete(id);
          refreshP2pCount();
        }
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

      socket.on('player:moved', (p: Partial<PlayerState> & { id: string; seq?: number }) => {
        if (p.id === socket.id) return;
        const existing = playersRef.current[p.id] as (PlayerState & { seq?: number }) | undefined;
        if (existing && p.seq && existing.seq && p.seq <= existing.seq) return; // 늦게 도착한 옛 위치 무시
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
        setPlayersSynced((prev) => {
          const cur = prev[p.id];
          if (!cur) return { ...prev, [p.id]: p };
          const { x, y, z, rotY, speed, ...rest } = p;
          void x; void y; void z; void rotY; void speed;
          return { ...prev, [p.id]: { ...cur, ...rest } };
        });
      });

      socket.on('snowball:upserted', (ball: SnowballState) => {
        const idx = snowballsRef.current.findIndex((b) => b.id === ball.id);
        if (idx >= 0) {
          const cur = snowballsRef.current[idx];
          const recentlyPushedLocally =
            localPlayerRef.current.pushingSnowballId === ball.id ||
            performance.now() - (lastLocalPushAtRef.current[ball.id] || 0) < 550;

          if (recentlyPushedLocally) {
            // Keep local smooth position; only sync co-op pushers count & larger radius
            cur.pushers = ball.pushers;
            cur.radius = Math.max(cur.radius, ball.radius);
          } else {
            // Mutate in-place inside ref so SnowballMesh lerps smoothly with ZERO React re-render flicker!
            cur.x = ball.x;
            cur.z = ball.z;
            cur.vx = 0;
            cur.vz = 0;
            cur.radius = ball.radius;
            cur.rotX = ball.rotX;
            cur.rotZ = ball.rotZ;
            cur.pushers = ball.pushers;
            cur.lastRolledAt = ball.lastRolledAt;
            cur.updatedAt = ball.updatedAt;
          }
        } else {
          // Only trigger React state update when a brand-new snowball ID is added (deduplicated!)
          setSnowballsSynced((prev) => (prev.some((b) => b.id === ball.id) ? prev : [...prev, ball]));
        }
      });

      socket.on('prop:denied', () => {
        // Someone else grabbed it first: cancel our phantom copy (anti-duplication)
        if (localPlayerRef.current.carrying?.kind === 'prop') {
          localPlayerRef.current.carrying = null;
          setPlayersSynced((prev) => ({
            ...prev,
            [localPlayerRef.current.id]: { ...localPlayerRef.current },
          }));
          socket.emit('player:carry', { carrying: null });
        }
      });

      socket.on('snowball:removed', ({ id }: { id: string }) => {
        setSnowballsSynced((prev) => prev.filter((b) => b.id !== id));
      });

      socket.on('snowman:created', (sm: SnowmanState) => {
        setSnowmenSynced((prev) => [...prev.filter((s) => s.id !== sm.id), sm]);
        sound.playFanfare(sm.rating === 3);
        hapticTap([20, 40, 30]);
        emitSnowVfx(sm.x, sm.tiers[0].radius, sm.z, 'merge');
        const isGiant = sm.tiers[0].radius >= 1.25;
        pushToast({
          speaker: isGiant ? '초대형 눈사람' : '눈사람',
          title: `${sm.creatorName}님의 눈사람 완성! (${sm.ratingLabel})`,
          subtitle: `"${sm.dialogue}"`,
          accent: '#eb7055',
        });
      });

      socket.on('snowman:denied', ({ reason }: { reason?: string }) => {
        sound.playUiTick(360);
        pushToast({
          speaker: '눈사람',
          title: reason === 'plaza' ? '광장 안에서는 눈사람을 만들 수 없어요' : '눈덩이가 너무 작아요',
          subtitle: reason === 'plaza' ? '광장 밖 눈밭에서 만들어 주세요 ❄️' : '조금 더 굴려서 키운 뒤 쌓아 보세요',
          accent: '#5caee8',
        });
      });

      socket.on('snowman:updated', (sm: SnowmanState) => {
        setSnowmenSynced((prev) => prev.map((s) => (s.id === sm.id ? sm : s)));
      });

      socket.on('snowman:removed', ({ id }: { id: string }) => {
        setSnowmenSynced((prev) => prev.filter((s) => s.id !== id));
      });

      socket.on('placedBlock:added', (pb: PlacedSnowBlock) => {
        emitSnowVfx(pb.x, pb.y, pb.z, 'place');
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

      socket.on('snowdraw:dot', (dot: SnowDrawDot) => {
        drawDotsRef.current.push(dot);
        if (drawDotsRef.current.length > 1800) drawDotsRef.current.shift();
      });

      socket.on('snowdraw:batch', (dots: SnowDrawDot[]) => {
        if (!Array.isArray(dots) || dots.length === 0) return;
        drawDotsRef.current.push(...dots);
        if (drawDotsRef.current.length > 1800) {
          drawDotsRef.current.splice(0, drawDotsRef.current.length - 1800);
        }
      });

      socket.on('snowdraw:undo', ({ strokeId }: { strokeId: string }) => {
        if (!strokeId) return;
        drawDotsRef.current = drawDotsRef.current.filter((d) => d.strokeId !== strokeId);
      });

      socket.on('snowdraw:clear', () => {
        drawDotsRef.current = [];
      });

      socket.on('snowball:thrown', (tb: ThrownSnowball) => {
        if (thrownRef.current.some((t) => t.id === tb.id)) return;
        thrownRef.current = [...thrownRef.current, tb];
        sound.playThrow();
      });

      socket.on(
        'snowball:hit',
        (ev: {
          targetId: string;
          fromId: string;
          fromName: string;
          vx: number;
          vz: number;
          x: number;
          y: number;
          z: number;
          snowHitUntil: number;
        }) => {
          emitSnowVfx(ev.x, ev.y, ev.z, 'splat');
          emitSnowVfx(ev.x, ev.y + 0.25, ev.z, 'merge');
          const until = ev.snowHitUntil || Date.now() + 2800;

          if (playersRef.current[ev.targetId]) {
            playersRef.current[ev.targetId].snowHitUntil = until;
          }
          setPlayersSynced((prev) =>
            prev[ev.targetId]
              ? { ...prev, [ev.targetId]: { ...prev[ev.targetId], snowHitUntil: until } }
              : prev
          );

          if (ev.targetId === socket.id) {
            localPlayerRef.current.snowHitUntil = until;
            const len = Math.hypot(ev.vx, ev.vz) || 1;
            juiceRef.current.knockVx = (ev.vx / len) * 7.4;
            juiceRef.current.knockVz = (ev.vz / len) * 7.4;
            juiceRef.current.knockVy = 3.8;
            juiceRef.current.trauma = Math.min(1, juiceRef.current.trauma + 0.48);
            juiceRef.current.fovPunch = Math.min(8, juiceRef.current.fovPunch + 5.5);
            juiceRef.current.squashY = 0.74;
            setSnowHitFlashUntil(Date.now() + 2300);
            sound.playPlayerHit();
            hapticTap([30, 35, 60]);
            pushToast({
              speaker: '눈싸움!',
              title: `${ev.fromName}님의 눈덩이에 정통으로 맞았어요!`,
              accent: '#4db8e8',
            });
          } else if (ev.fromId === socket.id) {
            sound.playHitConfirm();
            juiceRef.current.trauma = Math.min(1, juiceRef.current.trauma + 0.14);
            hapticTap([14, 18]);
          } else {
            sound.playSplat();
          }
        }
      );

      socket.on('disconnect', () => {
        setConnected(false);
      });
    },
    [
      applySnapshot,
      cleanupPeers,
      myId,
      pushToast,
      refreshP2pCount,
      setIglooGuidesSynced,
      setPlacedBlocksSynced,
      setPlayersSynced,
      setSnowballsSynced,
      setSnowmenSynced,
      setupWebRtcPeer,
      spawnStarterDemo,
    ]
  );

  useEffect(() => {
    return () => {
      cleanupPeers();
      socketRef.current?.disconnect();
    };
  }, [cleanupPeers]);

  const setTimeOfDay = useCallback(
    (t: TimeOfDay) => {
      setTimeOfDayState(t);
      sound.playPop(460);
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('world:time', { timeOfDay: t });
      }
    },
    [isOnline]
  );

  const updateLocalCarrying = useCallback(
    (carrying: CarryItem | null) => {
      localPlayerRef.current.carrying = carrying;
      setPlayersSynced((prev) => ({
        ...prev,
        [localPlayerRef.current.id]: { ...localPlayerRef.current },
      }));
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('player:carry', { carrying });
      }
    },
    [isOnline, setPlayersSynced]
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

      if (isOnline && socketRef.current?.connected) {
        const now = performance.now();
        // Free-tier quota optimization: ~10.5 Hz throttle AND skip sending when stationary! (saves ~80% WS messages)
        // 와이파이 방에서 모든 친구와 직접 연결되면: 기기끼리 20Hz로 주고받고 서버엔 1초에 한 번만 알림
        let p2pAll = false;
        if (mode === 'local' && peersRef.current.size > 0) {
          let openCount = 0;
          for (const entry of peersRef.current.values()) if (entry.dc && entry.dc.readyState === 'open') openCount++;
          let remotes = 0;
          for (const id of Object.keys(playersRef.current)) if (id !== me.id && !id.startsWith('npc-')) remotes++;
          p2pAll = remotes > 0 && openCount >= remotes;
        }
        if (p2pAll && serverMoveDirtyRef.current && now - lastServerMoveRef.current > 1000 && lastSentMoveRef.current) {
          // 멈춘 뒤 마지막 위치도 서버에 남겨 늦게 들어온 사람이 정확히 보이게
          lastServerMoveRef.current = now;
          serverMoveDirtyRef.current = false;
          socketRef.current.emit('player:move', lastSentMoveRef.current);
        }
        if (now - lastNetMoveRef.current > (p2pAll ? 50 : 95)) {
          const prev = lastSentMoveRef.current;
          const moved =
            !prev ||
            Math.abs(prev.x - x) > 0.02 ||
            Math.abs(prev.y - y) > 0.02 ||
            Math.abs(prev.z - z) > 0.02 ||
            Math.abs(prev.rotY - rotY) > 0.035 ||
            Math.abs(prev.speed - speed) > 0.25 ||
            prev.pushingSnowballId !== pushingSnowballId ||
            prev.sitting !== Boolean(me.sitting);

          if (moved) {
            lastNetMoveRef.current = now;
            const payload = {
              x: Math.round(x * 100) / 100,
              y: Math.round(y * 100) / 100,
              z: Math.round(z * 100) / 100,
              rotY: Math.round(rotY * 100) / 100,
              speed: Math.round(speed * 100) / 100,
              pushingSnowballId,
              sitting: Boolean(me.sitting),
              seq: ++moveSeqRef.current,
            };
            lastSentMoveRef.current = payload;

            // If local P2P DataChannels are open, broadcast ultra-low-latency direct over Wi-Fi/Hotspot!
            if (mode === 'local' && peersRef.current.size > 0) {
              const packet = JSON.stringify({ type: 'move', data: payload });
              for (const entry of peersRef.current.values()) {
                if (entry.dc && entry.dc.readyState === 'open') {
                  entry.dc.send(packet);
                }
              }
            }
            if (!p2pAll || now - lastServerMoveRef.current > 1000) {
              lastServerMoveRef.current = now;
              serverMoveDirtyRef.current = false;
              socketRef.current.emit('player:move', payload);
            } else {
              serverMoveDirtyRef.current = true;
            }
          }
        }
      }
    },
    [isOnline, mode]
  );

  const syncSnowballPush = useCallback(
    (ball: SnowballState) => {
      lastLocalPushAtRef.current[ball.id] = performance.now();
      if (isOnline && socketRef.current?.connected) {
        const now = performance.now();
        const prev = lastBallEmitRef.current[ball.id] || 0;
        if (now - prev > 65) {
          lastBallEmitRef.current[ball.id] = now;
          socketRef.current.emit('snowball:update', { ...ball, vx: 0, vz: 0 });
        }
      }
    },
    [isOnline]
  );

  const reportSnowballHit = useCallback(
    (payload: {
      targetId: string;
      fromId: string;
      vx: number;
      vz: number;
      x: number;
      y: number;
      z: number;
    }) => {
      const fromName = playersRef.current[payload.fromId]?.name || localPlayerRef.current.name;
      const isNpcInvolved =
        payload.targetId.startsWith('npc-') || payload.fromId.startsWith('npc-');
      if (!isNpcInvolved && isOnline && socketRef.current?.connected) {
        socketRef.current.emit('snowball:hit', { ...payload, fromName });
      } else {
        const until = Date.now() + 2800;
        if (playersRef.current[payload.targetId]) {
          playersRef.current[payload.targetId].snowHitUntil = until;
        }
        emitSnowVfx(payload.x, payload.y + 0.2, payload.z, 'merge');
        if (payload.targetId === localPlayerRef.current.id) {
          localPlayerRef.current.snowHitUntil = until;
          const len = Math.hypot(payload.vx, payload.vz) || 1;
          juiceRef.current.knockVx = (payload.vx / len) * 6.8;
          juiceRef.current.knockVz = (payload.vz / len) * 6.8;
          juiceRef.current.knockVy = 3.5;
          juiceRef.current.trauma = Math.min(1, juiceRef.current.trauma + 0.42);
          juiceRef.current.fovPunch = Math.min(8, juiceRef.current.fovPunch + 4.8);
          juiceRef.current.squashY = 0.76;
          setSnowHitFlashUntil(Date.now() + 2100);
          sound.playPlayerHit();
          hapticTap([28, 32, 55]);
          pushToast({
            speaker: '눈싸움!',
            title: `${fromName}님의 눈덩이에 맞았어요!`,
            accent: '#4db8e8',
          });
        } else {
          sound.playHitConfirm();
          juiceRef.current.trauma = Math.min(1, juiceRef.current.trauma + 0.14);
          hapticTap([14, 18]);
        }
      }
    },
    [isOnline]
  );

  const syncMeltStep = useCallback((nextBalls: SnowballState[], nextSnowmen: SnowmanState[]) => {
    snowballsRef.current = nextBalls;
    setSnowballs(nextBalls);
    snowmenRef.current = nextSnowmen;
    setSnowmen(nextSnowmen);
  }, []);

  const rotatePlacement = useCallback((deltaDeg: number) => {
    sound.unlock();
    sound.playUiTick(580);
    hapticTap(8);
    placementRef.current.rotOffset += (deltaDeg * Math.PI) / 180;
    const deg = ((Math.round((placementRef.current.rotOffset * 180) / Math.PI) % 360) + 360) % 360;
    setPlacementUI((prev) => ({ ...prev, rotDeg: deg }));
  }, []);

  const tiltPlacement = useCallback((deltaDeg: number) => {
    sound.unlock();
    sound.playUiTick(660);
    hapticTap(8);
    const nextRad = Math.max(-0.9, Math.min(1.25, placementRef.current.tiltX + (deltaDeg * Math.PI) / 180));
    placementRef.current.tiltX = nextRad;
    setPlacementUI((prev) => ({ ...prev, tiltDeg: Math.round((nextRad * 180) / Math.PI) }));
  }, []);

  const setTiltPreset = useCallback((deg: number) => {
    sound.unlock();
    sound.playUiTick(700 + deg * 2);
    hapticTap(10);
    const rad = (deg * Math.PI) / 180;
    placementRef.current.tiltX = rad;
    setPlacementUI((prev) => ({ ...prev, tiltDeg: deg }));
  }, []);

  const cycleTiltQuick = useCallback(() => {
    const curDeg = Math.round((placementRef.current.tiltX * 180) / Math.PI);
    const nextDeg = curDeg < 15 ? 25 : curDeg < 40 ? 50 : 0;
    setTiltPreset(nextDeg);
  }, [setTiltPreset]);

  const adjustHeightPlacement = useCallback((deltaMeters: number) => {
    sound.unlock();
    sound.playUiTick(deltaMeters > 0 ? 740 : 520);
    hapticTap(8);
    const nextH = Math.max(0, Math.min(5.0, +(placementRef.current.heightOffset + deltaMeters).toFixed(2)));
    placementRef.current.heightOffset = nextH;
    setPlacementUI((prev) => ({ ...prev, heightOffset: nextH }));
  }, []);

  const adjustReachPlacement = useCallback((deltaMeters: number) => {
    sound.unlock();
    sound.playUiTick(deltaMeters > 0 ? 640 : 540);
    hapticTap(8);
    const nextR = Math.max(1.2, Math.min(3.4, +(placementRef.current.reachDist + deltaMeters).toFixed(2)));
    placementRef.current.reachDist = nextR;
    setPlacementUI((prev) => ({ ...prev, reachDist: nextR }));
  }, []);

  // Shift preview half a block left/right along the block's own tangent for effortless brickwork staggering!
  const nudgePlacementSide = useCallback((halfSteps: number) => {
    sound.unlock();
    sound.playUiTick(halfSteps > 0 ? 700 : 560);
    hapticTap(8);
    const p = placementRef.current;
    if (!p.pinned) {
      p.pinned = true;
      p.pinnedX = p.previewX;
      p.pinnedY = Math.max(BLOCK_UNIT.height * 0.5, p.previewY - p.heightOffset);
      p.pinnedZ = p.previewZ;
      p.pinnedRotY = p.previewRotY - p.rotOffset;
    }
    const rot = p.pinnedRotY + p.rotOffset;
    const step = halfSteps * (BLOCK_UNIT.width * 0.5);
    p.pinnedX += Math.cos(rot) * step;
    p.pinnedZ -= Math.sin(rot) * step;
  }, []);

  // 앞/뒤로 반 칸씩 이동 (블록이 바라보는 방향 기준)
  const nudgePlacementForward = useCallback((halfSteps: number) => {
    sound.unlock();
    sound.playUiTick(halfSteps > 0 ? 700 : 560);
    hapticTap(8);
    const p = placementRef.current;
    if (!p.pinned) {
      p.pinned = true;
      p.pinnedX = p.previewX;
      p.pinnedY = Math.max(BLOCK_UNIT.height * 0.5, p.previewY - p.heightOffset);
      p.pinnedZ = p.previewZ;
      p.pinnedRotY = p.previewRotY - p.rotOffset;
    }
    const rot = p.pinnedRotY + p.rotOffset;
    const step = halfSteps * (BLOCK_UNIT.depth * 0.5);
    p.pinnedX += Math.sin(rot) * step;
    p.pinnedZ += Math.cos(rot) * step;
  }, []);

  // 붙이기 방향 순환: 자동 → 옆 → 앞뒤 → 위
  const cycleAttachMode = useCallback(() => {
    sound.playUiTick(680);
    hapticTap(8);
    const order: AttachMode[] = ['auto', 'side', 'front', 'top'];
    const cur = placementRef.current.attachMode || 'auto';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    placementRef.current.attachMode = next;
    placementRef.current.pinned = false;
    setPlacementUI((prev) => ({ ...prev, attachMode: next }));
  }, []);

  const toggleSnapAssist = useCallback(() => {
    sound.playUiTick(placementRef.current.snapAssist ? 480 : 760);
    hapticTap(10);
    const next = !placementRef.current.snapAssist;
    placementRef.current.snapAssist = next;
    setPlacementUI((prev) => ({ ...prev, snapAssist: next }));
  }, []);

  const resetPlacementAngles = useCallback(() => {
    sound.playUiTick(500);
    hapticTap(10);
    placementRef.current.rotOffset = 0;
    placementRef.current.tiltX = 0;
    placementRef.current.heightOffset = 0;
    placementRef.current.reachDist = 1.85;
    placementRef.current.pinned = false;
    setPlacementUI((prev) => ({ ...prev, rotDeg: 0, tiltDeg: 0, heightOffset: 0, reachDist: 1.85 }));
  }, []);

  const recenterCamera = useCallback(() => {
    hapticTap(10);
    cameraYawRef.current = localPlayerRef.current.rotY + Math.PI;
    cameraPitchRef.current = 0.54;
    cameraZoomRef.current = 1;
  }, []);

  const triggerJump = useCallback(() => {
    sound.unlock();
    juiceRef.current.jumpRequested = true;
    hapticTap(10);
  }, []);

  const changeHeldBlockShape = useCallback(
    (shape: BlockShape) => {
      sound.playPop(520);
      hapticTap(10);
      placementRef.current.selectedShape = shape;
      setPlacementUI((prev) => ({ ...prev, selectedShape: shape }));
      if (localPlayerRef.current.carrying?.kind === 'snowblock') {
        const curCount = localPlayerRef.current.carrying.count ?? 1;
        updateLocalCarrying({ kind: 'snowblock', shape, count: curCount });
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
      placementRef.current.pinned = false;
      setPlacementUI((prev) => ({ ...prev, selectedShape: shape }));

      // Block Pouch: put all carved blocks directly into player's hands (up to 20) for rapid continuous building!
      const canPouch = !me.carrying || me.carrying.kind === 'snowblock';
      const existingCount = me.carrying?.kind === 'snowblock' ? (me.carrying.count ?? 1) : 0;
      const spaceInPouch = canPouch ? Math.max(0, 20 - existingCount) : 0;
      const toPouch = Math.min(count, spaceInPouch);
      const groundCount = Math.max(0, count - toPouch);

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

      sound.playCarve();
      hapticTap([16, 24, 16]);
      emitSnowVfx(ball.x, 0.2, ball.z, 'carve');
      juiceRef.current.trauma = Math.min(1, juiceRef.current.trauma + 0.16);
      juiceRef.current.fovPunch = Math.min(6, juiceRef.current.fovPunch + 2.5);
      juiceRef.current.squashY = 0.84;

      if (isOnline && socketRef.current?.connected) {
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

      if (toPouch > 0) {
        updateLocalCarrying({ kind: 'snowblock', shape, count: existingCount + toPouch });
      }

      pushToast({
        speaker: '블록 주머니',
        title: `${BLOCK_SHAPE_META[shape].name} ${count}개 조각 완료!`,
        subtitle: '블록 위나 두 블록 사이를 터치하면 2층 엇갈려 쌓기도 돼요!',
        accent: '#3ec495',
      });
    },
    [isOnline, pushToast, setSnowBlocksSynced, setSnowballsSynced, updateLocalCarrying]
  );

  const undoNearestPlacedBlock = useCallback(() => {
    const me = localPlayerRef.current;
    let best: PlacedSnowBlock | null = null;
    let bestD = 4.4;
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

    sound.playBlockRetrieve();
    hapticTap(14);
    if (isOnline && socketRef.current?.connected) {
      socketRef.current.emit('placedBlock:remove', { id: best.id });
    } else {
      setPlacedBlocksSynced((prev) => prev.filter((b) => b.id !== best!.id));
    }

    if (!me.carrying) {
      updateLocalCarrying({ kind: 'snowblock', shape: best.shape, count: 1 });
    } else if (me.carrying.kind === 'snowblock' && (me.carrying.count ?? 1) < 20) {
      updateLocalCarrying({
        kind: 'snowblock',
        shape: me.carrying.shape,
        count: (me.carrying.count ?? 1) + 1,
      });
    } else {
      const groundBlk: GroundSnowBlock = {
        id: uid('blk'),
        shape: best.shape,
        x: best.x,
        z: best.z,
        rotY: best.rotY,
        createdAt: Date.now(),
      };
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('block:drop', groundBlk);
      } else {
        setSnowBlocksSynced((prev) => [...prev, groundBlk]);
      }
    }
    pushToast({
      speaker: '블록 주머니',
      title: '눈 블록을 주머니로 회수했어요.',
      accent: '#4db8e8',
    });
  }, [isOnline, pushToast, setPlacedBlocksSynced, setSnowBlocksSynced, updateLocalCarrying]);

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
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('guide:add', guide);
      } else {
        setIglooGuidesSynced((prev) => [...prev, guide]);
        pushToast({
          speaker: '이글루 DIY',
          title: `${guide.label}를 바닥에 그렸어요!`,
          accent: '#3ec495',
        });
      }
      return true;
    },
    [isOnline, pushToast, setIglooGuidesSynced]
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
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('block:drop', blk);
      } else {
        setSnowBlocksSynced((prev) => [...prev, blk]);
      }
      const curCount = me.carrying.count ?? 1;
      if (curCount > 1) {
        updateLocalCarrying({ kind: 'snowblock', shape: me.carrying.shape, count: curCount - 1 });
        sound.playDrop();
        return;
      }
      placementRef.current.pinned = false;
    } else if (me.carrying.kind === 'prop') {
      const prop: WorldPropItem = {
        id: uid('prop'),
        propType: me.carrying.propType,
        x: fx,
        z: fz,
      };
      if (isOnline && socketRef.current?.connected) {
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
      setSnowballsSynced((prev) => (prev.some((b) => b.id === sb.id) ? prev : [...prev, sb]));
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('snowball:create', sb);
      }
    }

    updateLocalCarrying(null);
    sound.playDrop();
  }, [isOnline, setPropsSynced, setSnowBlocksSynced, setSnowballsSynced, updateLocalCarrying]);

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
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('player:emote', {
          type: emoteType,
          sitting: localPlayerRef.current.sitting,
        });
      }
    },
    [isOnline, setPlayersSynced]
  );

  const sendChat = useCallback(
    (text: string) => {
      // 한 번에 5자까지. 5초 안에 이어 보내면 최근 3개가 말풍선으로 쌓임
      // 말풍선 조각 구분자(¦)는 입력에서 빼고, 조각마다 5자
      const piece = Array.from(text.replace(/¦/g, '').trim()).slice(0, 5).join('');
      if (!piece) return;
      const nowMs = Date.now();
      const prev = localPlayerRef.current.chat;
      const prevPieces = prev && prev.until > nowMs ? prev.text.split('¦').filter(Boolean) : [];
      // 최근 3개를 아래에서 위로 쌓아 보여줌 (동물의 숲처럼 새 말풍선이 밑에서 올라옴)
      const clean = [...prevPieces, piece].slice(-3).join('¦');
      sound.unlock();
      sound.playChatter(Math.min(6, Math.ceil(piece.length / 2)));
      const until = nowMs + 5000;
      localPlayerRef.current.chat = { text: clean, until };
      setPlayersSynced((prev) => ({
        ...prev,
        [localPlayerRef.current.id]: { ...localPlayerRef.current },
      }));
      if (isOnline && socketRef.current?.connected) {
        socketRef.current.emit('player:chat', { text: clean });
      }
    },
    [isOnline, setPlayersSynced]
  );

  const placeBlockAtPreview = useCallback(() => {
    sound.unlock();
    const me = localPlayerRef.current;
    if (me.carrying?.kind !== 'snowblock') return;
    const p = placementRef.current;
    // 연타로 같은 자리에 겹쳐 놓이는 것 방지: 이미 블록이 있거나 방금 놓은 자리면 한 층 위로
    const now0 = Date.now();
    recentPlacedRef.current = recentPlacedRef.current.filter((r) => now0 - r.at < 2500);
    let placeY = p.previewY;
    const taken = (y: number) =>
      placedBlocksRef.current.some(
        (pb) => Math.hypot(pb.x - p.previewX, pb.z - p.previewZ) < 0.3 && Math.abs(pb.y - y) < 0.2
      ) ||
      recentPlacedRef.current.some(
        (r) => Math.hypot(r.x - p.previewX, r.z - p.previewZ) < 0.3 && Math.abs(r.y - y) < 0.2
      );
    for (let i = 0; i < 12 && taken(placeY); i++) placeY += BLOCK_UNIT.height;
    recentPlacedRef.current.push({ x: p.previewX, y: placeY, z: p.previewZ, at: now0 });
    const newBlock: PlacedSnowBlock = {
      id: uid('pb'),
      shape: me.carrying.shape,
      x: p.previewX,
      y: placeY,
      z: p.previewZ,
      rotY: p.previewRotY,
      tiltX: p.previewTiltX,
      builderName: me.name,
      createdAt: Date.now(),
    };
    hapticTap(20);
    emitSnowVfx(p.previewX, p.previewY, p.previewZ, 'place');
    juiceRef.current.trauma = Math.min(1, juiceRef.current.trauma + 0.11);
    juiceRef.current.squashY = 0.86;

    const remaining = (me.carrying.count ?? 1) - 1;
    const nextCarry: CarryItem | null =
      remaining > 0 ? { kind: 'snowblock', shape: me.carrying.shape, count: remaining } : null;

    if (remaining <= 0) {
      p.pinned = false;
    } else if (p.pinned) {
      // Automatically lift pinned preview neatly on top so continuous stacking is 1-tap effortless!
      p.pinnedY = p.previewY + BLOCK_UNIT.height;
    }

    if (isOnline && socketRef.current?.connected) {
      socketRef.current.emit('placedBlock:add', newBlock);
      updateLocalCarrying(nextCarry);
    } else {
      setPlacedBlocksSynced((prev) => {
        const next = [...prev, newBlock];
        sound.playBlockPlace(next.length);
        if (next.length % 10 === 0) {
          pushToast({
            speaker: '이글루 DIY',
            title: `눈 블록 ${next.length}개 쌓기 달성!`,
            accent: '#3ec495',
          });
        }
        return next;
      });
      updateLocalCarrying(nextCarry);
    }
  }, [isOnline, pushToast, setPlacedBlocksSynced, updateLocalCarrying]);

  // 혼자 모드에서도 서버와 같은 규칙으로 눈사람이 천천히 녹음 (15초마다, 작을수록 빨리, 36% 아래면 사라짐)
  useEffect(() => {
    if (!joined || mode !== 'solo') return;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      setSnowmenSynced((prev) => {
        let changed = false;
        const next: SnowmanState[] = [];
        for (const sm of prev) {
          // 서버와 같은 규칙: 작은 눈사람일수록 빨리 녹음
          const size = (sm.tiers || []).reduce((a, t) => a + (Number(t.radius) || 0), 0) || 1;
          const step = 0.0021 * Math.min(3, Math.max(0.4, 1 / (size * size)));
          const m = Math.round(((sm.meltScale ?? 1) - step) * 10000) / 10000;
          changed = true;
          if (m >= 0.36) next.push({ ...sm, meltScale: m });
        }
        return changed ? next : prev;
      });
    }, 15000);
    return () => window.clearInterval(t);
  }, [joined, mode, setSnowmenSynced]);

  // 연타 대응: 다음 동작을 즉시 반영 (GameController의 0.11초 주기 재계산을 기다리지 않음)
  const applyInstantAction = useCallback((next: ContextAction) => {
    contextActionRef.current = next;
    setContextAction(next);
  }, []);

  const triggerPrimaryAction = useCallback(() => {
    sound.unlock();
    const action = contextActionRef.current;
    const me = localPlayerRef.current;

    switch (action.type) {
      case 'make_snowball': {
        const fx = me.x + Math.sin(me.rotY) * 1.25;
        const fz = me.z + Math.cos(me.rotY) * 1.25;
        if (Math.hypot(me.x, me.z) < PLAZA_RADIUS || Math.hypot(fx, fz) < PLAZA_RADIUS) {
          sound.playUiTick(360);
          pushToast({
            speaker: '중앙 광장',
            title: '광장 타일 밖 눈밭에서 눈을 뭉칠 수 있어요!',
            subtitle: '바깥 순백 눈밭으로 조금만 걸어 나가보세요 ❄️',
            accent: '#5caee8',
          });
          break;
        }
        const now = Date.now();
        const ball: SnowballState = {
          id: uid('sb'),
          x: fx,
          z: fz,
          vx: 0,
          vz: 0,
          radius: 0.3,
          rotX: 0,
          rotZ: 0,
          pushers: [],
          lastRolledAt: now,
          updatedAt: now,
        };
        sound.playSnowCraft();
        hapticTap(15);
        emitSnowVfx(fx, 0.2, fz, 'place');
        juiceRef.current.squashY = 0.86;
        setSnowballsSynced((prev) => [...prev.slice(-59), ball]);
        if (isOnline && socketRef.current?.connected) {
          socketRef.current.emit('snowball:create', ball);
        }
        applyInstantAction({
          type: 'pickup_snowball',
          label: '눈덩이 들기',
          accent: '#5caee8',
          subtext: '밀면 더 커져요',
          targetId: ball.id,
        });
        break;
      }

      case 'merge_snowman': {
        const b1 = snowballsRef.current.find((b) => b.id === action.targetId);
        const b2 = snowballsRef.current.find((b) => b.id === action.secondaryTargetId);
        if (!b1 || !b2) return;
        if (Math.max(b1.radius, b2.radius) < 0.44) return;
        if (Math.hypot(b1.x, b1.z) < PLAZA_RADIUS + 0.1 || Math.hypot(b2.x, b2.z) < PLAZA_RADIUS + 0.1) {
          sound.playUiTick(360);
          pushToast({
            speaker: '중앙 광장',
            title: '광장 안에서는 눈사람을 만들 수 없어요',
            subtitle: '눈덩이를 광장 밖 눈밭으로 굴려 주세요 ❄️',
            accent: '#5caee8',
          });
          break;
        }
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
        emitSnowVfx(bottom.x, bottom.radius, bottom.z, 'merge');
        juiceRef.current.trauma = Math.min(1, juiceRef.current.trauma + 0.24);
        juiceRef.current.fovPunch = Math.min(7, juiceRef.current.fovPunch + 3.5);
        juiceRef.current.squashY = 1.18;
        if (isOnline && socketRef.current?.connected) {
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
        placeBlockAtPreview();
        break;
      }

      case 'pickup_block': {
        const blk = snowBlocksRef.current.find((b) => b.id === action.targetId);
        if (!blk) return;
        sound.playPickup(false);
        hapticTap(14);
        juiceRef.current.squashY = 0.88;
        if (isOnline && socketRef.current?.connected) {
          socketRef.current.emit('block:pickup', { blockId: blk.id });
        } else {
          setSnowBlocksSynced((prev) => prev.filter((b) => b.id !== blk.id));
        }
        placementRef.current.selectedShape = blk.shape;
        setPlacementUI((prev) => ({ ...prev, selectedShape: blk.shape }));
        const prevCount = me.carrying?.kind === 'snowblock' ? (me.carrying.count ?? 1) : 0;
        updateLocalCarrying({ kind: 'snowblock', shape: blk.shape, count: Math.min(20, prevCount + 1) });
        break;
      }

      case 'pickup_prop': {
        const item = propsRef.current.find((p) => p.id === action.targetId);
        if (!item) return;
        sound.playPickup(true);
        hapticTap(12);
        juiceRef.current.squashY = 0.9;
        if (isOnline && socketRef.current?.connected) {
          socketRef.current.emit('prop:pickup', { propId: item.id });
          setPropsSynced((prev) => prev.filter((p) => p.id !== item.id));
        } else {
          setPropsSynced((prev) => prev.filter((p) => p.id !== item.id));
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
        sound.playDecorate();
        hapticTap(18);
        emitSnowVfx(sm.x, 1.2, sm.z, 'place');
        if (isOnline && socketRef.current?.connected) {
          socketRef.current.emit('snowman:decorate', updated);
        } else {
          setSnowmenSynced((prev) => prev.map((s) => (s.id === sm.id ? updated : s)));
        }
        updateLocalCarrying(null);
        pushToast({
          speaker: '눈사람',
          title: `${PROP_META[propType].label} 장착 완료!`,
          accent: '#f08c4b',
        });
        break;
      }

      case 'pickup_snowball': {
        const ball = snowballsRef.current.find((b) => b.id === action.targetId);
        if (!ball) return;
        sound.playPickup(false);
        hapticTap(12);
        if (isOnline && socketRef.current?.connected) {
          socketRef.current.emit('snowball:remove', { id: ball.id });
        } else {
          setSnowballsSynced((prev) => prev.filter((b) => b.id !== ball.id));
        }
        updateLocalCarrying({ kind: 'snowball', radius: ball.radius });
        applyInstantAction({ type: 'throw_snowball', label: '눈 던지기', accent: '#4db8e8', subtext: '친구에게 톡!' });
        break;
      }

      case 'throw_snowball': {
        if (me.carrying?.kind !== 'snowball') return;
        const speed = 13.8;
        let aimX = Math.sin(me.rotY);
        let aimZ = Math.cos(me.rotY);

        // Gentle mobile auto-aim assist toward friends within a ±26° forward cone (< 15m)
        let bestDot = 0.89;
        for (const p of Object.values(playersRef.current)) {
          if (p.id === me.id) continue;
          const dx = p.x - me.x;
          const dz = p.z - me.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.6 && d < 15.5) {
            const nx = dx / d;
            const nz = dz / d;
            const dot = nx * aimX + nz * aimZ;
            if (dot > bestDot) {
              bestDot = dot;
              aimX = nx;
              aimZ = nz;
            }
          }
        }

        const tb: ThrownSnowball = {
          id: uid('tb'),
          fromId: me.id,
          x: me.x + aimX * 0.65,
          y: me.y + 1.15,
          z: me.z + aimZ * 0.65,
          vx: aimX * speed,
          vy: 4.1,
          vz: aimZ * speed,
          createdAt: Date.now(),
        };
        sound.playThrow();
        hapticTap(16);
        juiceRef.current.squashY = 1.18;
        juiceRef.current.fovPunch = Math.min(5, juiceRef.current.fovPunch + 1.8);
        updateLocalCarrying(null);
        thrownRef.current = [...thrownRef.current, tb];
        if (isOnline && socketRef.current?.connected) {
          socketRef.current.emit('snowball:throw', tb);
        }
        applyInstantAction(
          Math.hypot(me.x, me.z) < PLAZA_RADIUS
            ? { type: 'none', label: '눈밭으로 이동', accent: '#7892b0', subtext: '타일 밖에서 눈 뭉치기' }
            : { type: 'make_snowball', label: '눈 뭉치기', accent: '#4db8e8', subtext: '굴릴수록 커져요' }
        );
        break;
      }

      case 'drop_item': {
        dropCarrying();
        break;
      }
    }
  }, [
    applyInstantAction,
    dropCarrying,
    isOnline,
    placeBlockAtPreview,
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
        connecting,
        roomCode,
        roomLabel,
        inviteToken,
        hostName,
        onlineServerPlayers,
        maxServerPlayers,
        globalStats,
        birthdays,
        featuredBirthdayId,
        queueState,
        joinError,
        p2pCount,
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
        nearbyPlacedBlockId,
        snowHitFlashUntil,
        drawMode,
        drawColor,
        drawSize,
        toasts,
        photoMode,
        carveModalBallId,
        activeAdPopup,
        aboutOpen,
        placementUI,
        joyRef,
        cameraYawRef,
        cameraPitchRef,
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
        tapPlaceRef,
        tapAdRef,
        drawDotsRef,
        drawStrokeQueueRef,
        juiceRef,
        joinGame,
        cancelQueue,
        clearJoinError,
        setTimeOfDay,
        setContextAction,
        setNearbyPlacedBlockId,
        setDrawMode,
        setDrawColor,
        setDrawSize,
        addDrawDot,
        addDrawBatch,
        undoSnowDrawStroke,
        clearSnowDrawing,
        setPhotoMode,
        setCarveModalBallId,
        setActiveAdPopup,
        setBirthdays,
        openAboutPage,
        closeAboutPage,
        pushToast,
        triggerPrimaryAction,
        placeBlockAtPreview,
        carveSnowball,
        rotatePlacement,
        tiltPlacement,
        setTiltPreset,
        cycleTiltQuick,
        adjustHeightPlacement,
        adjustReachPlacement,
        nudgePlacementSide,
        nudgePlacementForward,
        cycleAttachMode,
        toggleSnapAssist,
        resetPlacementAngles,
        changeHeldBlockShape,
        undoNearestPlacedBlock,
        placeIglooGuide,
        recenterCamera,
        triggerJump,
        sendEmote,
        sendChat,
        dropCarrying,
        syncLocalPlayerTransform,
        syncSnowballPush,
        reportSnowballHit,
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
