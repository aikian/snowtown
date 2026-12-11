import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_PATH = '/snowtown';
const MAX_OPEN_PLAYERS = 30;
const OPEN_ROOM_CODE = 'OPEN';
const MAX_PLACED_BLOCKS = 450;
const MAX_SNOWMEN = 45;
const MAX_SNOW_BLOCKS = 60;
const MAX_DRAW_DOTS = 600;

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const app = express();
app.set('trust proxy', true);
app.use(cors());

const distDir = path.resolve(__dirname, '../dist');

const rooms = new Map(); // roomCode -> Room
const invites = new Map(); // inviteToken -> { roomCode, senderName, networkMode, createdAt }
const openQueue = []; // [{ socketId, socket, admit, enqueuedAt }]

function getClientIp(reqOrHeaders, fallbackAddr = '') {
  const h = reqOrHeaders || {};
  const cfIp = h['cf-connecting-ip'];
  const xff = h['x-forwarded-for'];
  const raw =
    (Array.isArray(cfIp) ? cfIp[0] : cfIp) ||
    (typeof xff === 'string' ? xff.split(',')[0].trim() : '') ||
    fallbackAddr ||
    'local';
  return String(raw).replace(/^::ffff:/, '').trim();
}

function getNetworkRoomCodeForIp(ip) {
  const hash = crypto.createHash('sha1').update(ip || 'local').digest('hex').slice(0, 4).toUpperCase();
  return `NET-${hash}`;
}

function countOpenServerPlayers() {
  const openRoom = rooms.get(OPEN_ROOM_CODE);
  return openRoom ? Object.keys(openRoom.players).length : 0;
}

function makeInviteToken(roomCode, senderName, networkMode) {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const prefix = networkMode === 'local' ? 'WIFI' : 'OPEN';
  const token = `${prefix}-${suffix}`;
  invites.set(token, {
    roomCode,
    senderName: (senderName || '친구').slice(0, 14),
    networkMode,
    createdAt: Date.now(),
  });
  // Keep invites map tidy
  if (invites.size > 400) {
    const oldestKey = invites.keys().next().value;
    if (oldestKey) invites.delete(oldestKey);
  }
  return token;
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

function createRoom({ code, hostName, networkMode, ownerIp }) {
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
      x: guide.x + Math.sin(angle) * guide.radius,
      y: 0.26,
      z: guide.z + Math.cos(angle) * guide.radius,
      rotY: angle,
      tiltX: 0.08,
      builderName: '마을안내',
      createdAt: now,
    };
  });

  const room = {
    roomCode: code,
    hostName,
    networkMode, // 'server' (오픈 서버) | 'local' (네트워크 서버)
    ownerIp,
    timeOfDay: 'morning',
    players: {},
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
        pushers: [],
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
        pushers: [],
        lastRolledAt: now,
        updatedAt: now,
      },
    ],
    snowmen: [],
    placedBlocks: starterPlaced,
    iglooGuides: [guide],
    snowBlocks: [
      { id: 'blk-init-1', shape: 'curved', x: -7.2, z: -6.8, rotY: 0.3, createdAt: now },
      { id: 'blk-init-2', shape: 'slope', x: -6.5, z: -7.5, rotY: 1.0, createdAt: now },
      { id: 'blk-init-3', shape: 'arch', x: -7.6, z: -5.9, rotY: 0.7, createdAt: now },
    ],
    props: defaultProps(),
    drawDots: [],
  };
  rooms.set(code, room);
  return room;
}

// Always keep ONE persistent Open Server running!
function getOrCreateOpenRoom() {
  let r = rooms.get(OPEN_ROOM_CODE);
  if (!r) {
    r = createRoom({
      code: OPEN_ROOM_CODE,
      hostName: '스노우타운',
      networkMode: 'server',
      ownerIp: 'open',
    });
  }
  return r;
}

