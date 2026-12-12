// SnowTown Cloudflare Workers + SQLite Durable Objects (WebSocket Hibernation API)
// Hardened production architecture:
// - 40-player hard cap per room, 30-player soft auto-fill starting from Room 1 (OPEN -> OPEN-2 .. OPEN-12)
// - Invite-link players always join their friend's room up to the 40-player hard cap (even when 30..39 online)
// - Real-time SQLite-persisted global stats (cumulative visits & cumulative play time)
// - Strict security controls: allowlisted DO rooms, strict schema/hex validation, salted IP hashing (no raw IP PII),
//   Origin enforcement, per-IP socket limit, per-socket rate limit, CSP/HSTS/X-Frame-Options security headers

import { DurableObject } from 'cloudflare:workers';
import { EmailMessage } from 'cloudflare:email';
import { makeShowcaseIgloo, SHOWCASE_PREFIX } from '../src/utils/showcaseIgloo';
import { ADMIN_PAGE_HTML } from './adminPage';

export interface Env {
  SNOW_ROOM: DurableObjectNamespace<SnowRoomDO>;
  ASSETS?: Fetcher;
  MAIL?: { send(message: EmailMessage): Promise<void> };
  ADMIN_KEY?: string;
}

const MAIL_FROM = 'snowtown@uxostd.com';
const MAIL_TO = 'uxostd@gmail.com';

const BIRTHDAY_TEMPLATES: Record<string, (name: string) => string> = {
  bday_cake: (n) => `${n} 생일 축하해! 🎂`,
  bday_born: (n) => `${n} 태어나줘서 고마워 ❄️`,
  bday_happy: (n) => `${n} 오늘 제일 행복해라! ✨`,
  bday_hbd: (n) => `${n} 해피 버스데이! ☃️`,
  bday_flower: (n) => `${n} 올겨울 꽃길만 걸어 🎁`,
  bday_best: (n) => `${n} 세상에서 제일 축하해! 🎉`,
};
const VALID_BDAY_PRESETS = new Set(['cake', 'snowman', 'fireworks', 'gift']);
const DATA_URL_IMG_RE = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/;

export interface BirthdayEntry {
  id: string;
  recipient: string;
  sender: string;
  message: string;
  bgPreset: string;
  drawingDataUrl?: string;
  isCustom?: boolean;
  createdAt: number;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function cleanDrawingDataUrl(v: unknown): string {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (!s || s.length > 58000) return '';
  if (!DATA_URL_IMG_RE.test(s)) return '';
  return s;
}

function buildModerationMime(opts: {
  id: string;
  recipient: string;
  sender: string;
  message: string;
  bgPreset: string;
  hasDrawing: boolean;
  approveUrl: string;
  rejectUrl: string;
  previewUrl: string;
}): string {
  const subjectText = `[스노우타운 전광판 승인요청] ${opts.recipient} - ${opts.message.slice(0, 24)}`;
  const subjectEncoded = `=?UTF-8?B?${encodeBase64Utf8(subjectText)}?=`;
  const msgId = `<bday-${opts.id}-${Date.now()}@uxostd.com>`;
  const html = `<!doctype html>
<html lang="ko"><body style="margin:0;padding:24px;background:#0e1d36;font-family:-apple-system,BlinkMacSystemFont,'Noto Sans KR',sans-serif;color:#111827;">
  <div style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,0.22);">
    <div style="background:linear-gradient(135deg,#13335f,#2563a8);padding:22px 24px;color:#ffffff;">
      <div style="font-size:12px;letter-spacing:1.2px;font-weight:700;color:#7ce8ff;">SNOWTOWN BILLBOARD REVIEW</div>
      <h2 style="margin:6px 0 0;font-size:21px;">🎂 커스텀 전광판 메시지 승인 요청</h2>
    </div>
    <div style="padding:22px 24px;">
      <p style="margin:0 0 14px;font-size:14px;color:#475569;">스노우타운 생일·축하 전광판에 새 커스텀 문구가 접수되었습니다. 아래 내용을 확인 후 버튼 하나로 바로 승인 또는 반려할 수 있습니다.</p>
      <div style="background:#f1f7fd;border:1px solid #d5e6f7;border-radius:12px;padding:16px;margin-bottom:18px;">
        <div style="font-size:12px;color:#64748b;margin-bottom:4px;">받는 사람</div>
        <div style="font-size:16px;font-weight:700;color:#0f172a;margin-bottom:10px;">${escapeHtml(opts.recipient)}</div>
        <div style="font-size:12px;color:#64748b;margin-bottom:4px;">커스텀 문구</div>
        <div style="font-size:18px;font-weight:800;color:#1d4ed8;margin-bottom:10px;">${escapeHtml(opts.message)}</div>
        <div style="font-size:12px;color:#64748b;">보낸 사람: <strong>${escapeHtml(opts.sender || '익명')}</strong> · 테마: <strong>${escapeHtml(opts.bgPreset)}</strong> · 직접 그린 그림: <strong>${opts.hasDrawing ? '포함됨 (아래 미리보기 확인)' : '없음'}</strong></div>
      </div>
      ${
        opts.hasDrawing
          ? `<div style="margin-bottom:16px;text-align:center;"><a href="${escapeHtml(opts.previewUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#eff6ff;color:#1d4ed8;text-decoration:none;font-weight:700;font-size:13px;border:1px solid #bfdbfe;">🎨 첨부된 그림 미리보기 확인</a></div>`
          : ''
      }
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
        <tr>
          <td width="48%" style="padding-right:6px;">
            <a href="${escapeHtml(opts.approveUrl)}" style="display:block;text-align:center;background:#10b981;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 12px;border-radius:12px;">✅ 승인하고 전광판 게시</a>
          </td>
          <td width="48%" style="padding-left:6px;">
            <a href="${escapeHtml(opts.rejectUrl)}" style="display:block;text-align:center;background:#ef4444;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 12px;border-radius:12px;">❌ 반려하기</a>
          </td>
        </tr>
      </table>
      <p style="margin:18px 0 0;font-size:12px;color:#94a3b8;text-align:center;">요청 ID: ${escapeHtml(opts.id)} · select.uxo.kr/snowtown</p>
    </div>
  </div>
</body></html>`;
  const htmlB64 = encodeBase64Utf8(html).replace(/.{1,76}/g, '$&\r\n');
  return [
    `From: =?UTF-8?B?${encodeBase64Utf8('스노우타운 전광판')}?= <${MAIL_FROM}>`,
    `To: <${MAIL_TO}>`,
    `Subject: ${subjectEncoded}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${msgId}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/html; charset=UTF-8`,
    `Content-Transfer-Encoding: base64`,
    '',
    htmlB64,
  ].join('\r\n');
}

const BASE_PATH = '/snowtown';
const OPEN_ROOM_CODE = 'OPEN';
const MAX_OPEN_CHANNELS = 12;
const OPEN_CHANNELS = Array.from({ length: MAX_OPEN_CHANNELS }, (_, i) =>
  i === 0 ? OPEN_ROOM_CODE : `OPEN-${i + 1}`
);
const SOFT_OPEN_PLAYERS = 30;
const MAX_OPEN_PLAYERS = 40;

const MAX_SOCKETS_PER_IP = 24; // 같은 와이파이(학교·카페·집)에서 여럿이 들어올 수 있게
const STALE_UNJOINED_MS = 30000; // 입장 안 하고 남은 연결은 30초 뒤 정리
const MAX_MSG_BYTES = 4096;
const MAX_MSGS_PER_SEC = 28;
const WORLD_BOUND = 115;
// 시작 위치: 광장 링 + 장애물 없는 숨은 6곳 (나무·연못·광고판·이글루와 16m 이상 떨어진 빈 눈밭)
const SPAWN_ZONES: Array<{ x: number; z: number; spread: number }> = [
  { x: 0, z: 0, spread: 0 }, // 광장 (아래에서 반지름 7.6 링으로 처리)
  { x: 33.2, z: 43.9, spread: 5 },
  { x: -7.8, z: 51.4, spread: 5 },
  { x: -57.7, z: 22.6, spread: 5 },
  { x: -49.1, z: -13.8, spread: 5 },
  { x: 6.7, z: -44.5, spread: 5 },
  { x: 39.8, z: -47.5, spread: 5 },
];
const MAX_PLACED_BLOCKS = 600;
const MAX_SNOWMEN = 70;
const MAX_SNOWBALLS = 60;
const MAX_SNOW_BLOCKS = 80;
const MAX_DRAW_DOTS = 1800;

const VALID_SHAPES = new Set(['straight', 'curved', 'slope', 'arch', 'window', 'dome']);
const VALID_PROPS = new Set(['carrot', 'branches', 'bucket', 'beanie', 'scarf']);
const VALID_HATS = new Set(['beanie', 'bunny', 'bear', 'cat']);
const VALID_EMOTES = new Set(['wave', 'cheer', 'snowangel', 'sit', 'laugh', 'clap']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;

const ALLOWED_ORIGINS = new Set(['https://select.uxo.kr']);

function isAllowedOrigin(origin: string | null, url: URL): boolean {
  // 인앱 브라우저(인스타·카카오·네이버·페북 등)는 Origin을 빼거나 'null'로 보내기도 함 → 허용
  // (쿠키·로그인을 쓰지 않아 다른 사이트에서 연결해도 위험 없음, 연결 폭주는 IP·메시지 제한이 막음)
  if (!origin || origin === 'null') return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const o = new URL(origin);
    // http로 열린 경우(인앱 브라우저가 https로 안 바꿔줄 때)도 같은 사이트면 허용
    if (o.hostname === 'select.uxo.kr' || o.hostname === url.hostname) return true;
  } catch {
    return false;
  }
  if (/^https:\/\/[a-z0-9-]+\.workers\.dev$/i.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function getRoomLabel(code: string, networkMode: 'server' | 'local'): string {
  if (networkMode === 'local' || code.startsWith('NET-')) return '같은 네트워크 방';
  if (code === OPEN_ROOM_CODE) return '1번 방';
  const m = /^OPEN-(\d+)$/.exec(code);
  if (m) return `${m[1]}번 방`;
  return '1번 방';
}

function isValidOpenChannel(code: string): boolean {
  return OPEN_CHANNELS.includes(code);
}

function clampNum(v: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

// 한국 시간 기준 날짜 (YYYY-MM-DD)
function kstDay(ms: number): string {
  return new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function cleanText(v: unknown, maxLen: number, fallback = ''): string {
  const s = String(v ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, maxLen);
  return s || fallback;
}

function cleanHexColor(v: unknown, fallback: string): string {
  const s = String(v ?? '').trim();
  return HEX_COLOR_RE.test(s) ? s : fallback;
}

function cleanCarrying(raw: unknown): any {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (c.kind === 'small_snowball') {
    return { kind: 'small_snowball' };
  }
  // 들고 있는 눈덩이 (이게 없으면 서버가 carrying을 null로 덮어써서 '눈덩이 들기'가 바로 풀림)
  if (c.kind === 'snowball') {
    return { kind: 'snowball', radius: round2(clampNum(c.radius, 0.2, 0.6, 0.3)) };
  }
  if (c.kind === 'prop') {
    const propType = VALID_PROPS.has(String(c.propType)) ? String(c.propType) : 'carrot';
    return {
      kind: 'prop',
      propType,
      id: cleanText(c.id, 32, `prop_${randomHex(3)}`),
    };
  }
  if (c.kind === 'snowblock') {
    const shape = VALID_SHAPES.has(String(c.shape)) ? String(c.shape) : 'curved';
    const count = Math.round(clampNum(c.count, 1, 12, 1));
    return {
      kind: 'snowblock',
      shape,
      count,
      id: cleanText(c.id, 32, `blk_${randomHex(3)}`),
    };
  }
  return null;
}

function randomHex(bytesLen: number): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`snowtown-net-v2:${ip || 'local'}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf).slice(0, 8), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

// ---- 웹 이벤트 분류 (기기·인앱·유입) ----
function classifyUa(ua: string): { dev: string; app: string | null } {
  const u = (ua || '').toLowerCase();
  const dev = /ipad|tablet/.test(u) ? 'tablet' : /mobi|iphone|android/.test(u) ? 'mobile' : 'desktop';
  const app = /kakaotalk/.test(u)
    ? 'kakao'
    : /instagram/.test(u)
      ? 'instagram'
      : /fban|fbav/.test(u)
        ? 'facebook'
        : /naver\(inapp|naver/.test(u)
          ? 'naver'
          : /threads|barcelona/.test(u)
            ? 'threads'
            : /daangn/.test(u)
              ? 'daangn'
              : null;
  return { dev, app };
}

function classifyBrowser(ua: string): { browser: string; os: string } {
  const u = (ua || '').toLowerCase();
  const os = /iphone|ipad|ipod/.test(u)
    ? 'ios'
    : /android/.test(u)
      ? 'android'
      : /windows/.test(u)
        ? 'windows'
        : /mac os x|macintosh/.test(u)
          ? 'mac'
          : /linux|cros/.test(u)
            ? 'linux'
            : 'other';
  const browser = /kakaotalk|instagram|fban|fbav|naver\(inapp|threads|barcelona|daangn/.test(u)
    ? 'inapp'
    : /whale/.test(u)
      ? 'whale'
      : /samsungbrowser/.test(u)
        ? 'samsung'
        : /edg\//.test(u)
          ? 'edge'
          : /firefox|fxios/.test(u)
            ? 'firefox'
            : /crios|chrome/.test(u)
              ? 'chrome'
              : /safari/.test(u)
                ? 'safari'
                : 'other';
  return { browser, os };
}

function classifyRef(ref: string): string {
  let host = '';
  try {
    host = new URL(ref).hostname.toLowerCase();
  } catch {
    return 'direct';
  }
  if (!host || host.endsWith('uxo.kr')) return 'direct';
  const map: Array<[RegExp, string]> = [
    [/kakao/, 'kakao'],
    [/instagram/, 'instagram'],
    [/threads/, 'threads'],
    [/naver/, 'naver'],
    [/google/, 'google'],
    [/daum|kakao\.com\/search/, 'daum'],
    [/bing/, 'bing'],
    [/daangn|karrot/, 'daangn'],
    [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'x'],
    [/youtube|youtu\.be/, 'youtube'],
    [/facebook|fb\./, 'facebook'],
    [/itch\.io/, 'itch'],
  ];
  for (const [re, name] of map) if (re.test(host)) return name;
  return 'other';
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function isAdmin(request: Request, env: Env): Promise<boolean> {
  const expected = env.ADMIN_KEY || '';
  const given = request.headers.get('x-admin-key') || '';
  if (expected.length < 16 || !given) return false;
  // 길이·타이밍 차이를 줄이기 위해 해시끼리 비교
  return (await sha256Hex(given)) === (await sha256Hex(expected));
}

async function hashIpToNetCode(ip: string): Promise<string> {
  const h = await hashIp(ip);
  return `NET-${h.slice(0, 4)}`;
}

function defaultProps() {
  return [
    { id: 'prop-carrot-1', propType: 'carrot', x: -12.6, z: 4.8 },
    { id: 'prop-carrot-2', propType: 'carrot', x: -12.4, z: -18.0 },
    { id: 'prop-carrot-3', propType: 'carrot', x: 11.4, z: 10.4 },
    { id: 'prop-carrot-4', propType: 'carrot', x: -15.0, z: 12.0 },
    { id: 'prop-branches-1', propType: 'branches', x: -14.8, z: -9.5 },
    { id: 'prop-branches-2', propType: 'branches', x: 13.8, z: 9.2 },
    { id: 'prop-branches-3', propType: 'branches', x: 4.5, z: -14.5 },
    { id: 'prop-bucket-1', propType: 'bucket', x: 12.4, z: 3.8 },
    { id: 'prop-bucket-2', propType: 'bucket', x: 19.2, z: 12.8 },
    { id: 'prop-beanie-1', propType: 'beanie', x: 8.8, z: -10.8 },
    { id: 'prop-beanie-2', propType: 'beanie', x: -21.8, z: -4.2 },
    { id: 'prop-scarf-1', propType: 'scarf', x: -8.6, z: -11.2 },
    { id: 'prop-scarf-2', propType: 'scarf', x: -4.2, z: 15.2 },
  ];
}

function makeDefaultRoomState(code: string, networkMode: 'server' | 'local', ownerHash: string) {
  const now = Date.now();
  const guide = {
    id: `guide-${code}`,
    x: -10.5,
    z: -8.5,
    radius: 2.8,
    size: 'party',
    label: networkMode === 'local' ? '네트워크 협동 이글루' : `스노우타운 ${getRoomLabel(code, networkMode)} 이글루`,
  };
  const starterPlaced = [0, 1, 2, 3, 4].map((i) => {
    const angle = Math.PI * 0.55 + i * 0.39;
    return {
      id: `pb-init-${i}`,
      shape: 'curved',
      x: round2(guide.x + Math.sin(angle) * guide.radius),
      y: 0.26,
      z: round2(guide.z + Math.cos(angle) * guide.radius),
      rotY: round2(angle),
      tiltX: 0.08,
      builderName: '마을안내',
      createdAt: now,
    };
  });
  return {
    roomCode: code,
    hostName: networkMode === 'local' ? '우리 와이파이 마을' : `스노우타운 ${getRoomLabel(code, networkMode)}`,
    networkMode,
    ownerHash,
    timeOfDay: 'morning',
    snowballs: [
      {
        id: 'sb-init-1',
        x: -3.4,
        z: 14.2,
        vx: 0,
        vz: 0,
        radius: 0.58,
        rotX: 0,
        rotZ: 0,
        pushers: [] as string[],
        lastRolledAt: now,
        updatedAt: now,
      },
      {
        id: 'sb-init-2',
        x: 3.4,
        z: 14.5,
        vx: 0,
        vz: 0,
        radius: 0.38,
        rotX: 0,
        rotZ: 0,
        pushers: [] as string[],
        lastRolledAt: now,
        updatedAt: now,
      },
    ],
    snowmen: [] as any[],
    placedBlocks: [...starterPlaced, ...makeShowcaseIgloo(now)] as any[],
    iglooGuides: [guide] as any[],
    snowBlocks: [
      { id: 'blk-init-1', shape: 'curved', x: -7.2, z: -6.8, rotY: 0.3, createdAt: now },
      { id: 'blk-init-2', shape: 'slope', x: -6.5, z: -7.5, rotY: 1.0, createdAt: now },
      { id: 'blk-init-3', shape: 'arch', x: -7.6, z: -5.9, rotY: 0.7, createdAt: now },
    ] as any[],
    props: defaultProps() as any[],
    drawDots: [] as any[],
  };
}

interface SocketMeta {
  id: string;
  ipHash: string;
  joined: boolean;
  queued: boolean;
  connectedAt?: number;
  joinedAt?: number;
  lastStatsAt?: number;
  sessionCounted?: boolean;
  queuedName?: string;
  queuedAppearance?: any;
  player?: any;
}

interface RateBucket {
  count: number;
  windowStart: number;
}

export interface GlobalStats {
  totalVisits: number;
  totalPlaySeconds: number;
  updatedAt: number;
}

export class SnowRoomDO extends DurableObject<Env> {
  private room: ReturnType<typeof makeDefaultRoomState> | null = null;
  private rateMap = new Map<string, RateBucket>();
  private dirtyState = false;
  private lastPersistAt = 0;
  private lastDrawClearAt = 0;
  private cachedGlobalStats: GlobalStats | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Zero-cost automatic heartbeat response while hibernated!
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS kv_state (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS invites (
          token TEXT PRIMARY KEY,
          room_code TEXT NOT NULL,
          sender_name TEXT NOT NULL,
          network_mode TEXT NOT NULL,
          owner_ip TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS birthday_messages (
          id TEXT PRIMARY KEY,
          recipient TEXT NOT NULL,
          sender TEXT NOT NULL,
          message TEXT NOT NULL,
          bg_preset TEXT NOT NULL,
          drawing_data TEXT NOT NULL DEFAULT '',
          is_custom INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL,
          review_token TEXT NOT NULL DEFAULT '',
          ip_hash TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
      `);
      // ---- 관리자 대시보드용 지표 테이블 (중앙 OPEN DO에서만 실제로 쌓임) ----
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS metrics_hourly (
          bucket INTEGER NOT NULL,
          metric TEXT NOT NULL,
          value INTEGER NOT NULL,
          PRIMARY KEY (bucket, metric)
        );
        CREATE TABLE IF NOT EXISTS visitors_daily (
          day TEXT NOT NULL,
          vid TEXT NOT NULL,
          PRIMARY KEY (day, vid)
        );
        CREATE TABLE IF NOT EXISTS room_live (
          room TEXT PRIMARY KEY,
          mode TEXT NOT NULL,
          online INTEGER NOT NULL,
          queued INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
      // 운영 중 남은 관리자 테스트 생일 메시지 정리
      this.ctx.storage.sql.exec(
        "DELETE FROM birthday_messages WHERE id = 'bd_371B7C60' OR sender = '스노우타운QA'"
      );
    });
  }

  private ensureRoom(code: string, networkMode: 'server' | 'local', ownerHash: string) {
    if (this.room) return this.room;
    const row = this.ctx.storage.sql
      .exec<{ v: string }>('SELECT v FROM kv_state WHERE k = ?', 'room_world')
      .toArray()[0];
    if (row?.v) {
      try {
        const parsed = JSON.parse(row.v);
        if (parsed && parsed.roomCode) {
          let dirty = false;
          if (!parsed.ownerHash) {
            parsed.ownerHash = ownerHash || 'server';
            dirty = true;
          }
          if (!parsed.sanitizedV2) {
            if (Array.isArray(parsed.snowmen)) {
              parsed.snowmen = parsed.snowmen.filter((sm: any) => {
                const r0 = sm?.tiers?.[0]?.radius ?? 0;
                const r1 = sm?.tiers?.[1]?.radius ?? 0;
                const tooTiny = r0 < 0.62 || (Array.isArray(sm?.tiers) && sm.tiers.length >= 2 && r0 + r1 < 1.15);
                const inPlaza = Math.hypot(Number(sm?.x) || 0, Number(sm?.z) || 0) < 10.6;
                return !tooTiny && !inPlaza;
              });
            }
            if (Array.isArray(parsed.snowballs)) {
              parsed.snowballs = parsed.snowballs.filter(
                (b: any) => Math.hypot(Number(b?.x) || 0, Number(b?.z) || 0) >= 10.2
              );
            }
            parsed.props = defaultProps();
            parsed.sanitizedV2 = true;
            dirty = true;
          }
          if (!parsed.showcaseIglooV1) {
            const blocks = Array.isArray(parsed.placedBlocks) ? parsed.placedBlocks : [];
            const rest = blocks.filter((b: any) => !String(b?.id || '').startsWith(SHOWCASE_PREFIX));
            parsed.placedBlocks = [...rest.slice(-(MAX_PLACED_BLOCKS - 90)), ...makeShowcaseIgloo(Date.now())];
            parsed.showcaseIglooV1 = true;
            dirty = true;
          }
          this.room = parsed;
          if (dirty) this.persistRoom(true);
          return this.room!;
        }
      } catch {
        // Fallback to fresh world
      }
    }
    this.room = makeDefaultRoomState(code, networkMode, ownerHash);
    this.persistRoom(true);
    return this.room;
  }

  private persistRoom(force = false) {
    if (!this.room) return;
    const now = Date.now();
    if (!force && now - this.lastPersistAt < 4000) {
      this.dirtyState = true;
      return;
    }
    this.dirtyState = false;
    this.lastPersistAt = now;
    try {
      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO kv_state (k, v) VALUES (?, ?)',
        'room_world',
        JSON.stringify(this.room)
      );
    } catch {
      // Ignore transient storage serialization edge
    }
  }

