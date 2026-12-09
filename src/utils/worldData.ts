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

// 3 Cozy Animal Crossing Storybook Cottages framing the village!
export const COTTAGES: CottageLandmark[] = [
  {
    id: 'cottage-north',
    x: -11.5,
    z: -24.5,
    rotY: 0.35,
    roofColor: '#d95d5d',
    wallColor: '#fff4df',
    doorColor: '#5c8d76',
    radius: 3.3,
    name: '눈토끼네 오두막',
  },
  {
    id: 'cottage-west',
    x: -28.0,
    z: -4.5,
    rotY: 1.38,
    roofColor: '#4c8bc4',
    wallColor: '#faeee0',
    doorColor: '#d97a4a',
    radius: 3.3,
    name: '코코아 공방',
  },
  {
    id: 'cottage-east',
    x: 24.5,
    z: 14.5,
    rotY: -2.35,
    roofColor: '#5fa37a',
    wallColor: '#fff7e8',
    doorColor: '#c95e5e',
    radius: 3.3,
    name: '눈사람 연구소',
  },
];

// Deterministic scenic pine & cedar trees around the huge 50m island, leaving giant open meadows!
export const TREES: TreeObstacle[] = (() => {
  const list: TreeObstacle[] = [];
  // Outer forest ring
  const outerCount = 34;
  for (let i = 0; i < outerCount; i++) {
    const a = (i / outerCount) * Math.PI * 2 + (i % 2) * 0.04;
    const r = 40.5 + ((i * 7) % 6) * 0.9;
    list.push({
      id: `to-${i}`,
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      scale: 1.05 + ((i * 13) % 5) * 0.12,
      radius: 1.05,
      variant: i % 3 === 0 ? 'cedar' : 'pine',
    });
  }

  // Mid-island scenic clusters (carefully placed outside cottages, ponds, and big snow meadows!)
  const accents: Array<[number, number, number, 'pine' | 'cedar']> = [
    [-21, -21, 1.25, 'pine'],
    [-16, -27, 1.05, 'cedar'],
    [-3, -29, 1.2, 'pine'],
    [7, -27, 1.15, 'cedar'],
    [16, -25, 1.3, 'pine'],
    [29, -19, 1.1, 'pine'],
    [32, -7, 1.2, 'cedar'],
    [31, 4, 1.15, 'pine'],
    [28, 22, 1.25, 'cedar'],
    [16, 29, 1.15, 'pine'],
    [5, 31, 1.2, 'cedar'],
    [-8, 30, 1.1, 'pine'],
    [-19, 28, 1.25, 'pine'],
    [-31, 16, 1.1, 'cedar'],
    [-34, 4, 1.2, 'pine'],
    [-32, -13, 1.15, 'cedar'],
    // Interior village framing trees
    [-17, -11, 0.95, 'pine'],
    [-19, 6, 1.0, 'cedar'],
    [14, 12, 0.96, 'pine'],
    [5, -16, 0.92, 'cedar'],
    [-5, 19, 0.98, 'pine'],
    [26, -2, 0.95, 'cedar'],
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
