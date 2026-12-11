import React, { useEffect, useRef } from 'react';

export function SettingsDialog({
  open,
  settings,
  onChange,
  onClose,
  onCalibratePhone,
  phoneConnected
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const update = (key, value) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <dialog
      ref={dialogRef}
      className="game-dialog"
      aria-labelledby="settings-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="settings-dialog-title" style={{ fontSize: '1.25rem', fontWeight: 800 }}>
          SETTINGS &amp; CALIBRATION
        </h1>
        <button type="button" className="btn" onClick={onClose} aria-label="Close settings">
          ✕
        </button>
      </div>

      <div className="dialog-body">
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h2 style={{ fontSize: '0.92rem', color: 'var(--amber)', letterSpacing: '0.08em' }}>
            GRAPHICS &amp; PERFORMANCE (INTEL UHD OPTIMIZED)
          </h2>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {['low', 'medium', 'high'].map((q) => (
              <button
                key={q}
                type="button"
                className={`btn ${settings.graphicsQuality === q ? 'btn-primary' : ''}`}
                style={{ flex: 1, textTransform: 'uppercase' }}
                onClick={() => update('graphicsQuality', q)}
              >
                {q}
              </button>
            ))}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={Boolean(settings.showFps)}
              onChange={(e) => update('showFps', e.target.checked)}
            />
            <span>Show FPS Counter</span>
          </label>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h2 style={{ fontSize: '0.92rem', color: 'var(--amber)', letterSpacing: '0.08em' }}>
            AUDIO CONTROLS
          </h2>
          <div className="setting-row">
            <div className="setting-row-head">
              <span>Master Volume</span>
              <span>{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.masterVolume}
              onChange={(e) => update('masterVolume', Number(e.target.value))}
            />
          </div>

          <div className="setting-row">
            <div className="setting-row-head">
              <span>Weapons &amp; Zombies SFX</span>
              <span>{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.sfxVolume}
              onChange={(e) => update('sfxVolume', Number(e.target.value))}
            />
          </div>

          <div className="setting-row">
            <div className="setting-row-head">
              <span>Ambient Drone</span>
              <span>{Math.round(settings.ambientVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.ambientVolume}
              onChange={(e) => update('ambientVolume', Number(e.target.value))}
            />
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h2 style={{ fontSize: '0.92rem', color: 'var(--amber)', letterSpacing: '0.08em' }}>
            AIMING &amp; CONTROLLER
          </h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={Boolean(settings.mouseFallback)}
              onChange={(e) => update('mouseFallback', e.target.checked)}
            />
            <span>Allow PC Mouse Aiming When Testing Without Phone</span>
          </label>

          {phoneConnected && onCalibratePhone && (
            <button type="button" className="btn" onClick={onCalibratePhone}>
              Recalibrate Paired Phone Center
            </button>
          )}
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Fine-tune gyroscope X/Y sensitivity, smoothing, and dead-zone directly on the phone controller&apos;s Settings drawer, or scrub sliders above with the phone pointer + Select button.
          </div>
        </section>
      </div>

      <div className="dialog-footer">
        <button type="button" className="btn btn-primary" autoFocus onClick={onClose}>
          Done
        </button>
      </div>
    </dialog>
  );
}