  // ===================== 관리자 대시보드 지표 =====================
  private metricDelta: Record<string, number> = {};
  private lastReportMs = 0;
  private chatAt = new Map<string, number>();
  private roomMs = new Map<string, number>();
  private roomReserved = new Map<string, { n: number; at: number }>();
  private trackDedupe = new Map<string, number>();

  private bump(name: string, n = 1) {
    this.metricDelta[name] = (this.metricDelta[name] || 0) + n;
  }

  // 방 서버 → 중앙(OPEN) 서버로 현재 인원과 누적 카운터 보고
  private async flushMetrics() {
    const room = this.room;
    if (!room) return;
    const active = this.getActiveSockets();
    const online = active.filter((a) => a.meta.joined).length;
    const queued = active.filter((a) => a.meta.queued).length;
    const counters = this.metricDelta;
    this.metricDelta = {};
    try {
      if (room.roomCode === OPEN_ROOM_CODE) {
        await this.reportRoom(room.roomCode, room.networkMode, online, queued, counters, 0);
      } else {
        const t0 = Date.now();
        await this.env.SNOW_ROOM.getByName(OPEN_ROOM_CODE).reportRoom(room.roomCode, room.networkMode, online, queued, counters, this.lastReportMs);
        this.lastReportMs = Date.now() - t0;
      }
    } catch {
      for (const [k, v] of Object.entries(counters)) this.bump(k, v);
    }
  }

  private addHourly(bucket: number, metric: string, value: number, mode: 'add' | 'max' = 'add') {
    if (!/^[a-z0-9_:.-]{1,48}$/.test(metric)) return;
    const v = Math.max(0, Math.min(1e9, Math.floor(Number(value) || 0)));
    if (v <= 0 && mode === 'add') return;
    this.ctx.storage.sql.exec(
      mode === 'add'
        ? 'INSERT INTO metrics_hourly (bucket, metric, value) VALUES (?, ?, ?) ON CONFLICT(bucket, metric) DO UPDATE SET value = value + excluded.value'
        : 'INSERT INTO metrics_hourly (bucket, metric, value) VALUES (?, ?, ?) ON CONFLICT(bucket, metric) DO UPDATE SET value = MAX(value, excluded.value)',
      bucket,
      metric,
      v
    );
  }

  // ---- 방 자동 관리 설정 (중앙 OPEN DO에 저장) ----
  async getRoomConfig(): Promise<RoomConfig> {
    const row = this.ctx.storage.sql
      .exec<{ v: string }>('SELECT v FROM kv_state WHERE k = ?', 'room_config')
      .toArray()[0];
    let raw: any = {};
    try {
      raw = row?.v ? JSON.parse(row.v) : {};
    } catch {
      raw = {};
    }
    return normalizeRoomConfig(raw);
  }

