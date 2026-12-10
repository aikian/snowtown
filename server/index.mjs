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
const MAX_SERVER_PLAYERS = 30;

const app = express();
app.set('trust proxy', true);
app.use(cors());

const distDir = path.resolve(__dirname, '../dist');

const rooms = new Map(); // roomCode -> Room
const invites = new Map(); // inviteToken -> { roomCode, createdAt }
const serverQueue = []; // [{ socketId, socket, payload, enqueuedAt }]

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

function countOnlineServerPlayers() {
  let count = 0;
  for (const room of rooms.values()) {
    if (room.networkMode === 'server') {
      count += Object.keys(room.players).length;
    }
  }
  return count;
}

function randomCode(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function makeInviteToken(roomCode) {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const token = `SNOW-${roomCode}-${suffix}`;
  invites.set(token, { roomCode, createdAt: Date.now() });
  return token;
}

function getNearbyRoomsForIp(ip) {
  const list = [];
  for (const room of rooms.values()) {
    if (room.networkMode === 'local' && room.ownerIp === ip && Object.keys(room.players).length > 0) {
      list.push({
        roomCode: room.roomCode,
        hostName: room.hostName,
        playerCount: Object.keys(room.players).length,
      });
    }
  }
  return list;
}

function statusHandler(req, res) {
  const ip = getClientIp(req.headers, req.socket?.remoteAddress);
  res.json({
    ok: true,
    onlineServerPlayers: countOnlineServerPlayers(),
    maxServerPlayers: MAX_SERVER_PLAYERS,
    queueLength: serverQueue.length,
    rooms: rooms.size,
    nearbyRooms: getNearbyRoomsForIp(ip),
  });
}

function inviteInfoHandler(req, res) {
  const token = String(req.params.token || '').trim().toUpperCase();
  const inv = invites.get(token);
  const room = inv ? rooms.get(inv.roomCode) : null;
  if (!inv || !room) {
    return res.json({
      valid: false,
      inviteToken: token,
      onlineServerPlayers: countOnlineServerPlayers(),
      maxServerPlayers: MAX_SERVER_PLAYERS,
      queueLength: serverQueue.length,
    });
  }
  const ip = getClientIp(req.headers, req.socket?.remoteAddress);
  return res.json({
    valid: true,
    inviteToken: token,
    roomCode: room.roomCode,
    hostName: room.hostName,
    networkMode: room.networkMode,
    playerCount: Object.keys(room.players).length,
    onlineServerPlayers: countOnlineServerPlayers(),
    maxServerPlayers: MAX_SERVER_PLAYERS,
    queueLength: serverQueue.length,
    sameNetwork: room.networkMode === 'local' ? room.ownerIp === ip : true,
  });
}

app.get('/api/health', statusHandler);
app.get(`${BASE_PATH}/api/health`, statusHandler);
app.get('/api/status', statusHandler);
app.get(`${BASE_PATH}/api/status`, statusHandler);
app.get('/api/invite/:token', inviteInfoHandler);
app.get(`${BASE_PATH}/api/invite/:token`, inviteInfoHandler);

if (fs.existsSync(distDir)) {
  app.use(BASE_PATH, express.static(distDir, { maxAge: '1h', index: 'index.html' }));
  app.use('/', express.static(distDir, { maxAge: '1h', index: 'index.html' }));
}

const server = http.createServer(app);
const io = new Server(server, {
  path: '/socket.io',
  cors: { origin: '*' },
  pingInterval: 20000,
  pingTimeout: 20000,
});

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
  const inviteToken = makeInviteToken(code);
  const guide = {
    id: `guide-${code}`,
    x: -10.5,
    z: -8.5,
    radius: 2.8,
    size: 'party',
    label: networkMode === 'local' ? '와이파이 협동 이글루' : '스노우타운 협동 이글루',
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
    inviteToken,
    hostName,
    networkMode, // 'server' | 'local'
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
  };
  rooms.set(code, room);
  return room;
}