function getOrCreateNetworkRoom(ip) {
  const code = getNetworkRoomCodeForIp(ip);
  let r = rooms.get(code);
  if (!r) {
    r = createRoom({
      code,
      hostName: '우리 와이파이 마을',
      networkMode: 'local',
      ownerIp: ip,
    });
  }
  return r;
}

// Initialize the single persistent Open Server on startup
getOrCreateOpenRoom();

function statusHandler(req, res) {
  const ip = getClientIp(req.headers, req.socket?.remoteAddress);
  const netCode = getNetworkRoomCodeForIp(ip);
  const netRoom = rooms.get(netCode);
  res.json({
    ok: true,
    onlineServerPlayers: countOpenServerPlayers(),
    maxServerPlayers: MAX_OPEN_PLAYERS,
    queueLength: openQueue.length,
    networkPlayers: netRoom ? Object.keys(netRoom.players).length : 0,
    rooms: rooms.size,
  });
}

function inviteInfoHandler(req, res) {
  const token = String(req.params.token || '').trim().toUpperCase();
  const inv = invites.get(token);
  if (!inv) {
    return res.json({
      valid: false,
      inviteToken: token,
      onlineServerPlayers: countOpenServerPlayers(),
      maxServerPlayers: MAX_OPEN_PLAYERS,
      queueLength: openQueue.length,
    });
  }
  const room = rooms.get(inv.roomCode) || (inv.networkMode === 'server' ? getOrCreateOpenRoom() : null);
  if (!room) {
    return res.json({
      valid: false,
      inviteToken: token,
      onlineServerPlayers: countOpenServerPlayers(),
      maxServerPlayers: MAX_OPEN_PLAYERS,
      queueLength: openQueue.length,
    });
  }
  const ip = getClientIp(req.headers, req.socket?.remoteAddress);
  return res.json({
    valid: true,
    inviteToken: token,
    roomCode: room.roomCode,
    hostName: inv.senderName,
    networkMode: inv.networkMode,
    playerCount: Object.keys(room.players).length,
    onlineServerPlayers: countOpenServerPlayers(),
    maxServerPlayers: MAX_OPEN_PLAYERS,
    queueLength: openQueue.length,
    sameNetwork: inv.networkMode === 'local' ? room.ownerIp === ip : true,
  });
}

app.get('/api/health', statusHandler);
app.get(`${BASE_PATH}/api/health`, statusHandler);
app.get('/api/status', statusHandler);
app.get(`${BASE_PATH}/api/status`, statusHandler);
app.get('/api/invite/:token', inviteInfoHandler);
app.get(`${BASE_PATH}/api/invite/:token`, inviteInfoHandler);

const staticOpts = {
  index: 'index.html',
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    } else if (filePath.includes('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    }
  },
};

if (fs.existsSync(distDir)) {
  app.use(BASE_PATH, express.static(distDir, staticOpts));
  app.use('/', express.static(distDir, staticOpts));
}

const server = http.createServer(app);
const io = new Server(server, {
  path: '/socket.io',
  cors: { origin: '*' },
  pingInterval: 25000,
  pingTimeout: 60000,
  perMessageDeflate: false,
  maxHttpBufferSize: 1e5,
});

// Support BOTH Traefik-stripped (/socket.io) AND unstripped (/snowtown/socket.io) identically!
const stripSocketPrefix = (req) => {
  if (req.url && req.url.startsWith(`${BASE_PATH}/socket.io`)) {
    req.url = req.url.slice(BASE_PATH.length);
  }
};
server.prependListener('request', stripSocketPrefix);
server.prependListener('upgrade', stripSocketPrefix);

function serializeSnapshot(room, playerInviteToken, isReconnect = false) {
  return {
    roomCode: room.roomCode,
    inviteToken: playerInviteToken,
    hostName: room.hostName,
    networkMode: room.networkMode,
    isReconnect,
    onlineServerPlayers: countOpenServerPlayers(),
    maxServerPlayers: MAX_OPEN_PLAYERS,
    timeOfDay: room.timeOfDay,
    players: room.players,
    snowballs: room.snowballs,
    snowmen: room.snowmen,
    placedBlocks: room.placedBlocks,
    iglooGuides: room.iglooGuides,
    snowBlocks: room.snowBlocks,
    props: room.props,
    drawDots: room.drawDots || [],
  };
}