  async setRoomConfig(patch: Partial<RoomConfig>): Promise<RoomConfig> {
    const cur = await this.getRoomConfig();
    const next = normalizeRoomConfig({ ...cur, ...patch });
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO kv_state (k, v) VALUES (?, ?)', 'room_config', JSON.stringify(next));
    return next;
  }

  // RPC (중앙): 들어갈 방을 한 번에 결정 (방마다 따로 묻지 않아 입장이 빠름)
  async pickOpenRoom(): Promise<string> {
    const cfg = await this.getRoomConfig();
    const now = Date.now();
    const open = Math.max(1, Math.min(cfg.openRooms, cfg.maxRooms, OPEN_CHANNELS.length));
    const live = new Map<string, number>();
    for (const r of this.ctx.storage.sql
      .exec<{ room: string; online: number }>('SELECT room, online FROM room_live WHERE updated_at > ?', now - 600000)
      .toArray()) {
      live.set(r.room, r.online);
    }
    // 중앙 방(1번)은 지금 연결 기준으로 정확하게
    live.set(OPEN_ROOM_CODE, this.getActiveSockets().filter((a) => a.meta.joined).length);
    let fallback: string | null = null;
    for (let i = 0; i < open; i++) {
      const ch = OPEN_CHANNELS[i];
      const res = this.roomReserved.get(ch);
      const reserved = res && now - res.at < 15000 ? res.n : 0;
      const online = (live.get(ch) || 0) + reserved;
      const slow = cfg.autoOpen && online >= 8 && (this.roomMs.get(ch) || 0) > cfg.slowMs;
      if (online < cfg.softCap && !slow) {
        if (ch !== OPEN_ROOM_CODE) this.roomReserved.set(ch, { n: reserved + 1, at: now });
        return ch;
      }
      if (!fallback && online < MAX_OPEN_PLAYERS) fallback = ch;
    }
    if (cfg.autoOpen && open < Math.min(cfg.maxRooms, OPEN_CHANNELS.length)) {
      await this.setRoomConfig({ openRooms: open + 1 });
      const ch = OPEN_CHANNELS[open];
      this.roomReserved.set(ch, { n: 1, at: now });
      return ch;
    }
    return fallback || OPEN_CHANNELS[open - 1] || OPEN_ROOM_CODE;
  }

