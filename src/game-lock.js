// Pointer lock helper for the game canvas. Chrome blocks pointer lock for
// about 1.25 s after the user leaves it with Esc, so requests are retried for
// a short window: Enter/Esc in the pause menu and closing a station terminal
// then always re-lock the mouse without another click.
export function createPointerLock({ getCanvas, isTouchOn, getState, setSuppress }) {
  const lockRetry = { active: false, until: 0, timer: null };

  function clearLockRetry() {
    lockRetry.active = false;
    if (lockRetry.timer) { clearTimeout(lockRetry.timer); lockRetry.timer = null; }
  }

  function releaseLock() {
    const canvas = getCanvas();
    if (!canvas || document.pointerLockElement !== canvas) return;
    setSuppress(true);
    document.exitPointerLock();
  }

  function scheduleLockRetry() {
    if (!lockRetry.active || lockRetry.timer) return;
    if (performance.now() >= lockRetry.until) { clearLockRetry(); return; }
    lockRetry.timer = setTimeout(() => { lockRetry.timer = null; attemptLock(); }, 130);
  }

  function attemptLock() {
    if (!lockRetry.active) return;
    const canvas = getCanvas();
    if (!canvas) { clearLockRetry(); return; }
    if (document.pointerLockElement === canvas) { clearLockRetry(); return; }
    const mode = getState().mode;
    if (mode !== 'playing' && mode !== 'inside') { clearLockRetry(); return; }
    try {
      const p = canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => { scheduleLockRetry(); });
    } catch { scheduleLockRetry(); }
  }

  function requestLock() {
    const canvas = getCanvas();
    if (isTouchOn() || !canvas) return;
    if (document.pointerLockElement === canvas) return;
    clearLockRetry();
    lockRetry.active = true;
    // 2.6 s window: long enough to outlast the browser cooldown
    lockRetry.until = performance.now() + 2600;
    attemptLock();
  }

  return { clearLockRetry, releaseLock, scheduleLockRetry, attemptLock, requestLock };
}
