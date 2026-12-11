import { soundEngine } from '../shared/audio.js';

/**
 * Bridges normalized pointer coordinates (0..1) from the paired phone controller
 * to full DOM menu navigation on the PC without touching the physical mouse.
 *
 * Crucial design rule:
 * - Only `triggerPointerSelect(x, y)` activates UI buttons/controls.
 * - Weapon `fire` never triggers DOM clicks.
 */

const INTERACTIVE_SELECTOR =
  'button:not(:disabled), [role="button"], input[type="range"]:not(:disabled), input[type="checkbox"]:not(:disabled), select:not(:disabled), a[href], [data-pointer-target="true"]';

let lastHoveredEl = null;

export function clearPhoneHover() {
  if (lastHoveredEl) {
    lastHoveredEl.classList.remove('phone-hover');
    lastHoveredEl = null;
  }
}

export function findTargetAtNormalized(normX, normY) {
  const px = Math.max(0, Math.min(window.innerWidth - 1, normX * window.innerWidth));
  const py = Math.max(0, Math.min(window.innerHeight - 1, normY * window.innerHeight));
  const rawEl = document.elementFromPoint(px, py);
  if (!rawEl) return { target: null, px, py };
  const target = rawEl.closest(INTERACTIVE_SELECTOR);
  if (target && target.closest('[data-ignore-pointer="true"]')) {
    return { target: null, px, py };
  }
  return { target, px, py };
}

export function updatePhoneHover(normX, normY) {
  const { target } = findTargetAtNormalized(normX, normY);
  if (lastHoveredEl && lastHoveredEl !== target) {
    lastHoveredEl.classList.remove('phone-hover');
    lastHoveredEl = null;
  }
  if (target && target !== lastHoveredEl) {
    target.classList.add('phone-hover');
    lastHoveredEl = target;
    if (target.dataset?.retroMenuItem === 'true') {
      soundEngine.playRetroMenuMove();
    }
  }
  return target;
}

export function triggerPointerSelect(normX, normY) {
  const { target, px } = findTargetAtNormalized(normX, normY);
  if (!target) return false;

  if (target.tagName === 'INPUT' && target.type === 'range') {
    const rect = target.getBoundingClientRect();
    const min = Number(target.min || 0);
    const max = Number(target.max || 100);
    const step = Number(target.step || 1);
    const ratio = Math.max(0, Math.min(1, (px - rect.left) / Math.max(1, rect.width)));
    const rawVal = min + ratio * (max - min);
    const steppedVal = Math.round(rawVal / step) * step;
    const clamped = Math.max(min, Math.min(max, Number(steppedVal.toFixed(4))));

    // Set value via native setter so React controlled inputs receive onChange
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    )?.set;
    if (nativeInputValueSetter) {
      nativeInputValueSetter.call(target, String(clamped));
    } else {
      target.value = String(clamped);
    }
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    target.focus({ preventScroll: true });
    return true;
  }

  target.focus({ preventScroll: true });
  target.click();
  return true;
}