function broadcastServerCapacity() {
  const online = countOpenServerPlayers();
  io.emit('server:capacity', {
    onlineServerPlayers: online,
    maxServerPlayers: MAX_OPEN_PLAYERS,
    queueLength: openQueue.length,
  });
  openQueue.forEach((entry, idx) => {
    entry.socket.emit('queue:update', {
      position: idx + 1,
      ahead: idx,
      totalQueued: openQueue.length,
      online,
      max: MAX_OPEN_PLAYERS,
    });
  });
}

function removeFromQueue(socketId) {
  const idx = openQueue.findIndex((e) => e.socketId === socketId);
  if (idx >= 0) {
    openQueue.splice(idx, 1);
    broadcastServerCapacity();
  }
}

function admitPlayerIntoRoom(socket, room, { name, appearance, isReconnect = false, resumeState = null }, setCurrentCode) {
  setCurrentCode(room.roomCode);
  socket.join(room.roomCode);

  const spawnAngle = Math.random() * Math.PI * 2;
  const hasResume = isReconnect && resumeState && typeof resumeState.x === 'number' && typeof resumeState.z === 'number';
  const player = {
    id: socket.id,
    name: (name || '눈토끼').slice(0, 14),
    x: hasResume ? resumeState.x : Math.cos(spawnAngle) * 6.4,
    y: hasResume && typeof resumeState.y === 'number' ? resumeState.y : 0,
    z: hasResume ? resumeState.z : Math.sin(spawnAngle) * 6.4,
    rotY: hasResume && typeof resumeState.rotY === 'number' ? resumeState.rotY : Math.PI,
    speed: 0,
    appearance: { hatStyle: 'bunny', ...appearance },
    carrying: hasResume ? resumeState.carrying || null : null,
    pushingSnowballId: null,
    emote: null,
    chat: null,
    sitting: false,
  };
  room.players[socket.id] = player;

  // Issue a personalized invite ticket so this player can tap [공유하기] anytime to invite friends!
  const myInviteToken = makeInviteToken(room.roomCode, player.name, room.networkMode);

  socket.emit('room:snapshot', serializeSnapshot(room, myInviteToken, Boolean(isReconnect)));
  if (!isReconnect) {
    socket.to(room.roomCode).emit('player:joined', player);
  } else {
    socket.to(room.roomCode).emit('player:updated', player);
  }
  broadcastServerCapacity();
}

function tryPromoteQueue() {
  while (openQueue.length > 0 && countOpenServerPlayers() < MAX_OPEN_PLAYERS) {
    const next = openQueue.shift();
    if (!next || !next.socket.connected) continue;
    next.admit();
  }
  broadcastServerCapacity();
}

// Very gentle server-side melting tick for all active rooms (snowmen stay proudly on leaderboard!)
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (Object.keys(room.players).length === 0) continue;

    for (let i = room.snowballs.length - 1; i >= 0; i--) {
      const b = room.snowballs[i];
      const idleSec = (now - (b.lastRolledAt || b.updatedAt)) / 1000;
      if (idleSec > 60 && (!b.pushers || b.pushers.length === 0)) {
        b.radius -= 0.0016;
        if (b.radius < 0.16) {
          room.snowballs.splice(i, 1);
          io.to(code).emit('snowball:removed', { id: b.id });
        } else {
          io.to(code).emit('snowball:upserted', b);
        }
      }
    }

    for (let i = room.snowmen.length - 1; i >= 0; i--) {
      const sm = room.snowmen[i];
      sm.meltScale = (sm.meltScale ?? 1.0) - 0.00028;
      if (sm.meltScale < 0.36) {
        room.snowmen.splice(i, 1);
        io.to(code).emit('snowman:removed', { id: sm.id });
      } else {
        io.to(code).emit('snowman:updated', sm);
      }
    }
  }
}, 2000);

