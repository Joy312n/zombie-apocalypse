import React, { useEffect, useRef } from 'react';

export function ControllerSettings({ open, prefs, onChange, onClose }) {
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
    onChange({ ...prefs, [key]: value });
  };

  return (
    <dialog
      ref={dialogRef}
      className="game-dialog"
      aria-labelledby="ctrl-settings-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="ctrl-settings-title" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
          AIM &amp; SENSOR SETTINGS
        </h1>
        <button type="button" className="btn" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>

      <div className="dialog-body">
        <div className="setting-row">
          <div className="setting-row-head">
            <span>Horizontal Sensitivity</span>
            <span>{prefs.sensitivityX.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min="0.4"
            max="2.8"
            step="0.05"
            value={prefs.sensitivityX}
            onChange={(e) => update('sensitivityX', Number(e.target.value))}
          />
        </div>

        <div className="setting-row">
          <div className="setting-row-head">
            <span>Vertical Sensitivity</span>
            <span>{prefs.sensitivityY.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min="0.4"
            max="2.8"
            step="0.05"
            value={prefs.sensitivityY}
            onChange={(e) => update('sensitivityY', Number(e.target.value))}
          />
        </div>

        <div className="setting-row">
          <div className="setting-row-head">
            <span>Aim Smoothing</span>
            <span>{Math.round(prefs.smoothing * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="0.75"
            step="0.03"
            value={prefs.smoothing}
            onChange={(e) => update('smoothing', Number(e.target.value))}
          />
        </div>

        <div className="setting-row">
          <div className="setting-row-head">
            <span>Dead-Zone</span>
            <span>{prefs.deadZone.toFixed(2)}°</span>
          </div>
          <input
            type="range"
            min="0"
            max="0.5"
            step="0.02"
            value={prefs.deadZone}
            onChange={(e) => update('deadZone', Number(e.target.value))}
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={Boolean(prefs.invertY)}
            onChange={(e) => update('invertY', e.target.checked)}
          />
          <span>Invert Vertical Aim</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={Boolean(prefs.haptics)}
            onChange={(e) => update('haptics', e.target.checked)}
          />
          <span>Haptic Vibration Feedback</span>
        </label>
      </div>

      <div className="dialog-footer">
        <button type="button" className="btn btn-primary" autoFocus onClick={onClose}>
          Save &amp; Close
        </button>
      </div>
    </dialog>
  );
}