function serializeSnapshot(room) {
  return {
    roomCode: room.roomCode,
    inviteToken: room.inviteToken,
    hostName: room.hostName,
    networkMode: room.networkMode,
    onlineServerPlayers: countOnlineServerPlayers(),
    maxServerPlayers: MAX_SERVER_PLAYERS,
    timeOfDay: room.timeOfDay,
    players: room.players,
    snowballs: room.snowballs,
    snowmen: room.snowmen,
    placedBlocks: room.placedBlocks,
    iglooGuides: room.iglooGuides,
    snowBlocks: room.snowBlocks,
    props: room.props,
  };
}

function broadcastServerCapacity() {
  const online = countOnlineServerPlayers();
  io.emit('server:capacity', {
    onlineServerPlayers: online,
    maxServerPlayers: MAX_SERVER_PLAYERS,
    queueLength: serverQueue.length,
  });
  // Update everyone currently in the waiting queue with their exact remaining count!
  serverQueue.forEach((entry, idx) => {
    entry.socket.emit('queue:update', {
      position: idx + 1,
      ahead: idx,
      totalQueued: serverQueue.length,
      online,
      max: MAX_SERVER_PLAYERS,
    });
  });
}

function removeFromQueue(socketId) {
  const idx = serverQueue.findIndex((e) => e.socketId === socketId);
  if (idx >= 0) {
    serverQueue.splice(idx, 1);
    broadcastServerCapacity();
  }
}

function admitPlayerIntoRoom(socket, room, { name, appearance }, setCurrentCode) {
  setCurrentCode(room.roomCode);
  socket.join(room.roomCode);

  const spawnAngle = Math.random() * Math.PI * 2;
  const player = {
    id: socket.id,
    name: (name || '눈토끼').slice(0, 14),
    x: Math.cos(spawnAngle) * 6.4,
    y: 0,
    z: Math.sin(spawnAngle) * 6.4,
    rotY: Math.PI,
    speed: 0,
    appearance: { hatStyle: 'beanie', ...appearance },
    carrying: null,
    pushingSnowballId: null,
    emote: null,
    chat: null,
    sitting: false,
  };
  room.players[socket.id] = player;

  socket.emit('room:snapshot', serializeSnapshot(room));
  socket.to(room.roomCode).emit('player:joined', player);
  broadcastServerCapacity();
}

function tryPromoteQueue() {
  while (serverQueue.length > 0 && countOnlineServerPlayers() < MAX_SERVER_PLAYERS) {
    const next = serverQueue.shift();
    if (!next || !next.socket.connected) continue;
    next.admit();
  }
  broadcastServerCapacity();
}

