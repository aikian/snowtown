import { HatStyle, PropType, WorldPropItem } from '../types/game';

// Expanded Animal Crossing winter island — over 4x the playable snow area!
export const ISLAND_RADIUS = 50;

export interface TreeObstacle {
  id: string;
  x: number;
  z: number;
  scale: number;
  radius: number;
  variant: 'pine' | 'cedar';
}

export interface LampPost {
  id: string;
  x: number;
  z: number;
}

export interface RockObstacle {
  id: string;
  x: number;
  z: number;
  scale: number;
  radius: number;
}

export interface CottageLandmark {
  id: string;
  x: number;
  z: number;
  rotY: number;
  roofColor: string;
  wallColor: string;
  doorColor: string;
  radius: number;
  name: string;
}

export interface FenceSegment {
  x: number;
  z: number;
  rotY: number;
}

export const CAMPFIRE_POS = { x: 0, z: 0, radius: 1.3 };

// Large eastern frozen skating lake
export const FROZEN_POND = {
  x: 19.5,
  z: -12.0,
  radius: 7.4,
};

// Second cozy small skating pool in the southwest grove
export const SMALL_POND = {
  x: -22.5,
  z: 18.0,
  radius: 4.5,
};

// Charming wooden arch bridge spanning the snow creek near the eastern lake
export const WOOD_BRIDGE = {
  x: 11.2,
  z: -5.8,
  rotY: -0.52,
  length: 5.4,
  width: 2.8,
};

// Open snowy winter festival park (no pre-built cottages — players' igloos & giant snowmen are the landmarks!)
export const COTTAGES: CottageLandmark[] = [];

export interface HighwayBillboardSpec {
  id: string;
  x: number;
  z: number;
  rotY: number;
  kind?: 'ad' | 'leaderboard';
  badge: string;
  headline: string;
  subline: string;
  cta: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  textColor: string;
  /** Optional custom banner image URL (16:8 / 2:1 aspect ratio) to replace canvas ad */
  imageUrl?: string;
}

// 1 Giant Live Snowman TOP 5 LED Jumbotron + 3 Giant Perimeter Highway Billboards!
export const HIGHWAY_BILLBOARDS: HighwayBillboardSpec[] = [
  {
    id: 'billboard-ranking',
    x: 11.5,
    z: -34.0,
    rotY: -0.33,
    kind: 'leaderboard',
    badge: 'LIVE RANKING',
    headline: '눈사람 크기 TOP 5',
    subline: '눈을 오래 굴려 초대형 눈사람 1위에 도전하세요!',
    cta: '실시간 순위 집계 중',
    bgFrom: '#102447',
    bgTo: '#1f497d',
    accent: '#ffd866',
    textColor: '#ffffff',
  },
  {
    id: 'billboard-nw',
    x: -28.0,
    z: -23.5,
    rotY: 0.87,
    kind: 'ad',
    badge: 'WINTER PLAY · 24H',
    headline: '스노우타운 겨울 광장',
    subline: '친구랑 눈 굴리고 · 손가락으로 눈밭에 그림 그려요',
    cta: '초대 링크 보내고 같이 놀기 →',
    bgFrom: '#124e45',
    bgTo: '#248573',
    accent: '#ffe06b',
    textColor: '#ffffff',
  },
  {
    id: 'billboard-sw',
    x: -27.5,
    z: 26.5,
    rotY: 2.34,
    kind: 'ad',
    badge: 'SNOWBALL FIGHT',
    headline: '한판 붙자! 눈싸움 존',
    subline: '작은 눈덩이를 주워 친구에게 톡! 맞추면 빙글빙글',
    cta: '이글루 위에서 던지면 명중 UP',
    bgFrom: '#752734',
    bgTo: '#c44d42',
    accent: '#ffe38f',
    textColor: '#fffdf7',
  },
  {
    id: 'billboard-se',
    x: 33.5,
    z: 12.5,
    rotY: -1.93,
    kind: 'ad',
    badge: 'IGLOO BUILDER',
    headline: '내 맘대로 이글루 짓기',
    subline: '큰 눈덩이를 조각해 화면 터치로 착착 쌓아보세요',
    cta: '점프해서 지붕 위에도 올라가요!',
    bgFrom: '#203266',
    bgTo: '#4e4296',
    accent: '#7ce8ff',
    textColor: '#ffffff',
  },
];

