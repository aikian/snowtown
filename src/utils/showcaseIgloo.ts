// 맵 구석에 플레이어들이 함께 지은 것처럼 보이는 완성형 쇼케이스 이글루 (실제 게임 블록으로만 구성)
// 서버(worker)와 혼자 모드(클라이언트)가 같은 배치를 공유한다. 일반 블록과 똑같이 회수·정리 규칙을 따른다.
export const SHOWCASE_IGLOO_POS = { x: -36, z: -36 };
export const SHOWCASE_PREFIX = 'pb-showcase-';

const BLOCK_W = 1.05;
const BLOCK_H = 0.52;
const BUILDERS = ['포근한여우', '말랑한곰', '반짝이는토끼', '눈사람장인', '신나는북극곰', '이글루짱'];

type ShowcaseBlock = {
  id: string;
  shape: 'curved' | 'arch' | 'window' | 'dome' | 'straight' | 'slope';
  x: number;
  y: number;
  z: number;
  rotY: number;
  tiltX: number;
  builderName: string;
  createdAt: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export function makeShowcaseIgloo(createdAt = 0): ShowcaseBlock[] {
  const { x: cx, z: cz } = SHOWCASE_IGLOO_POS;
  const R0 = 2.45;
  const doorAngle = Math.PI * 0.25; // 광장(중앙) 쪽을 바라보는 입구
  const out: ShowcaseBlock[] = [];
  let n = 0;
  const push = (b: Omit<ShowcaseBlock, 'id' | 'builderName' | 'createdAt'>) => {
    out.push({
      ...b,
      x: r2(b.x),
      y: r2(b.y),
      z: r2(b.z),
      rotY: r2(b.rotY),
      tiltX: r2(b.tiltX),
      id: `${SHOWCASE_PREFIX}${n}`,
      builderName: BUILDERS[n % BUILDERS.length],
      createdAt,
    });
    n++;
  };

  const layers = 7;
  for (let k = 0; k < layers; k++) {
    const phi = (k * BLOCK_H) / R0; // 위로 갈수록 안쪽으로 기울어지는 돔 곡률
    const R = R0 * Math.cos(phi);
    const y = BLOCK_H / 2 + R0 * Math.sin(phi);
    const count = Math.max(4, Math.floor((2 * Math.PI * R) / BLOCK_W));
    const offset = (k % 2) * (Math.PI / count); // 실제 플레이어처럼 층마다 엇갈려 쌓기
    for (let i = 0; i < count; i++) {
      const a = offset + (i / count) * Math.PI * 2;
      let da = Math.abs(((a - doorAngle + Math.PI) % (Math.PI * 2)) - Math.PI);
      if (da > Math.PI) da = Math.PI * 2 - da;
      const doorHalf = (BLOCK_W * 0.55) / R;
      if (k <= 1 && da < doorHalf) continue; // 출입구 자리 비우기
      let shape: ShowcaseBlock['shape'] = 'curved';
      if (k === 2 && da < doorHalf) shape = 'arch';
      else if (k === 2 && (Math.abs(da - Math.PI * 0.5) < Math.PI / count || Math.abs(da - Math.PI) < Math.PI / count)) shape = 'window';
      push({ shape, x: cx + Math.sin(a) * R, y, z: cz + Math.cos(a) * R, rotY: a, tiltX: phi });
    }
  }
  // 꼭대기 돔 캡
  push({ shape: 'dome', x: cx, y: BLOCK_H / 2 + R0 * Math.sin((layers * BLOCK_H) / R0) + 0.05, z: cz, rotY: 0, tiltX: 0 });
  // 입구 앞 짧은 터널: 양옆 벽 2단 + 위 지붕 블록
  const dx = Math.sin(doorAngle);
  const dz = Math.cos(doorAngle);
  const px = Math.cos(doorAngle);
  const pz = -Math.sin(doorAngle);
  const tR = R0 + 0.55;
  for (const side of [-1, 1]) {
    for (let h = 0; h < 2; h++) {
      push({
        shape: 'straight',
        x: cx + dx * tR + px * side * 0.62,
        y: BLOCK_H / 2 + h * BLOCK_H,
        z: cz + dz * tR + pz * side * 0.62,
        rotY: doorAngle - Math.PI / 2,
        tiltX: 0,
      });
    }
  }
  push({ shape: 'arch', x: cx + dx * tR, y: BLOCK_H * 2.5, z: cz + dz * tR, rotY: doorAngle, tiltX: 0 });
  return out;
}