io.on('connection', (socket) => {
  let currentCode = null;
  const clientIp = getClientIp(socket.handshake.headers, socket.handshake.address);

  const setCurrentCode = (code) => {
    currentCode = code;
  };

  // One-click join: 'server' (Single Open Server, 30 cap + queue) OR 'local' (Same Wi-Fi/Hotspot shared village) OR via Invite Ticket!
  socket.on('room:join', (payload = {}) => {
    const {
      networkMode = 'server', // 'server' | 'local'
      inviteToken = '',
      roomCode: requestedRoomCode = '',
      isReconnect = false,
      resumeState = null,
      name = '눈토끼',
      appearance = {},
    } = payload;

    const cleanName = String(name || '눈토끼').trim().slice(0, 14) || '눈토끼';
    const cleanToken = String(inviteToken || '').trim().toUpperCase();

    let targetRoom = null;

    if (isReconnect && requestedRoomCode && rooms.has(requestedRoomCode)) {
      targetRoom = rooms.get(requestedRoomCode);
    } else if (cleanToken) {
      const inv = invites.get(cleanToken);
      if (!inv) {
        if (isReconnect) {
          targetRoom = networkMode === 'local' ? getOrCreateNetworkRoom(clientIp) : getOrCreateOpenRoom();
        } else {
          socket.emit('room:error', {
            code: 'INVALID_INVITE',
            message: '만료되었거나 잘못된 초대장이에요. 새 초대장을 받거나 오픈 서버로 입장해 보세요!',
          });
          return;
        }
      } else {
        targetRoom =
          rooms.get(inv.roomCode) ||
          (inv.networkMode === 'server' ? getOrCreateOpenRoom() : getOrCreateNetworkRoom(clientIp));
      }
    } else if (networkMode === 'local') {
      targetRoom = getOrCreateNetworkRoom(clientIp);
    } else {
      targetRoom = getOrCreateOpenRoom();
    }

    // Enforce 30-player cap + live queue on Open Server (skip queue on silent in-game reconnect!)
    if (!isReconnect && targetRoom.networkMode === 'server' && countOpenServerPlayers() >= MAX_OPEN_PLAYERS) {
      removeFromQueue(socket.id);
      openQueue.push({
        socketId: socket.id,
        socket,
        enqueuedAt: Date.now(),
        admit: () => {
          admitPlayerIntoRoom(socket, getOrCreateOpenRoom(), { name: cleanName, appearance }, setCurrentCode);
        },
      });
      broadcastServerCapacity();
      return;
    }

    admitPlayerIntoRoom(
      socket,
      targetRoom,
      { name: cleanName, appearance, isReconnect: Boolean(isReconnect), resumeState },
      setCurrentCode
    );
  });

  socket.on('queue:leave', () => {
    removeFromQueue(socket.id);
  });

  socket.on('webrtc:signal', ({ to, data }) => {
    if (!currentCode || !to) return;
    io.to(to).emit('webrtc:signal', { from: socket.id, data });
  });

  socket.on('player:move', (data) => {
    if (!currentCode || !data) return;
    const room = rooms.get(currentCode);
    const p = room?.players[socket.id];
    if (!p) return;
    const compact = {
      x: round2(data.x),
      y: round2(data.y),
      z: round2(data.z),
      rotY: round2(data.rotY),
      speed: round2(data.speed),
      pushingSnowballId: data.pushingSnowballId || null,
      sitting: Boolean(data.sitting),
    };
    p.x = compact.x;
    p.y = compact.y;
    p.z = compact.z;
    p.rotY = compact.rotY;
    p.speed = compact.speed;
    p.pushingSnowballId = compact.pushingSnowballId;
    p.sitting = compact.sitting;
    socket.to(currentCode).emit('player:moved', { id: socket.id, ...compact });
  });

  socket.on('player:carry', ({ carrying }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    const p = room?.players[socket.id];
    if (!p) return;
    p.carrying = carrying;
    io.to(currentCode).emit('player:updated', p);
  });

  socket.on('player:emote', ({ type, sitting }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    const p = room?.players[socket.id];
    if (!p) return;
    p.emote = { type, until: Date.now() + 3600 };
    if (typeof sitting === 'boolean') p.sitting = sitting;
    io.to(currentCode).emit('player:updated', p);
  });

  socket.on('player:chat', ({ text }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    const p = room?.players[socket.id];
    if (!p) return;
    p.chat = { text: String(text || '').slice(0, 48), until: Date.now() + 5000 };
    io.to(currentCode).emit('player:updated', p);
  });

  socket.on('snowball:create', (ball) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    if (room.snowballs.some((b) => b.id === ball.id)) return;
    if (room.snowballs.length >= 36) {
      const oldest = room.snowballs.shift();
      if (oldest) io.to(currentCode).emit('snowball:removed', { id: oldest.id });
    }
    room.snowballs.push(ball);
    // Broadcast to others (sender already added locally) — prevents duplicate echo!
    socket.to(currentCode).emit('snowball:upserted', ball);
  });

  socket.on('snowball:update', (ball) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    const idx = room.snowballs.findIndex((b) => b.id === ball.id);
    if (idx >= 0) {
      const cur = room.snowballs[idx];
      const pushers = Array.from(new Set([...(cur.pushers || []), ...(ball.pushers || [])])).filter(
        (pid) => room.players[pid]?.pushingSnowballId === ball.id
      );
      room.snowballs[idx] = { ...ball, vx: 0, vz: 0, pushers };
      // CRITICAL: Send ONLY to OTHER players so sender's snowball never snaps back to stale coords!
      socket.to(currentCode).emit('snowball:upserted', room.snowballs[idx]);
    }
  });

  socket.on('snowball:remove', ({ id }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.snowballs = room.snowballs.filter((b) => b.id !== id);
    io.to(currentCode).emit('snowball:removed', { id });
  });

  socket.on('snowball:compress', ({ ballId, blocks }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.snowballs = room.snowballs.filter((b) => b.id !== ballId);
    io.to(currentCode).emit('snowball:removed', { id: ballId });
    if (Array.isArray(blocks) && blocks.length > 0) {
      room.snowBlocks.push(...blocks);
      if (room.snowBlocks.length > MAX_SNOW_BLOCKS) {
        room.snowBlocks = room.snowBlocks.slice(-MAX_SNOW_BLOCKS);
      }
      io.to(currentCode).emit('blocks:synced', room.snowBlocks);
    }
  });

  socket.on('snowball:throw', (tb) => {
    if (!currentCode) return;
    io.to(currentCode).emit('snowball:thrown', tb);
  });

  socket.on('snowball:hit', ({ targetId, fromId, fromName, vx, vz, x, y, z }) => {
    if (!currentCode || !targetId) return;
    const room = rooms.get(currentCode);
    const target = room?.players[targetId];
    if (!target) return;
    target.snowHitUntil = Date.now() + 2800;
    io.to(currentCode).emit('snowball:hit', {
      targetId,
      fromId,
      fromName: String(fromName || '친구').slice(0, 14),
      vx: Number(vx) || 0,
      vz: Number(vz) || 0,
      x: Number(x) || target.x,
      y: Number(y) || 1.1,
      z: Number(z) || target.z,
      snowHitUntil: target.snowHitUntil,
    });
  });

  socket.on('snowman:create', ({ snowman, removeBallIds }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    for (const bid of removeBallIds || []) {
      room.snowballs = room.snowballs.filter((b) => b.id !== bid);
      io.to(currentCode).emit('snowball:removed', { id: bid });
    }
    if (room.snowmen.length >= MAX_SNOWMEN) {
      const oldestSm = room.snowmen.shift();
      if (oldestSm) io.to(currentCode).emit('snowman:removed', { id: oldestSm.id });
    }
    room.snowmen.push(snowman);
    io.to(currentCode).emit('snowman:created', snowman);
  });

  socket.on('snowman:decorate', (updated) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.snowmen = room.snowmen.map((s) => (s.id === updated.id ? updated : s));
    io.to(currentCode).emit('snowman:updated', updated);
  });

  socket.on('placedBlock:add', (pb) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    if (room.placedBlocks.length >= MAX_PLACED_BLOCKS) {
      const oldestPb = room.placedBlocks.shift();
      if (oldestPb) io.to(currentCode).emit('placedBlock:removed', { id: oldestPb.id });
    }
    room.placedBlocks.push(pb);
    io.to(currentCode).emit('placedBlock:added', pb);
  });

  socket.on('placedBlock:remove', ({ id }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.placedBlocks = room.placedBlocks.filter((b) => b.id !== id);
    io.to(currentCode).emit('placedBlock:removed', { id });
  });

  socket.on('guide:add', (guide) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.iglooGuides.push(guide);
    io.to(currentCode).emit('guide:added', guide);
  });

  socket.on('block:pickup', ({ blockId }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.snowBlocks = room.snowBlocks.filter((b) => b.id !== blockId);
    io.to(currentCode).emit('blocks:synced', room.snowBlocks);
  });

  socket.on('block:drop', (blk) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.snowBlocks.push(blk);
    io.to(currentCode).emit('blocks:synced', room.snowBlocks);
  });

  socket.on('prop:pickup', ({ propId }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    const found = room.props.find((p) => p.id === propId);
    room.props = room.props.filter((p) => p.id !== propId);
    io.to(currentCode).emit('props:synced', room.props);
    if (found) {
      const targetCode = currentCode;
      setTimeout(() => {
        const r = rooms.get(targetCode);
        if (!r) return;
        r.props.push({ ...found, id: `prop-${Math.random().toString(36).slice(2, 8)}` });
        io.to(targetCode).emit('props:synced', r.props);
      }, 20000);
    }
  });

  socket.on('prop:drop', (prop) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.props.push(prop);
    io.to(currentCode).emit('props:synced', room.props);
  });

  socket.on('snowdraw:dot', (dot) => {
    if (!currentCode || !dot) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    if (!room.drawDots) room.drawDots = [];
    room.drawDots.push(dot);
    if (room.drawDots.length > MAX_DRAW_DOTS) room.drawDots.shift();
    socket.to(currentCode).emit('snowdraw:dot', dot);
  });

  socket.on('snowdraw:clear', () => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.drawDots = [];
    io.to(currentCode).emit('snowdraw:clear');
  });

  socket.on('world:time', ({ timeOfDay }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    room.timeOfDay = timeOfDay;
    io.to(currentCode).emit('world:time', { timeOfDay });
  });

  socket.on('disconnect', () => {
    removeFromQueue(socket.id);
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    const wasOpenServer = room.roomCode === OPEN_ROOM_CODE;
    delete room.players[socket.id];
    socket.to(currentCode).emit('player:left', { id: socket.id });

    // Never delete the single persistent OPEN server; clean up empty local Wi-Fi rooms after 5m
    if (!wasOpenServer && Object.keys(room.players).length === 0) {
      const codeToCheck = currentCode;
      setTimeout(() => {
        const r = rooms.get(codeToCheck);
        if (r && Object.keys(r.players).length === 0) {
          rooms.delete(codeToCheck);
        }
      }, 300000);
    }

    if (wasOpenServer) {
      tryPromoteQueue();
    } else {
      broadcastServerCapacity();
    }
  });
});

if (fs.existsSync(distDir)) {
  const sendIndex = (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(distDir, 'index.html'));
  };
  app.get('/', sendIndex);
  app.get(`${BASE_PATH}`, sendIndex);
  app.get(`${BASE_PATH}/*`, sendIndex);
  app.get('*', sendIndex);
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`SnowTown Open Server listening on http://localhost:${PORT}${BASE_PATH}/`);
});
