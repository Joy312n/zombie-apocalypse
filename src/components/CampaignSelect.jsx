import React from 'react';
import { ALL_CAMPAIGN_LEVELS, CHAPTERS, WEAPONS } from '../shared/constants.js';
import { STAGE_STORY } from '../shared/storyData.js';

export function CampaignSelect({ progress, routeSeed, onRerollSeed, onStartLevel, onBack }) {
  const unlockedLevelIndex = progress.unlockedLevelIndex || 1;
  const intelCount = progress.collectedIntel?.length || 0;

  return (
    <div className="pc-shell" style={{ padding: '1.75rem clamp(1.25rem, 3vw, 3rem)', overflowY: 'auto' }}>
      <div style={{ maxWidth: '1120px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div className="brand-eyebrow">OPERATION: DEAD HORIZON // 4 CHAPTERS • 12 STAGES</div>
            <h1 style={{ fontSize: '2rem', fontWeight: 900 }}>SELECT QUARANTINE OPERATION</h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span className="badge" style={{ color: 'var(--cyan)' }}>
              INTEL {intelCount} / 12
            </span>
            <button type="button" className="btn" onClick={onRerollSeed}>
              Route Seed #{routeSeed} ↻
            </button>
            <button type="button" className="btn" onClick={onBack}>
              ← Back to Menu
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {CHAPTERS.map((ch) => {
            const reward = WEAPONS[ch.rewardWeapon];
            return (
              <section
                key={ch.id}
                className="panel"
                style={{
                  borderColor: ch.index <= progress.unlockedChapterIndex ? ch.accent : 'rgba(255,255,255,0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
                  <div>
                    <span className="badge" style={{ color: ch.accent, marginRight: '0.55rem' }}>
                      {ch.difficulty.toUpperCase()}
                    </span>
                    <span style={{ fontSize: '1.2rem', fontWeight: 900 }}>{ch.title}</span>
                    <span style={{ fontSize: '0.88rem', color: ch.accent, marginLeft: '0.6rem', fontWeight: 700 }}>
                      — {ch.subtitle}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#cfe3ff' }}>
                    Chapter Reward: <strong>{reward?.name}</strong>
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {ch.description}
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '0.8rem' }}>
                  {ch.levels.map((lvl) => {
                    const globalIdx = ALL_CAMPAIGN_LEVELS.findIndex((x) => x.id === lvl.id) + 1;
                    const unlocked = globalIdx <= unlockedLevelIndex;
                    const cleared = progress.completedLevels?.includes(lvl.id);
                    const best = progress.bestLevelScores?.[lvl.id] || 0;
                    const story = STAGE_STORY[lvl.id];
                    const hasIntel = story && progress.collectedIntel?.includes(story.intelId);

                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={!unlocked}
                        className="interactive-card"
                        onClick={() => onStartLevel(lvl.id)}
                        style={{
                          padding: '0.9rem',
                          borderColor: unlocked ? ch.accent : 'rgba(255,255,255,0.08)',
                          opacity: unlocked ? 1 : 0.45,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.4rem'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                          <span className="badge" style={{ color: ch.accent }}>
                            STAGE {lvl.code}
                          </span>
                          {cleared ? (
                            <span className="badge badge-ok">CLEARED • {best.toLocaleString()}</span>
                          ) : unlocked ? (
                            <span className="badge badge-warn">READY</span>
                          ) : (
                            <span className="badge">LOCKED</span>
                          )}
                        </div>

                        <h2 style={{ fontSize: '1.05rem', fontWeight: 800 }}>{lvl.title}</h2>
                        <div style={{ fontSize: '0.78rem', color: ch.accent, fontWeight: 700 }}>
                          {lvl.subtitle}
                        </div>
                        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                          {lvl.description}
                        </p>
                        {story && (
                          <div style={{ fontSize: '0.72rem', color: hasIntel ? 'var(--cyan)' : '#7f8b9c', marginTop: 'auto', paddingTop: '0.25rem' }}>
                            {hasIntel ? `✓ Intel: ${story.intelTitle}` : `○ Intel Unrecovered`}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