// Gentle server-side melting tick for all active rooms
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (Object.keys(room.players).length === 0) continue;

    for (let i = room.snowballs.length - 1; i >= 0; i--) {
      const b = room.snowballs[i];
      const idleSec = (now - (b.lastRolledAt || b.updatedAt)) / 1000;
      if (idleSec > 6 && (!b.pushers || b.pushers.length === 0)) {
        b.radius -= 0.014;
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
      sm.meltScale = (sm.meltScale ?? 1.0) - 0.0028;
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

  socket.on('room:join', (payload = {}) => {
    const {
      action = 'create', // 'create' | 'join'
      networkMode = 'server', // 'server' | 'local'
      inviteToken = '',
      name = '눈토끼',
      appearance = {},
    } = payload;

    const cleanName = String(name || '눈토끼').trim().slice(0, 14) || '눈토끼';
    const cleanToken = String(inviteToken || '').trim().toUpperCase();

    // 1. Joining an existing room REQUIRES a valid invite ticket!
    if (action === 'join') {
      const inv = invites.get(cleanToken);
      const room = inv ? rooms.get(inv.roomCode) : null;
      if (!inv || !room) {
        socket.emit('room:error', {
          code: 'INVITE_REQUIRED',
          message: '유효한 초대장이 필요해요! 친구에게 [공유하기]로 초대장을 받아 입장해 주세요.',
        });
        return;
      }

      // Local Wi-Fi / Hotspot check (warn only if different network, still allow with valid ticket OR prefer same network!)
      if (room.networkMode === 'server' && countOnlineServerPlayers() >= MAX_SERVER_PLAYERS) {
        removeFromQueue(socket.id);
        serverQueue.push({
          socketId: socket.id,
          socket,
          enqueuedAt: Date.now(),
          admit: () => {
            const targetRoom = rooms.get(room.roomCode);
            if (!targetRoom) {
              socket.emit('room:error', {
                code: 'ROOM_CLOSED',
                message: '초대받은 마을이 닫혔어요. 새 마을을 만들어 보세요!',
              });
              return;
            }
            admitPlayerIntoRoom(socket, targetRoom, { name: cleanName, appearance }, setCurrentCode);
          },
        });
        broadcastServerCapacity();
        return;
      }

      admitPlayerIntoRoom(socket, room, { name: cleanName, appearance }, setCurrentCode);
      return;
    }

    // 2. Creating a brand-new room (Host receives a fresh shareable Invite Ticket!)
    const targetMode = networkMode === 'local' ? 'local' : 'server';

    const createAndAdmit = () => {
      let code = randomCode(4);
      while (rooms.has(code)) code = randomCode(4);
      const room = createRoom({
        code,
        hostName: cleanName,
        networkMode: targetMode,
        ownerIp: clientIp,
      });
      admitPlayerIntoRoom(socket, room, { name: cleanName, appearance }, setCurrentCode);
    };

    if (targetMode === 'server' && countOnlineServerPlayers() >= MAX_SERVER_PLAYERS) {
      removeFromQueue(socket.id);
      serverQueue.push({
        socketId: socket.id,
        socket,
        enqueuedAt: Date.now(),
        admit: createAndAdmit,
      });
      broadcastServerCapacity();
      return;
    }

    createAndAdmit();
  });

  socket.on('queue:leave', () => {
    removeFromQueue(socket.id);
  });

  // WebRTC LAN P2P Signaling for Same Wi-Fi / Hotspot direct peer connection!
  socket.on('webrtc:signal', ({ to, data }) => {
    if (!currentCode || !to) return;
    io.to(to).emit('webrtc:signal', { from: socket.id, data });
  });

  socket.on('player:move', (data) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    const p = room?.players[socket.id];
    if (!p) return;
    p.x = data.x;
    p.y = data.y;
    p.z = data.z;
    p.rotY = data.rotY;
    p.speed = data.speed;
    p.pushingSnowballId = data.pushingSnowballId;
    p.sitting = Boolean(data.sitting);
    socket.to(currentCode).emit('player:moved', { id: socket.id, ...data });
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
    if (room.snowballs.length >= 28) {
      const oldest = room.snowballs.shift();
      if (oldest) io.to(currentCode).emit('snowball:removed', { id: oldest.id });
    }
    room.snowballs.push(ball);
    io.to(currentCode).emit('snowball:upserted', ball);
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
      room.snowballs[idx] = { ...ball, pushers };
      io.to(currentCode).emit('snowball:upserted', room.snowballs[idx]);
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
      io.to(currentCode).emit('blocks:synced', room.snowBlocks);
    }
  });

  socket.on('snowball:throw', (tb) => {
    if (!currentCode) return;
    io.to(currentCode).emit('snowball:thrown', tb);
  });

  socket.on('snowman:create', ({ snowman, removeBallIds }) => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    for (const bid of removeBallIds || []) {
      room.snowballs = room.snowballs.filter((b) => b.id !== bid);
      io.to(currentCode).emit('snowball:removed', { id: bid });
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
    const wasServerMode = room.networkMode === 'server';
    delete room.players[socket.id];
    socket.to(currentCode).emit('player:left', { id: socket.id });

    if (Object.keys(room.players).length === 0) {
      const codeToCheck = currentCode;
      const tokenToCheck = room.inviteToken;
      setTimeout(() => {
        const r = rooms.get(codeToCheck);
        if (r && Object.keys(r.players).length === 0) {
          rooms.delete(codeToCheck);
          invites.delete(tokenToCheck);
        }
      }, 120000);
    }

    if (wasServerMode) {
      tryPromoteQueue();
    } else {
      broadcastServerCapacity();
    }
  });
});

if (fs.existsSync(distDir)) {
  app.get('/', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  app.get(`${BASE_PATH}`, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  app.get(`${BASE_PATH}/*`, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`SnowTown multiplayer server listening on http://localhost:${PORT}${BASE_PATH}/`);
});
