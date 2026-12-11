import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

/**
 * Global crosshair rendered in the browser Top Layer (via Popover API).
 * Exposes imperative setPosition / setLocked / flashHit methods so 60Hz phone
 * gyro aiming updates the reticle with zero React re-render overhead.
 */
export const PhoneCrosshair = forwardRef(function PhoneCrosshair(
  { visible, topLayerVersion },
  ref
) {
  const elRef = useRef(null);
  const ringRef = useRef(null);
  const flashTimerRef = useRef(null);

  useImperativeHandle(ref, () => ({
    setPosition(normX, normY) {
      const el = elRef.current;
      if (!el) return;
      el.style.left = `${normX * 100}%`;
      el.style.top = `${normY * 100}%`;
    },
    setLocked(isLocked) {
      const ring = ringRef.current;
      if (!ring) return;
      ring.classList.toggle('locked', Boolean(isLocked));
    },
    flashHit() {
      const ring = ringRef.current;
      if (!ring) return;
      ring.classList.add('hit');
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        ring.classList.remove('hit');
      }, 110);
    }
  }));

  useEffect(() => {
    const el = elRef.current;
    if (!el || typeof el.showPopover !== 'function') return;

    try {
      if (visible) {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
        el.showPopover();
      } else if (el.matches(':popover-open')) {
        el.hidePopover();
      }
    } catch {
      // Ignore if popover API unsupported
    }
  }, [visible, topLayerVersion]);

  useEffect(() => () => clearTimeout(flashTimerRef.current), []);

  if (!visible) return null;

  return (
    <div
      ref={elRef}
      popover="manual"
      className="phone-crosshair"
      aria-hidden="true"
      style={{ left: '50%', top: '50%' }}
    >
      <div ref={ringRef} className="crosshair-ring">
        <span className="crosshair-dot" />
      </div>
    </div>
  );
});
