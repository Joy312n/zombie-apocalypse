import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrPairingCard({ roomId, phoneConnected, deviceLabel, onNewSession }) {
  const [serverInfo, setServerInfo] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [useHttpFallback, setUseHttpFallback] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/server-info')
      .then((r) => r.json())
      .then((info) => {
        if (active) setServerInfo(info);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const controllerOrigin = serverInfo
    ? useHttpFallback
      ? serverInfo.fallbackHttpOrigin
      : serverInfo.preferredControllerOrigin
    : window.location.origin;

  const pairingUrl = roomId
    ? `${controllerOrigin}/controller?room=${encodeURIComponent(roomId)}&server=${encodeURIComponent(
        controllerOrigin
      )}`
    : '';

  useEffect(() => {
    if (!pairingUrl) return;
    let active = true;
    QRCode.toDataURL(pairingUrl, {
      width: 210,
      margin: 2,
      color: { dark: '#0b0e14', light: '#ebe6dc' }
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pairingUrl]);

  return (
    <aside className="retro-terminal-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <h2
          style={{
            fontSize: '0.92rem',
            fontWeight: 800,
            fontFamily: "'Consolas', 'Courier New', monospace",
            letterSpacing: '0.12em',
            color: '#d8d2c5'
          }}
        >
          LIGHTGUN LINK // TERMINAL
        </h2>
        <span className={`badge ${phoneConnected ? 'badge-ok' : 'badge-warn'}`}>
          {phoneConnected ? `LINKED (${deviceLabel || 'PHONE'})` : 'NO LINK'}
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.55rem',
          background: 'rgba(5, 7, 10, 0.85)',
          border: '1px solid rgba(154, 164, 178, 0.2)',
          borderRadius: '4px',
          padding: '0.85rem'
        }}
      >
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`QR code for room ${roomId}`}
            width={176}
            height={176}
            style={{ borderRadius: '4px', background: '#ebe6dc', border: '2px solid #525a66' }}
          />
        ) : (
          <div style={{ width: 176, height: 176, display: 'grid', placeItems: 'center', color: '#98a4b5' }}>
            INITIALIZING...
          </div>
        )}

        <div style={{ textAlign: 'center', fontFamily: "'Consolas', 'Courier New', monospace" }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', letterSpacing: '0.16em' }}>
            ROOM FREQUENCY
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, letterSpacing: '0.2em', color: 'var(--amber)' }}>
            {roomId || '------'}
          </div>
        </div>
      </div>

      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
        1. Connect Android phone to the same Wi-Fi.<br />
        2. Scan this QR code (or tap <strong>Scan QR</strong> in the controller).<br />
        3. Accept the local HTTPS prompt once for QR camera &amp; gyro sensors.
      </div>

      {pairingUrl && (
        <code
          style={{
            fontSize: '0.7rem',
            background: 'rgba(0,0,0,0.55)',
            border: '1px solid rgba(255,255,255,0.08)',
            padding: '0.4rem 0.55rem',
            borderRadius: '4px',
            color: '#9ec5ff',
            overflowWrap: 'anywhere'
          }}
        >
          {pairingUrl}
        </code>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn"
          style={{ flex: 1, fontSize: '0.8rem', borderRadius: '4px' }}
          onClick={() => setUseHttpFallback((v) => !v)}
        >
          {useHttpFallback ? 'USE HTTPS QR' : 'USE HTTP QR'}
        </button>
        {onNewSession && (
          <button
            type="button"
            className="btn"
            style={{ flex: 1, fontSize: '0.8rem', borderRadius: '4px' }}
            onClick={onNewSession}
          >
            NEW ROOM ID
          </button>
        )}
      </div>
    </aside>
  );
}
