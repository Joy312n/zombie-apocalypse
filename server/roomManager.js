import crypto from 'node:crypto';

/**
 * Multiplayer-ready Room Manager.
 * Each room tracks one or more host player slots and paired wireless controllers.
 * Currently single-player uses slot 1 ("p1"), structured so future online/local co-op
 * only adds additional player/controller slots without rewriting networking.
 */
export class RoomManager {
  constructor() {
    /** @type {Map<string, object>} */
    this.rooms = new Map();
    /** @type {Map<string, { roomId: string, role: string, slot: number }>} */
    this.socketIndex = new Map();
  }

  generateRoomId() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    if (this.rooms.has(code)) {
      return this.generateRoomId();
    }
    return code;
  }

  createRoom(hostSocketId, requestedRoomId = null) {
    // Leave any existing room held by this host socket
    this.removeSocket(hostSocketId);

    let roomId = requestedRoomId ? String(requestedRoomId).trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{4,10}$/.test(roomId) || this.rooms.has(roomId)) {
      roomId = this.generateRoomId();
    }

    const room = {
      roomId,
      createdAt: Date.now(),
      hostSocketId,
      maxPlayers: 1, // Ready to expand to 2-4 for future co-op
      players: new Map([
        [
          1,
          {
            slot: 1,
            hostSocketId,
            controllerSocketId: null,
            connectedAt: Date.now(),
            deviceLabel: null
          }
        ]
      ]),
      gameState: {
        screen: 'menu',
        paused: false,
        weaponId: 'pistol',
        ammo: 12,
        maxAmmo: 12,
        reloading: false,
        health: 100,
        maxHealth: 100,
        score: 0
      }
    };

    this.rooms.set(roomId, room);
    this.socketIndex.set(hostSocketId, { roomId, role: 'host', slot: 1 });
    return room;
  }

  getRoom(roomId) {
    if (!roomId) return null;
    return this.rooms.get(String(roomId).trim().toUpperCase()) || null;
  }

  /**
   * Pairs a controller socket with a room.
   * If the controller was previously in another room, cleanly removes it from that room first.
   */
  joinController(controllerSocketId, roomId, { deviceLabel = 'Android Controller', preferredSlot = 1 } = {}) {
    const normalizedId = String(roomId || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,10}$/.test(normalizedId)) {
      return { ok: false, errorCode: 'INVALID_QR', message: 'Invalid room code format.' };
    }

    const room = this.rooms.get(normalizedId);
    if (!room) {
      return {
        ok: false,
        errorCode: 'ROOM_NOT_FOUND',
        message: `Session "${normalizedId}" was not found or has ended.`
      };
    }

    const previous = this.socketIndex.get(controllerSocketId);
    let previousRoomId = null;
    if (previous && previous.roomId !== normalizedId) {
      previousRoomId = previous.roomId;
      this.removeSocket(controllerSocketId);
    }

    // Find slot (preferredSlot or first open slot)
    let targetSlot = room.players.get(preferredSlot);
    if (!targetSlot) {
      targetSlot = Array.from(room.players.values())[0];
    }

    if (!targetSlot) {
      return { ok: false, errorCode: 'ROOM_FULL', message: 'No available player slots in this room.' };
    }

    // If another controller was attached to this slot, replace it cleanly
    const displacedControllerId =
      targetSlot.controllerSocketId && targetSlot.controllerSocketId !== controllerSocketId
        ? targetSlot.controllerSocketId
        : null;

    if (displacedControllerId) {
      this.socketIndex.delete(displacedControllerId);
    }

    targetSlot.controllerSocketId = controllerSocketId;
    targetSlot.deviceLabel = deviceLabel;
    this.socketIndex.set(controllerSocketId, {
      roomId: normalizedId,
      role: 'controller',
      slot: targetSlot.slot
    });

    return {
      ok: true,
      room,
      slot: targetSlot.slot,
      previousRoomId,
      displacedControllerId
    };
  }

  getSocketContext(socketId) {
    return this.socketIndex.get(socketId) || null;
  }

  updateGameState(roomId, partialState) {
    const room = this.getRoom(roomId);
    if (!room) return null;
    room.gameState = { ...room.gameState, ...partialState };
    return room.gameState;
  }

  /**
   * Removes a socket (host or controller) and returns affected room info for notifications.
   */
  removeSocket(socketId) {
    const entry = this.socketIndex.get(socketId);
    if (!entry) return null;
    this.socketIndex.delete(socketId);

    const room = this.rooms.get(entry.roomId);
    if (!room) return { ...entry, roomDestroyed: true };

    if (entry.role === 'host') {
      const controllerIds = [];
      for (const player of room.players.values()) {
        if (player.controllerSocketId) {
          controllerIds.push(player.controllerSocketId);
          this.socketIndex.delete(player.controllerSocketId);
        }
      }
      this.rooms.delete(entry.roomId);
      return { ...entry, roomDestroyed: true, controllerIds };
    }

    if (entry.role === 'controller') {
      const player = room.players.get(entry.slot);
      if (player && player.controllerSocketId === socketId) {
        player.controllerSocketId = null;
        player.deviceLabel = null;
      }
      return {
        ...entry,
        roomDestroyed: false,
        hostSocketId: room.hostSocketId
      };
    }

    return null;
  }

  serializeRoomSummary(room) {
    return {
      roomId: room.roomId,
      maxPlayers: room.maxPlayers,
      players: Array.from(room.players.values()).map((p) => ({
        slot: p.slot,
        paired: Boolean(p.controllerSocketId),
        deviceLabel: p.deviceLabel
      })),
      gameState: room.gameState
    };
  }
}
