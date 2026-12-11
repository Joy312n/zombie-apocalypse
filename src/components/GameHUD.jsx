import React from 'react';
import { WEAPONS } from '../shared/constants.js';

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHUD({ hud, mode, banner, radioMsg, damageFlash, showFps, audioReady, onPause }) {
  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const weapon = WEAPONS[hud.weaponId] || WEAPONS.pistol;

  return (
    <>
      <div className="damage-vignette" style={{ opacity: damageFlash }} />

      <div className="hud-layer">
        {/* Top Row: Sector/Wave badge (Left), Boss Bar (Center), Score & Pause (Right) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxWidth: '300px' }}>
            <div className="panel" style={{ padding: '0.55rem 0.9rem', minWidth: '185px' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--cyan)', letterSpacing: '0.06em' }}>
                {mode === 'survival'
                  ? `WAVE ${hud.wave}`
                  : `STAGE ${hud.levelCode || '1-1'} • ${hud.progressPct}%`}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.18rem' }}>
                TIME {formatTime(hud.elapsedSeconds || 0)}
                {mode === 'campaign' && hud.encounterTotal > 0
                  ? ` • ENC ${Math.min(hud.encounterIdx, hud.encounterTotal)}/${hud.encounterTotal}`
                  : ''}
              </div>
              {hud.objective && (
                <div style={{ fontSize: '0.72rem', color: '#cfe3ff', marginTop: '0.28rem', lineHeight: 1.3 }}>
                  OBJ: {hud.objective}
                </div>
              )}
            </div>

            {radioMsg && (
              <div
                className="panel"
                style={{
                  padding: '0.55rem 0.85rem',
                  borderColor: radioMsg.color || 'var(--cyan)',
                  background: 'rgba(10, 14, 20, 0.92)'
                }}
              >
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: radioMsg.color, letterSpacing: '0.1em' }}>
                  {radioMsg.speaker} // {radioMsg.role}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#eef2f6', marginTop: '0.2rem', lineHeight: 1.35 }}>
                  &ldquo;{radioMsg.text}&rdquo;
                </div>
              </div>
            )}
          </div>

          {hud.boss && (
            <div
              className="panel"
              style={{
                flex: '0 1 400px',
                padding: '0.62rem 1rem',
                borderColor: 'rgba(255, 71, 61, 0.55)',
                background: 'rgba(30, 10, 12, 0.88)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 800, color: '#ff756b' }}>
                <span>{hud.boss.name}</span>
                <span>{hud.boss.hp} HP</span>
              </div>
              <div className="hud-bar-track" style={{ marginTop: '0.32rem', height: '11px' }}>
                <div
                  className="hud-bar-fill"
                  style={{
                    width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%`,
                    background: 'linear-gradient(90deg, #ff3b30, #ff8f3b)'
                  }}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div className="panel" style={{ padding: '0.55rem 0.95rem', textAlign: 'right' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SCORE / KILLS</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--amber)' }}>
                {hud.score.toLocaleString()} <span style={{ fontSize: '0.8rem', color: '#eef2f6' }}>({hud.kills})</span>
              </div>
              {hud.combo > 1 && (
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--cyan)' }}>
                  {hud.combo}x COMBO
                </div>
              )}
            </div>

            {showFps && (
              <div className="badge" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {hud.fps} FPS
              </div>
            )}

            <button
              type="button"
              className="btn hud-interactive"
              onClick={onPause}
              style={{ padding: '0.55rem 0.95rem' }}
            >
              PAUSE
            </button>
          </div>
        </div>

        {/* Top-Center Unobtrusive Notification Banner (never covers zombies or center crosshair) */}
        {(banner || !audioReady) && (
          <div className={`hud-top-banner-stack ${hud.boss ? 'below-boss' : ''}`}>
            {banner && <div className="hud-top-banner">{banner}</div>}
            {!audioReady && (
              <div className="hud-audio-hint">
                Click anywhere or press any key on PC to enable audio
              </div>
            )}
          </div>
        )}

        {/* Bottom Row: Controls Hint (Left), Vitality Bar (Bottom-Center), Weapon & Ammo (Right) */}
        <div className="hud-bottom-row">
          <div
            className="hud-controls-hint"
            style={{
              fontSize: '0.74rem',
              color: 'rgba(220,230,240,0.72)',
              background: 'rgba(10,12,16,0.65)',
              padding: '0.35rem 0.65rem',
              borderRadius: '8px'
            }}
          >
            Trigger: Fire &nbsp;|&nbsp; R: Reload &nbsp;|&nbsp; Q: Switch &nbsp;|&nbsp; Esc: Pause
          </div>

          {/* Bottom-Center Health Bar */}
          <div className="hud-health-center panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.08em' }}>
              <span>HP</span>
              <span style={{ color: hpPct < 35 ? '#ff473d' : '#3dd68c' }}>
                {hud.health} / {hud.maxHealth}
              </span>
            </div>
            <div className="hud-bar-track" style={{ marginTop: '0.28rem', height: '10px' }}>
              <div
                className="hud-bar-fill"
                style={{
                  width: `${hpPct}%`,
                  background: hpPct < 35 ? '#ff473d' : hpPct < 65 ? '#ffae42' : '#3dd68c'
                }}
              />
            </div>
          </div>

          <div className="panel" style={{ minWidth: '215px', padding: '0.7rem 1rem', textAlign: 'right' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: weapon.color, letterSpacing: '0.09em' }}>
              {weapon.name}
            </div>
            {hud.reloading ? (
              <div style={{ marginTop: '0.3rem' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--amber)' }}>RELOADING...</div>
                <div className="hud-bar-track" style={{ marginTop: '0.25rem' }}>
                  <div
                    className="hud-bar-fill"
                    style={{ width: `${Math.round(hud.reloadProgress * 100)}%`, background: 'var(--amber)' }}
                  />
                </div>
              </div>
            ) : (
              <div style={{ fontSize: '1.65rem', fontWeight: 900, lineHeight: 1.1, marginTop: '0.18rem' }}>
                {hud.ammo}
                <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {' '}
                  / {hud.maxAmmo}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
