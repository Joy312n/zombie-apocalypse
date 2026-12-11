import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { getLanIPv4Addresses, getOrCreateSelfSignedCert } from './certs.js';
import { RoomManager } from './roomManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const isDev = process.argv.includes('--dev') || process.env.NODE_ENV === 'development';

const HTTP_PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);

async function startServer() {
  const app = express();
  app.use(express.json());

  const roomManager = new RoomManager();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: roomManager.rooms.size, mode: isDev ? 'dev' : 'prod' });
  });

  app.get('/api/server-info', (_req, res) => {
    const lanAddresses = getLanIPv4Addresses();
    const primaryIp = lanAddresses[0]?.address || '127.0.0.1';
    res.json({
      httpPort: HTTP_PORT,
      httpsPort: HTTPS_PORT,
      primaryIp,
      lanAddresses,
      preferredControllerOrigin: `https://${primaryIp}:${HTTPS_PORT}`,
      fallbackHttpOrigin: `http://${primaryIp}:${HTTP_PORT}`
    });
  });

  app.get('/api/room/:roomId', (req, res) => {
    const room = roomManager.getRoom(req.params.roomId);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({ exists: true, summary: roomManager.serializeRoomSummary(room) });
  });

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: ROOT_DIR,
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    if (!fs.existsSync(DIST_DIR)) {
      console.warn('[server] dist/ directory not found. Run "npm run build" before "npm start".');
    }
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const certs = await getOrCreateSelfSignedCert();
  const httpsServer = https.createServer({ key: certs.key, cert: certs.cert }, app);

  const io = new SocketIOServer({
    cors: { origin: '*', methods: ['GET', 'POST'] },
    transports: ['websocket', 'polling'],
    pingInterval: 5000,
    pingTimeout: 10000
  });

  io.attach(httpServer);
  io.attach(httpsServer);

  io.on('connection', (socket) => {
    socket.on('host:create-room', (payload = {}, ack) => {
      const room = roomManager.createRoom(socket.id, payload.requestedRoomId);
      socket.join(`room:${room.roomId}`);
      const summary = roomManager.serializeRoomSummary(room);
      if (typeof ack === 'function') {
        ack({ ok: true, roomId: room.roomId, summary });
      }
    });

    socket.on('host:sync-state', (partialState = {}) => {
      const ctx = roomManager.getSocketContext(socket.id);
      if (!ctx || ctx.role !== 'host') return;
      const updated = roomManager.updateGameState(ctx.roomId, partialState);
      if (!updated) return;
      const room = roomManager.getRoom(ctx.roomId);
      if (!room) return;
      for (const player of room.players.values()) {
        if (player.controllerSocketId) {
          io.to(player.controllerSocketId).emit('controller:state', {
            roomId: ctx.roomId,
            slot: player.slot,
            gameState: updated
          });
        }
      }
    });

    socket.on('host:feedback', (feedback = {}) => {
      const ctx = roomManager.getSocketContext(socket.id);
      if (!ctx || ctx.role !== 'host') return;
      const room = roomManager.getRoom(ctx.roomId);
      if (!room) return;
      const targetSlot = feedback.slot || 1;
      const player = room.players.get(targetSlot);
      if (player?.controllerSocketId) {
        io.to(player.controllerSocketId).emit('controller:haptic', feedback);
      }
    });

    socket.on('controller:join-room', (payload = {}, ack) => {
      const previousCtx = roomManager.getSocketContext(socket.id);
      const prevRoomId = previousCtx?.roomId;

      const result = roomManager.joinController(socket.id, payload.roomId, {
        deviceLabel: payload.deviceLabel || 'Phone Gun',
        preferredSlot: payload.preferredSlot || 1
      });

      if (!result.ok) {
        if (typeof ack === 'function') {
          ack(result);
        }
        return;
      }

      if (prevRoomId && prevRoomId !== result.room.roomId) {
        socket.leave(`room:${prevRoomId}`);
        const prevRoom = roomManager.getRoom(prevRoomId);
        if (prevRoom?.hostSocketId) {
          io.to(prevRoom.hostSocketId).emit('host:controller-disconnected', {
            roomId: prevRoomId,
            slot: previousCtx.slot,
            reason: 'switched_room'
          });
        }
      }

      if (result.displacedControllerId) {
        io.to(result.displacedControllerId).emit('controller:displaced', {
          roomId: result.room.roomId,
          message: 'Another controller paired with this player slot.'
        });
      }

      socket.join(`room:${result.room.roomId}`);

      io.to(result.room.hostSocketId).emit('host:controller-connected', {
        roomId: result.room.roomId,
        slot: result.slot,
        deviceLabel: payload.deviceLabel || 'Phone Gun',
        summary: roomManager.serializeRoomSummary(result.room)
      });

      const response = {
        ok: true,
        roomId: result.room.roomId,
        slot: result.slot,
        previousRoomId: result.previousRoomId,
        gameState: result.room.gameState
      };
      if (typeof ack === 'function') {
        ack(response);
      }
    });

    socket.on('controller:leave-room', (_payload, ack) => {
      const removed = roomManager.removeSocket(socket.id);
      if (removed && !removed.roomDestroyed && removed.hostSocketId) {
        socket.leave(`room:${removed.roomId}`);
        io.to(removed.hostSocketId).emit('host:controller-disconnected', {
          roomId: removed.roomId,
          slot: removed.slot,
          reason: 'left_room'
        });
      }
      if (typeof ack === 'function') {
        ack({ ok: true });
      }
    });

    socket.on('controller:aim', (payload = {}) => {
      const ctx = roomManager.getSocketContext(socket.id);
      if (!ctx || ctx.role !== 'controller') return;
      const room = roomManager.getRoom(ctx.roomId);
      if (!room?.hostSocketId) return;
      io.to(room.hostSocketId).volatile.emit('host:aim', {
        slot: ctx.slot,
        x: Number(payload.x),
        y: Number(payload.y),
        calibrated: Boolean(payload.calibrated),
        ts: payload.ts || Date.now()
      });
    });

    socket.on('controller:action', (payload = {}) => {
      const ctx = roomManager.getSocketContext(socket.id);
      if (!ctx || ctx.role !== 'controller') return;
      const room = roomManager.getRoom(ctx.roomId);
      if (!room?.hostSocketId) return;
      io.to(room.hostSocketId).emit('host:action', {
        slot: ctx.slot,
        type: payload.type,
        payload: payload.payload || null
      });
    });

    socket.on('disconnect', () => {
      const removed = roomManager.removeSocket(socket.id);
      if (!removed) return;

      if (removed.roomDestroyed && removed.controllerIds?.length) {
        for (const controllerId of removed.controllerIds) {
          io.to(controllerId).emit('controller:session-ended', {
            roomId: removed.roomId,
            message: 'PC game session disconnected.'
          });
        }
      } else if (!removed.roomDestroyed && removed.hostSocketId) {
        io.to(removed.hostSocketId).emit('host:controller-disconnected', {
          roomId: removed.roomId,
          slot: removed.slot,
          reason: 'disconnected'
        });
      }
    });
  });

  await Promise.all([
    new Promise((resolve) => httpServer.listen(HTTP_PORT, '0.0.0.0', resolve)),
    new Promise((resolve) => httpsServer.listen(HTTPS_PORT, '0.0.0.0', resolve))
  ]);

  const lan = getLanIPv4Addresses();
  const primaryIp = lan[0]?.address || '127.0.0.1';
  console.log('\n=== DEAD SECTOR // 3D Zombie Rail Shooter ===');
  console.log(`PC Game (Local):       http://localhost:${HTTP_PORT}`);
  console.log(`PC Game (HTTPS):       https://localhost:${HTTPS_PORT}`);
  console.log(`Phone Controller LAN:  https://${primaryIp}:${HTTPS_PORT}/controller`);
  console.log('(Note: HTTPS enables Android camera QR scanning & gyroscope over LAN)\n');
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
