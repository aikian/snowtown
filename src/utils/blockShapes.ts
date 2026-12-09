import { BlockShape } from '../types/game';

// All 4 snow block shapes share the SAME uniform base dimensions so they interlock seamlessly!
export const BLOCK_UNIT = {
  width: 1.05,
  height: 0.52,
  depth: 0.52,
};

// Minimum snowball radius required to carve into a snow block
export const CARVE_MIN_RADIUS = 0.52;

export const BLOCK_SHAPE_META: Record<
  BlockShape,
  { name: string; shortName: string; emoji: string; tip: string }
> = {
  straight: {
    name: '기본 직선 블록',
    shortName: '직선',
    emoji: '🧱',
    tip: '벽면·바닥·입구 기둥을 반듯하게 쌓기 좋아요',
  },
  curved: {
    name: '곡선 벽돌 블록',
    shortName: '곡선',
    emoji: '🌙',
    tip: '둥근 이글루 외벽을 자연스럽게 두르기 좋아요',
  },
  slope: {
    name: '경사 지붕 블록',
    shortName: '경사',
    emoji: '📐',
    tip: '안쪽으로 모이는 돔 천장과 지붕에 딱 맞아요',
  },
  arch: {
    name: '아치 입구 블록',
    shortName: '아치',
    emoji: '⛩️',
    tip: '이글루 출입구나 창문 위를 둥글게 연결해요',
  },
};

export const BLOCK_SHAPES: BlockShape[] = ['straight', 'curved', 'slope', 'arch'];

export function getBlocksFromSnowballRadius(radius: number): number {
  if (radius < CARVE_MIN_RADIUS) return 0;
  if (radius >= 1.55) return 5;
  if (radius >= 1.2) return 4;
  if (radius >= 0.92) return 3;
  if (radius >= 0.7) return 2;
  return 1;
}