// Lighter, airier pine & cedar groves — open snow meadows for giant snowmen, igloos & perimeter billboard sightlines!
export const TREES: TreeObstacle[] = (() => {
  const list: TreeObstacle[] = [];
  // Outer forest ring (reduced from 34 -> 14 for spacious horizon views)
  const outerCount = 14;
  for (let i = 0; i < outerCount; i++) {
    const a = (i / outerCount) * Math.PI * 2 + (i % 2) * 0.08;
    const r = 42.5 + ((i * 7) % 4) * 1.1;
    list.push({
      id: `to-${i}`,
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      scale: 1.08 + ((i * 13) % 4) * 0.12,
      radius: 1.05,
      variant: i % 3 === 0 ? 'cedar' : 'pine',
    });
  }

  // Selective scenic accent trees positioned cleanly clear of all 4 giant perimeter billboards
  const accents: Array<[number, number, number, 'pine' | 'cedar']> = [
    [-16, -34, 1.18, 'pine'],
    [-4, -32, 1.15, 'cedar'],
    [32, -18, 1.15, 'pine'],
    [25, 28, 1.2, 'cedar'],
    [10, 32, 1.12, 'pine'],
    [-14, 34, 1.2, 'pine'],
    [-35, 3, 1.15, 'cedar'],
    [-34, -12, 1.1, 'pine'],
  ];

  accents.forEach(([x, z, scale, variant], i) => {
    list.push({ id: `ta-${i}`, x, z, scale, radius: 0.92 * scale, variant });
  });

  return list;
})();

export const ROCKS: RockObstacle[] = [
  { id: 'r1', x: -14.5, z: -15.5, scale: 1.1, radius: 0.9 },
  { id: 'r2', x: 26.0, z: -6.5, scale: 1.0, radius: 0.85 },
  { id: 'r3', x: 11.5, z: 21.5, scale: 1.2, radius: 0.95 },
  { id: 'r4', x: -21.0, z: 2.5, scale: 0.95, radius: 0.8 },
  { id: 'r5', x: 2.5, z: -23.0, scale: 1.05, radius: 0.88 },
  { id: 'r6', x: -16.0, z: 21.0, scale: 1.1, radius: 0.9 },
  { id: 'r7', x: 28.5, z: 7.5, scale: 0.95, radius: 0.82 },
];

export const LAMP_POSTS: LampPost[] = [
  { id: 'l1', x: -4.8, z: 4.8 },
  { id: 'l2', x: 4.8, z: -4.8 },
  { id: 'l3', x: 4.8, z: 4.8 },
  { id: 'l4', x: -4.8, z: -4.8 },
  { id: 'l5', x: -12.5, z: 1.8 },
  { id: 'l6', x: -22.0, z: -1.5 },
  { id: 'l7', x: -8.5, z: -18.5 },
  { id: 'l8', x: 11.8, z: -11.5 },
  { id: 'l9', x: 18.0, z: 10.5 },
  { id: 'l10', x: 1.5, z: 16.5 },
];

export const FENCES: FenceSegment[] = [
  // Cozy wooden fences beside the north & west paths
  { x: -16.5, z: -20.5, rotY: 0.35 },
  { x: -14.8, z: -19.8, rotY: 0.35 },
  { x: -6.8, z: -21.0, rotY: 0.35 },
  { x: -24.0, z: -9.2, rotY: 1.4 },
  { x: -23.6, z: -7.4, rotY: 1.4 },
  { x: 19.5, z: 18.2, rotY: -0.75 },
  { x: 20.9, z: 17.0, rotY: -0.75 },
];

export interface WinterBush {
  x: number;
  z: number;
  scale: number;
  hasBerries: boolean;
}

export const WINTER_BUSHES: WinterBush[] = [
  { x: -14.2, z: -23.0, scale: 1.05, hasBerries: true },
  { x: -8.6, z: -23.4, scale: 0.92, hasBerries: true },
  { x: -26.2, z: -1.4, scale: 1.0, hasBerries: true },
  { x: -26.0, z: -7.6, scale: 0.88, hasBerries: false },
  { x: 21.8, z: 16.5, scale: 1.02, hasBerries: true },
  { x: 26.8, z: 12.2, scale: 0.9, hasBerries: true },
  { x: 7.4, z: -3.2, scale: 0.85, hasBerries: true },
  { x: 14.5, z: -8.6, scale: 0.94, hasBerries: false },
  { x: -6.4, z: 5.4, scale: 0.86, hasBerries: true },
  { x: 6.2, z: -5.2, scale: 0.82, hasBerries: true },
  { x: -17.5, z: 14.5, scale: 0.95, hasBerries: true },
  { x: 12.0, z: 14.8, scale: 0.9, hasBerries: false },
  { x: -2.6, z: -15.8, scale: 0.88, hasBerries: true },
  { x: 3.4, z: 16.2, scale: 0.92, hasBerries: true },
];

