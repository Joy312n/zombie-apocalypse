import { io } from 'socket.io-client';

/**
 * Shared Socket.IO client manager for both PC Host and Phone Controller.
 * Supports switching rooms and even reconnecting to a different server origin
 * without refreshing the page.
 */
class SocketClientManager {
  constructor() {
    this.socket = null;
    this.serverOrigin = null;
  }

  connect(serverOrigin = window.location.origin) {
    const normalized = serverOrigin.replace(/\/+$/, '');
    if (this.socket && this.serverOrigin === normalized) {
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return this.socket;
    }

    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
    }

    this.serverOrigin = normalized;
    this.socket = io(normalized, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 3000,
      timeout: 6000
    });
    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
      this.serverOrigin = null;
    }
  }
}

export const hostSocketManager = new SocketClientManager();
export const controllerSocketManager = new SocketClientManager();
