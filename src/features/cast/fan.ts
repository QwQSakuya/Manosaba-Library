// Continuous position keeps the two ends of the fan connected during a drag.
export function mountFan(rack: HTMLElement, initial: number, select: (n: number) => void, animate: boolean) {
  const cards = Array.from(rack.querySelectorAll('button'));
  const count = cards.length;
  const wrap = (n: number) => (n % count + count) % count;
  const distance = (n: number) => wrap(n + count / 2) - count / 2;
  const listeners = new AbortController();
  const { signal } = listeners;
  const started = performance.now();
  let position = initial;
  let goal = initial;
  let active = initial;
  let last = started;
  let programmatic=false;
  let frame = 0;
  let width = 1;
  let spacing = 1;
  let hover = 0;
  let tilt = 0;
  let wheeling = false;
  let suppressClick = false;
  let drag: {
    id: number; startX: number; startPosition: number;
    lastX: number; lastTime: number; speed: number;
  } | null = null;

  function wake() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function draw(now: number) {
    frame = 0;
    const dt = now-last>100 ? 16 : Math.max(0, Math.min(48, now - last));
    last = now;
    const elapsed = Math.min(1, Math.max(0, (now - started) / 990));
    const spread = animate ? 1 - (1 - elapsed) ** 4 : 1;
    // The open dossier belongs to the face that was selected at click time.
    if (document.querySelector('dialog[open]')) {
      goal = position = programmatic ? goal : Math.round(position);
      hover = tilt = 0;
      drag = null;
    }
    programmatic=false;
    const decay = drag ? 20 : wheeling ? 78 : 94;
    position += (goal - position) * (1 - Math.exp(-dt / decay));
    tilt += (hover - tilt) * (1 - Math.exp(-dt / 85));
    if (!animate || Math.abs(goal - position) < .003) {
      position = goal;
      wheeling = false;
    }
    if (!animate || Math.abs(tilt - hover) < .005) tilt = hover;
    const nearest = wrap(Math.round(position));
    if (nearest !== active) {
      if (document.activeElement === cards[active]) cards[nearest].focus({ preventScroll: true });
      active = nearest;
      select(active);
    }
    cards.forEach((card, i) => {
      const delta = distance(i - position);
      const away = Math.abs(delta);
      const focus = Math.max(0, 1 - away);
      const k = delta * spread;
      const visibility=away>6.2?'hidden':'visible';
      if(card.style.visibility!==visibility) card.style.visibility=visibility;
      if(visibility==='hidden') return;
      const z=String(100-Math.round(away*2));
      if(card.style.zIndex!==z) card.style.zIndex=z;
      const x = k * spacing * (1 - .015 * Math.abs(k));
      const y = width * (.105 * Math.abs(k) + .014 * k * k + .38 * (1 - spread) - focus * tilt * .035);
      const angle = k * 8 - (1 - spread) * 13 + focus * tilt * 1.6;
      const scale = 1 - .105 * Math.min(away, 1) - .031 * Math.max(away - 1, 0)
        - .14 * (1 - spread) + focus * tilt * .028;
      card.style.transform = `translate(-50%, -50%) translate3d(${x}px,${y}px,0) rotate(${angle}deg) scale(${scale})`;
    });
    if (spread < 1 || position !== goal || tilt !== hover) wake();
  }
  function resize() {
    width = cards[0].offsetWidth;
    spacing = width * Math.min(.95, Math.max(.71, rack.clientWidth / (width * 6.15)));
    wake();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(rack);
  resize();

  function step(amount: number) {
    if (drag) return;
    hover = 0;
    wheeling = false;
    goal = Math.round(goal) + amount;
    wake();
  }
  function choose(index: number) {
    programmatic=true;
    step(distance(index - Math.round(goal)));
  }
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  }, { signal });

  let previousWheel = -Infinity;
  let previousStep = -Infinity;
  let direction = 0;
  let accumulated = 0;
  // Keep the same cadence as the theatre. Anchor each tick to the target,
  // so the next notch can arrive while the previous turn is still easing.
  (rack.parentElement ?? rack).addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey || drag || document.querySelector('dialog[open]')) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    event.preventDefault();
    const sign = Math.sign(delta);
    const reversed = direction !== sign;
    if (event.timeStamp - previousWheel > 140 || reversed) accumulated=0;
    direction = sign;
    previousWheel = event.timeStamp;
    accumulated += delta * (event.deltaMode ? 34 : 1);
    if (Math.abs(accumulated)<52 || (!reversed && event.timeStamp-previousStep<95)) return;
    previousStep=event.timeStamp;
    accumulated=0;
    const base = reversed || Math.abs(goal-position)>1.4 ? Math.round(position) : goal;
    goal = base + sign;
    hover=0;
    wheeling=true;
    wake();
  }, { passive: false, signal });

  rack.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    suppressClick = false;
    wheeling = false;
    hover = 0;
    drag = {
      id: event.pointerId, startX: event.clientX, startPosition: position,
      lastX: event.clientX, lastTime: event.timeStamp, speed: 0,
    };
  }, { signal });

  rack.addEventListener('pointermove', event => {
    if (!drag) {
      hover = Number(!wheeling && animate && event.pointerType === 'mouse' &&
        event.target instanceof Element && !!event.target.closest('.selected'));
      if (hover !== tilt) wake();
      return;
    }
    if (event.pointerId !== drag.id) return;
    const delta = event.clientX - drag.startX;
    if (!suppressClick && Math.abs(delta) < 6) return;
    if (!suppressClick) rack.setPointerCapture(event.pointerId);
    suppressClick = true;
    drag.speed = (event.clientX - drag.lastX) / Math.max(8, event.timeStamp - drag.lastTime);
    drag.lastX = event.clientX;
    drag.lastTime = event.timeStamp;
    goal = drag.startPosition - delta / spacing;
    wake();
  }, { signal });

  function release(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    if (suppressClick) {
      const flick = event.type === 'pointerup' && event.timeStamp - drag.lastTime < 80
        ? Math.min(1.45, Math.max(-1.45, drag.speed * 110 / width)) : 0;
      goal = Math.round(goal - flick);
      wake();
    }
    drag = null;
  }
  window.addEventListener('pointerup', release, { signal });
  window.addEventListener('pointercancel', release, { signal });
  rack.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) event.stopPropagation();
    suppressClick = false;
  }, { capture: true, signal });

  return {
    step, choose,
    dispose() {
      listeners.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
