import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_CAMPAIGN_LEVELS, SURVIVAL_ARENAS, WEAPONS } from './shared/constants.js';
import {
  loadProgress,
  loadSettings,
  loadSurvivalScores,
  recordIntelCollected,
  recordLevelClear,
  saveSettings,
  saveSurvivalScore,
  unlockWeaponInProgress
} from './shared/storage.js';
import { soundEngine } from './shared/audio.js';
import { sharedTextureLib } from './game/textures.js';
import { generateRunSeed } from './game/prng.js';
import { hostSocketManager } from './net/socketClient.js';
import { clearPhoneHover, triggerPointerSelect, updatePhoneHover } from './net/pointerBridge.js';

import { MainMenu } from './components/MainMenu.jsx';
import { CampaignSelect } from './components/CampaignSelect.jsx';
import { SurvivalSelect } from './components/SurvivalSelect.jsx';
import { ArsenalModal } from './components/ArsenalModal.jsx';
import { GameCanvas } from './components/GameCanvas.jsx';
import { PauseDialog } from './components/PauseDialog.jsx';
import { SettingsDialog } from './components/SettingsDialog.jsx';
import { GameOverScreen } from './components/GameOverScreen.jsx';
import { PhoneCrosshair } from './components/PhoneCrosshair.jsx';
import { ControllerPage } from './controller/ControllerPage.jsx';

