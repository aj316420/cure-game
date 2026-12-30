// Keep one owner for a drag. A second finger, mouse hover or a lifted
// unrelated pointer must never move the couple or end the first hold.
export function bindControls(game, { enabled, start, move, end, unlock }) {
  let owner = null, touchOwner = false;
  const button = e => e.target.closest?.('button');
  function down(e, id, x) {
    if (!enabled() || button(e) || owner !== null) return;
    if (e.cancelable) e.preventDefault();
    owner = id; touchOwner = e.pointerType === 'touch';
    start(x);
  }
  function up(id, cancelled) {
    if (owner === null || owner !== id) return;
    owner = null;
    end(cancelled);
  }
  function reset() {
    const id = owner;
    owner = null;
    try { if (id !== null && game.hasPointerCapture?.(id)) game.releasePointerCapture(id); } catch {}
  }
  if (window.PointerEvent) {
    game.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.isPrimary === false) return;
      down(e, e.pointerId, e.clientX);
      if (owner === e.pointerId) {
        try { game.setPointerCapture(e.pointerId); } catch {}
      }
    });
    // Window listeners also cover browsers where capture fails.
    window.addEventListener('pointermove', e => {
      if (e.pointerId !== owner) return;
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) up(owner, true);
      else move(e.clientX);
    });
    window.addEventListener('pointerup', e => up(e.pointerId, false));
    window.addEventListener('pointercancel', e => up(e.pointerId, true));
    game.addEventListener('lostpointercapture', e => {
      // A child may lose implicit capture when it transfers to the game.
      if (e.target === game || !game.hasPointerCapture?.(e.pointerId)) up(e.pointerId, true);
    });
    // Some embedded browsers omit pointerup on an interrupted gesture.
    // Only the last lifted finger can rescue a missing release.
    for (const name of ['touchend', 'touchcancel']) {
      game.addEventListener(name, e => {
        if (touchOwner && !e.touches.length) up(owner, name === 'touchcancel');
        if (name === 'touchend') unlock();
      }, { passive: true });
    }
  } else {
    // Older touch browsers may also synthesize mouse events after a tap.
    let lastTouch = -Infinity;
    const changed = e => Array.from(e.changedTouches).find(t => t.identifier === owner);
    game.addEventListener('touchstart', e => {
      lastTouch = performance.now();
      const t = e.changedTouches[0];
      if (t) down(e, t.identifier, t.clientX);
    }, { passive: false });
    game.addEventListener('touchmove', e => {
      const t = changed(e);
      if (t) { if (e.cancelable) e.preventDefault(); move(t.clientX); }
    }, { passive: false });
    for (const name of ['touchend', 'touchcancel']) {
      window.addEventListener(name, e => {
        lastTouch = performance.now();
        if (changed(e)) up(owner, name === 'touchcancel');
      }, { passive: true });
    }
    game.addEventListener('mousedown', e => {
      if (e.button === 0 && performance.now() - lastTouch > 800) down(e, 'mouse', e.clientX);
    });
    window.addEventListener('mousemove', e => {
      if (owner === 'mouse') e.buttons & 1 ? move(e.clientX) : up(owner, true);
    });
    window.addEventListener('mouseup', () => up('mouse', false));
  }
  game.addEventListener('contextmenu', e => { if (enabled() && !button(e)) e.preventDefault(); });
  return reset;
}
