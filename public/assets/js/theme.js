import { createPortal } from './portal.js';

/* Dark is the default. The head script restores a saved light preference. */
(() => {
  'use strict';

  const root = document.documentElement;
  const toggle = document.getElementById('theme');
  if (!toggle) return;

  const themeColor = document.querySelector('meta[name="theme-color"]');
  const key = 'theme';
  const colors = { dark: '#0B0D0E', light: '#F4F2EC' };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 920;
  let mode = root.classList.contains('light') ? 'light' : 'dark';
  let wanted = mode;
  let active;

  function paint(next) {
    const light = next === 'light';
    const label = light ? 'Switch to dark theme' : 'Switch to light theme';
    mode = next;
    root.classList.toggle('light', light);
    toggle.setAttribute('aria-checked', String(light));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    if (themeColor) themeColor.content = colors[next];
  }

  function interrupt() {
    if (!active) return;
    active.interrupted = true;
    active.portal?.stop();
    active.view?.skipTransition();
  }

  async function switchTheme() {
    if (active || wanted === mode) return;
    const next = wanted;
    document.dispatchEvent(new CustomEvent('portfolio:theme-change', { detail: next }));
    if (reducedMotion.matches || document.hidden) {
      paint(next);
      return;
    }

    const run = { portal: null, view: null, reveal: null, interrupted: false };
    active = run;
    let finished;
    try {
      const portal = createPortal({ mode: next, duration });
      run.portal = portal;
      if (!portal) {
        paint(next);
        return;
      }

      portal.canvas.className = 'theme-portal';
      document.body.append(portal.canvas);
      if (typeof document.startViewTransition !== 'function') {
        root.classList.add('theme-portal-fallback');
        paint(next);
        await portal.play();
        return;
      }

      root.style.setProperty('--portal-x', portal.x + 'px');
      root.style.setProperty('--portal-y', portal.y + 'px');
      root.style.setProperty('--portal-radius', '0px');
      root.style.setProperty('--portal-duration', (duration + 100) + 'ms');
      root.classList.add('theme-portal-native');
      run.view = document.startViewTransition(() => paint(next));
      finished = run.view.finished.catch(() => {});
      run.view.updateCallbackDone.catch(() => {});
      await run.view.ready;
      if (!run.interrupted) {
        const start = document.timeline.currentTime;
        const pseudoElement = '::view-transition-new(root)';
        // Animate the clip on the snapshot instead of changing a root style every frame.
        try {
          run.reveal = root.animate(portal.keyframes, { duration, pseudoElement, fill: 'both' });
          if (run.reveal.effect.pseudoElement === pseudoElement) run.reveal.startTime = start;
          else { run.reveal.cancel(); run.reveal = null; }
        } catch { run.reveal = null; }
        const syncClip = run.reveal ? undefined
          : radius => root.style.setProperty('--portal-radius', radius.toFixed(2) + 'px');
        await Promise.race([portal.play(syncClip, start), finished]);
      }
      run.view.skipTransition();
      await finished;
    } catch {
      run.view?.skipTransition();
      paint(next);
      await finished;
    } finally {
      run.reveal?.cancel();
      run.portal?.stop();
      run.portal?.canvas.remove();
      root.classList.remove('theme-portal-native', 'theme-portal-fallback');
      for (const name of ['x', 'y', 'radius', 'duration']) root.style.removeProperty('--portal-' + name);
      active = null;
      switchTheme();
    }
  }

  paint(mode);
  toggle.addEventListener('click', () => {
    wanted = wanted === 'light' ? 'dark' : 'light';
    try { localStorage.setItem(key, wanted); } catch { /* Session only. */ }
    switchTheme();
  });
  window.addEventListener('resize', interrupt, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
  reducedMotion.addEventListener?.('change', ({ matches }) => { if (matches) interrupt(); });
})();
