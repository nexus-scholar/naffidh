(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const plans = new Map([
    ['experiment', [['input', 0, 220], ['in-path', 90, 300], ['core', 340, 270], ['out-path', 550, 300], ['output', 800, 240]]],
    ['reveal', [['out-path', 0, 320], ['output', 260, 260], ['record', 490, 240]]],
    ['read', [['input', 0, 230], ['in-path', 90, 340]]],
    ['compute', [['core', 0, 340]]],
    ['write', [['out-path', 0, 340], ['output', 280, 260]]],
    ['predict', [['prediction', 0, 360]]],
    ['open', [['core', 0, 380]]],
    ['notebook', [['definition', 0, 420]]],
  ]);
  let active;

  function cancel() {
    if (!active) return;
    const run = active;
    active = undefined;
    run.timeline.cancel();
    for (const restore of run.restorations) restore();
  }

  function emphasis(element, restorations) {
    const { style } = element;
    const original = style.getPropertyValue('filter');
    const priority = style.getPropertyPriority('filter');
    const hadStyle = element.hasAttribute('style');
    const computed = getComputedStyle(element).filter;
    const base = computed === 'none' ? '' : `${computed} `;

    function restore() {
      if (original) style.setProperty('filter', original, priority);
      else style.removeProperty('filter');
      if (!hadStyle && element.getAttribute('style') === '') element.removeAttribute('style');
    }

    restorations.push(restore);
    return (progress) => {
      if (progress === 0 || progress === 1) {
        restore();
        return;
      }
      const strength = Math.sin(Math.PI * progress);
      const accent = `drop-shadow(0 0 ${6 * strength}px rgb(167 111 31 / ${0.52 * strength}))`;
      style.setProperty('filter', base + accent, priority);
    };
  }

  function signal(path, restorations) {
    const geometry = path.getAttribute('d');
    if (!geometry || typeof path.getTotalLength !== 'function') return;
    const length = path.getTotalLength();
    if (!Number.isFinite(length) || length <= 0) return;

    const start = path.getPointAtLength(0);
    const end = path.getPointAtLength(length);
    const matrix = path.getScreenCTM();
    const deltaX = matrix
      ? matrix.a * (end.x - start.x) + matrix.c * (end.y - start.y)
      : end.x - start.x;

    // Paint a moving accent over the existing arrow, leaving its stroke and arrowhead intact.
    const overlay = document.createElementNS(path.namespaceURI, 'path');
    overlay.setAttribute('d', geometry);
    if (path.hasAttribute('transform')) overlay.setAttribute('transform', path.getAttribute('transform'));
    overlay.setAttribute('aria-hidden', 'true');
    const { style } = overlay;
    const segment = length * 0.28;
    style.fill = 'none';
    style.stroke = 'var(--lesson-motion-signal, #d29a3f)';
    style.strokeWidth = getComputedStyle(path).strokeWidth;
    style.vectorEffect = getComputedStyle(path).vectorEffect;
    style.strokeLinecap = 'butt';
    style.strokeDasharray = `${segment} ${length}`;
    style.markerStart = style.markerMid = style.markerEnd = 'none';
    style.pointerEvents = 'none';

    function paint(progress) {
      const alongPath = deltaX > 0 ? 1 - progress : progress;
      style.strokeDashoffset = String(segment - (length + segment) * alongPath);
    }

    paint(0);
    path.after(overlay);
    restorations.push(() => overlay.remove());
    return paint;
  }

  function play(host, kind) {
    cancel();
    const plan = plans.get(kind);
    if (!plan || !host || reducedMotion.matches || !window.anime?.createTimeline) return;

    const restorations = [];
    const timeline = window.anime.createTimeline({
      autoplay: false,
      onComplete: () => {
        if (active?.timeline === timeline) cancel();
      },
    });

    for (const [role, delay, duration] of plan) {
      const element = host.querySelector(`[data-motion="${role}"]`);
      if (!element) continue;
      const paint = role.endsWith('-path') ? signal(element, restorations) : emphasis(element, restorations);
      if (!paint) continue;

      const cue = { progress: 0 };
      timeline.add(cue, {
        progress: 1,
        duration,
        ease: 'linear',
        onUpdate: () => {
          if (active?.timeline === timeline) paint(cue.progress);
        },
      }, delay);
    }

    if (restorations.length) {
      active = { timeline, restorations };
      timeline.play();
    }
  }

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) cancel();
  });
  window.LessonMotion = { play, cancel };
}());