  // RPC (중앙): 방 상태 + 카운터 수신
  async reportRoom(room: string, mode: string, online: number, queued: number, counters: Record<string, number>, ms = 0) {
    const now = Date.now();
    this.roomMs.set(room, Math.max(0, Math.floor(Number(ms) || 0)));
    this.roomReserved.delete(room);
    // 마지막으로 열린 방이 비면 자동으로 닫기 (1번 방은 항상 열림)
    if (mode !== 'local' && online === 0) {
      const cfg = await this.getRoomConfig();
      if (cfg.autoOpen && cfg.openRooms > 1 && room === OPEN_CHANNELS[cfg.openRooms - 1]) {
        await this.setRoomConfig({ openRooms: cfg.openRooms - 1 });
      }
    }
    const bucket = Math.floor(now / 3600000) * 3600000;
    const cleanRoom = cleanText(room, 24, 'OPEN');
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO room_live (room, mode, online, queued, updated_at) VALUES (?, ?, ?, ?, ?)',
      cleanRoom,
      mode === 'local' ? 'local' : 'server',
      Math.max(0, Math.floor(online) || 0),
      Math.max(0, Math.floor(queued) || 0),
      now
    );
    for (const [k, v] of Object.entries(counters || {})) this.addHourly(bucket, k, v);
    const total = this.ctx.storage.sql
      .exec<{ t: number }>('SELECT COALESCE(SUM(online), 0) AS t FROM room_live WHERE updated_at > ?', now - 120000)
      .toArray()[0]?.t ?? 0;
    this.addHourly(bucket, 'ccu_peak', total, 'max');
    if (Math.random() < 0.02) {
      this.ctx.storage.sql.exec('DELETE FROM metrics_hourly WHERE bucket < ?', now - 120 * 86400000);
      this.ctx.storage.sql.exec('DELETE FROM visitors_daily WHERE day < ?', kstDay(now - 120 * 86400000));
      this.ctx.storage.sql.exec('DELETE FROM room_live WHERE updated_at < ?', now - 86400000);
    }
    return { ok: true };
  }

  // RPC (중앙): 순방문자 기록 (익명 IP 해시, 하루 1번)
  async recordVisitor(vid: string) {
    const now = Date.now();
    const day = kstDay(now);
    const clean = cleanText(vid, 40, '');
    if (!clean) return;
    const seenBefore = this.ctx.storage.sql
      .exec<{ c: number }>('SELECT COUNT(*) AS c FROM visitors_daily WHERE vid = ?', clean)
      .toArray()[0]?.c ?? 0;
    const already = this.ctx.storage.sql
      .exec<{ c: number }>('SELECT COUNT(*) AS c FROM visitors_daily WHERE day = ? AND vid = ?', day, clean)
      .toArray()[0]?.c ?? 0;
    if (already) return;
    this.ctx.storage.sql.exec('INSERT OR IGNORE INTO visitors_daily (day, vid) VALUES (?, ?)', day, clean);
    const bucket = Math.floor(now / 3600000) * 3600000;
    this.addHourly(bucket, seenBefore ? 'visitor_returning' : 'visitor_new', 1);
  }

  // RPC (중앙): 웹페이지 이벤트(페이지뷰·광고 클릭 등) — 같은 사람의 같은 이벤트는 30초에 1번만
  async trackEvents(vid: string, events: Array<[string, number]>) {
    const now = Date.now();
    const bucket = Math.floor(now / 3600000) * 3600000;
    if (!events.length) return;
    // 묶음의 첫 이벤트(페이지뷰·광고 클릭 등) 기준으로 중복을 막아 기기·유입 수와 어긋나지 않게
    const key = `${vid}|${events[0][0]}|${events[1]?.[0] || ''}`;
    const last = this.trackDedupe.get(key) || 0;
    if (now - last < 30000) return;
    this.trackDedupe.set(key, now);
    for (const [name, n] of events.slice(0, 10)) this.addHourly(bucket, name, n);
    if (this.trackDedupe.size > 5000) this.trackDedupe.clear();
  }

  // 지표 추적을 켜기 전(대시보드 도입 전) 기록을 한 번 계산해서 고정 저장
  // - 방문·플레이 시간: 누적 통계(전체) - 추적 시작 후 쌓인 값
  // - 플레이어 수: 추적 전에 만든 눈사람·블록·생일 축하의 이름 기준 (중복 이름 제외, 안내·테스트 이름 제외)
  private getPreTracking(): { start: number; visits: number; playSec: number; players: number } | null {
    try {
      const saved = this.ctx.storage.sql
        .exec<{ v: string }>('SELECT v FROM kv_state WHERE k = ?', 'pre_tracking_v1')
        .toArray()[0];
      if (saved) return JSON.parse(saved.v);
      const start = this.ctx.storage.sql
        .exec<{ b: number | null }>('SELECT MIN(bucket) AS b FROM metrics_hourly')
        .toArray()[0]?.b;
      if (!start) return null;
      const sums: Record<string, number> = {};
      for (const r of this.ctx.storage.sql
        .exec<{ metric: string; v: number }>(
          "SELECT metric, SUM(value) AS v FROM metrics_hourly WHERE metric IN ('join','session_sec') GROUP BY metric"
        )
        .toArray()) {
        sums[r.metric] = Number(r.v) || 0;
      }
      const g = this.loadGlobalStats();
      const skip = new Set(['마을안내', '스노우타운QA', '점검', '']);
      const names = new Set<string>();
      const add = (n: unknown, at: unknown) => {
        const name = String(n || '').trim();
        if (!skip.has(name) && Number(at) > 0 && Number(at) < start) names.add(name);
      };
      if (this.room) {
        for (const sm of this.room.snowmen) add(sm.creatorName, sm.createdAt);
        for (const b of this.room.placedBlocks) {
          if (String(b.id).startsWith('pb-init-') || String(b.id).startsWith(SHOWCASE_PREFIX)) continue;
          add(b.builderName, b.createdAt);
        }
      }
      for (const r of this.ctx.storage.sql
        .exec<{ sender: string; created_at: number }>('SELECT sender, created_at FROM birthday_messages')
        .toArray()) {
        add(r.sender, r.created_at);
      }
      const pre = {
        start,
        visits: Math.max(0, g.totalVisits - (sums.join || 0)),
        playSec: Math.max(0, g.totalPlaySeconds - (sums.session_sec || 0)),
        players: names.size,
      };
      if (this.room) {
        this.ctx.storage.sql.exec('INSERT OR REPLACE INTO kv_state (k, v) VALUES (?, ?)', 'pre_tracking_v1', JSON.stringify(pre));
      }
      return pre;
    } catch {
      return null;
    }
  }

  // RPC (중앙): 대시보드 데이터
  async getAdminDashboard(days: number) {
    const now = Date.now();
    const d = Math.max(1, Math.min(90, Math.floor(days) || 30));
    const since = Math.floor((now - d * 86400000) / 3600000) * 3600000;
    const hourly = this.ctx.storage.sql
      .exec<{ bucket: number; metric: string; value: number }>(
        'SELECT bucket, metric, value FROM metrics_hourly WHERE bucket >= ? ORDER BY bucket',
        since
      )
      .toArray();
    const sinceDay = kstDay(now - d * 86400000);
    const dailyVisitors = this.ctx.storage.sql
      .exec<{ day: string; n: number }>(
        'SELECT day, COUNT(*) AS n FROM visitors_daily WHERE day > ? GROUP BY day ORDER BY day',
        sinceDay
      )
      .toArray();
    const uniqueInRange = this.ctx.storage.sql
      .exec<{ n: number }>('SELECT COUNT(DISTINCT vid) AS n FROM visitors_daily WHERE day > ?', sinceDay)
      .toArray()[0]?.n ?? 0;
    const returningInRange = this.ctx.storage.sql
      .exec<{ n: number }>(
        'SELECT COUNT(*) AS n FROM (SELECT vid FROM visitors_daily WHERE day > ? GROUP BY vid HAVING COUNT(*) >= 2)',
        sinceDay
      )
      .toArray()[0]?.n ?? 0;
    const rooms = this.ctx.storage.sql
      .exec<{ room: string; mode: string; online: number; queued: number; updated_at: number }>(
        'SELECT room, mode, online, queued, updated_at FROM room_live WHERE updated_at > ? ORDER BY room',
        now - 120000
      )
      .toArray();
    const bdays = this.ctx.storage.sql
      .exec<{ status: string; n: number }>('SELECT status, COUNT(*) AS n FROM birthday_messages GROUP BY status')
      .toArray();
    const world = this.room
      ? { snowmen: this.room.snowmen.length, placedBlocks: this.room.placedBlocks.length, snowballs: this.room.snowballs.length }
      : null;
    return {
      now,
      days: d,
      hourly,
      dailyVisitors,
      uniqueInRange,
      returningInRange,
      rooms,
      birthdays: bdays,
      world,
      global: this.computeLiveGlobalStats(),
      pre: this.getPreTracking(),
    };
  }

  // ---- Persistent Global Visitor & Playtime Stats (stored on central OPEN DO) ----
  private loadGlobalStats(): GlobalStats {
    if (this.cachedGlobalStats) return this.cachedGlobalStats;
    const row = this.ctx.storage.sql
      .exec<{ v: string }>('SELECT v FROM kv_state WHERE k = ?', 'global_stats')
      .toArray()[0];
    if (row?.v) {
      try {
        const parsed = JSON.parse(row.v);
        this.cachedGlobalStats = {
          totalVisits: Math.max(0, Math.floor(Number(parsed.totalVisits) || 0)),
          totalPlaySeconds: Math.max(0, Math.floor(Number(parsed.totalPlaySeconds) || 0)),
          updatedAt: Number(parsed.updatedAt) || Date.now(),
        };
        return this.cachedGlobalStats;
      } catch {
        // Fallback
      }
    }
    this.cachedGlobalStats = {
      totalVisits: 0,
      totalPlaySeconds: 0,
      updatedAt: Date.now(),
    };
    return this.cachedGlobalStats;
  }

  private saveGlobalStats(stats: GlobalStats) {
    this.cachedGlobalStats = stats;
    try {
      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO kv_state (k, v) VALUES (?, ?)',
        'global_stats',
        JSON.stringify(stats)
      );
    } catch {
      // Ignore transient write error
    }
  }

  // RPC on central OPEN DO: increment visit &/or accumulated playtime seconds
  async recordGlobalStats(addVisits: number, addPlaySeconds: number): Promise<GlobalStats> {
    const s = this.loadGlobalStats();
    const v = Math.max(0, Math.min(10, Math.floor(addVisits)));
    const sec = Math.max(0, Math.min(86400, Math.floor(addPlaySeconds)));
    if (v > 0 || sec > 0) {
      s.totalVisits += v;
      s.totalPlaySeconds += sec;
      s.updatedAt = Date.now();
      this.saveGlobalStats(s);
    }
    return this.computeLiveGlobalStats();
  }

  // Compute persisted stats + un-flushed live seconds from currently active sockets in this DO
  private computeLiveGlobalStats(): GlobalStats {
    const s = this.loadGlobalStats();
    const now = Date.now();
    let liveExtraSec = 0;
    for (const { meta } of this.getActiveSockets()) {
      if (meta.joined && meta.lastStatsAt) {
        const delta = Math.floor((now - meta.lastStatsAt) / 1000);
        if (delta > 0 && delta < 3600) liveExtraSec += delta;
      }
    }
    return {
      totalVisits: s.totalVisits,
      totalPlaySeconds: s.totalPlaySeconds + liveExtraSec,
      updatedAt: now,
    };
  }

  async getGlobalStats(): Promise<GlobalStats> {
    return this.computeLiveGlobalStats();
  }

  private async flushPlaytimeDelta(roomCode: string, addVisits = 0): Promise<GlobalStats> {
    const now = Date.now();
    let deltaSec = 0;
    for (const { ws, meta } of this.getActiveSockets()) {
      if (meta.joined && meta.lastStatsAt) {
        const d = Math.floor((now - meta.lastStatsAt) / 1000);
        if (d > 0) {
          deltaSec += Math.min(d, 3600);
          meta.lastStatsAt = now;
          this.setMeta(ws, meta);
        }
      }
    }
    if (roomCode === OPEN_ROOM_CODE) {
      return this.recordGlobalStats(addVisits, deltaSec);
    }
    const openStub = this.env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
    return openStub.recordGlobalStats(addVisits, deltaSec);
  }

  private getMeta(ws: WebSocket): SocketMeta {
    return (
      (ws.deserializeAttachment() as SocketMeta) || {
        id: '',
        ipHash: 'local',
        joined: false,
        queued: false,
      }
    );
  }

  private setMeta(ws: WebSocket, meta: SocketMeta) {
    ws.serializeAttachment(meta);
  }

  private getActiveSockets(): Array<{ ws: WebSocket; meta: SocketMeta }> {
    const out: Array<{ ws: WebSocket; meta: SocketMeta }> = [];
    for (const ws of this.ctx.getWebSockets()) {
      const meta = this.getMeta(ws);
      if (meta.id) out.push({ ws, meta });
    }
    return out;
  }

  private getPlayersMap(): Record<string, any> {
    const map: Record<string, any> = {};
    for (const { meta } of this.getActiveSockets()) {
      if (meta.joined && meta.player) {
        map[meta.id] = meta.player;
      }
    }
    return map;
  }

  private countJoined(): number {
    let n = 0;
    for (const { meta } of this.getActiveSockets()) {
      if (meta.joined) n++;
    }
    return n;
  }

  private sendEvent(ws: WebSocket, event: string, data?: unknown) {
    try {
      ws.send(JSON.stringify({ e: event, d: data }));
    } catch {
      // Socket closed
    }
  }

  private broadcast(event: string, data: unknown, excludeId?: string) {
    const raw = JSON.stringify({ e: event, d: data });
    for (const { ws, meta } of this.getActiveSockets()) {
      if (!meta.joined) continue;
      if (excludeId && meta.id === excludeId) continue;
      try {
        ws.send(raw);
      } catch {
        // Ignore stale socket
      }
    }
  }

  private broadcastCapacity() {
    const active = this.getActiveSockets();
    const online = active.filter((a) => a.meta.joined).length;
    const queued = active.filter((a) => a.meta.queued);
    const capPayload = JSON.stringify({
      e: 'server:capacity',
      d: {
        onlineServerPlayers: online,
        maxServerPlayers: MAX_OPEN_PLAYERS,
        queueLength: queued.length,
      },
    });
    for (const { ws } of active) {
      try {
        ws.send(capPayload);
      } catch {
        // ignore
      }
    }
    queued.forEach((entry, idx) => {
      this.sendEvent(entry.ws, 'queue:update', {
        position: idx + 1,
        ahead: idx,
        totalQueued: queued.length,
        online,
        max: MAX_OPEN_PLAYERS,
      });
    });
  }

  private async ensureMeltingAlarm() {
    if (this.countJoined() > 0) {
      const existing = await this.ctx.storage.getAlarm();
      if (!existing) {
        await this.ctx.storage.setAlarm(Date.now() + 15000);
      }
    }
  }

  // RPC: Register invite token on the central OPEN Durable Object (stores hashed IP, never raw PII!)
  async registerInvite(
    token: string,
    roomCode: string,
    senderName: string,
    networkMode: 'server' | 'local',
    ownerHash: string
  ) {
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO invites (token, room_code, sender_name, network_mode, owner_ip, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      token,
      roomCode,
      (senderName || '눈토끼').slice(0, 14),
      networkMode,
      ownerHash || 'server',
      Date.now()
    );
    // Keep SQLite invites table compact (latest 500)
    this.ctx.storage.sql.exec(
      'DELETE FROM invites WHERE token NOT IN (SELECT token FROM invites ORDER BY created_at DESC LIMIT 500)'
    );
  }

  async lookupInvite(token: string) {
    const row = this.ctx.storage.sql
      .exec<{
        token: string;
        room_code: string;
        sender_name: string;
        network_mode: 'server' | 'local';
        owner_ip: string;
        created_at: number;
      }>('SELECT * FROM invites WHERE token = ?', token)
      .toArray()[0];
    return row || null;
  }

  async getStatusStats() {
    const active = this.getActiveSockets();
    const online = active.filter((a) => a.meta.joined).length;
    const queueLength = active.filter((a) => a.meta.queued).length;
    return { online, softMax: SOFT_OPEN_PLAYERS, max: MAX_OPEN_PLAYERS, queueLength };
  }

  // ---- Birthday / Celebration Billboard RPCs (stored in central OPEN DO SQLite) ----
  async listApprovedBirthdays(): Promise<BirthdayEntry[]> {
    const rows = this.ctx.storage.sql
      .exec<{
        id: string;
        recipient: string;
        sender: string;
        message: string;
        bg_preset: string;
        drawing_data: string;
        is_custom: number;
        created_at: number;
      }>(
        "SELECT id, recipient, sender, message, bg_preset, drawing_data, is_custom, created_at FROM birthday_messages WHERE status = 'approved' ORDER BY created_at DESC LIMIT 24"
      )
      .toArray();
    return rows.map((r) => ({
      id: r.id,
      recipient: r.recipient,
      sender: r.sender,
      message: r.message,
      bgPreset: r.bg_preset,
      drawingDataUrl: r.drawing_data || undefined,
      isCustom: r.is_custom === 1,
      createdAt: r.created_at,
    }));
  }

  async submitBirthday(input: {
    recipient: string;
    sender: string;
    templateId?: string;
    customMessage?: string;
    bgPreset: string;
    drawingDataUrl: string;
    isCustom: boolean;
    ipHash: string;
  }): Promise<
    | { ok: false; error: string; status: number }
    | { ok: true; item: BirthdayEntry; reviewToken: string; pending: boolean }
  > {
    const now = Date.now();
    const hourAgo = now - 3600 * 1000;
    const recentCount = this.ctx.storage.sql
      .exec<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM birthday_messages WHERE ip_hash = ? AND created_at > ?',
        input.ipHash,
        hourAgo
      )
      .toArray()[0]?.cnt ?? 0;

    const maxPerHour = input.isCustom ? 4 : 8;
    if (recentCount >= maxPerHour) {
      return { ok: false, error: '잠시 후 다시 신청해 주세요! (시간당 신청 횟수 제한)', status: 429 };
    }

    const recipient = cleanText(input.recipient, 14);
    if (!recipient) {
      return { ok: false, error: '축하할 분의 이름이나 별명을 입력해 주세요.', status: 400 };
    }
    const sender = cleanText(input.sender, 12, '익명의 친구');
    const bgPreset = VALID_BDAY_PRESETS.has(input.bgPreset) ? input.bgPreset : 'cake';
    const drawingData = cleanDrawingDataUrl(input.drawingDataUrl);

    let message = '';
    if (input.isCustom) {
      message = cleanText(input.customMessage, 48);
      if (message.length < 2) {
        return { ok: false, error: '커스텀 메시지를 2자 이상 입력해 주세요.', status: 400 };
      }
    } else {
      const tpl = BIRTHDAY_TEMPLATES[input.templateId || 'bday_cake'] || BIRTHDAY_TEMPLATES.bday_cake;
      message = tpl(recipient);
    }

    const id = `bd_${randomHex(4)}`;
    const reviewToken = input.isCustom ? randomHex(16) : '';
    const status = input.isCustom ? 'pending' : 'approved';

    this.ctx.storage.sql.exec(
      'INSERT INTO birthday_messages (id, recipient, sender, message, bg_preset, drawing_data, is_custom, status, review_token, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      recipient,
      sender,
      message,
      bgPreset,
      drawingData,
      input.isCustom ? 1 : 0,
      status,
      reviewToken,
      input.ipHash,
      now
    );

    // Keep table compact (latest 160 rows)
    this.ctx.storage.sql.exec(
      'DELETE FROM birthday_messages WHERE id NOT IN (SELECT id FROM birthday_messages ORDER BY created_at DESC LIMIT 160)'
    );

    const item: BirthdayEntry = {
      id,
      recipient,
      sender,
      message,
      bgPreset,
      drawingDataUrl: drawingData || undefined,
      isCustom: input.isCustom,
      createdAt: now,
    };

    if (!input.isCustom) {
      const list = await this.listApprovedBirthdays();
      this.broadcast('birthdays:synced', list);
    }

    return { ok: true, item, reviewToken, pending: input.isCustom };
  }

  async moderateBirthday(
    id: string,
    token: string,
    action: 'approve' | 'reject'
  ): Promise<{ ok: boolean; statusText: string; item?: BirthdayEntry }> {
    const cleanId = cleanText(id, 32);
    const cleanTok = cleanText(token, 64);
    if (!cleanId || !cleanTok) return { ok: false, statusText: '잘못된 요청입니다.' };
    const row = this.ctx.storage.sql
      .exec<{
        id: string;
        recipient: string;
        sender: string;
        message: string;
        bg_preset: string;
        drawing_data: string;
        status: string;
        review_token: string;
        created_at: number;
      }>('SELECT * FROM birthday_messages WHERE id = ?', cleanId)
      .toArray()[0];

    if (!row || !row.review_token || !constantTimeEqual(row.review_token, cleanTok)) {
      return { ok: false, statusText: '유효하지 않거나 만료된 승인 링크입니다.' };
    }

    const nextStatus = action === 'approve' ? 'approved' : 'rejected';
    this.ctx.storage.sql.exec(
      'UPDATE birthday_messages SET status = ? WHERE id = ?',
      nextStatus,
      cleanId
    );

    const list = await this.listApprovedBirthdays();
    this.broadcast('birthdays:synced', list);

    return {
      ok: true,
      statusText:
        action === 'approve'
          ? '승인 완료! 지금 바로 스노우타운 생일 전광판에 게시되었습니다.'
          : '반려 처리 완료! 해당 메시지는 전광판에 게시되지 않습니다.',
      item: {
        id: row.id,
        recipient: row.recipient,
        sender: row.sender,
        message: row.message,
        bgPreset: row.bg_preset,
        drawingDataUrl: row.drawing_data || undefined,
        isCustom: true,
        createdAt: row.created_at,
      },
    };
  }

  async getBirthdayPreview(
    id: string,
    token: string
  ): Promise<{ ok: boolean; item?: BirthdayEntry; status?: string }> {
    const cleanId = cleanText(id, 32);
    const cleanTok = cleanText(token, 64);
    if (!cleanId || !cleanTok) return { ok: false };
    const row = this.ctx.storage.sql
      .exec<{
        id: string;
        recipient: string;
        sender: string;
        message: string;
        bg_preset: string;
        drawing_data: string;
        status: string;
        review_token: string;
        created_at: number;
      }>('SELECT * FROM birthday_messages WHERE id = ?', cleanId)
      .toArray()[0];
    if (!row || !row.review_token || !constantTimeEqual(row.review_token, cleanTok)) {
      return { ok: false };
    }
    return {
      ok: true,
      status: row.status,
      item: {
        id: row.id,
        recipient: row.recipient,
        sender: row.sender,
        message: row.message,
        bgPreset: row.bg_preset,
        drawingDataUrl: row.drawing_data || undefined,
        isCustom: true,
        createdAt: row.created_at,
      },
    };
  }

  // 처음 들어올 때 사람이 가장 적은 곳에 내려주기 (광장 + 숨은 6곳, 겉보기 표시 없음)
  private pickSpawnPoint(): { x: number; z: number; rotY: number } {
    const others = this.getActiveSockets()
      .filter((a) => a.meta.joined && a.meta.player)
      .map((a) => a.meta.player as { x: number; z: number });
    let best = SPAWN_ZONES[0];
    let bestScore = Infinity;
    for (const zone of SPAWN_ZONES) {
      let near = 0;
      for (const p of others) if (Math.hypot(p.x - zone.x, p.z - zone.z) < 18) near++;
      const score = near + Math.random() * 0.9; // 같으면 무작위
      if (score < bestScore) {
        bestScore = score;
        best = zone;
      }
    }
    const a = Math.random() * Math.PI * 2;
    const r = best.spread === 0 ? 7.6 : best.spread * Math.sqrt(Math.random());
    const x = round2(best.x + Math.cos(a) * r);
    const z = round2(best.z + Math.sin(a) * r);
    // 광장 쪽(중앙)을 바라보게
    const rotY = round2(Math.atan2(-x, -z));
    return { x, z, rotY };
  }

  private async admitSocket(
    ws: WebSocket,
    meta: SocketMeta,
    room: ReturnType<typeof makeDefaultRoomState>,
    opts: { name: string; appearance: any; isReconnect: boolean; resumeState: any }
  ) {
    const now = Date.now();
    const spawn = this.pickSpawnPoint();
    const rs = opts.resumeState;
    const hasResume = opts.isReconnect && rs && typeof rs.x === 'number' && typeof rs.z === 'number';

    const player = {
      id: meta.id,
      name: cleanText(opts.name, 14, '눈토끼'),
      x: hasResume ? round2(clampNum(rs.x, -WORLD_BOUND, WORLD_BOUND)) : spawn.x,
      y: hasResume ? round2(clampNum(rs.y, 0, 24)) : 0,
      z: hasResume ? round2(clampNum(rs.z, -WORLD_BOUND, WORLD_BOUND)) : spawn.z,
      rotY: hasResume ? round2(clampNum(rs.rotY, -100, 100, Math.PI)) : spawn.rotY,
      speed: 0,
      appearance: {
        hatStyle: VALID_HATS.has(opts.appearance?.hatStyle) ? opts.appearance.hatStyle : 'bunny',
        hatColor: cleanHexColor(opts.appearance?.hatColor, '#e76f6f'),
        scarfColor: cleanHexColor(opts.appearance?.scarfColor, '#469ad4'),
        coatColor: cleanHexColor(opts.appearance?.coatColor, '#fff5e4'),
        skinColor: cleanHexColor(opts.appearance?.skinColor, '#ffe0c4'),
      },
      carrying: hasResume ? cleanCarrying(rs.carrying) : null,
      pushingSnowballId: null,
      emote: null,
      chat: null,
      sitting: false,
    };

    meta.joined = true;
    meta.queued = false;
    if (!opts.isReconnect) {
      this.bump('join');
      if (room.networkMode === 'local') this.bump('join_local');
    }
    meta.joinedAt = now;
    meta.lastStatsAt = now;
    meta.player = player;
    this.setMeta(ws, meta);

    // Record visit on central OPEN DO (only for fresh joins, not silent reconnects)
    const liveStats = await this.flushPlaytimeDelta(room.roomCode, opts.isReconnect ? 0 : 1);
    if (!opts.isReconnect) {
      try {
        if (room.roomCode === OPEN_ROOM_CODE) await this.recordVisitor(meta.ipHash);
        else await this.env.SNOW_ROOM.getByName(OPEN_ROOM_CODE).recordVisitor(meta.ipHash);
      } catch {
        // 지표 기록 실패는 게임에 영향 없음
      }
    }
    await this.flushMetrics();

    // Register personalized invite ticket on central OPEN DO (pointing directly to this player's exact room!)
    const prefix = room.networkMode === 'local' ? 'WIFI' : 'OPEN';
    const myInviteToken = `${prefix}-${randomHex(3)}`;
    let birthdays: BirthdayEntry[] = [];
    const ownerHash = room.ownerHash || meta.ipHash || 'server';
    if (room.roomCode === OPEN_ROOM_CODE) {
      await this.registerInvite(myInviteToken, room.roomCode, player.name, room.networkMode, ownerHash);
      birthdays = await this.listApprovedBirthdays();
    } else {
      const openStub = this.env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const [, list] = await Promise.all([
        openStub.registerInvite(myInviteToken, room.roomCode, player.name, room.networkMode, ownerHash),
        openStub.listApprovedBirthdays(),
      ]);
      birthdays = list;
    }

    const playersMap = this.getPlayersMap();
    this.sendEvent(ws, 'room:snapshot', {
      roomCode: room.roomCode,
      roomLabel: getRoomLabel(room.roomCode, room.networkMode),
      inviteToken: myInviteToken,
      hostName: room.hostName,
      networkMode: room.networkMode,
      isReconnect: opts.isReconnect,
      onlineServerPlayers: Object.keys(playersMap).length,
      maxServerPlayers: MAX_OPEN_PLAYERS,
      timeOfDay: room.timeOfDay,
      globalStats: liveStats,
      birthdays,
      players: playersMap,
      snowballs: room.snowballs,
      snowmen: room.snowmen,
      placedBlocks: room.placedBlocks,
      iglooGuides: room.iglooGuides,
      snowBlocks: room.snowBlocks,
      props: room.props,
      drawDots: room.drawDots,
    });

    if (opts.isReconnect) {
      this.broadcast('player:updated', player, meta.id);
    } else {
      this.broadcast('player:joined', player, meta.id);
    }
    this.broadcast('stats:update', liveStats);
    this.broadcastCapacity();
    await this.ensureMeltingAlarm();
  }

  private async tryPromoteQueue() {
    if (!this.room || this.room.networkMode !== 'server') return;
    while (this.countJoined() < MAX_OPEN_PLAYERS) {
      const next = this.getActiveSockets().find((a) => a.meta.queued);
      if (!next) break;
      await this.admitSocket(next.ws, next.meta, this.room, {
        name: next.meta.queuedName || '눈토끼',
        appearance: next.meta.queuedAppearance || {},
        isReconnect: false,
        resumeState: null,
      });
    }
    this.broadcastCapacity();
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const url = new URL(request.url);
    const roomCode = cleanText(url.searchParams.get('room') || OPEN_ROOM_CODE, 24, OPEN_ROOM_CODE).toUpperCase();
    const networkMode: 'server' | 'local' = url.searchParams.get('mode') === 'local' ? 'local' : 'server';
    const clientIp = request.headers.get('cf-connecting-ip') || 'local';
    const ipHash = await hashIp(clientIp);

    // Security: prevent single-IP connection flood!
    // 입장도 안 하고 오래 남은 끊긴 연결(모바일 백그라운드 등)은 먼저 정리
    const nowMs = Date.now();
    const sameIp = this.getActiveSockets().filter((a) => a.meta.ipHash === ipHash);
    let sameIpCount = 0;
    for (const a of sameIp) {
      if (!a.meta.joined && !a.meta.queued && nowMs - (a.meta.connectedAt || 0) > STALE_UNJOINED_MS) {
        try {
          a.ws.close(1000, 'stale');
        } catch {}
        continue;
      }
      sameIpCount++;
    }
    if (sameIpCount >= MAX_SOCKETS_PER_IP) {
      return new Response('Too many connections from this IP', { status: 429 });
    }

    this.ensureRoom(roomCode, networkMode, ipHash);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const sid = `p_${randomHex(5)}`;

    this.ctx.acceptWebSocket(server);
    this.setMeta(server, {
      id: sid,
      ipHash,
      joined: false,
      queued: false,
      connectedAt: Date.now(),
    });

    this.sendEvent(server, 'welcome', { id: sid });

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const raw = typeof message === 'string' ? message : new TextDecoder().decode(message);
    if (raw === 'ping') {
      ws.send('pong');
      return;
    }
    if (raw.length > MAX_MSG_BYTES) return;

    const meta = this.getMeta(ws);
    if (!meta.id) return;

    // Security: Per-socket rate limit (28 msgs/sec)
    const now = Date.now();
    let bucket = this.rateMap.get(meta.id);
    if (!bucket || now - bucket.windowStart > 1000) {
      bucket = { count: 1, windowStart: now };
      this.rateMap.set(meta.id, bucket);
    } else {
      bucket.count++;
      if (bucket.count > MAX_MSGS_PER_SEC) {
        if (bucket.count > MAX_MSGS_PER_SEC * 3) {
          ws.close(1008, 'rate_limited');
        }
        return;
      }
    }

    let parsed: { e?: string; d?: any };
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const ev = parsed?.e;
    const d = parsed?.d ?? {};
    if (!ev || typeof ev !== 'string') return;
    {
      const metricName = (
        {
          'snowball:throw': 'throw',
          'snowball:hit': 'hit',
          'snowball:create': 'snowball',
          'placedBlock:add': 'block',
          'snowdraw:batch': 'draw',
          'player:chat': 'chat',
          'player:emote': 'emote',
          'prop:pickup': 'prop',
        } as Record<string, string>
      )[ev];
      if (metricName && meta.joined) this.bump(metricName);
    }

    const room = this.ensureRoom(OPEN_ROOM_CODE, 'server', meta.ipHash);

    if (ev === 'room:join') {
      const isReconnect = Boolean(d.isReconnect);
      const cleanName = cleanText(d.name, 14, '눈토끼');
      // Hard room capacity is strictly 40 players (30..39 reserved for invite-link friends & overflow!)
      if (!isReconnect && room.networkMode === 'server' && this.countJoined() >= MAX_OPEN_PLAYERS) {
        meta.queued = true;
        meta.queuedName = cleanName;
        meta.queuedAppearance = d.appearance || {};
        this.setMeta(ws, meta);
        this.broadcastCapacity();
        return;
      }
      await this.admitSocket(ws, meta, room, {
        name: cleanName,
        appearance: d.appearance || {},
        isReconnect,
        resumeState: d.resumeState || null,
      });
      return;
    }

    if (ev === 'queue:leave') {
      meta.queued = false;
      this.setMeta(ws, meta);
      this.broadcastCapacity();
      return;
    }

    if (!meta.joined || !meta.player) return;

    switch (ev) {
      case 'player:move': {
        const compact = {
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          y: round2(clampNum(d.y, 0, 28)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
          rotY: round2(clampNum(d.rotY, -100, 100)),
          speed: round2(clampNum(d.speed, 0, 16)),
          pushingSnowballId: d.pushingSnowballId ? cleanText(d.pushingSnowballId, 32) : null,
          sitting: Boolean(d.sitting),
        };
        const seq = Number.isFinite(Number(d.seq)) ? Number(d.seq) : 0;
        Object.assign(meta.player, compact);
        this.setMeta(ws, meta);
        this.broadcast('player:moved', { id: meta.id, ...compact, seq }, meta.id);
        break;
      }

      case 'player:carry': {
        meta.player.carrying = cleanCarrying(d.carrying);
        this.setMeta(ws, meta);
        this.broadcast('player:updated', meta.player);
        break;
      }

      case 'player:emote': {
        const emoteType = VALID_EMOTES.has(String(d.type)) ? String(d.type) : 'wave';
        meta.player.emote = { type: emoteType, until: now + 3600 };
        if (typeof d.sitting === 'boolean') meta.player.sitting = d.sitting;
        this.setMeta(ws, meta);
        this.broadcast('player:updated', meta.player);
        break;
      }

      case 'player:chat': {
        // 짧은 채팅: 조각당 5자, 최근 3조각까지 (최대 17자). 너무 빠른 연속 전송은 무시
        const last = this.chatAt.get(meta.id) || 0;
        if (now - last < 300) return;
        this.chatAt.set(meta.id, now);
        if (this.chatAt.size > 500) this.chatAt.clear();
        const txt = cleanText(d.text, 17);
        if (!txt) return;
        meta.player.chat = { text: txt, until: now + 5000 };
        this.setMeta(ws, meta);
        this.broadcast('player:updated', meta.player);
        break;
      }

      case 'webrtc:signal': {
        const toId = cleanText(d.to, 32);
        if (!toId || !d.data || typeof d.data !== 'object') return;
        const target = this.getActiveSockets().find((a) => a.meta.id === toId);
        if (target) {
          this.sendEvent(target.ws, 'webrtc:signal', { from: meta.id, data: d.data });
        }
        break;
      }

      case 'snowball:create': {
        const id = cleanText(d.id, 32);
        if (!id || room.snowballs.some((b) => b.id === id)) return;
        const ball = {
          id,
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
          vx: 0,
          vz: 0,
          radius: round2(clampNum(d.radius, 0.16, 3.8, 0.3)),
          rotX: round2(clampNum(d.rotX, -1000, 1000)),
          rotZ: round2(clampNum(d.rotZ, -1000, 1000)),
          pushers: [],
          lastRolledAt: now,
          updatedAt: now,
        };
        if (room.snowballs.length >= MAX_SNOWBALLS) {
          const oldest = room.snowballs.shift();
          if (oldest) this.broadcast('snowball:removed', { id: oldest.id });
        }
        room.snowballs.push(ball);
        this.broadcast('snowball:upserted', ball, meta.id);
        this.persistRoom();
        break;
      }

      case 'snowball:update': {
        const id = cleanText(d.id, 32);
        const idx = room.snowballs.findIndex((b) => b.id === id);
        if (idx < 0) return;
        const cur = room.snowballs[idx];
        const players = this.getPlayersMap();
        const pushers = Array.from(
          new Set([...(cur.pushers || []), ...(Array.isArray(d.pushers) ? d.pushers.slice(0, 8) : [])])
        ).filter((pid) => typeof pid === 'string' && players[pid]?.pushingSnowballId === id);
        room.snowballs[idx] = {
          ...cur,
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND, cur.x)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND, cur.z)),
          vx: 0,
          vz: 0,
          radius: round2(clampNum(d.radius, 0.16, 3.8, cur.radius)),
          rotX: round2(clampNum(d.rotX, -1000, 1000, cur.rotX)),
          rotZ: round2(clampNum(d.rotZ, -1000, 1000, cur.rotZ)),
          pushers,
          lastRolledAt: now,
          updatedAt: now,
        };
        this.broadcast('snowball:upserted', room.snowballs[idx], meta.id);
        this.persistRoom();
        break;
      }

      case 'snowball:remove': {
        const id = cleanText(d.id, 32);
        room.snowballs = room.snowballs.filter((b) => b.id !== id);
        this.broadcast('snowball:removed', { id });
        this.persistRoom();
        break;
      }

      case 'snowball:compress': {
        const ballId = cleanText(d.ballId, 32);
        room.snowballs = room.snowballs.filter((b) => b.id !== ballId);
        this.broadcast('snowball:removed', { id: ballId });
        if (Array.isArray(d.blocks) && d.blocks.length > 0) {
          const cleanBlocks = d.blocks.slice(0, 6).map((blk: any) => ({
            id: cleanText(blk?.id, 32, `blk_${randomHex(3)}`),
            shape: VALID_SHAPES.has(String(blk?.shape)) ? String(blk.shape) : 'curved',
            x: round2(clampNum(blk?.x, -WORLD_BOUND, WORLD_BOUND)),
            z: round2(clampNum(blk?.z, -WORLD_BOUND, WORLD_BOUND)),
            rotY: round2(clampNum(blk?.rotY, -100, 100)),
            createdAt: now,
          }));
          room.snowBlocks.push(...cleanBlocks);
          if (room.snowBlocks.length > MAX_SNOW_BLOCKS) {
            room.snowBlocks = room.snowBlocks.slice(-MAX_SNOW_BLOCKS);
          }
          this.broadcast('blocks:synced', room.snowBlocks);
        }
        this.persistRoom();
        break;
      }

      case 'snowball:throw': {
        const tb = {
          id: cleanText(d.id, 32, `tb_${randomHex(3)}`),
          fromId: meta.id,
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          y: round2(clampNum(d.y, 0.2, 20, 1.2)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
          vx: round2(clampNum(d.vx, -25, 25)),
          vy: round2(clampNum(d.vy, -15, 18)),
          vz: round2(clampNum(d.vz, -25, 25)),
          createdAt: now,
        };
        this.broadcast('snowball:thrown', tb);
        break;
      }

      case 'snowball:hit': {
        const targetId = cleanText(d.targetId, 32);
        const targetEntry = this.getActiveSockets().find((a) => a.meta.id === targetId && a.meta.joined);
        if (!targetEntry?.meta.player) return;
        const snowHitUntil = now + 2800;
        targetEntry.meta.player.snowHitUntil = snowHitUntil;
        this.setMeta(targetEntry.ws, targetEntry.meta);
        this.broadcast('snowball:hit', {
          targetId,
          fromId: meta.id,
          fromName: meta.player.name,
          vx: round2(clampNum(d.vx, -25, 25)),
          vz: round2(clampNum(d.vz, -25, 25)),
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND, targetEntry.meta.player.x)),
          y: round2(clampNum(d.y, 0.2, 20, 1.1)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND, targetEntry.meta.player.z)),
          snowHitUntil,
        });
        break;
      }

      case 'snowman:create': {
        {
          const pre = d?.snowman;
          const r0 = Number(pre?.tiers?.[0]?.radius) || 0;
          const px = Number(pre?.x) || 0;
          const pz = Number(pre?.z) || 0;
          // 입구(중앙 광장) 안쪽이나 너무 작은 눈사람은 생성 거부
          if (Math.hypot(px, pz) < 10.6 || r0 < 0.44) {
            this.sendEvent(ws, 'snowman:denied', { reason: Math.hypot(px, pz) < 10.6 ? 'plaza' : 'tiny' });
            return;
          }
        }
        const removeIds: string[] = Array.isArray(d.removeBallIds)
          ? d.removeBallIds.slice(0, 4).map((x: unknown) => cleanText(x, 32))
          : [];
        for (const bid of removeIds) {
          if (!bid) continue;
          room.snowballs = room.snowballs.filter((b) => b.id !== bid);
          this.broadcast('snowball:removed', { id: bid });
        }
        const sm = d.snowman;
        if (!sm?.id || !Array.isArray(sm.tiers) || sm.tiers.length === 0) return;
        const cleanTiers = sm.tiers.slice(0, 3).map((t: any) => ({
          radius: round2(clampNum(t?.radius, 0.2, 3.8, 0.6)),
        }));
        const cleanProps = Array.isArray(sm.props)
          ? sm.props.filter((p: unknown) => VALID_PROPS.has(String(p))).slice(0, 6)
          : [];
        const cleanSm = {
          id: cleanText(sm.id, 32),
          x: round2(clampNum(sm.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(sm.z, -WORLD_BOUND, WORLD_BOUND)),
          rotY: round2(clampNum(sm.rotY, -100, 100)),
          tiers: cleanTiers,
          props: cleanProps,
          scarfColor: cleanHexColor(sm.scarfColor, '#e85d46'),
          hatColor: cleanHexColor(sm.hatColor, '#58a4e3'),
          rating: [1, 2, 3].includes(Number(sm.rating)) ? Number(sm.rating) : 2,
          ratingLabel: cleanText(sm.ratingLabel, 24, '★★ 듬직함'),
          dialogue: cleanText(sm.dialogue, 60, '안녕! 반가워~'),
          creatorName: meta.player.name,
          meltScale: 1.0,
          createdAt: now,
        };
        if (room.snowmen.length >= MAX_SNOWMEN) {
          const oldest = room.snowmen.shift();
          if (oldest) this.broadcast('snowman:removed', { id: oldest.id });
        }
        room.snowmen.push(cleanSm);
        this.broadcast('snowman:created', cleanSm);
        this.bump('snowman');
        this.persistRoom(true);
        break;
      }

      case 'snowman:decorate': {
        const smId = cleanText(d?.id, 32);
        if (!smId) return;
        const cleanProps = Array.isArray(d.props)
          ? d.props.filter((p: unknown) => VALID_PROPS.has(String(p))).slice(0, 6)
          : undefined;
        room.snowmen = room.snowmen.map((s) =>
          s.id === smId
            ? {
                ...s,
                props: cleanProps ?? s.props,
                scarfColor: d.scarfColor ? cleanHexColor(d.scarfColor, s.scarfColor || '#e85d46') : s.scarfColor,
                hatColor: d.hatColor ? cleanHexColor(d.hatColor, s.hatColor || '#58a4e3') : s.hatColor,
              }
            : s
        );
        const updated = room.snowmen.find((s) => s.id === smId);
        if (updated) this.broadcast('snowman:updated', updated);
        this.persistRoom();
        break;
      }

      case 'placedBlock:add': {
        const pb = {
          id: cleanText(d.id, 32, `pb_${randomHex(4)}`),
          shape: VALID_SHAPES.has(String(d.shape)) ? String(d.shape) : 'curved',
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          y: round2(clampNum(d.y, 0.2, 24)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
          rotY: round2(clampNum(d.rotY, -100, 100)),
          tiltX: round2(clampNum(d.tiltX, -1.3, 1.3)),
          builderName: meta.player.name,
          createdAt: now,
        };
        if (room.placedBlocks.length >= MAX_PLACED_BLOCKS) {
          const oldest = room.placedBlocks.shift();
          if (oldest) this.broadcast('placedBlock:removed', { id: oldest.id });
        }
        room.placedBlocks.push(pb);
        this.broadcast('placedBlock:added', pb);
        this.persistRoom();
        break;
      }

      case 'placedBlock:remove': {
        const id = cleanText(d.id, 32);
        room.placedBlocks = room.placedBlocks.filter((b) => b.id !== id);
        this.broadcast('placedBlock:removed', { id });
        this.persistRoom();
        break;
      }

      case 'guide:add': {
        if (!d?.id) return;
        room.iglooGuides.push({
          id: cleanText(d.id, 32),
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
          radius: clampNum(d.radius, 1.5, 5, 2.8),
          size: d.size === 'party' ? 'party' : 'cozy',
          label: cleanText(d.label, 28, '이글루 가이드'),
        });
        if (room.iglooGuides.length > 10) room.iglooGuides.shift();
        this.broadcast('guide:added', room.iglooGuides[room.iglooGuides.length - 1]);
        this.persistRoom();
        break;
      }

      case 'block:pickup': {
        const blockId = cleanText(d.blockId, 32);
        room.snowBlocks = room.snowBlocks.filter((b) => b.id !== blockId);
        this.broadcast('blocks:synced', room.snowBlocks);
        break;
      }

      case 'block:drop': {
        if (!d?.id) return;
        room.snowBlocks.push({
          id: cleanText(d.id, 32),
          shape: VALID_SHAPES.has(String(d.shape)) ? String(d.shape) : 'curved',
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
          rotY: round2(clampNum(d.rotY, -100, 100)),
          createdAt: now,
        });
        if (room.snowBlocks.length > MAX_SNOW_BLOCKS) room.snowBlocks.shift();
        this.broadcast('blocks:synced', room.snowBlocks);
        break;
      }

      case 'prop:pickup': {
        const propId = cleanText(d.propId, 32);
        // Atomic remove: only the first picker wins (prevents duplication exploit)
        const found = room.props.find((p) => p.id === propId);
        if (!found) {
          this.sendEvent(ws, 'prop:denied', { propId });
          return;
        }
        room.props = room.props.filter((p) => p.id !== propId);
        meta.player.carrying = { kind: 'prop', propType: found.propType, id: found.id };
        this.setMeta(ws, meta);
        this.broadcast('props:synced', room.props);
        this.persistRoom();
        break;
      }

      case 'prop:drop': {
        if (!d?.id) return;
        // Strict 1-to-1 conservation: only drop if currently carrying a prop & clear carrying atomically!
        if (meta.player.carrying?.kind !== 'prop') return;
        const id = cleanText(d.id, 32);
        if (!id || room.props.some((p) => p.id === id)) return;
        const propType = VALID_PROPS.has(String(d.propType))
          ? String(d.propType)
          : meta.player.carrying.propType;
        meta.player.carrying = null;
        this.setMeta(ws, meta);
        room.props.push({
          id,
          propType,
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
        });
        if (room.props.length > 26) room.props.shift();
        this.broadcast('props:synced', room.props);
        this.persistRoom();
        break;
      }

      case 'snowdraw:dot': {
        const dot = {
          id: cleanText(d.id, 32, `dr_${randomHex(3)}`),
          strokeId: d.strokeId ? cleanText(d.strokeId, 28) : undefined,
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
          color: cleanHexColor(d.color, '#6cb8eb'),
          r: round2(clampNum(d.r, 0.1, 0.7, 0.28)),
          createdAt: now,
        };
        room.drawDots.push(dot);
        if (room.drawDots.length > MAX_DRAW_DOTS) room.drawDots.shift();
        this.broadcast('snowdraw:dot', dot, meta.id);
        this.persistRoom();
        break;
      }

      case 'snowdraw:batch': {
        if (!Array.isArray(d)) return;
        const cleanBatch = d.slice(0, 24).map((item: any) => ({
          id: cleanText(item?.id, 32, `dr_${randomHex(3)}`),
          strokeId: item?.strokeId ? cleanText(item.strokeId, 28) : undefined,
          x: round2(clampNum(item?.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(item?.z, -WORLD_BOUND, WORLD_BOUND)),
          color: cleanHexColor(item?.color, '#6cb8eb'),
          r: round2(clampNum(item?.r, 0.1, 0.7, 0.28)),
          createdAt: now,
        }));
        room.drawDots.push(...cleanBatch);
        if (room.drawDots.length > MAX_DRAW_DOTS) {
          room.drawDots.splice(0, room.drawDots.length - MAX_DRAW_DOTS);
        }
        this.broadcast('snowdraw:batch', cleanBatch, meta.id);
        this.persistRoom();
        break;
      }

      case 'snowdraw:undo': {
        const strokeId = cleanText(d.strokeId, 28);
        if (!strokeId) return;
        room.drawDots = room.drawDots.filter((pt) => pt.strokeId !== strokeId);
        this.broadcast('snowdraw:undo', { strokeId }, meta.id);
        this.persistRoom();
        break;
      }

      case 'snowdraw:clear': {
        // Anti-grief cooldown (max 1 room-wide clear per 8s)
        if (now - this.lastDrawClearAt < 8000) return;
        this.lastDrawClearAt = now;
        room.drawDots = [];
        this.broadcast('snowdraw:clear', {});
        this.persistRoom(true);
        break;
      }

      case 'world:time': {
        room.timeOfDay = ['morning', 'sunset', 'night'].includes(d.timeOfDay) ? d.timeOfDay : 'morning';
        this.broadcast('world:time', { timeOfDay: room.timeOfDay });
        break;
      }
    }
  }

  async webSocketClose(ws: WebSocket) {
    const meta = this.getMeta(ws);
    if (meta.id) {
      this.rateMap.delete(meta.id);
      if (meta.joined) {
        const now = Date.now();
        const deltaSec = meta.lastStatsAt ? Math.max(0, Math.min(3600, Math.floor((now - meta.lastStatsAt) / 1000))) : 0;
        meta.joined = false;
        meta.lastStatsAt = now;
        if (meta.joinedAt) {
          this.bump('session');
          this.bump('session_sec', Math.min(4 * 3600, Math.max(0, Math.floor((now - meta.joinedAt) / 1000))));
        }
        // Return a held prop back to the field if a player leaves holding one (1-to-1 conservation, never duplicates!)
        if (meta.player?.carrying?.kind === 'prop' && this.room && this.room.props.length < 18) {
          const carried = meta.player.carrying;
          const returnId = `prop_${randomHex(3)}`;
          this.room.props.push({
            id: returnId,
            propType: VALID_PROPS.has(carried.propType) ? carried.propType : 'carrot',
            x: round2(clampNum(meta.player.x, -WORLD_BOUND, WORLD_BOUND, 0)),
            z: round2(clampNum(meta.player.z, -WORLD_BOUND, WORLD_BOUND, 4)),
          });
          meta.player.carrying = null;
          this.broadcast('props:synced', this.room.props);
          this.dirtyState = true;
        }
        this.setMeta(ws, meta);
        if (deltaSec > 0) {
          const code = this.room?.roomCode || OPEN_ROOM_CODE;
          if (code === OPEN_ROOM_CODE) {
            await this.recordGlobalStats(0, deltaSec);
          } else {
            await this.env.SNOW_ROOM.getByName(OPEN_ROOM_CODE).recordGlobalStats(0, deltaSec);
          }
        }
        this.broadcast('player:left', { id: meta.id }, meta.id);
        await this.tryPromoteQueue();
        await this.flushMetrics();
      } else if (meta.queued) {
        meta.queued = false;
        this.setMeta(ws, meta);
        this.broadcastCapacity();
      }
    }
    if (this.dirtyState) this.persistRoom(true);
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws);
  }

  // Gentle melting & playtime-sync alarm — runs every 15s ONLY while players are online (0 cost when empty!)
  async alarm() {
    if (!this.room) {
      this.ensureRoom(OPEN_ROOM_CODE, 'server', 'open');
    }
    if (!this.room || this.countJoined() === 0) {
      if (this.dirtyState) this.persistRoom(true);
      return;
    }

    const now = Date.now();
    let changed = false;

    // 바닥에 그냥 놓인 눈덩이: 1분 넘게 아무도 안 굴리면 빠르게 작아지고, 5분 지나면 사라짐
    // (나간 사람의 '미는 중' 표시가 남아 영원히 안 녹던 문제도 해결: 1분 넘게 안 움직였으면 무시)
    for (let i = this.room.snowballs.length - 1; i >= 0; i--) {
      const b = this.room.snowballs[i];
      const idleSec = (now - (b.lastRolledAt || b.updatedAt)) / 1000;
      if (idleSec <= 60) continue;
      if (b.pushers && b.pushers.length) b.pushers = [];
      b.radius = round2(b.radius - Math.max(0.02, b.radius * 0.08));
      changed = true;
      if (b.radius < 0.16 || idleSec > 300) {
        this.room.snowballs.splice(i, 1);
        this.broadcast('snowball:removed', { id: b.id });
      } else {
        this.broadcast('snowball:upserted', b);
      }
    }

    for (let i = this.room.snowmen.length - 1; i >= 0; i--) {
      const sm = this.room.snowmen[i];
      // round2를 쓰면 1.00-0.0021=0.9979가 다시 1.00으로 반올림돼 영원히 녹지 않음 → 소수 4자리로 저장
      sm.meltScale = Math.round(((sm.meltScale ?? 1.0) - snowmanMeltStep(sm)) * 10000) / 10000;
      changed = true;
      if (sm.meltScale < 0.36) {
        this.room.snowmen.splice(i, 1);
        this.broadcast('snowman:removed', { id: sm.id });
      } else {
        this.broadcast('snowman:updated', sm);
      }
    }

    // Flush active playtime & push real-time cumulative stats update to live billboards!
    const liveStats = await this.flushPlaytimeDelta(this.room.roomCode, 0);
    this.broadcast('stats:update', liveStats);
    await this.flushMetrics();

    if (changed || this.dirtyState) {
      this.persistRoom(true);
    }

    if (this.countJoined() > 0) {
      await this.ctx.storage.setAlarm(Date.now() + 15000);
    }
  }
}

