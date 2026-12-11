import React from 'react';
import { WEAPONS } from '../shared/constants.js';
import { soundEngine } from '../shared/audio.js';
import { QrPairingCard } from './QrPairingCard.jsx';

export function MainMenu({
  roomId,
  phoneConnected,
  deviceLabel,
  progress,
  selectedWeapon,
  onNavigate,
  onOpenSettings,
  onNewSession
}) {
  const activeWeapon = WEAPONS[selectedWeapon] || WEAPONS.pistol;

  const handleConfirm = (fn) => {
    soundEngine.playRetroMenuConfirm();
    fn();
  };

  const handleHoverSound = () => {
    soundEngine.playRetroMenuMove();
  };

  return (
    <div className="retro-shell">
      <div className="retro-scanlines" aria-hidden="true" />

      <div className="retro-layout retro-enter">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="retro-topstrip">
            <span>BIO-HAZARD ARCADE SYSTEM // REV 2.0</span>
            <span>
              MEM CARD SLOT 1: STAGE {progress.unlockedLevelIndex || 1}/12 • ARMS {progress.unlockedWeapons.length}/5
            </span>
          </div>

          <header className="retro-title-block">
            <div className="retro-title-kicker">RESIDENT OUTBREAK PROTOCOL</div>
            <h1 className="retro-title-main">DEAD SECTOR</h1>
            <p className="retro-title-sub">
              WIRELESS LIGHTGUN RAIL SHOOTER // AIM WITH PHONE GYRO • PRESS SELECT TO NAVIGATE
            </p>
          </header>

          <nav className="retro-command-list" aria-label="Main Menu">
            <button
              type="button"
              className="retro-cmd-btn"
              data-retro-menu-item="true"
              onMouseEnter={handleHoverSound}
              onClick={() => handleConfirm(() => onNavigate('campaign'))}
            >
              <span className="retro-cmd-left">
                <span className="retro-cmd-cursor" aria-hidden="true">▶</span>
                <span className="retro-cmd-label">STORY CAMPAIGN</span>
              </span>
              <span className="retro-cmd-meta">4 CHAPTERS • 12 STAGES</span>
            </button>

            <button
              type="button"
              className="retro-cmd-btn"
              data-retro-menu-item="true"
              onMouseEnter={handleHoverSound}
              onClick={() => handleConfirm(() => onNavigate('survival'))}
            >
              <span className="retro-cmd-left">
                <span className="retro-cmd-cursor" aria-hidden="true">▶</span>
                <span className="retro-cmd-label">SURVIVAL HORDE</span>
              </span>
              <span className="retro-cmd-meta">ENDLESS WAVES • RECORDS</span>
            </button>

            <button
              type="button"
              className="retro-cmd-btn"
              data-retro-menu-item="true"
              onMouseEnter={handleHoverSound}
              onClick={() => handleConfirm(() => onNavigate('arsenal'))}
            >
              <span className="retro-cmd-left">
                <span className="retro-cmd-cursor" aria-hidden="true">▶</span>
                <span className="retro-cmd-label">WEAPONS ARSENAL</span>
              </span>
              <span className="retro-cmd-meta" style={{ color: activeWeapon.color }}>
                {activeWeapon.shortName}
              </span>
            </button>

            <button
              type="button"
              className="retro-cmd-btn"
              data-retro-menu-item="true"
              onMouseEnter={handleHoverSound}
              onClick={() => handleConfirm(onOpenSettings)}
            >
              <span className="retro-cmd-left">
                <span className="retro-cmd-cursor" aria-hidden="true">▶</span>
                <span className="retro-cmd-label">OPTIONS &amp; CALIBRATION</span>
              </span>
              <span className="retro-cmd-meta">GFX • AUDIO • GYRO</span>
            </button>
          </nav>

          <footer className="retro-memcard-footer">
            <span>
              EQUIPPED: <strong style={{ color: activeWeapon.color }}>{activeWeapon.name}</strong>
            </span>
            <span>
              CONTROLLER: <strong>{phoneConnected ? 'PAIRED — USE SELECT BUTTON' : 'SCAN QR CODE →'}</strong>
            </span>
          </footer>
        </div>

        <QrPairingCard
          roomId={roomId}
          phoneConnected={phoneConnected}
          deviceLabel={deviceLabel}
          onNewSession={onNewSession}
        />
      </div>
    </div>
  );
}
