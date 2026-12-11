import React, { useCallback, useEffect, useRef, useState } from 'react';
import { controllerSocketManager } from '../net/socketClient.js';
import { loadControllerPrefs, saveControllerPrefs } from '../shared/storage.js';
import { WEAPONS } from '../shared/constants.js';
import { GyroAimSolver } from './gyroAim.js';
import { QrScannerModal } from './QrScannerModal.jsx';
import { ControllerSettings } from './ControllerSettings.jsx';

export function ControllerPage() {
  const [prefs, setPrefs] = useState(loadControllerPrefs);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const [connStatus, setConnStatus] = useState('disconnected');
  const [roomId, setRoomId] = useState('');
  const [serverOrigin, setServerOrigin] = useState(() => window.location.origin);
  const [statusMessage, setStatusMessage] = useState('Scan the PC QR code to pair.');
  const [toast, setToast] = useState('');

  const [pcState, setPcState] = useState({
    screen: 'menu',
    paused: false,
    settingsOpen: false,
    weaponId: 'pistol',
    ammo: 12,
    maxAmmo: 12,
    reloading: false,
    health: 100,
    maxHealth: 100
  });

  const [scannerOpen, setScannerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gyroActive, setGyroActive] = useState(false);
  const [needsMotionPermission, setNeedsMotionPermission] = useState(
    () =>
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
  );
  const [primaryPressed, setPrimaryPressed] = useState(false);

  const solverRef = useRef(new GyroAimSolver());
  const aimPosRef = useRef({ x: 0.5, y: 0.5 });
  const touchDragRef = useRef(null);
  const activeSocketRef = useRef(null);
  const pendingJoinRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  const updatePrefs = (next) => {
    setPrefs(next);
    saveControllerPrefs(next);
  };

  const connectAndJoinRoom = useCallback(
    (targetRoomId, targetServerOrigin = window.location.origin) => {
      const normalizedRoom = String(targetRoomId || '').trim().toUpperCase();
      if (!normalizedRoom) return;

      const resolvedOrigin = (targetServerOrigin || window.location.origin).replace(/\/+$/, '');
      pendingJoinRef.current = { roomId: normalizedRoom, serverUrl: resolvedOrigin };
      setConnStatus('connecting');
      setStatusMessage(`Connecting to Room ${normalizedRoom}...`);

      const socket = controllerSocketManager.connect(resolvedOrigin);
      activeSocketRef.current = socket;
      setServerOrigin(resolvedOrigin);

      const performJoin = () => {
        socket.emit(
          'controller:join-room',
          {
            roomId: normalizedRoom,
            deviceLabel: /Android/i.test(navigator.userAgent) ? 'Android Phone' : 'Mobile Controller'
          },
          (res) => {
            if (!res?.ok) {
              setConnStatus('error');
              setStatusMessage(res?.message || 'Could not pair with room.');
              showToast(res?.message || 'Pairing failed');
              return;
            }

            setRoomId(res.roomId);
            setConnStatus('paired');
            setStatusMessage(`Paired with Room ${res.roomId}`);
            if (res.gameState) {
              setPcState((prev) => ({ ...prev, ...res.gameState }));
            }

            const nextUrl = `${window.location.pathname}?room=${encodeURIComponent(
              res.roomId
            )}&server=${encodeURIComponent(resolvedOrigin)}`;
            window.history.replaceState(null, '', nextUrl);

            if (res.previousRoomId && res.previousRoomId !== res.roomId) {
              showToast(`Switched from ${res.previousRoomId} → ${res.roomId}`);
            } else {
              showToast(`Paired with Room ${res.roomId}`);
            }

            solverRef.current.calibrateFromLatest();
          }
        );
      };

      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('controller:state');
      socket.off('controller:haptic');
      socket.off('controller:session-ended');
      socket.off('controller:displaced');

      socket.on('connect', () => {
        if (pendingJoinRef.current) {
          performJoin();
        }
      });

      socket.on('disconnect', () => {
        setConnStatus('disconnected');
        setStatusMessage('Connection lost — reconnecting...');
      });

      socket.on('connect_error', () => {
        setConnStatus('error');
        setStatusMessage('Cannot reach PC game server. Check Wi-Fi or scan QR again.');
      });

      socket.on('controller:state', (payload) => {
        if (payload?.gameState) {
          setPcState((prev) => ({ ...prev, ...payload.gameState }));
        }
      });

      socket.on('controller:haptic', (fb) => {
        if (!prefsRef.current.haptics || !navigator.vibrate) return;
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
        if (fb?.type === 'shot') navigator.vibrate(18);
        else if (fb?.type === 'kill') navigator.vibrate([24, 18, 30]);
        else if (fb?.type === 'damage') navigator.vibrate([60, 30, 60]);
      });

      socket.on('controller:session-ended', (info) => {
        pendingJoinRef.current = null;
        setConnStatus('disconnected');
        setRoomId('');
        setStatusMessage(info?.message || 'PC session ended. Scan a new QR code.');
        showToast('PC session ended');
      });

      socket.on('controller:displaced', () => {
        pendingJoinRef.current = null;
        setConnStatus('disconnected');
        setRoomId('');
        setStatusMessage('Another controller paired with this PC.');
      });

      if (socket.connected) {
        performJoin();
      }
    },
    [showToast]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialRoom = params.get('room');
    const initialServer = params.get('server') || window.location.origin;
    if (initialRoom) {
      connectAndJoinRoom(initialRoom, initialServer);
    }
    return () => {
      controllerSocketManager.disconnect();
    };
  }, [connectAndJoinRoom]);

  useEffect(() => {
    if (needsMotionPermission) return undefined;

    let lastEmit = 0;
    const onOrientation = (e) => {
      if (e.alpha === null && e.beta === null && e.gamma === null) return;
      setGyroActive(true);
      const aim = solverRef.current.processOrientation(
        e.alpha ?? 0,
        e.beta ?? 0,
        e.gamma ?? 0,
        prefsRef.current
      );
      aimPosRef.current = { x: aim.x, y: aim.y };

      const now = performance.now();
      if (now - lastEmit < 16) return;
      lastEmit = now;

      const sock = activeSocketRef.current;
      if (sock?.connected) {
        sock.volatile.emit('controller:aim', {
          x: aim.x,
          y: aim.y,
          calibrated: aim.calibrated,
          ts: Date.now()
        });
      }
    };

    window.addEventListener('deviceorientation', onOrientation, true);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation, true);
    };
  }, [needsMotionPermission]);

  const requestMotionPermission = async () => {
    if (typeof DeviceOrientationEvent?.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res === 'granted') {
          setNeedsMotionPermission(false);
          showToast('Motion sensors enabled');
        } else {
          showToast('Motion permission denied');
        }
      } catch {
        showToast('Could not enable motion sensors');
      }
    }
  };

  const emitAction = (type, payload = null) => {
    const sock = activeSocketRef.current;
    if (!sock?.connected) {
      showToast('Not paired with a PC room');
      return;
    }
    sock.emit('controller:action', { type, payload });
  };

  const handleCalibrate = () => {
    const ok = solverRef.current.calibrateFromLatest();
    aimPosRef.current = { x: 0.5, y: 0.5 };
    activeSocketRef.current?.emit('controller:aim', {
      x: 0.5,
      y: 0.5,
      calibrated: true,
      ts: Date.now()
    });
    emitAction('calibrate');
    showToast(ok ? 'Aim calibrated to center' : 'Center reset (move phone to aim)');
  };

  const handleQrDecoded = useCallback(
    ({ roomId: scannedRoom, serverUrl }) => {
      setScannerOpen(false);
      connectAndJoinRoom(scannedRoom, serverUrl || serverOrigin);
    },
    [connectAndJoinRoom, serverOrigin]
  );

  const handleTouchAimStart = (e) => {
    const t = e.touches?.[0] || e;
    touchDragRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchAimMove = (e) => {
    if (!touchDragRef.current) return;
    const t = e.touches?.[0] || e;
    const dx = (t.clientX - touchDragRef.current.x) / 260;
    const dy = (t.clientY - touchDragRef.current.y) / 200;
    touchDragRef.current = { x: t.clientX, y: t.clientY };
    const nx = Math.max(0, Math.min(1, aimPosRef.current.x + dx));
    const ny = Math.max(0, Math.min(1, aimPosRef.current.y + dy));
    aimPosRef.current = { x: nx, y: ny };
    activeSocketRef.current?.volatile.emit('controller:aim', {
      x: nx,
      y: ny,
      calibrated: true,
      ts: Date.now()
    });
  };

  const isMenuMode = pcState.screen !== 'playing' || pcState.paused || pcState.settingsOpen;
  const weapon = WEAPONS[pcState.weaponId] || WEAPONS.pistol;

  // Release held fire if PC switches to menu/pause while finger is down
  useEffect(() => {
    if (isMenuMode && primaryPressed) {
      setPrimaryPressed(false);
      emitAction('fire_stop');
    }
  }, [isMenuMode]);

  const handlePrimaryPointerDown = (e) => {
    e.preventDefault();
    setPrimaryPressed(true);
    if (isMenuMode) {
      if (prefs.haptics && navigator.vibrate) navigator.vibrate(16);
      emitAction('select');
    } else {
      emitAction('fire_start');
    }
  };

  const handlePrimaryPointerUp = () => {
    if (!primaryPressed) return;
    setPrimaryPressed(false);
    if (!isMenuMode) {
      emitAction('fire_stop');
    }
  };

  return (
    <div className="controller-root">
      {/* Top Status & Utility Bar */}
      <header className="ctrl-topbar">
        <div className="ctrl-status-group">
          <span className={`badge ${connStatus === 'paired' ? 'badge-ok' : 'badge-warn'}`}>
            {connStatus === 'paired' ? `ROOM ${roomId}` : connStatus.toUpperCase()}
          </span>
          <span style={{ fontSize: '0.78rem', color: '#aeb8c6' }}>{statusMessage}</span>
          <span className="portrait-hint">Rotate to Landscape for best grip</span>
        </div>

        <div className="ctrl-toolbar">
          {needsMotionPermission && (
            <button type="button" className="ctrl-mini-btn active" onClick={requestMotionPermission}>
              Enable Gyro
            </button>
          )}
          <button type="button" className="ctrl-mini-btn" onClick={handleCalibrate}>
            Calibrate
          </button>
          <button
            type="button"
            className="ctrl-mini-btn active"
            onClick={() => setScannerOpen(true)}
          >
            Scan QR
          </button>
          <button type="button" className="ctrl-mini-btn" onClick={() => setSettingsOpen(true)}>
            Sensitivity
          </button>
          <button type="button" className="ctrl-mini-btn" onClick={() => emitAction('pause')}>
            {pcState.paused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </header>

      {/* Main Compact Landscape Gun Deck */}
      <section
        className="ctrl-info-strip"
        onPointerDown={handleTouchAimStart}
        onPointerMove={handleTouchAimMove}
        onPointerUp={() => {
          touchDragRef.current = null;
        }}
      >
        <div className="ctrl-info-item">
          <span className="badge" style={{ color: isMenuMode ? '#4cc9f0' : '#ff7b3b' }}>
            {isMenuMode ? 'MENU POINTER' : 'COMBAT'} • {gyroActive ? 'GYRO' : 'TOUCH PAD'}
          </span>
        </div>

        <div className="ctrl-info-item">
          <span style={{ color: weapon.color }}>{weapon.shortName}</span>
          <span style={{ color: '#98a4b5' }}>•</span>
          <span>
            {pcState.reloading ? (
              <span style={{ color: '#ffae42' }}>RELOADING...</span>
            ) : (
              <>
                {pcState.ammo}
                <span style={{ color: '#98a4b5', fontWeight: 600 }}> / {pcState.maxAmmo}</span>
              </>
            )}
          </span>
        </div>

        <div className="ctrl-hp-inline">
          <span style={{ fontSize: '0.76rem', color: '#98a4b5', fontWeight: 800 }}>HP</span>
          <div className="hud-bar-track" style={{ height: '8px', flex: 1 }}>
            <div
              className="hud-bar-fill"
              style={{
                width: `${Math.max(0, (pcState.health / (pcState.maxHealth || 100)) * 100)}%`,
                background: pcState.health < 35 ? '#ff473d' : '#3dd68c'
              }}
            />
          </div>
          <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>{pcState.health}%</span>
        </div>

        {connStatus !== 'paired' && (
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0.32rem 0.78rem', fontSize: '0.78rem', minBlockSize: '36px' }}
            onClick={() => setScannerOpen(true)}
          >
            Open QR Scanner
          </button>
        )}
      </section>

      <main className="ctrl-primary-stack" aria-label="Weapon and primary controls">
        <div className="ctrl-secondary-row">
          <button
            type="button"
            className="ctrl-action-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (prefs.haptics && navigator.vibrate) navigator.vibrate(20);
              emitAction('reload');
            }}
          >
            RELOAD
          </button>

          <button
            type="button"
            className="ctrl-action-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (prefs.haptics && navigator.vibrate) navigator.vibrate(18);
              emitAction('switch_weapon');
            }}
          >
            SWITCH WEAPON
          </button>
        </div>

        <button
          type="button"
          className={`ctrl-primary-btn ${isMenuMode ? 'mode-select' : 'mode-fire'} ${
            primaryPressed ? 'active-press' : ''
          }`}
          onPointerDown={handlePrimaryPointerDown}
          onPointerUp={handlePrimaryPointerUp}
          onPointerCancel={handlePrimaryPointerUp}
          onPointerLeave={handlePrimaryPointerUp}
        >
          <span>{isMenuMode ? 'SELECT' : 'FIRE'}</span>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, opacity: 0.9, letterSpacing: '0.09em' }}>
            {isMenuMode
              ? 'TAP TO CLICK MENU OPTION'
              : weapon.auto
              ? 'HOLD TO AUTO-FIRE'
              : 'TAP TRIGGER TO SHOOT'}
          </span>
        </button>
      </main>

      {toast && <div className="ctrl-banner-toast">{toast}</div>}

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onQrDecoded={handleQrDecoded}
      />

      <ControllerSettings
        open={settingsOpen}
        prefs={prefs}
        onChange={updatePrefs}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
