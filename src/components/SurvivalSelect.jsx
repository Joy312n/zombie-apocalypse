import React from 'react';
import { SURVIVAL_ARENAS } from '../shared/constants.js';

export function SurvivalSelect({ survivalScores, onStartArena, onBack }) {
  return (
    <div className="pc-shell" style={{ padding: '2rem clamp(1.25rem, 3vw, 3rem)', overflowY: 'auto' }}>
      <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div className="brand-eyebrow" style={{ color: 'var(--cyan)' }}>ENDLESS HORDE</div>
            <h1 style={{ fontSize: '2rem', fontWeight: 900 }}>SURVIVAL MODE</h1>
          </div>
          <button type="button" className="btn" onClick={onBack}>
            ← Back to Menu
          </button>
        </div>

        <div className="grid-2">
          {SURVIVAL_ARENAS.map((arena) => (
            <button
              key={arena.id}
              type="button"
              className="interactive-card"
              onClick={() => onStartArena(arena.id)}
              style={{ borderColor: arena.accent, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
            >
              <span className="badge" style={{ color: arena.accent, alignSelf: 'flex-start' }}>
                ARENA DEPLOYMENT
              </span>
              <h2 style={{ fontSize: '1.22rem', fontWeight: 800 }}>{arena.name}</h2>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                {arena.description}
              </p>
            </button>
          ))}
        </div>

        <section className="panel">
          <h2 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '0.75rem', color: 'var(--amber)' }}>
            LOCAL SURVIVAL HIGH SCORES
          </h2>
          {survivalScores.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No survival runs recorded yet. Deploy into any arena to set the first record.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {survivalScores.slice(0, 6).map((row, idx) => (
                <div
                  key={`${row.date}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    background: 'rgba(255,255,255,0.04)',
                    fontSize: '0.88rem'
                  }}
                >
                  <span>
                    <strong>#{idx + 1}</strong> {row.arenaName} — Wave {row.wave} ({row.kills} kills)
                  </span>
                  <span style={{ color: 'var(--amber)', fontWeight: 800 }}>
                    {row.score.toLocaleString()} pts • {row.elapsedSeconds}s
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