export interface SnowLantern {
  x: number;
  z: number;
}

export const SNOW_LANTERNS: SnowLantern[] = [
  { x: -7.8, z: -14.2 },
  { x: -16.8, z: -0.8 },
  { x: 9.2, z: 6.2 },
  { x: 14.2, z: -3.4 },
  { x: -3.2, z: 12.8 },
  { x: -18.0, z: 17.5 },
];

export interface SnowDrift {
  x: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotY: number;
}

export const SNOW_DRIFTS: SnowDrift[] = [
  { x: -18.5, z: -19.5, sx: 2.8, sy: 0.45, sz: 1.7, rotY: 0.4 },
  { x: 8.5, z: -21.5, sx: 3.2, sy: 0.52, sz: 1.9, rotY: -0.3 },
  { x: 28.5, z: -15.0, sx: 3.4, sy: 0.55, sz: 2.1, rotY: 0.9 },
  { x: 29.0, z: 3.5, sx: 2.9, sy: 0.48, sz: 1.8, rotY: 1.2 },
  { x: 14.5, z: 24.5, sx: 3.6, sy: 0.54, sz: 2.0, rotY: -0.6 },
  { x: -11.5, z: 25.5, sx: 3.2, sy: 0.5, sz: 1.9, rotY: 0.25 },
  { x: -29.5, z: 11.5, sx: 3.1, sy: 0.48, sz: 1.8, rotY: 1.1 },
  { x: -31.0, z: -12.0, sx: 3.5, sy: 0.56, sz: 2.0, rotY: -0.8 },
];

// Curving Animal Crossing stepping stone paths radiating to all districts
export const STONE_STONES: Array<{ x: number; z: number; r: number }> = (() => {
  const stones: Array<{ x: number; z: number; r: number }> = [];
  // West path toward Cocoa Workshop cottage
  for (let i = 0; i < 12; i++) {
    stones.push({ x: -5.8 - i * 1.55, z: Math.sin(i * 0.45) * 1.1, r: 0.56 });
  }
  // North path toward Snow Bunny cottage
  for (let i = 0; i < 10; i++) {
    stones.push({ x: -2.2 - i * 0.72, z: -6.2 - i * 1.45, r: 0.54 });
  }
  // South path into the giant South Snow Meadow
  for (let i = 0; i < 9; i++) {
    stones.push({ x: Math.sin(i * 0.55) * 0.9, z: 6.0 + i * 1.55, r: 0.54 });
  }
  // Southeast path toward Snowman Lab cottage
  for (let i = 0; i < 10; i++) {
    stones.push({ x: 5.5 + i * 1.4, z: 4.0 + i * 0.85, r: 0.52 });
  }
  return stones;
})();

export function getSurfaceType(x: number, z: number): 'ice' | 'stone' | 'snow' {
  // Plaza cobblestone center (radius 5.2m)
  if (x * x + z * z < 5.1 * 5.1) return 'stone';

  // Main Frozen Lake
  if ((x - FROZEN_POND.x) ** 2 + (z - FROZEN_POND.z) ** 2 < (FROZEN_POND.radius - 0.15) ** 2) {
    return 'ice';
  }
  // Southwest Frozen Pool
  if ((x - SMALL_POND.x) ** 2 + (z - SMALL_POND.z) ** 2 < (SMALL_POND.radius - 0.15) ** 2) {
    return 'ice';
  }
  for (const s of STONE_STONES) {
    const dx = x - s.x;
    const dz = z - s.z;
    if (dx * dx + dz * dz < (s.r + 0.25) ** 2) {
      return 'stone';
    }
  }
  return 'snow';
}

export function getInitialWorldProps(): WorldPropItem[] {
  return [
    { id: 'prop-carrot-1', propType: 'carrot', x: -5.6, z: 3.4 },
    { id: 'prop-carrot-2', propType: 'carrot', x: -12.4, z: -18.0 },
    { id: 'prop-carrot-3', propType: 'carrot', x: 7.4, z: 8.8 },
    { id: 'prop-carrot-4', propType: 'carrot', x: -15.0, z: 12.0 },
    { id: 'prop-branches-1', propType: 'branches', x: -14.8, z: -9.5 },
    { id: 'prop-branches-2', propType: 'branches', x: 13.8, z: 9.2 },
    { id: 'prop-branches-3', propType: 'branches', x: 4.5, z: -14.5 },
    { id: 'prop-bucket-1', propType: 'bucket', x: 4.8, z: 3.5 },
    { id: 'prop-bucket-2', propType: 'bucket', x: 19.2, z: 12.8 },
    { id: 'prop-beanie-1', propType: 'beanie', x: 3.2, z: -5.5 },
    { id: 'prop-beanie-2', propType: 'beanie', x: -21.8, z: -4.2 },
    { id: 'prop-scarf-1', propType: 'scarf', x: -3.2, z: -5.8 },
    { id: 'prop-scarf-2', propType: 'scarf', x: -4.2, z: 15.2 },
  ];
}

