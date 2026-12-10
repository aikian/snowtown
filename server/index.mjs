import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_PATH = '/snowtown';
const app = express();
app.use(cors());

const distDir = path.resolve(__dirname, '../dist');

app.get('/api/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));
app.get(`${BASE_PATH}/api/health`, (_req, res) => res.json({ ok: true, rooms: rooms.size }));

if (fs.existsSync(distDir)) {
  app.use(BASE_PATH, express.static(distDir, { maxAge: '1h', index: 'index.html' }));
  app.use('/', express.static(distDir, { maxAge: '1h', index: 'index.html' }));
}

const server = http.createServer(app);
const io = new Server(server, {
  path: '/socket.io',
  cors: { origin: '*' },
});

const rooms = new Map();

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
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

function createRoom(code) {
  const now = Date.now();
  const guide = {
    id: `guide-${code}`,
    x: -10.5,
    z: -8.5,
    radius: 2.8,
    size: 'party',
    label: '협동 이글루 광장',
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

  socket.on('room:join', ({ roomCode, name, appearance }) => {
    const code = (roomCode || '').trim().toUpperCase() || randomRoomCode();
    let room = rooms.get(code);
    if (!room) room = createRoom(code);

    currentCode = code;
    socket.join(code);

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

    socket.emit('room:snapshot', room);
    socket.to(code).emit('player:joined', player);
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
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (!room) return;
    delete room.players[socket.id];
    socket.to(currentCode).emit('player:left', { id: socket.id });
    if (Object.keys(room.players).length === 0) {
      const codeToCheck = currentCode;
      setTimeout(() => {
        const r = rooms.get(codeToCheck);
        if (r && Object.keys(r.players).length === 0) {
          rooms.delete(codeToCheck);
        }
      }, 60000);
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
