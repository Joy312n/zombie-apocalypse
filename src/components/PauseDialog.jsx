import React, { useEffect, useRef } from 'react';

export function PauseDialog({ open, onResume, onRestart, onOpenSettings, onMainMenu }) {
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

  return (
    <dialog
      ref={dialogRef}
      className="game-dialog"
      aria-labelledby="pause-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onResume();
      }}
    >
      <div className="dialog-header">
        <h1 id="pause-dialog-title" style={{ fontSize: '1.35rem', fontWeight: 900, letterSpacing: '0.08em' }}>
          GAME PAUSED
        </h1>
        <span className="badge badge-warn">SIMULATION FROZEN</span>
      </div>

      <div className="dialog-body" style={{ gap: '0.8rem' }}>
        <button type="button" className="btn btn-primary" autoFocus onClick={onResume}>
          Resume Combat
        </button>
        <button type="button" className="btn" onClick={onRestart}>
          Restart Current Run
        </button>
        <button type="button" className="btn" onClick={onOpenSettings}>
          Settings &amp; Audio
        </button>
        <button type="button" className="btn" onClick={onMainMenu}>
          Return to Main Menu
        </button>
      </div>
    </dialog>
  );
}