// 작은 눈사람일수록 빨리 녹음: 크기(층 반지름 합) 1.0 기준, 크기의 제곱에 반비례 (0.4배~3배)
function snowmanMeltStep(sm: { tiers?: Array<{ radius: number }> }): number {
  const size = (sm.tiers || []).reduce((a, t) => a + (Number(t.radius) || 0), 0) || 1;
  const k = Math.min(3, Math.max(0.4, 1 / (size * size)));
  return 0.0021 * k;
}

function addSecurityHeaders(resp: Response, isHtml = false): Response {
  const h = new Headers(resp.headers);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'SAMEORIGIN');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  if (isHtml) {
    h.set(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob:",
        "connect-src 'self' wss://select.uxo.kr https://select.uxo.kr https://cloudflareinsights.com ws://localhost:* http://localhost:* ws://127.0.0.1:* http://127.0.0.1:*",
        "worker-src 'self' blob:",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
    );
  }
  return new Response(resp.body, {
    status: resp.status,
    statusText: resp.statusText,
    headers: h,
  });
}

interface RoomConfig {
  softCap: number; // 방당 기준 인원 (넘으면 다음 방으로)
  maxRooms: number; // 최대 방 수
  openRooms: number; // 지금 열려 있는 방 수
  autoOpen: boolean; // 자동으로 방 열기/닫기
  slowMs: number; // 이 응답 시간보다 느리면 다음 방으로
}

