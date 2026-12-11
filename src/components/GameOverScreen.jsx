import React from 'react';
import { ALL_CAMPAIGN_LEVELS, WEAPONS } from '../shared/constants.js';

export function GameOverScreen({
  result,
  unlockedRewardWeapon,
  checkpoint,
  onResumeCheckpoint,
  onRetry,
  onNextLevel,
  onMainMenu
}) {
  const isVictory = Boolean(result?.victory);
  const currentIdx = ALL_CAMPAIGN_LEVELS.findIndex((l) => l.id === result?.levelId);
  const currentLevel = currentIdx >= 0 ? ALL_CAMPAIGN_LEVELS[currentIdx] : null;
  const nextLevel =
    result?.mode === 'campaign' &&
    isVictory &&
    currentIdx >= 0 &&
    currentIdx + 1 < ALL_CAMPAIGN_LEVELS.length
      ? ALL_CAMPAIGN_LEVELS[currentIdx + 1]
      : null;

  const canResumeCheckpoint =
    result?.mode === 'campaign' &&
    !isVictory &&
    checkpoint &&
    checkpoint.levelId === result?.levelId &&
    checkpoint.encounterIdx > 0;

  return (
    <div
      className="pc-shell"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 15,
        display: 'grid',
        placeItems: 'center',
        padding: '1.5rem',
        background: 'rgba(6, 8, 12, 0.78)',
        backdropFilter: 'blur(6px)'
      }}
    >
      <div className="panel" style={{ width: 'min(94vw, 640px)', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        <div>
          <div className="brand-eyebrow" style={{ color: isVictory ? 'var(--emerald)' : 'var(--accent)' }}>
            {result?.mode === 'survival'
              ? 'SURVIVAL REPORT'
              : currentLevel
              ? `${currentLevel.chapterTitle} • STAGE ${currentLevel.code}`
              : 'MISSION REPORT'}
          </div>
          <h1 style={{ fontSize: '2.1rem', fontWeight: 900, marginTop: '0.2rem' }}>
            {isVictory
              ? nextLevel
                ? 'STAGE CLEARED'
                : 'CAMPAIGN COMPLETE'
              : result?.mode === 'survival'
              ? 'OVERRUN'
              : 'MISSION FAILED'}
          </h1>
          {result?.seed && (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              Route Seed #{result.seed}
            </div>
          )}
        </div>

        <div className="grid-2">
          <div className="panel" style={{ padding: '0.85rem' }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>FINAL SCORE</div>
            <div style={{ fontSize: '1.55rem', fontWeight: 900, color: 'var(--amber)' }}>
              {(result?.score || 0).toLocaleString()}
            </div>
          </div>
          <div className="panel" style={{ padding: '0.85rem' }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>ZOMBIES ELIMINATED</div>
            <div style={{ fontSize: '1.55rem', fontWeight: 900 }}>
              {result?.kills || 0}{' '}
              <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                ({result?.headshots || 0} crits)
              </span>
            </div>
          </div>
          <div className="panel" style={{ padding: '0.85rem' }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>ACCURACY</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{result?.accuracy || 0}%</div>
          </div>
          <div className="panel" style={{ padding: '0.85rem' }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {result?.mode === 'survival' ? 'WAVE REACHED' : 'TIME'}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>
              {result?.mode === 'survival' ? `Wave ${result?.survivalWave || 1}` : `${result?.elapsedSeconds || 0}s`}
            </div>
          </div>
        </div>

        {unlockedRewardWeapon && WEAPONS[unlockedRewardWeapon] && (
          <div
            style={{
              padding: '0.9rem 1rem',
              borderRadius: '12px',
              background: 'rgba(61, 214, 140, 0.14)',
              border: '1px solid rgba(61, 214, 140, 0.45)'
            }}
          >
            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--emerald)' }}>NEW WEAPON UNLOCKED</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>
              {WEAPONS[unlockedRewardWeapon].name}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {nextLevel && (
            <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={onNextLevel}>
              Next Stage ({nextLevel.code}) →
            </button>
          )}
          {canResumeCheckpoint && (
            <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={onResumeCheckpoint}>
              Resume Checkpoint
            </button>
          )}
          <button
            type="button"
            className={`btn ${!nextLevel && !canResumeCheckpoint ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={onRetry}
          >
            {result?.mode === 'campaign' ? 'New Route (Retry)' : 'Play Again'}
          </button>
          <button type="button" className="btn" style={{ flex: 1 }} onClick={onMainMenu}>
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