function PcGameApp() {
  const [screen, setScreen] = useState('menu');
  const [progress, setProgress] = useState(loadProgress);
  const [settings, setSettings] = useState(loadSettings);
  const [survivalScores, setSurvivalScores] = useState(loadSurvivalScores);
  const [routeSeed, setRouteSeed] = useState(generateRunSeed);

  const [selectedWeapon, setSelectedWeapon] = useState(
    () => loadProgress().unlockedWeapons[0] || 'pistol'
  );
  const [runConfig, setRunConfig] = useState({
    mode: 'campaign',
    levelId: 'city_1',
    arenaId: 'city_plaza',
    seed: generateRunSeed(),
    checkpointEncounterIdx: 0,
    nonce: 1
  });
  const [checkpoint, setCheckpoint] = useState(null);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [unlockedRewardWeapon, setUnlockedRewardWeapon] = useState(null);

  const [roomId, setRoomId] = useState('');
  const [phoneConnected, setPhoneConnected] = useState(false);
  const [deviceLabel, setDeviceLabel] = useState('');

  const engineRef = useRef(null);
  const crosshairRef = useRef(null);
  const aimPosRef = useRef({ x: 0.5, y: 0.5 });

  const uiStateRef = useRef({});
  uiStateRef.current = { screen, paused, settingsOpen };

  useEffect(() => {
    soundEngine.setVolumes(settings);
  }, [settings]);

  useEffect(() => {
    sharedTextureLib.preloadAllAsync();
  }, []);

  const syncStateToPhone = useCallback((partial) => {
    const sock = hostSocketManager.socket;
    if (sock?.connected) {
      sock.emit('host:sync-state', partial);
    }
  }, []);

  const createHostRoom = useCallback(() => {
    const sock = hostSocketManager.connect(window.location.origin);
    sock.emit('host:create-room', {}, (res) => {
      if (res?.ok) {
        setRoomId(res.roomId);
        setPhoneConnected(false);
        setDeviceLabel('');
      }
    });
  }, []);

  useEffect(() => {
    const sock = hostSocketManager.connect(window.location.origin);

    const onConnect = () => {
      sock.emit('host:create-room', {}, (res) => {
        if (res?.ok) {
          setRoomId(res.roomId);
          setPhoneConnected(false);
        }
      });
    };

    const onControllerConnected = (info) => {
      setPhoneConnected(true);
      setDeviceLabel(info?.deviceLabel || 'Android Phone');
      syncStateToPhone({
        screen: uiStateRef.current.screen,
        paused: uiStateRef.current.paused,
        settingsOpen: uiStateRef.current.settingsOpen
      });
    };

    const onControllerDisconnected = () => {
      setPhoneConnected(false);
      setDeviceLabel('');
      clearPhoneHover();
      engineRef.current?.fireStop();
    };

    const onAim = (data) => {
      const x = Math.max(0, Math.min(1, Number(data.x ?? 0.5)));
      const y = Math.max(0, Math.min(1, Number(data.y ?? 0.5)));
      aimPosRef.current = { x, y };
      crosshairRef.current?.setPosition(x, y);

      const { screen: curScreen, paused: isPaused, settingsOpen: isSettings } = uiStateRef.current;
      if (curScreen === 'playing' && !isPaused && !isSettings) {
        engineRef.current?.setAim(x, y);
        const hudTarget = updatePhoneHover(x, y);
        crosshairRef.current?.setLocked(Boolean(hudTarget));
      } else {
        const target = updatePhoneHover(x, y);
        crosshairRef.current?.setLocked(Boolean(target));
      }
    };

    const onAction = (act) => {
      const { screen: curScreen, paused: isPaused, settingsOpen: isSettings } = uiStateRef.current;
      const inActiveCombat = curScreen === 'playing' && !isPaused && !isSettings;

      switch (act?.type) {
        case 'select': {
          const clicked = triggerPointerSelect(aimPosRef.current.x, aimPosRef.current.y);
          if (clicked) {
            soundEngine.playUiSelect();
          }
          break;
        }
        case 'calibrate': {
          aimPosRef.current = { x: 0.5, y: 0.5 };
          crosshairRef.current?.setPosition(0.5, 0.5);
          if (inActiveCombat) {
            engineRef.current?.setAim(0.5, 0.5);
          }
          break;
        }
        case 'pause': {
          if (isSettings) {
            setSettingsOpen(false);
          } else if (curScreen === 'playing') {
            setPaused((p) => !p);
          }
          break;
        }
        case 'fire_start': {
          if (inActiveCombat) {
            soundEngine.ensureContext();
            engineRef.current?.fireStart();
          }
          break;
        }
        case 'fire_stop': {
          engineRef.current?.fireStop();
          break;
        }
        case 'reload': {
          if (inActiveCombat) {
            engineRef.current?.reload();
          }
          break;
        }
        case 'switch_weapon': {
          if (inActiveCombat) {
            engineRef.current?.switchWeapon();
          }
          break;
        }
        default:
          break;
      }
    };

    sock.on('connect', onConnect);
    sock.on('host:controller-connected', onControllerConnected);
    sock.on('host:controller-disconnected', onControllerDisconnected);
    sock.on('host:aim', onAim);
    sock.on('host:action', onAction);

    if (sock.connected) {
      onConnect();
    }

    return () => {
      sock.off('connect', onConnect);
      sock.off('host:controller-connected', onControllerConnected);
      sock.off('host:controller-disconnected', onControllerDisconnected);
      sock.off('host:aim', onAim);
      sock.off('host:action', onAction);
      hostSocketManager.disconnect();
    };
  }, [syncStateToPhone]);

  useEffect(() => {
    clearPhoneHover();
    syncStateToPhone({ screen, paused, settingsOpen });
  }, [screen, paused, settingsOpen, syncStateToPhone]);

  const handleUpdateSettings = (next) => {
    setSettings(next);
    saveSettings(next);
  };

  const startCampaignLevel = (levelId, customSeed = null, checkpointEncounterIdx = 0) => {
    soundEngine.ensureContext();
    const runSeed = customSeed || routeSeed;
    setLastResult(null);
    setUnlockedRewardWeapon(null);
    if (checkpointEncounterIdx === 0) {
      setCheckpoint(null);
    }
    setPaused(false);
    setRunConfig((prev) => ({
      mode: 'campaign',
      levelId,
      arenaId: 'city_plaza',
      seed: runSeed,
      checkpointEncounterIdx,
      nonce: prev.nonce + 1
    }));
    setScreen('playing');
  };

  const startSurvivalArena = (arenaId) => {
    soundEngine.ensureContext();
    setLastResult(null);
    setUnlockedRewardWeapon(null);
    setCheckpoint(null);
    setPaused(false);
    setRunConfig((prev) => ({
      mode: 'survival',
      levelId: 'city_1',
      arenaId,
      seed: generateRunSeed(),
      checkpointEncounterIdx: 0,
      nonce: prev.nonce + 1
    }));
    setScreen('playing');
  };

  const handleWeaponUnlocked = (weaponId) => {
    setProgress((prev) => unlockWeaponInProgress(prev, weaponId));
  };

  const handleGameOver = (result) => {
    setPaused(false);
    setLastResult(result);

    if (result.mode === 'campaign' && result.victory) {
      setCheckpoint(null);
      const lvl = ALL_CAMPAIGN_LEVELS.find((l) => l.id === result.levelId);
      if (lvl) {
        const hadWeaponBefore = progress.unlockedWeapons.includes(lvl.rewardWeapon);
        const nextProgress = recordLevelClear(progress, lvl.id, result.score, lvl.rewardWeapon);
        setProgress(nextProgress);
        if (lvl.rewardWeapon && !hadWeaponBefore) {
          setUnlockedRewardWeapon(lvl.rewardWeapon);
        }
      }
    } else if (result.mode === 'survival') {
      const arena = SURVIVAL_ARENAS.find((a) => a.id === result.arenaId);
      const updatedScores = saveSurvivalScore({
        arenaId: result.arenaId,
        arenaName: arena?.name || result.arenaId,
        score: result.score,
        wave: result.survivalWave,
        kills: result.kills,
        elapsedSeconds: result.elapsedSeconds
      });
      setSurvivalScores(updatedScores);
    }

    setScreen('gameover');
  };

  const handleCalibrateFromSettings = () => {
    aimPosRef.current = { x: 0.5, y: 0.5 };
    crosshairRef.current?.setPosition(0.5, 0.5);
    engineRef.current?.setAim(0.5, 0.5);
  };

  const crosshairVisible = phoneConnected || (screen === 'playing' && settings.mouseFallback);
  const topLayerVersion = `${screen}-${paused}-${settingsOpen}-${phoneConnected}`;

  return (
    <>
      {screen === 'menu' && (
        <MainMenu
          roomId={roomId}
          phoneConnected={phoneConnected}
          deviceLabel={deviceLabel}
          progress={progress}
          selectedWeapon={selectedWeapon}
          onNavigate={setScreen}
          onOpenSettings={() => setSettingsOpen(true)}
          onNewSession={createHostRoom}
        />
      )}

      {screen === 'campaign' && (
        <CampaignSelect
          progress={progress}
          routeSeed={routeSeed}
          onRerollSeed={() => setRouteSeed(generateRunSeed())}
          onStartLevel={(lvlId) => {
            const freshSeed = generateRunSeed();
            setRouteSeed(freshSeed);
            startCampaignLevel(lvlId, routeSeed);
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'survival' && (
        <SurvivalSelect
          survivalScores={survivalScores}
          onStartArena={startSurvivalArena}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'arsenal' && (
        <ArsenalModal
          unlockedWeapons={progress.unlockedWeapons}
          selectedWeapon={selectedWeapon}
          onSelectWeapon={(id) => {
            if (WEAPONS[id]) setSelectedWeapon(id);
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {(screen === 'playing' || screen === 'gameover') && (
        <GameCanvas
          mode={runConfig.mode}
          levelId={runConfig.levelId}
          arenaId={runConfig.arenaId}
          seed={runConfig.seed}
          checkpointEncounterIdx={runConfig.checkpointEncounterIdx}
          runNonce={runConfig.nonce}
          unlockedWeapons={progress.unlockedWeapons}
          initialWeapon={selectedWeapon}
          settings={settings}
          paused={paused || settingsOpen || screen === 'gameover'}
          hideHud={screen === 'gameover'}
          engineRef={engineRef}
          onHudSyncToPhone={(hud) =>
            syncStateToPhone({
              screen,
              paused,
              settingsOpen,
              weaponId: hud.weaponId,
              ammo: hud.ammo,
              maxAmmo: hud.maxAmmo,
              reloading: hud.reloading,
              health: hud.health,
              maxHealth: hud.maxHealth,
              score: hud.score
            })
          }
          onHapticToPhone={(fb) => {
            const sock = hostSocketManager.socket;
            if (sock?.connected) sock.emit('host:feedback', fb);
          }}
          onCheckpointReached={(cp) => setCheckpoint(cp)}
          onIntelCollected={(intelId) =>
            setProgress((prev) => recordIntelCollected(prev, intelId))
          }
          onWeaponUnlocked={handleWeaponUnlocked}
          onPauseToggle={() => {
            if (screen === 'playing') setPaused((p) => !p);
          }}
          onGameOver={handleGameOver}
          onCrosshairHitFlash={() => crosshairRef.current?.flashHit()}
          mouseAimNorm={(x, y) => {
            if (!phoneConnected) {
              aimPosRef.current = { x, y };
              crosshairRef.current?.setPosition(x, y);
            }
          }}
        />
      )}

      {screen === 'gameover' && (
        <GameOverScreen
          result={lastResult}
          unlockedRewardWeapon={unlockedRewardWeapon}
          checkpoint={checkpoint}
          onResumeCheckpoint={() => {
            if (checkpoint && engineRef.current) {
              setLastResult(null);
              setUnlockedRewardWeapon(null);
              setPaused(false);
              engineRef.current.transitionToLevel(
                checkpoint.levelId,
                progress.unlockedWeapons,
                checkpoint.seed,
                checkpoint.encounterIdx
              );
              setScreen('playing');
            }
          }}
          onRetry={() => {
            if (runConfig.mode === 'campaign' && engineRef.current) {
              const freshSeed = generateRunSeed();
              setRouteSeed(freshSeed);
              setCheckpoint(null);
              setLastResult(null);
              setUnlockedRewardWeapon(null);
              setPaused(false);
              setRunConfig((prev) => ({ ...prev, seed: freshSeed, checkpointEncounterIdx: 0 }));
              engineRef.current.transitionToLevel(runConfig.levelId, progress.unlockedWeapons, freshSeed, 0);
              setScreen('playing');
            } else {
              startSurvivalArena(runConfig.arenaId);
            }
          }}
          onNextLevel={() => {
            const idx = ALL_CAMPAIGN_LEVELS.findIndex((l) => l.id === runConfig.levelId);
            const next = idx >= 0 && idx + 1 < ALL_CAMPAIGN_LEVELS.length ? ALL_CAMPAIGN_LEVELS[idx + 1] : null;
            if (next) {
              if (engineRef.current && runConfig.mode === 'campaign') {
                setCheckpoint(null);
                setLastResult(null);
                setUnlockedRewardWeapon(null);
                setPaused(false);
                setRunConfig((prev) => ({ ...prev, levelId: next.id, checkpointEncounterIdx: 0 }));
                engineRef.current.transitionToLevel(next.id, progress.unlockedWeapons);
                setScreen('playing');
              } else {
                startCampaignLevel(next.id);
              }
            }
          }}
          onMainMenu={() => setScreen('menu')}
        />
      )}

      <PauseDialog
        open={screen === 'playing' && paused && !settingsOpen}
        onResume={() => setPaused(false)}
        onRestart={() => {
          setPaused(false);
          if (runConfig.mode === 'campaign' && engineRef.current) {
            const freshSeed = generateRunSeed();
            setRouteSeed(freshSeed);
            setCheckpoint(null);
            engineRef.current.transitionToLevel(runConfig.levelId, progress.unlockedWeapons, freshSeed, 0);
          } else {
            setRunConfig((prev) => ({ ...prev, nonce: prev.nonce + 1 }));
          }
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onMainMenu={() => {
          setPaused(false);
          setScreen('menu');
        }}
      />

      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onChange={handleUpdateSettings}
        onClose={() => setSettingsOpen(false)}
        onCalibratePhone={handleCalibrateFromSettings}
        phoneConnected={phoneConnected}
      />

      <PhoneCrosshair
        ref={crosshairRef}
        visible={crosshairVisible}
        topLayerVersion={topLayerVersion}
      />
    </>
  );
}

export function App() {
  const isController =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/controller');
  return isController ? <ControllerPage /> : <PcGameApp />;
}
