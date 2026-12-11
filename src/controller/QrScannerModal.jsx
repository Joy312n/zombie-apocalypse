import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

/**
 * Parses QR code strings into { roomId, serverUrl }.
 * Accepts:
 *  - Full URLs: https://192.168.1.10:3443/controller?room=AB12CD&server=https://192.168.1.10:3443
 *  - JSON payloads: {"roomId":"AB12CD","serverUrl":"https://..."}
 *  - Plain room codes: AB12CD
 */
export function parsePairingQrPayload(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  // 1. URL format
  try {
    const url = new URL(text);
    const room = url.searchParams.get('room') || url.searchParams.get('roomId');
    const server = url.searchParams.get('server') || url.origin;
    if (room && /^[A-Za-z0-9]{4,10}$/.test(room.trim())) {
      return {
        roomId: room.trim().toUpperCase(),
        serverUrl: server
      };
    }
  } catch {
    // not a URL
  }

  // 2. JSON format
  try {
    const parsed = JSON.parse(text);
    const room = parsed.roomId || parsed.room;
    if (room && /^[A-Za-z0-9]{4,10}$/.test(String(room).trim())) {
      return {
        roomId: String(room).trim().toUpperCase(),
        serverUrl: parsed.serverUrl || parsed.server || window.location.origin
      };
    }
  } catch {
    // not JSON
  }

  // 3. Raw room code
  if (/^[A-Za-z0-9]{4,10}$/.test(text)) {
    return {
      roomId: text.toUpperCase(),
      serverUrl: window.location.origin
    };
  }

  return null;
}

export function QrScannerModal({ open, onClose, onQrDecoded }) {
  const dialogRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const lastInvalidRef = useRef(0);

  const [status, setStatus] = useState('Starting camera...');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    setErrorMsg('');
    setStatus('Requesting rear camera...');

    const stopCamera = () => {
      cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg(
          window.isSecureContext
            ? 'Camera API is unavailable on this browser.'
            : 'Camera access requires HTTPS. Open the HTTPS controller link shown on your PC.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 640 },
            height: { ideal: 480 }
          },
          audio: false
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setStatus('Point camera at the PC QR code');

        let lastScanTime = 0;
        const scanLoop = (now) => {
          if (cancelled) return;
          rafRef.current = requestAnimationFrame(scanLoop);

          if (now - lastScanTime < 90) return;
          lastScanTime = now;

          if (video.readyState < 2 || !video.videoWidth) return;

          const canvas = canvasRef.current;
          if (!canvas) return;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert'
          });

          if (code && code.data) {
            const parsed = parsePairingQrPayload(code.data);
            if (parsed) {
              stopCamera();
              onQrDecoded(parsed);
            } else if (now - lastInvalidRef.current > 1500) {
              lastInvalidRef.current = now;
              setStatus('Unrecognized QR code. Scan the PC game pairing QR.');
            }
          }
        };

        rafRef.current = requestAnimationFrame(scanLoop);
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err?.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access in your browser site settings.'
            : `Could not open camera: ${err?.message || 'Unknown error'}`
        );
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, onQrDecoded]);

  return (
    <dialog
      ref={dialogRef}
      className="game-dialog"
      aria-labelledby="qr-scanner-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-header">
        <h1 id="qr-scanner-title" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
          SCAN PC GAME QR CODE
        </h1>
        <button type="button" className="btn" onClick={onClose} aria-label="Close scanner">
          ✕
        </button>
      </div>

      <div className="dialog-body">
        {errorMsg ? (
          <div
            style={{
              padding: '0.9rem',
              borderRadius: '10px',
              background: 'rgba(255, 71, 61, 0.14)',
              border: '1px solid rgba(255, 71, 61, 0.4)',
              fontSize: '0.9rem'
            }}
          >
            {errorMsg}
          </div>
        ) : (
          <div className="qr-video-frame">
            <video ref={videoRef} playsInline muted />
            <div className="qr-reticle" />
          </div>
        )}

        <canvas ref={canvasRef} style={{ display: 'none' }} />

        <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          {status}
        </div>
      </div>

      <div className="dialog-footer">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
