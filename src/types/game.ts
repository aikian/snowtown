export type TimeOfDay = 'morning' | 'sunset' | 'night';

export type EmoteType = 'wave' | 'clap' | 'cheer' | 'cocoa' | 'here' | 'sit';

export type PropType = 'carrot' | 'branches' | 'bucket' | 'beanie' | 'scarf';

export type BlockShape = 'straight' | 'curved' | 'slope' | 'arch' | 'window' | 'dome';

export type HatStyle = 'beanie' | 'bunny' | 'bear' | 'cat';

export type IglooSize = 'cozy' | 'party';

export interface PlayerAppearance {
  hatStyle: HatStyle;
  hatColor: string;
  scarfColor: string;
  coatColor: string;
  skinColor: string;
}

export type CarryItem =
  | { kind: 'snowblock'; shape: BlockShape; count?: number }
  | { kind: 'prop'; propType: PropType }
  | { kind: 'snowball'; radius: number };

export interface PlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  appearance: PlayerAppearance;
  carrying: CarryItem | null;
  pushingSnowballId: string | null;
  emote: { type: EmoteType; until: number } | null;
  chat: { text: string; until: number } | null;
  snowHitUntil?: number;
  sitting?: boolean;
}

export interface SnowballState {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  rotX: number;
  rotZ: number;
  pushers: string[];
  lastRolledAt: number;
  updatedAt: number;
}

export interface SnowmanTier {
  radius: number;
}

export interface SnowmanState {
  id: string;
  x: number;
  z: number;
  rotY: number;
  tiers: SnowmanTier[];
  meltScale: number;
  rating: 1 | 2 | 3;
  ratingLabel: string;
  dialogue: string;
  props: PropType[];
  scarfColor: string;
  hatColor: string;
  creatorName: string;
  createdAt: number;
}

export interface PlacedSnowBlock {
  id: string;
  shape: BlockShape;
  x: number;
  y: number;
  z: number;
  rotY: number;
  tiltX: number;
  builderName: string;
  createdAt: number;
}

export interface IglooGuide {
  id: string;
  x: number;
  z: number;
  radius: number;
  size: IglooSize;
  label: string;
}

export interface GroundSnowBlock {
  id: string;
  shape: BlockShape;
  x: number;
  z: number;
  rotY: number;
  createdAt: number;
}

export interface WorldPropItem {
  id: string;
  propType: PropType;
  x: number;
  z: number;
}

export interface ThrownSnowball {
  id: string;
  fromId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  createdAt: number;
}

export interface SnowDrawDot {
  id: string;
  strokeId?: string;
  x: number;
  z: number;
  color: string;
  r: number;
  createdAt: number;
}

export interface ToastMessage {
  id: string;
  speaker: string;
  title: string;
  subtitle?: string;
  accent?: string;
}

export interface BlockPlacementState {
  rotOffset: number;
  tiltX: number;
  heightOffset: number;
  reachDist: number;
  snapAssist: boolean;
  isSnapped: boolean;
  pinned: boolean;
  pinnedX: number;
  pinnedY: number;
  pinnedZ: number;
  pinnedRotY: number;
  selectedShape: BlockShape;
  previewX: number;
  previewY: number;
  previewZ: number;
  previewRotY: number;
  previewTiltX: number;
  // 블록 붙이는 방향: 자동(조준 방향 따라) / 옆 / 앞뒤 / 위
  attachMode?: AttachMode;
}

export type AttachMode = 'auto' | 'side' | 'front' | 'top';

export type ContextActionType =
  | 'none'
  | 'make_snowball'
  | 'merge_snowman'
  | 'carve_block'
  | 'place_free_block'
  | 'pickup_block'
  | 'pickup_prop'
  | 'decorate_snowman'
  | 'pickup_snowball'
  | 'throw_snowball'
  | 'drop_item';

export interface ContextAction {
  type: ContextActionType;
  label: string;
  accent: string;
  subtext?: string;
  targetId?: string;
  secondaryTargetId?: string;
}

export type NetworkMode = 'solo' | 'server' | 'local';

export interface InviteInfo {
  valid: boolean;
  inviteToken: string;
  roomCode: string;
  hostName: string;
  networkMode: 'server' | 'local';
  playerCount: number;
  onlineServerPlayers: number;
  maxServerPlayers: number;
  queueLength: number;
  sameNetwork?: boolean;
}

export interface QueueState {
  position: number;
  ahead: number;
  totalQueued: number;
  online: number;
  max: number;
}

export interface GlobalStats {
  totalVisits: number;
  totalPlaySeconds: number;
  updatedAt: number;
}

export interface BirthdayMessage {
  id: string;
  recipient: string;
  sender: string;
  message: string;
  bgPreset: 'cake' | 'snowman' | 'fireworks' | 'gift' | string;
  drawingDataUrl?: string;
  isCustom?: boolean;
  createdAt: number;
}

export interface RoomSnapshot {
  roomCode: string;
  roomLabel?: string;
  inviteToken: string;
  hostName: string;
  networkMode: 'server' | 'local';
  isReconnect?: boolean;
  onlineServerPlayers: number;
  maxServerPlayers: number;
  timeOfDay: TimeOfDay;
  globalStats?: GlobalStats;
  birthdays?: BirthdayMessage[];
  players: Record<string, PlayerState>;
  snowballs: SnowballState[];
  snowmen: SnowmanState[];
  placedBlocks: PlacedSnowBlock[];
  iglooGuides: IglooGuide[];
  snowBlocks: GroundSnowBlock[];
  props: WorldPropItem[];
  drawDots?: SnowDrawDot[];
}
