import React from 'react';
import { WEAPON_ORDER, WEAPONS } from '../shared/constants.js';

export function ArsenalModal({ unlockedWeapons, selectedWeapon, onSelectWeapon, onBack }) {
  return (
    <div className="pc-shell" style={{ padding: '2rem clamp(1.25rem, 3vw, 3rem)', overflowY: 'auto' }}>
      <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div className="brand-eyebrow" style={{ color: 'var(--amber)' }}>LOADOUT</div>
            <h1 style={{ fontSize: '2rem', fontWeight: 900 }}>WEAPONS ARSENAL</h1>
          </div>
          <button type="button" className="btn" onClick={onBack}>
            ← Back to Menu
          </button>
        </div>

        <div className="grid-2">
          {WEAPON_ORDER.map((id) => {
            const w = WEAPONS[id];
            const unlocked = unlockedWeapons.includes(id);
            const active = selectedWeapon === id;

            return (
              <button
                key={id}
                type="button"
                disabled={!unlocked}
                className="interactive-card"
                onClick={() => onSelectWeapon(id)}
                style={{
                  borderColor: active ? '#3dd68c' : unlocked ? w.color : 'rgba(255,255,255,0.08)',
                  opacity: unlocked ? 1 : 0.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <span className="badge" style={{ color: w.color }}>
                    {w.auto ? 'FULL AUTO' : 'SEMI / PUMP'}
                  </span>
                  {active ? (
                    <span className="badge badge-ok">EQUIPPED</span>
                  ) : unlocked ? (
                    <span className="badge">UNLOCKED</span>
                  ) : (
                    <span className="badge">LOCKED</span>
                  )}
                </div>

                <h2 style={{ fontSize: '1.18rem', fontWeight: 800 }}>{w.name}</h2>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {w.description}
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem', marginTop: '0.4rem', fontSize: '0.78rem' }}>
                  <div>DMG: <strong>{w.damage}{w.pellets > 1 ? `×${w.pellets}` : ''}</strong></div>
                  <div>MAG: <strong>{w.magSize}</strong></div>
                  <div>RELOAD: <strong>{(w.reloadTimeMs / 1000).toFixed(1)}s</strong></div>
                </div>

                {!unlocked && (
                  <div style={{ fontSize: '0.76rem', color: 'var(--amber)', marginTop: '0.25rem' }}>
                    Unlock: {w.unlockRequirement}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
