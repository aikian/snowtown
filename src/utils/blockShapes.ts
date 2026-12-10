import { BlockShape } from '../types/game';

// All 6 snow block shapes share the SAME uniform base dimensions so they interlock seamlessly!
export const BLOCK_UNIT = {
  width: 1.05,
  height: 0.52,
  depth: 0.52,
};

export const CARVE_MIN_RADIUS = 0.52;

export const BLOCK_SHAPE_META: Record<
  BlockShape,
  { name: string; shortName: string; tip: string }
> = {
  straight: {
    name: '기본 직선 블록',
    shortName: '직선',
    tip: '반듯한 벽면·바닥·기둥을 탄탄하게 쌓기 좋아요',
  },
  curved: {
    name: '곡선 벽돌 블록',
    shortName: '곡선',
    tip: '둥근 이글루 외벽을 자연스럽게 두르기 좋아요',
  },
  slope: {
    name: '경사 지붕 블록',
    shortName: '경사',
    tip: '안쪽으로 모이는 돔 벽과 지붕을 매끄럽게 올려요',
  },
  arch: {
    name: '아치 입구 블록',
    shortName: '아치',
    tip: '이글루 출입구나 통로 위를 둥글게 연결해요',
  },
  window: {
    name: '눈 창문 블록',
    shortName: '창문',
    tip: '가운데 둥근 창으로 따뜻한 랜턴 불빛이 새어 나와요',
  },
  dome: {
    name: '돔 천장 캡',
    shortName: '돔캡',
    tip: '이글루 꼭대기 천장을 볼록하게 덮어 완성해요',
  },
};

export const BLOCK_SHAPES: BlockShape[] = ['straight', 'curved', 'slope', 'arch', 'window', 'dome'];

export function getBlocksFromSnowballRadius(radius: number): number {
  if (radius < CARVE_MIN_RADIUS) return 0;
  if (radius >= 1.55) return 5;
  if (radius >= 1.2) return 4;
  if (radius >= 0.92) return 3;
  if (radius >= 0.7) return 2;
  return 1;
}
