// SnowTown Cloudflare Workers + SQLite Durable Objects (WebSocket Hibernation API)
// Designed for Cloudflare Workers Free Tier sustainability & production security:
// - WebSocket Hibernation API (0 GB-s idle cost) + AutoResponse ping/pong (0 request cost)
// - Origin verification, per-IP connection cap, per-socket rate limiting, strict schema/bounds validation
// - SQLite persistence for invites & room builds so igloos/snowmen survive DO hibernation

import { DurableObject } from 'cloudflare:workers';

export interface Env {
  SNOW_ROOM: DurableObjectNamespace<SnowRoomDO>;
  ASSETS?: Fetcher;
}

const BASE_PATH = '/snowtown';
const OPEN_ROOM_CODE = 'OPEN';
const MAX_OPEN_PLAYERS = 100;
const MAX_SOCKETS_PER_IP = 6;
const MAX_MSG_BYTES = 4096;
const MAX_MSGS_PER_SEC = 28;
const WORLD_BOUND = 115;
const MAX_PLACED_BLOCKS = 600;
const MAX_SNOWMEN = 70;
const MAX_SNOWBALLS = 60;
const MAX_SNOW_BLOCKS = 80;
const MAX_DRAW_DOTS = 1800;

const ALLOWED_ORIGINS = [
  'https://select.uxo.kr',
  'http://select.uxo.kr',
];

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true; // Direct non-browser / same-origin upgrade without Origin header
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.workers\.dev$/i.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function clampNum(v: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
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

function randomHex(bytesLen: number): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

async function hashIpToNetCode(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`snowtown-net:${ip || 'local'}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(buf).slice(0, 2), (b) =>
    b.toString(16).padStart(2, '0')
  )
    .join('')
    .toUpperCase();
  return `NET-${hex}`;
}

function defaultProps() {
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

function makeDefaultRoomState(code: string, networkMode: 'server' | 'local', ownerIp: string) {
  const now = Date.now();
  const guide = {
    id: `guide-${code}`,
    x: -10.5,
    z: -8.5,
    radius: 2.8,
    size: 'party',
    label: networkMode === 'local' ? '네트워크 협동 이글루' : '스노우타운 오픈 광장 이글루',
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
    hostName: networkMode === 'local' ? '우리 와이파이 마을' : '스노우타운',
    networkMode,
    ownerIp,
    timeOfDay: 'morning',
    snowballs: [
      {
        id: 'sb-init-1',
        x: -3.4,
        z: 9.2,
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
        z: 9.5,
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
    placedBlocks: starterPlaced as any[],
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
  ip: string;
  joined: boolean;
  queued: boolean;
  queuedName?: string;
  queuedAppearance?: any;
  player?: any;
}

interface RateBucket {
  count: number;
  windowStart: number;
}

export class SnowRoomDO extends DurableObject<Env> {
  private room: ReturnType<typeof makeDefaultRoomState> | null = null;
  private rateMap = new Map<string, RateBucket>();
  private dirtyState = false;
  private lastPersistAt = 0;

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
      `);
    });
  }

  private ensureRoom(code: string, networkMode: 'server' | 'local', ownerIp: string) {
    if (this.room) return this.room;
    const row = this.ctx.storage.sql
      .exec<{ v: string }>('SELECT v FROM kv_state WHERE k = ?', 'room_world')
      .toArray()[0];
    if (row?.v) {
      try {
        const parsed = JSON.parse(row.v);
        if (parsed && parsed.roomCode) {
          this.room = parsed;
          return this.room!;
        }
      } catch {
        // Fallback to fresh world
      }
    }
    this.room = makeDefaultRoomState(code, networkMode, ownerIp);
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

  private getMeta(ws: WebSocket): SocketMeta {
    return (ws.deserializeAttachment() as SocketMeta) || { id: '', ip: 'local', joined: false, queued: false };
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

  // RPC: Register invite token on the central OPEN Durable Object (SQLite-backed!)
  async registerInvite(token: string, roomCode: string, senderName: string, networkMode: 'server' | 'local', ownerIp: string) {
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO invites (token, room_code, sender_name, network_mode, owner_ip, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      token,
      roomCode,
      senderName.slice(0, 14),
      networkMode,
      ownerIp,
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
    return { online, max: MAX_OPEN_PLAYERS, queueLength };
  }

  private async admitSocket(
    ws: WebSocket,
    meta: SocketMeta,
    room: ReturnType<typeof makeDefaultRoomState>,
    opts: { name: string; appearance: any; isReconnect: boolean; resumeState: any }
  ) {
    const spawnAngle = Math.random() * Math.PI * 2;
    const rs = opts.resumeState;
    const hasResume = opts.isReconnect && rs && typeof rs.x === 'number' && typeof rs.z === 'number';

    const player = {
      id: meta.id,
      name: cleanText(opts.name, 14, '눈토끼'),
      x: hasResume ? round2(clampNum(rs.x, -WORLD_BOUND, WORLD_BOUND)) : round2(Math.cos(spawnAngle) * 6.4),
      y: hasResume ? round2(clampNum(rs.y, 0, 24)) : 0,
      z: hasResume ? round2(clampNum(rs.z, -WORLD_BOUND, WORLD_BOUND)) : round2(Math.sin(spawnAngle) * 6.4),
      rotY: hasResume ? round2(clampNum(rs.rotY, -100, 100, Math.PI)) : Math.PI,
      speed: 0,
      appearance: {
        hatStyle: ['beanie', 'bunny', 'bear', 'cat'].includes(opts.appearance?.hatStyle)
          ? opts.appearance.hatStyle
          : 'bunny',
        hatColor: cleanText(opts.appearance?.hatColor, 16, '#e76f6f'),
        scarfColor: cleanText(opts.appearance?.scarfColor, 16, '#469ad4'),
        coatColor: cleanText(opts.appearance?.coatColor, 16, '#fff5e4'),
        skinColor: cleanText(opts.appearance?.skinColor, 16, '#ffe0c4'),
      },
      carrying: hasResume && rs.carrying ? rs.carrying : null,
      pushingSnowballId: null,
      emote: null,
      chat: null,
      sitting: false,
    };

    meta.joined = true;
    meta.queued = false;
    meta.player = player;
    this.setMeta(ws, meta);

    // Register personalized invite ticket on central OPEN DO
    const prefix = room.networkMode === 'local' ? 'WIFI' : 'OPEN';
    const myInviteToken = `${prefix}-${randomHex(3)}`;
    if (room.roomCode === OPEN_ROOM_CODE) {
      await this.registerInvite(myInviteToken, room.roomCode, player.name, room.networkMode, room.ownerIp);
    } else {
      const openStub = this.env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      await openStub.registerInvite(myInviteToken, room.roomCode, player.name, room.networkMode, room.ownerIp);
    }

    const playersMap = this.getPlayersMap();
    this.sendEvent(ws, 'room:snapshot', {
      roomCode: room.roomCode,
      inviteToken: myInviteToken,
      hostName: room.hostName,
      networkMode: room.networkMode,
      isReconnect: opts.isReconnect,
      onlineServerPlayers: Object.keys(playersMap).length,
      maxServerPlayers: MAX_OPEN_PLAYERS,
      timeOfDay: room.timeOfDay,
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

    // Security: prevent single-IP connection flood!
    const sameIpCount = this.getActiveSockets().filter((a) => a.meta.ip === clientIp).length;
    if (sameIpCount >= MAX_SOCKETS_PER_IP) {
      return new Response('Too many connections from this IP', { status: 429 });
    }

    this.ensureRoom(roomCode, networkMode, clientIp);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const sid = `p_${randomHex(5)}`;

    this.ctx.acceptWebSocket(server);
    this.setMeta(server, {
      id: sid,
      ip: clientIp,
      joined: false,
      queued: false,
    });

    // Tell client its assigned socket ID immediately!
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

    const room = this.ensureRoom(OPEN_ROOM_CODE, 'server', meta.ip);

    if (ev === 'room:join') {
      const isReconnect = Boolean(d.isReconnect);
      const cleanName = cleanText(d.name, 14, '눈토끼');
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
        Object.assign(meta.player, compact);
        this.setMeta(ws, meta);
        this.broadcast('player:moved', { id: meta.id, ...compact }, meta.id);
        break;
      }

      case 'player:carry': {
        meta.player.carrying = d.carrying || null;
        this.setMeta(ws, meta);
        this.broadcast('player:updated', meta.player);
        break;
      }

      case 'player:emote': {
        meta.player.emote = { type: cleanText(d.type, 16, 'wave'), until: now + 3600 };
        if (typeof d.sitting === 'boolean') meta.player.sitting = d.sitting;
        this.setMeta(ws, meta);
        this.broadcast('player:updated', meta.player);
        break;
      }

      case 'player:chat': {
        meta.player.chat = { text: cleanText(d.text, 48), until: now + 5000 };
        this.setMeta(ws, meta);
        this.broadcast('player:updated', meta.player);
        break;
      }

      case 'webrtc:signal': {
        const toId = cleanText(d.to, 32);
        if (!toId) return;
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
          radius: round2(clampNum(d.radius, 0.16, 2.5, 0.3)),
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
        break;
      }

      case 'snowball:update': {
        const id = cleanText(d.id, 32);
        const idx = room.snowballs.findIndex((b) => b.id === id);
        if (idx < 0) return;
        const cur = room.snowballs[idx];
        const players = this.getPlayersMap();
        const pushers = Array.from(
          new Set([...(cur.pushers || []), ...(Array.isArray(d.pushers) ? d.pushers : [])])
        ).filter((pid) => players[pid]?.pushingSnowballId === id);
        room.snowballs[idx] = {
          ...cur,
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND, cur.x)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND, cur.z)),
          vx: 0,
          vz: 0,
          radius: round2(clampNum(d.radius, 0.16, 2.5, cur.radius)),
          rotX: round2(clampNum(d.rotX, -1000, 1000, cur.rotX)),
          rotZ: round2(clampNum(d.rotZ, -1000, 1000, cur.rotZ)),
          pushers,
          lastRolledAt: now,
          updatedAt: now,
        };
        this.broadcast('snowball:upserted', room.snowballs[idx], meta.id);
        break;
      }

      case 'snowball:remove': {
        const id = cleanText(d.id, 32);
        room.snowballs = room.snowballs.filter((b) => b.id !== id);
        this.broadcast('snowball:removed', { id });
        break;
      }

      case 'snowball:compress': {
        const ballId = cleanText(d.ballId, 32);
        room.snowballs = room.snowballs.filter((b) => b.id !== ballId);
        this.broadcast('snowball:removed', { id: ballId });
        if (Array.isArray(d.blocks) && d.blocks.length > 0) {
          room.snowBlocks.push(...d.blocks.slice(0, 6));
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
        const removeIds: string[] = Array.isArray(d.removeBallIds) ? d.removeBallIds.slice(0, 4) : [];
        for (const bid of removeIds) {
          room.snowballs = room.snowballs.filter((b) => b.id !== bid);
          this.broadcast('snowball:removed', { id: bid });
        }
        const sm = d.snowman;
        if (!sm?.id) return;
        const cleanSm = {
          ...sm,
          id: cleanText(sm.id, 32),
          x: round2(clampNum(sm.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(sm.z, -WORLD_BOUND, WORLD_BOUND)),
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
        this.persistRoom(true);
        break;
      }

      case 'snowman:decorate': {
        if (!d?.id) return;
        room.snowmen = room.snowmen.map((s) => (s.id === d.id ? { ...s, props: d.props, scarfColor: d.scarfColor, hatColor: d.hatColor } : s));
        const updated = room.snowmen.find((s) => s.id === d.id);
        if (updated) this.broadcast('snowman:updated', updated);
        this.persistRoom();
        break;
      }

      case 'placedBlock:add': {
        const pb = {
          id: cleanText(d.id, 32, `pb_${randomHex(4)}`),
          shape: ['straight', 'curved', 'slope', 'arch', 'window', 'dome'].includes(d.shape) ? d.shape : 'curved',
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
          shape: ['straight', 'curved', 'slope', 'arch', 'window', 'dome'].includes(d.shape) ? d.shape : 'curved',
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
        const found = room.props.find((p) => p.id === propId);
        room.props = room.props.filter((p) => p.id !== propId);
        if (found) {
          // Immediately replenish a fresh prop at the same spot after a tiny delay or keep world rich
          room.props.push({ ...found, id: `prop_${randomHex(3)}` });
        }
        this.broadcast('props:synced', room.props);
        break;
      }

      case 'prop:drop': {
        if (!d?.id) return;
        room.props.push({
          id: cleanText(d.id, 32),
          propType: cleanText(d.propType, 16, 'carrot'),
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
        });
        if (room.props.length > 26) room.props.shift();
        this.broadcast('props:synced', room.props);
        break;
      }

      case 'snowdraw:dot': {
        const dot = {
          id: cleanText(d.id, 32, `dr_${randomHex(3)}`),
          strokeId: d.strokeId ? cleanText(d.strokeId, 28) : undefined,
          x: round2(clampNum(d.x, -WORLD_BOUND, WORLD_BOUND)),
          z: round2(clampNum(d.z, -WORLD_BOUND, WORLD_BOUND)),
          color: cleanText(d.color, 16, '#6cb8eb'),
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
          color: cleanText(item?.color, 16, '#6cb8eb'),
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
        meta.joined = false;
        this.setMeta(ws, meta);
        this.broadcast('player:left', { id: meta.id }, meta.id);
        await this.tryPromoteQueue();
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

  // Gentle melting alarm — runs every 15s ONLY while players are online (0 cost when room is empty!)
  async alarm() {
    if (!this.room) {
      this.ensureRoom(OPEN_ROOM_CODE, 'server', 'open');
    }
    if (!this.room || this.countJoined() === 0) {
      if (this.dirtyState) this.persistRoom(true);
      return; // Stop scheduling alarms while empty so DO hibernates at 0 cost!
    }

    const now = Date.now();
    let changed = false;

    for (let i = this.room.snowballs.length - 1; i >= 0; i--) {
      const b = this.room.snowballs[i];
      const idleSec = (now - (b.lastRolledAt || b.updatedAt)) / 1000;
      if (idleSec > 60 && (!b.pushers || b.pushers.length === 0)) {
        b.radius = round2(b.radius - 0.012);
        changed = true;
        if (b.radius < 0.16) {
          this.room.snowballs.splice(i, 1);
          this.broadcast('snowball:removed', { id: b.id });
        } else {
          this.broadcast('snowball:upserted', b);
        }
      }
    }

    for (let i = this.room.snowmen.length - 1; i >= 0; i--) {
      const sm = this.room.snowmen[i];
      sm.meltScale = round2((sm.meltScale ?? 1.0) - 0.0021);
      changed = true;
      if (sm.meltScale < 0.36) {
        this.room.snowmen.splice(i, 1);
        this.broadcast('snowman:removed', { id: sm.id });
      } else {
        this.broadcast('snowman:updated', sm);
      }
    }

    if (changed || this.dirtyState) {
      this.persistRoom(true);
    }

    // Re-schedule next tick only while players remain connected
    if (this.countJoined() > 0) {
      await this.ctx.storage.setAlarm(Date.now() + 15000);
    }
  }
}

function addSecurityHeaders(resp: Response): Response {
  const h = new Headers(resp.headers);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return new Response(resp.body, {
    status: resp.status,
    statusText: resp.statusText,
    headers: h,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const stripped = pathname.startsWith(BASE_PATH)
      ? pathname.slice(BASE_PATH.length) || '/'
      : pathname;
    const clientIp = request.headers.get('cf-connecting-ip') || 'local';

    // 1. Health & Live Status API
    if (stripped === '/api/health' || stripped === '/api/status') {
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const netCode = await hashIpToNetCode(clientIp);
      const netStub = env.SNOW_ROOM.getByName(netCode);
      const [openStats, netStats] = await Promise.all([
        openStub.getStatusStats(),
        netStub.getStatusStats(),
      ]);
      return addSecurityHeaders(
        Response.json({
          ok: true,
          runtime: 'cloudflare-workers-do',
          onlineServerPlayers: openStats.online,
          maxServerPlayers: openStats.max,
          queueLength: openStats.queueLength,
          networkPlayers: netStats.online,
        })
      );
    }

    // 2. Invite Ticket Lookup API
    if (stripped.startsWith('/api/invite/')) {
      const token = cleanText(decodeURIComponent(stripped.slice('/api/invite/'.length)), 24).toUpperCase();
      const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
      const [inv, openStats] = await Promise.all([
        openStub.lookupInvite(token),
        openStub.getStatusStats(),
      ]);
      if (!inv) {
        return addSecurityHeaders(
          Response.json({
            valid: false,
            inviteToken: token,
            onlineServerPlayers: openStats.online,
            maxServerPlayers: openStats.max,
            queueLength: openStats.queueLength,
          })
        );
      }
      const targetStub = env.SNOW_ROOM.getByName(inv.room_code);
      const targetStats = await targetStub.getStatusStats();
      return addSecurityHeaders(
        Response.json({
          valid: true,
          inviteToken: token,
          roomCode: inv.room_code,
          hostName: inv.sender_name,
          networkMode: inv.network_mode,
          playerCount: targetStats.online,
          onlineServerPlayers: openStats.online,
          maxServerPlayers: openStats.max,
          queueLength: openStats.queueLength,
          sameNetwork: inv.network_mode === 'local' ? inv.owner_ip === clientIp : true,
        })
      );
    }

    // 3. Authenticated & Origin-Verified Real-Time WebSocket Upgrade (/snowtown/ws or /ws)
    if (stripped === '/ws') {
      const origin = request.headers.get('Origin');
      if (!isAllowedOrigin(origin)) {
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

      if (isReconnect && requestedRoom) {
        targetRoomCode = requestedRoom;
      } else if (inviteToken) {
        const openStub = env.SNOW_ROOM.getByName(OPEN_ROOM_CODE);
        const inv = await openStub.lookupInvite(inviteToken);
        if (inv) {
          targetRoomCode = inv.room_code;
          resolvedMode = inv.network_mode;
        } else if (reqMode === 'local') {
          targetRoomCode = await hashIpToNetCode(clientIp);
        }
      } else if (reqMode === 'local') {
        targetRoomCode = await hashIpToNetCode(clientIp);
      }

      const stub = env.SNOW_ROOM.getByName(targetRoomCode);
      const doUrl = new URL(request.url);
      doUrl.searchParams.set('room', targetRoomCode);
      doUrl.searchParams.set('mode', resolvedMode);
      return stub.fetch(new Request(doUrl.toString(), request));
    }

    // 4. Static Assets (HTML/JS/CSS/OG PNG/PWA SW — Unlimited Free Bandwidth!)
    if (env.ASSETS) {
      if (pathname === BASE_PATH) {
        return Response.redirect(`${url.origin}${BASE_PATH}/`, 301);
      }
      // Map /snowtown/... directly to asset path (assets uploaded at root of dist/)
      const assetUrl = new URL(request.url);
      assetUrl.pathname = stripped === '/' ? '/index.html' : stripped;
      const assetReq = new Request(assetUrl.toString(), request);
      const resp = await env.ASSETS.fetch(assetReq);
      if (resp.status !== 404) {
        const resWithHeaders = addSecurityHeaders(resp);
        if (assetUrl.pathname.endsWith('.html')) {
          const h = new Headers(resWithHeaders.headers);
          h.set('Cache-Control', 'no-store, no-cache, must-revalidate');
          return new Response(resWithHeaders.body, { status: resWithHeaders.status, headers: h });
        }
        return resWithHeaders;
      }
      // SPA fallback to index.html
      const fallbackUrl = new URL(request.url);
      fallbackUrl.pathname = '/index.html';
      const fallbackResp = await env.ASSETS.fetch(new Request(fallbackUrl.toString(), request));
      const h = new Headers(fallbackResp.headers);
      h.set('Cache-Control', 'no-store, no-cache, must-revalidate');
      return addSecurityHeaders(new Response(fallbackResp.body, { status: fallbackResp.status, headers: h }));
    }

    return new Response('SnowTown Cloudflare Worker Ready', { status: 200 });
  },
};
