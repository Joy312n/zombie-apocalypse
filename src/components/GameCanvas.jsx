import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/GameEngine.js';
import { WEAPONS } from '../shared/constants.js';
import { soundEngine } from '../shared/audio.js';
import { GameHUD } from './GameHUD.jsx';

export function GameCanvas({
  mode,
  levelId,
  arenaId,
  seed,
  checkpointEncounterIdx,
  runNonce,
  unlockedWeapons,
  initialWeapon,
  settings,
  paused,
  hideHud,
  engineRef,
  onHudSyncToPhone,
  onHapticToPhone,
  onCheckpointReached,
  onIntelCollected,
  onWeaponUnlocked,
  onPauseToggle,
  onGameOver,
  onCrosshairHitFlash,
  mouseAimNorm
}) {
  const canvasRef = useRef(null);
  const [audioReady, setAudioReady] = useState(() => soundEngine.isReady());
  const [radioMsg, setRadioMsg] = useState(null);
  const [hud, setHud] = useState({
    health: 100,
    maxHealth: 100,
    score: 0,
    kills: 0,
    combo: 0,
    weaponId: initialWeapon,
    weaponName: WEAPONS[initialWeapon]?.shortName || 'M9 PISTOL',
    ammo: WEAPONS[initialWeapon]?.magSize || 12,
    maxAmmo: WEAPONS[initialWeapon]?.magSize || 12,
    reloading: false,
    reloadProgress: 0,
    wave: 0,
    levelCode: '1-1',
    encounterIdx: 1,
    encounterTotal: 0,
    progressPct: 0,
    elapsedSeconds: 0,
    fps: 60,
    boss: null
  });
  const [banner, setBanner] = useState('');
  const [damageFlash, setDamageFlash] = useState(0);

  const callbacksRef = useRef({
    onHudSyncToPhone,
    onHapticToPhone,
    onCheckpointReached,
    onIntelCollected,
    onWeaponUnlocked,
    onGameOver,
    onCrosshairHitFlash
  });
  callbacksRef.current = {
    onHudSyncToPhone,
    onHapticToPhone,
    onCheckpointReached,
    onIntelCollected,
    onWeaponUnlocked,
    onGameOver,
    onCrosshairHitFlash
  };

  useEffect(() => soundEngine.subscribeStatus(setAudioReady), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let bannerTimer = null;
    let damageTimer = null;
    let radioTimer = null;

    const engine = new GameEngine({
      canvas,
      mode,
      levelId,
      arenaId,
      seed,
      checkpointEncounterIdx,
      unlockedWeapons,
      initialWeapon,
      settings,
      callbacks: {
        onHudUpdate: (nextHud, force) => {
          setHud(nextHud);
          if (force && callbacksRef.current.onHudSyncToPhone) {
            callbacksRef.current.onHudSyncToPhone(nextHud);
          }
        },
        onBanner: (text) => {
          setBanner(text);
          clearTimeout(bannerTimer);
          bannerTimer = setTimeout(() => setBanner(''), 2800);
        },
        onRadioMessage: (msg) => {
          setRadioMsg(msg);
          clearTimeout(radioTimer);
          radioTimer = setTimeout(() => setRadioMsg(null), 4800);
        },
        onIntelCollected: (intelId) => {
          if (callbacksRef.current.onIntelCollected) {
            callbacksRef.current.onIntelCollected(intelId);
          }
        },
        onPlayerHurt: () => {
          setDamageFlash(0.85);
          clearTimeout(damageTimer);
          damageTimer = setTimeout(() => setDamageFlash(0), 220);
        },
        onHitFeedback: () => {
          if (callbacksRef.current.onCrosshairHitFlash) {
            callbacksRef.current.onCrosshairHitFlash();
          }
        },
        onHaptic: (payload) => {
          if (callbacksRef.current.onHapticToPhone) {
            callbacksRef.current.onHapticToPhone(payload);
          }
        },
        onCheckpointReached: (cp) => {
          if (callbacksRef.current.onCheckpointReached) {
            callbacksRef.current.onCheckpointReached(cp);
          }
        },
        onWeaponUnlocked: (weaponId) => {
          if (callbacksRef.current.onWeaponUnlocked) {
            callbacksRef.current.onWeaponUnlocked(weaponId);
          }
          setBanner(`WEAPON UNLOCKED: ${WEAPONS[weaponId]?.name || weaponId}`);
          clearTimeout(bannerTimer);
          bannerTimer = setTimeout(() => setBanner(''), 3200);
        },
        onGameOver: (result) => {
          if (callbacksRef.current.onGameOver) {
            callbacksRef.current.onGameOver(result);
          }
        }
      }
    });

    engineRef.current = engine;

    return () => {
      clearTimeout(bannerTimer);
      clearTimeout(damageTimer);
      clearTimeout(radioTimer);
      engine.dispose();
      engineRef.current = null;
    };
  }, [runNonce]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    engineRef.current?.applyGraphicsSettings(settings);
  }, [settings]);

  useEffect(() => {
    engineRef.current?.setUnlockedWeapons(unlockedWeapons);
  }, [unlockedWeapons]);

  // Keyboard shortcuts for PC convenience (Pause, Reload, Switch)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        onPauseToggle();
      } else if (e.key === 'r' || e.key === 'R') {
        engineRef.current?.reload();
      } else if (e.key === 'q' || e.key === 'Q') {
        engineRef.current?.switchWeapon();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPauseToggle]);

  // Optional PC Mouse fallback aiming & shooting when testing without phone
  const handleMouseMove = (e) => {
    if (!settings.mouseFallback || paused) return;
    const x = e.clientX / Math.max(1, window.innerWidth);
    const y = e.clientY / Math.max(1, window.innerHeight);
    mouseAimNorm(x, y);
    engineRef.current?.setAim(x, y);
  };

  const handleMouseDown = (e) => {
    if (!settings.mouseFallback || paused) return;
    if (e.button === 0 && e.target === canvasRef.current) {
      engineRef.current?.fireStart();
    }
  };

  const handleMouseUp = () => {
    if (!settings.mouseFallback) return;
    engineRef.current?.fireStop();
  };

  return (
    <div
      className="game-stage"
      onMouseMove={handleMouseMove}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
    >
      <canvas ref={canvasRef} className="game-canvas" />
      {!hideHud && (
        <GameHUD
          hud={hud}
          mode={mode}
          banner={banner}
          radioMsg={radioMsg}
          damageFlash={damageFlash}
          showFps={settings.showFps}
          audioReady={audioReady}
          onPause={onPauseToggle}
        />
      )}
    </div>
  );
}