export const PROP_META: Record<PropType, { label: string }> = {
  carrot: { label: '당근 코' },
  branches: { label: '나뭇가지 팔' },
  bucket: { label: '양동이 모자' },
  beanie: { label: '방울 털모자' },
  scarf: { label: '포근한 목도리' },
};

export const HAT_STYLES: Array<{ id: HatStyle; label: string }> = [
  { id: 'beanie', label: '방울모자' },
  { id: 'bunny', label: '토끼귀' },
  { id: 'bear', label: '곰돌이귀' },
  { id: 'cat', label: '고양이귀' },
];

export const HAT_COLORS = ['#e76f6f', '#58a4e3', '#58ba87', '#f0b443', '#a682e3', '#f285a7'];
export const SCARF_COLORS = ['#e85d46', '#469ad4', '#4aab7a', '#eb9852', '#b374e8', '#eb6e8a'];
export const COAT_COLORS = ['#fff5e4', '#d8e6de', '#ffe5d9', '#d2ecc6', '#dce8f7', '#f5dae2'];
export const SKIN_COLORS = ['#ffe0c4', '#f7cba2', '#e8b48a', '#c9936a'];

// 10 winter adjectives x 10 winter nouns = 100 fun random nickname combos!
export const RANDOM_ADJECTIVES = [
  '포근한',
  '반짝이는',
  '신나는',
  '하얀',
  '졸린',
  '용감한',
  '상큼한',
  '말랑한',
  '엉뚱한',
  '따뜻한',
] as const;

export const RANDOM_NOUNS = [
  '눈토끼',
  '북극곰',
  '눈사람',
  '펭귄',
  '순록',
  '눈송이',
  '고드름',
  '붕어빵',
  '여우',
  '다람쥐',
] as const;

export function generateRandomSnowName(): string {
  const adj = RANDOM_ADJECTIVES[Math.floor(Math.random() * RANDOM_ADJECTIVES.length)];
  const noun = RANDOM_NOUNS[Math.floor(Math.random() * RANDOM_NOUNS.length)];
  return `${adj}${noun}`;
}

export const SNOWMAN_DIALOGUES: Record<1 | 2 | 3, string[]> = {
  3: [
    '와아! 완벽한 황금비율이야!',
    '오늘 스노우타운 최고의 눈사람은 나야!',
    '이렇게 포근하게 빚어줘서 고마워~',
    '친구들이랑 여기서 기념사진 찍자!',
  ],
  2: [
    '제법 듬직한데? 나 꽤 멋지지!',
    '겨울 바람이 참 상쾌하고 좋네~',
    '당근 코 하나만 꽂아주면 딱이야!',
  ],
  1: [
    '개성 만점! 세상에서 제일 독특한 비율이야!',
    '머리가 조금 크거나 작아도 귀여우면 됐지~',
    '헤헤, 나름 매력 넘치지 않아?',
  ],
};

export function evaluateSnowman(tiers: { radius: number }[]): {
  rating: 1 | 2 | 3;
  ratingLabel: string;
  dialogue: string;
} {
  const bottom = tiers[0]?.radius ?? 0.8;
  const top = tiers[tiers.length - 1]?.radius ?? 0.6;
  const ratio = top / Math.max(bottom, 0.1);
  let rating: 1 | 2 | 3 = 1;
  let ratingLabel = '★ 개성 만점';
  if (ratio >= 0.66 && ratio <= 0.88 && bottom >= 0.55) {
    rating = 3;
    ratingLabel = '★★★ 황금비율';
  } else if (ratio >= 0.52 && ratio <= 0.98) {
    rating = 2;
    ratingLabel = '★★ 듬직함';
  }
  const pool = SNOWMAN_DIALOGUES[rating];
  const dialogue = pool[Math.floor(Math.random() * pool.length)];
  return { rating, ratingLabel, dialogue };
}