function normalizeRoomConfig(raw: any): RoomConfig {
  const maxRooms = Math.round(clampNum(raw?.maxRooms, 1, MAX_OPEN_CHANNELS, MAX_OPEN_CHANNELS));
  return {
    softCap: Math.round(clampNum(raw?.softCap, 2, MAX_OPEN_PLAYERS, SOFT_OPEN_PLAYERS)),
    maxRooms,
    openRooms: Math.round(clampNum(raw?.openRooms, 1, maxRooms, 1)),
    autoOpen: raw?.autoOpen === undefined ? true : Boolean(raw.autoOpen),
    slowMs: Math.round(clampNum(raw?.slowMs, 100, 3000, 200)),
  };
}

let roomConfigCache: { v: RoomConfig; at: number } | null = null;

// Route regular open-server joiners starting from Room 1 (OPEN):
// Fill Room 1 up to 30 (soft cap), then automatically overflow to Room 2..12 (< 30).
// Slots 31..40 in each room stay reserved for invite-link friends (and fallback if all 12 rooms >= 30)!
async function pickBestOpenChannel(env: Env): Promise<string> {
  try {
    const ch = await env.SNOW_ROOM.getByName(OPEN_ROOM_CODE).pickOpenRoom();
    return isValidOpenChannel(ch) ? ch : OPEN_ROOM_CODE;
  } catch {
    return OPEN_ROOM_CODE;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const stripped = pathname.startsWith(BASE_PATH)
      ? pathname.slice(BASE_PATH.length) || '/'
      : pathname;
    const clientIp = request.headers.get('cf-connecting-ip') || 'local';

    // 인앱 브라우저가 http로 열면 https로 보내기 (웹소켓 연결 제외)
    if (
      url.protocol === 'http:' &&
      url.hostname !== 'localhost' &&
      url.hostname !== '127.0.0.1' &&
      request.headers.get('Upgrade') !== 'websocket' &&
      (request.method === 'GET' || request.method === 'HEAD')
    ) {
      const to = new URL(request.url);
      to.protocol = 'https:';
      return Response.redirect(to.toString(), 301);
    }

    // 0. 관리자 대시보드 (페이지는 껍데기, 데이터는 비밀 키 필요)
    if (stripped === '/admin' || stripped === '/admin/') {
      const resp = new Response(ADMIN_PAGE_HTML, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
      return addSecurityHeaders(resp, true);
    }

    if (stripped === '/api/admin/metrics' && request.method === 'GET') {
      if (!(await isAdmin(request, env))) {
        return addSecurityHeaders(
          Response.json({ ok: false, error: env.ADMIN_KEY ? 'unauthorized' : 'admin_key_not_set' }, { status: 401 })
        );
      }
      const days = Number(url.searchParams.get('days') || 30);
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const [data, roomConfig] = await Promise.all([openStub.getAdminDashboard(days), openStub.getRoomConfig()]);
      // 열린 방만 응답 속도 측정 (서버 상태) — 닫힌 방은 깨우지 않음
      const probes = await Promise.all(
        OPEN_CHANNELS.slice(0, roomConfig.openRooms).map(async (ch) => {
          const t0 = Date.now();
          try {
            const st = await env.SNOW_ROOM.getByName(ch).getStatusStats();
            return { room: ch, ok: true, ms: Date.now() - t0, online: st.online, queued: st.queueLength };
          } catch {
            return { room: ch, ok: false, ms: Date.now() - t0, online: 0, queued: 0 };
          }
        })
      );
      const resp = Response.json({ ok: true, ...data, probes, roomConfig, roomLimits: { softMax: MAX_OPEN_PLAYERS, channels: OPEN_CHANNELS.length } });
      const h = new Headers(resp.headers);
      h.set('Cache-Control', 'no-store');
      return addSecurityHeaders(new Response(resp.body, { status: 200, headers: h }));
    }

    if (stripped === '/api/admin/config' && request.method === 'POST') {
      if (!(await isAdmin(request, env))) {
        return addSecurityHeaders(Response.json({ ok: false, error: 'unauthorized' }, { status: 401 }));
      }
      let body: any = {};
      try {
        body = await request.json();
      } catch {
        body = {};
      }
      const patch: Partial<RoomConfig> = {};
      for (const k of ['softCap', 'maxRooms', 'openRooms', 'slowMs'] as const) {
        if (body?.[k] !== undefined) patch[k] = Number(body[k]);
      }
      if (body?.autoOpen !== undefined) patch.autoOpen = Boolean(body.autoOpen);
      const next = await env.SNOW_ROOM.getByName(OPEN_ROOM_CODE).setRoomConfig(patch);
      roomConfigCache = { v: next, at: Date.now() };
      return addSecurityHeaders(Response.json({ ok: true, roomConfig: next }));
    }

    // 0b. 웹 이벤트 수집 (페이지뷰·광고판 클릭·메일 복사 등) — 개인정보 없이 익명 집계만
    if (stripped === '/api/track' && request.method === 'POST') {
      const origin = request.headers.get('Origin');
      if (!isAllowedOrigin(origin, url)) return new Response(null, { status: 204 });
      let body: any = null;
      try {
        const raw = await request.text();
        if (raw.length < 600) body = JSON.parse(raw);
      } catch {
        body = null;
      }
      const e = String(body?.e || '');
      const events: Array<[string, number]> = [];
      if (e === 'page_view') {
        const ua = request.headers.get('User-Agent') || '';
        const { dev, app } = classifyUa(ua);
        const { browser, os } = classifyBrowser(ua);
        const cf = (request as any).cf || {};
        const slug = (v: unknown) => String(v || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
        const country = slug(cf.country) || 'unknown';
        const region = slug(cf.region) || 'unknown';
        events.push(
          ['page_view', 1],
          [`dev_${dev}`, 1],
          [`ref_${classifyRef(String(body?.ref || ''))}`, 1],
          [`br_${browser}`, 1],
          [`os_${os}`, 1],
          [`geo:${country}`, 1],
          [`rg:${country}:${region}`, 1]
        );
        if (app) events.push([`app_${app}`, 1]);
      } else if (e === 'ad_click') {
        const id = cleanText(String(body?.id || ''), 32, '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
        events.push(['ad_click', 1]);
        if (id) events.push([`ad:${id}`, 1]);
      } else if (['about_view', 'email_copy', 'invite_share', 'install_click', 'birthday_open'].includes(e)) {
        events.push([e, 1]);
      }
      if (events.length) {
        const vid = await hashIp(clientIp);
        await env.SNOW_ROOM.getByName(OPEN_ROOM_CODE).trackEvents(vid, events);
      }
      return new Response(null, { status: 204 });
    }

    // 1. Live Cumulative Stats API (for About page & verification)
    if (stripped === '/api/stats') {
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const globalStats = await openStub.getGlobalStats();
      const resp = Response.json({ ok: true, ...globalStats });
      const h = new Headers(resp.headers);
      h.set('Cache-Control', 'no-store, max-age=0');
      return addSecurityHeaders(new Response(resp.body, { status: 200, headers: h }));
    }

    // 1b. Birthday Celebration Billboard APIs (list, instant publish, custom email review, 1-click approve/reject)
    if (stripped === '/api/birthdays' && request.method === 'GET') {
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const items = await openStub.listApprovedBirthdays();
      const resp = Response.json({ ok: true, items });
      const h = new Headers(resp.headers);
      h.set('Cache-Control', 'no-store, max-age=0');
      return addSecurityHeaders(new Response(resp.body, { status: 200, headers: h }));
    }

    if ((stripped === '/api/birthday' || stripped === '/api/birthday/custom') && request.method === 'POST') {
      const origin = request.headers.get('Origin');
      if (!origin || origin === 'null' || !isAllowedOrigin(origin, url)) {
        return addSecurityHeaders(Response.json({ ok: false, error: 'Forbidden origin' }, { status: 403 }));
      }
      const cl = Number(request.headers.get('content-length') || '0');
      if (cl > 96000) {
        return addSecurityHeaders(Response.json({ ok: false, error: '요청 크기가 너무 큽니다.' }, { status: 413 }));
      }
      let body: any;
      try {
        body = await request.json();
      } catch {
        return addSecurityHeaders(Response.json({ ok: false, error: '잘못된 JSON 형식입니다.' }, { status: 400 }));
      }
      const isCustom = stripped === '/api/birthday/custom';
      const ipHash = await hashIp(clientIp);
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const result = await openStub.submitBirthday({
        recipient: body?.recipient || '',
        sender: body?.sender || '',
        templateId: body?.templateId || 'bday_cake',
        customMessage: body?.customMessage || '',
        bgPreset: body?.bgPreset || 'cake',
        drawingDataUrl: body?.drawingDataUrl || '',
        isCustom,
        ipHash,
      });
      if (!result.ok) {
        return addSecurityHeaders(Response.json({ ok: false, error: result.error }, { status: result.status }));
      }
      await openStub.trackEvents(ipHash, [[isCustom ? 'birthday_custom' : 'birthday', 1]]);

      const shareUrl = `${url.origin}${BASE_PATH}/?bday=${encodeURIComponent(result.item.id)}`;
      let emailSent = false;

      if (isCustom && env.MAIL && result.reviewToken) {
        const approveUrl = `${url.origin}${BASE_PATH}/api/birthday/moderate?id=${encodeURIComponent(result.item.id)}&action=approve&token=${encodeURIComponent(result.reviewToken)}`;
        const rejectUrl = `${url.origin}${BASE_PATH}/api/birthday/moderate?id=${encodeURIComponent(result.item.id)}&action=reject&token=${encodeURIComponent(result.reviewToken)}`;
        const previewUrl = `${url.origin}${BASE_PATH}/api/birthday/preview?id=${encodeURIComponent(result.item.id)}&token=${encodeURIComponent(result.reviewToken)}`;
        try {
          const rawMime = buildModerationMime({
            id: result.item.id,
            recipient: result.item.recipient,
            sender: result.item.sender,
            message: result.item.message,
            bgPreset: result.item.bgPreset,
            hasDrawing: Boolean(result.item.drawingDataUrl),
            approveUrl,
            rejectUrl,
            previewUrl,
          });
          await env.MAIL.send(new EmailMessage(MAIL_FROM, MAIL_TO, rawMime));
          emailSent = true;
        } catch {
          emailSent = false;
        }
      }

      return addSecurityHeaders(
        Response.json({
          ok: true,
          item: result.item,
          pending: result.pending,
          emailSent,
          shareUrl,
        })
      );
    }

    if (stripped === '/api/birthday/preview' && request.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const token = url.searchParams.get('token') || '';
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const prev = await openStub.getBirthdayPreview(id, token);
      if (!prev.ok || !prev.item) {
        return addSecurityHeaders(new Response('유효하지 않거나 만료된 미리보기 링크입니다.', { status: 403 }));
      }
      const approveUrl = `${url.origin}${BASE_PATH}/api/birthday/moderate?id=${encodeURIComponent(id)}&action=approve&token=${encodeURIComponent(token)}`;
      const rejectUrl = `${url.origin}${BASE_PATH}/api/birthday/moderate?id=${encodeURIComponent(id)}&action=reject&token=${encodeURIComponent(token)}`;
      const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>스노우타운 전광판 검토</title></head>
      <body style="margin:0;padding:24px;background:#0f1d35;font-family:-apple-system,BlinkMacSystemFont,'Noto Sans KR',sans-serif;color:#0f172a;">
        <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:20px;padding:24px;box-shadow:0 16px 40px rgba(0,0,0,0.35);">
          <div style="font-size:12px;font-weight:800;color:#2563eb;">SNOWTOWN CUSTOM MESSAGE REVIEW</div>
          <h2 style="margin:6px 0 12px;">🎂 ${escapeHtml(prev.item.recipient)} — 검토 미리보기</h2>
          <p style="font-size:18px;font-weight:800;color:#1e3a8a;background:#eff6ff;padding:14px;border-radius:12px;">${escapeHtml(prev.item.message)}</p>
          <p style="font-size:13px;color:#475569;">보낸 사람: <strong>${escapeHtml(prev.item.sender)}</strong> · 현재 상태: <strong>${escapeHtml(prev.status || 'pending')}</strong></p>
          ${prev.item.drawingDataUrl ? `<div style="margin:14px 0;text-align:center;"><img src="${prev.item.drawingDataUrl}" style="max-width:100%;border-radius:12px;border:2px solid #cbd5e1;" alt="첨부 그림"/></div>` : ''}
          <div style="display:flex;gap:10px;margin-top:18px;">
            <a href="${escapeHtml(approveUrl)}" style="flex:1;text-align:center;background:#10b981;color:#fff;text-decoration:none;font-weight:800;padding:14px;border-radius:12px;">✅ 승인 게시</a>
            <a href="${escapeHtml(rejectUrl)}" style="flex:1;text-align:center;background:#ef4444;color:#fff;text-decoration:none;font-weight:800;padding:14px;border-radius:12px;">❌ 반려</a>
          </div>
        </div>
      </body></html>`;
      return addSecurityHeaders(new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }), true);
    }

    if (stripped === '/api/birthday/moderate' && request.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const token = url.searchParams.get('token') || '';
      const action = url.searchParams.get('action') === 'reject' ? 'reject' : 'approve';
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const res = await openStub.moderateBirthday(id, token, action);
      const shareUrl = `${url.origin}${BASE_PATH}/?bday=${encodeURIComponent(id)}`;
      const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>스노우타운 전광판 승인 결과</title></head>
      <body style="margin:0;padding:28px;background:#0f1d35;font-family:-apple-system,BlinkMacSystemFont,'Noto Sans KR',sans-serif;color:#0f172a;">
        <div style="max-width:460px;margin:0 auto;background:#fff;border-radius:20px;padding:26px;text-align:center;box-shadow:0 16px 40px rgba(0,0,0,0.35);">
          <div style="font-size:44px;margin-bottom:8px;">${res.ok ? (action === 'approve' ? '✅' : '❌') : '⚠️'}</div>
          <h2 style="margin:0 0 10px;">${escapeHtml(res.statusText)}</h2>
          ${res.item ? `<p style="background:#f1f5f9;padding:14px;border-radius:12px;font-weight:700;color:#1e293b;">${escapeHtml(res.item.message)}</p>` : ''}
          ${res.ok && action === 'approve' ? `<a href="${escapeHtml(shareUrl)}" style="display:inline-block;margin-top:14px;background:#2563eb;color:#fff;text-decoration:none;font-weight:800;padding:12px 20px;border-radius:12px;">❄️ 스노우타운 전광판 보러 가기</a>` : ''}
        </div>
      </body></html>`;
      return addSecurityHeaders(new Response(html, { status: res.ok ? 200 : 403, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }), true);
    }

    // 2. Health & Live Status API
    if (stripped === '/api/health' || stripped === '/api/status') {
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const netCode = await hashIpToNetCode(clientIp);
      const netStub = env.SNOW_ROOM.getByName(netCode);
      const [openStats, netStats, globalStats] = await Promise.all([
        openStub.getStatusStats(),
        netStub.getStatusStats(),
        openStub.getGlobalStats(),
      ]);
      return addSecurityHeaders(
        Response.json({
          ok: true,
          runtime: 'cloudflare-workers-do',
          softRoomPlayers: SOFT_OPEN_PLAYERS,
          maxServerPlayers: MAX_OPEN_PLAYERS,
          maxChannels: MAX_OPEN_CHANNELS,
          onlineServerPlayers: openStats.online,
          queueLength: openStats.queueLength,
          networkPlayers: netStats.online,
          globalStats,
        })
      );
    }

    // 3. Invite Ticket Lookup API
    if (stripped.startsWith('/api/invite/')) {
      const token = cleanText(decodeURIComponent(stripped.slice('/api/invite/'.length)), 24).toUpperCase();
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const [inv, openStats, callerIpHash] = await Promise.all([
        openStub.lookupInvite(token),
        openStub.getStatusStats(),
        hashIp(clientIp),
      ]);
      if (!inv) {
        return addSecurityHeaders(
          Response.json({
            valid: false,
            inviteToken: token,
            maxServerPlayers: MAX_OPEN_PLAYERS,
            queueLength: openStats.queueLength,
          })
        );
      }
      const targetStub = env.SNOW_ROOM.getByName(inv.room_code);
      const targetStats = await targetStub.getStatusStats();
      await openStub.trackEvents(callerIpHash, [['invite_open', 1]]);
      return addSecurityHeaders(
        Response.json({
          valid: true,
          inviteToken: token,
          roomCode: inv.room_code,
          roomLabel: getRoomLabel(inv.room_code, inv.network_mode),
          hostName: inv.sender_name,
          networkMode: inv.network_mode,
          playerCount: inv.network_mode === 'local' ? targetStats.online : undefined,
          maxServerPlayers: MAX_OPEN_PLAYERS,
          queueLength: targetStats.queueLength,
          sameNetwork: inv.network_mode === 'local' ? inv.owner_ip === callerIpHash : true,
        })
      );
    }

    // 4. Authenticated & Origin-Verified Real-Time WebSocket Upgrade (/snowtown/ws or /ws)
    if (stripped === '/ws') {
      const origin = request.headers.get('Origin');
      if (!isAllowedOrigin(origin, url)) {
        return new Response('Forbidden origin', { status: 403 });
      }
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }

      const reqMode = url.searchParams.get('mode') === 'local' ? 'local' : 'server';
      const inviteToken = cleanText(url.searchParams.get('invite') || '', 24).toUpperCase();
      const requestedRoom = cleanText(url.searchParams.get('room') || '', 24).toUpperCase();
      const isReconnect = url.searchParams.get('reconnect') === '1';

      let targetRoomCode = OPEN_ROOM_CODE;
      let resolvedMode: 'server' | 'local' = reqMode;
      const myNetCode = await hashIpToNetCode(clientIp);

      if (isReconnect && requestedRoom) {
        // Security: strictly allowlist reconnect targets (open channels OR caller's own NET room)
        if (isValidOpenChannel(requestedRoom)) {
          targetRoomCode = requestedRoom;
          resolvedMode = 'server';
        } else if (requestedRoom === myNetCode) {
          targetRoomCode = myNetCode;
          resolvedMode = 'local';
        } else {
          targetRoomCode = await pickBestOpenChannel(env);
          resolvedMode = 'server';
        }
      } else if (inviteToken) {
        // Invite joiner: ALWAYS route to friend's exact room (even if 30..39 online, up to hard cap 40!)
        const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
        const inv = await openStub.lookupInvite(inviteToken);
        if (inv && (isValidOpenChannel(inv.room_code) || inv.room_code.startsWith('NET-'))) {
          targetRoomCode = inv.room_code;
          resolvedMode = inv.network_mode;
        } else if (reqMode === 'local') {
          targetRoomCode = myNetCode;
        } else {
          targetRoomCode = await pickBestOpenChannel(env);
        }
      } else if (reqMode === 'local') {
        targetRoomCode = myNetCode;
      } else {
        // Regular open-server joiner: fill Room 1..12 sequentially (< 30 soft threshold)
        targetRoomCode = await pickBestOpenChannel(env);
      }

      const stub = env.SNOW_ROOM.getByName(targetRoomCode);
      const doUrl = new URL(request.url);
      doUrl.searchParams.set('room', targetRoomCode);
      doUrl.searchParams.set('mode', resolvedMode);
      return stub.fetch(new Request(doUrl.toString(), request));
    }

    // 5. Static Assets (HTML/JS/CSS/OG PNG/PWA SW — Unlimited Free Bandwidth!)
    if (env.ASSETS) {
      if (pathname === BASE_PATH) {
        return Response.redirect(`${url.origin}${BASE_PATH}/`, 301);
      }
      const assetUrl = new URL(request.url);
      assetUrl.pathname = stripped === '/index.html' ? '/' : stripped;
      const assetReq = new Request(assetUrl.toString(), request);
      const resp = await env.ASSETS.fetch(assetReq);
      if (resp.status !== 404) {
        const isHtml = stripped === '/' || assetUrl.pathname.endsWith('.html');
        const resWithHeaders = addSecurityHeaders(resp, isHtml);
        const h = new Headers(resWithHeaders.headers);
        if (!h.get('Content-Type')) {
          if (assetUrl.pathname.endsWith('.css')) h.set('Content-Type', 'text/css; charset=utf-8');
          else if (assetUrl.pathname.endsWith('.js')) h.set('Content-Type', 'application/javascript; charset=utf-8');
          else if (assetUrl.pathname.endsWith('.svg')) h.set('Content-Type', 'image/svg+xml');
          else if (assetUrl.pathname.endsWith('.json')) h.set('Content-Type', 'application/json; charset=utf-8');
          else if (assetUrl.pathname.endsWith('.png')) h.set('Content-Type', 'image/png');
          else if (assetUrl.pathname.endsWith('.jpg') || assetUrl.pathname.endsWith('.jpeg')) h.set('Content-Type', 'image/jpeg');
        }
        if (isHtml) {
          h.set('Cache-Control', 'no-store, no-cache, must-revalidate');
        }
        return new Response(resWithHeaders.body, { status: resWithHeaders.status, headers: h });
      }
      // SPA fallback to '/' (serves dist/index.html for /snowtown/about and any client route without 307 loop!)
      const fallbackUrl = new URL(request.url);
      fallbackUrl.pathname = '/';
      const fallbackResp = await env.ASSETS.fetch(new Request(fallbackUrl.toString(), request));
      const h = new Headers(fallbackResp.headers);
      h.set('Cache-Control', 'no-store, no-cache, must-revalidate');
      return addSecurityHeaders(new Response(fallbackResp.body, { status: fallbackResp.status, headers: h }), true);
    }

    return addSecurityHeaders(new Response('SnowTown Cloudflare Worker Ready', { status: 200 }));
  },
};
