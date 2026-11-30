/* Demo GGC v02 — Navegación vertical tipo parallax en todas las láminas.
   - El título abre la lámina a pantalla completa con la indicación DESLIZA.
   - Al bajar, cada bloque (y sus tarjetas) aparece de a poco; al subir se deshace (ida y vuelta).
   - Separadores en movimiento entre bloques refuerzan la intención del desplazamiento.
   - El fondo gana profundidad. No agrega contenido: solo recompone lo que la lámina ya tiene.
   La lámina 2 conserva su versión propia (demo-ggc-l2.js). */
(() => {
  const SKIP = new Set(['cm-s02']);
  const VIEWS = '.cover,.v12-info,.v12-interactive,.quiz-view,.closing-view,.approved-intro';
  const ITEMS = '.flip-tile,[data-option],.closing-principle,.source-demography>.speech-reveal,.source-history>*,.source-balance>*,.quiz-actions,.v17-frame';
  const stage = document.getElementById('stage');
  const M = window.MotorMapuche;
  if (!stage || !M) return;
  const root = document.documentElement;
  const mobile = matchMedia('(max-width:760px)');
  const reducedQ = matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => reducedQ.matches || root.dataset.reducedMotion === 'true' || !!M.ui?.getPreferences?.().reducedMotion;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => 1 - Math.pow(1 - t, 3);
  let ctx = null, raf = 0;

  const slideId = () => { try { return M.getData().slides[M.getState().page]?.id; } catch { return null; } };

  function build() {
    const scene = stage.querySelector('.scene');
    if (!scene || scene.querySelector('.gf-scroller, .l2-scroller')) return;
    const view = scene.querySelector(VIEWS);
    if (!view) return;
    const kids = [...view.children];
    const hero = kids.find(k => k.matches('.v12-heading,.quiz-heading')) || kids[0];
    if (!hero) return;
    // La locución deja de ocultar bloques: el desplazamiento manda
    view.querySelectorAll('[data-reveal]').forEach(e => { e.removeAttribute('data-reveal'); e.removeAttribute('data-until'); e.classList.remove('waiting'); e.inert = false; });
    const scroller = document.createElement('div');
    scroller.className = 'gf-scroller';
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'group');
    scroller.setAttribute('aria-label', 'Contenido de la lámina. Desplázate hacia abajo para revisarlo');
    view.before(scroller);
    scroller.append(view);
    view.classList.add('gf-view');
    hero.classList.add('gf-hero');
    // Separadores entre bloques, alternando el lado para sugerir el movimiento
    const blocks = [];
    let side = 0;
    kids.filter(k => k !== hero).forEach(k => {
      const sep = document.createElement('span');
      sep.className = 'gf-sep ' + ['l', 'r', 'c'][side++ % 3];
      sep.setAttribute('aria-hidden', 'true');
      sep.innerHTML = '<span></span>';
      k.before(sep);
      k.classList.add('gf-block');
      const items = [...k.querySelectorAll(ITEMS)].filter(x => !x.closest('.gf-item'));
      items.forEach(x => x.classList.add('gf-item'));
      blocks.push({ el: k, sep, items });
    });
    const hint = document.createElement('span');
    hint.className = 'gf-hint'; hint.setAttribute('aria-hidden', 'true'); hint.innerHTML = '<i></i>Desliza';
    const rail = document.createElement('span');
    rail.className = 'gf-rail'; rail.setAttribute('aria-hidden', 'true'); rail.innerHTML = '<b></b>';
    scroller.append(hint, rail);
    ctx = { scroller, view, hero, blocks, hint, rail: rail.firstElementChild, cur: 0, h: 0 };
    document.body.classList.add('ggc-flow');
    // Quita el bloqueo por locución que el motor vuelve a aplicar
    ctx.mo = new MutationObserver(ms => ms.forEach(m => { if (m.target.inert && m.target.closest('.gf-scroller')) m.target.inert = false; }));
    ctx.mo.observe(view, { attributes: true, attributeFilter: ['inert'], subtree: true });
    scroller.addEventListener('scroll', kick, { passive: true });
    size();
  }

  function size() {
    if (!ctx) return;
    const { scroller, hero, view } = ctx;
    let h;
    if (mobile.matches) {
      scroller.style.setProperty('--gf-h', '0px');
      const r = scroller.getBoundingClientRect();
      const foot = document.querySelector('footer')?.offsetHeight || 0;
      const sup = document.querySelector('.support')?.offsetHeight || 0;
      h = Math.max(360, innerHeight - (r.top + scrollY) - foot - sup - 10);
    } else {
      const cs = getComputedStyle(stage);
      h = Math.max(300, stage.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0));
    }
    h = Math.round(h);
    ctx.h = h;
    scroller.style.setProperty('--gf-h', h + 'px');
    // El título queda centrado en la primera pantalla
    hero.style.marginTop = '0px'; hero.style.marginBottom = '0px';
    const hh = hero.offsetHeight;
    const pad = Math.max(0, (h - hh) / 2 - 10);
    hero.style.marginTop = pad + 'px';
    hero.style.marginBottom = Math.max(0, pad - 40) + 'px';
    view.style.setProperty('--gf-tail', Math.round(h * 0.14) + 'px');
    kick();
  }

  function frame() {
    raf = 0;
    if (!ctx || !ctx.scroller.isConnected) return teardown();
    const { scroller, hero, blocks, hint, rail, h } = ctx;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const target = scroller.scrollTop;
    ctx.cur += (target - ctx.cur) * 0.16;
    if (Math.abs(target - ctx.cur) < 0.3) ctx.cur = target;
    const y = ctx.cur, p = max > 0 ? clamp(y / max) : 0;
    // Título: se desplaza más lento (parallax) y se atenúa al salir
    const out = clamp(y / (h * 0.9));
    hero.style.transform = `translate3d(0,${(y * 0.32).toFixed(1)}px,0) scale(${(1 - out * 0.06).toFixed(4)})`;
    hero.style.opacity = (1 - out * 0.75).toFixed(3);
    // Bloques: entran desde abajo según su posición en pantalla
    for (const b of blocks) {
      const rel = b.el.offsetTop - y;
      const o = ease(clamp((h * 0.94 - rel) / (h * 0.36)));
      setReveal(b.el, o, 46);
      const so = ease(clamp((h * 1.0 - (b.sep.offsetTop - y)) / (h * 0.4)));
      b.sep.style.opacity = so.toFixed(3);
      const dx = ((b.sep.offsetTop - y) / h - 0.5) * (b.sep.classList.contains('r') ? -60 : 60);
      b.sep.style.transform = `translate3d(${dx.toFixed(1)}px,0,0) scaleX(${(0.25 + 0.75 * so).toFixed(3)})`;
      b.sep.style.transformOrigin = b.sep.classList.contains('r') ? '100% 50%' : b.sep.classList.contains('c') ? '50% 50%' : '0 50%';
      b.items.forEach((it, i) => {
        const oi = ease(clamp((h * 0.94 - rel - (i + 1) * h * 0.05) / (h * 0.34)));
        setReveal(it, oi, 30);
      });
    }
    hint.style.opacity = (1 - clamp(y / (h * 0.12))).toFixed(3);
    rail.style.transform = `scaleY(${p.toFixed(4)})`;
    root.style.setProperty('--l2-bs', (1.05 - 0.03 * p).toFixed(4));
    root.style.setProperty('--l2-bty', (-18 * p).toFixed(1) + 'px');
    if (ctx.cur !== target) kick();
  }
  // Al completarse se limpian las transformaciones (no interfieren con tarjetas que se voltean)
  function setReveal(el, o, dist) {
    if (o >= 0.999) { if (el.style.opacity !== '') { el.style.opacity = ''; el.style.transform = ''; el.style.filter = ''; } return; }
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translate3d(0,${((1 - o) * dist).toFixed(1)}px,0)`;
    el.style.filter = o < 0.98 ? `blur(${((1 - o) * 5).toFixed(2)}px)` : '';
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function teardown() {
    ctx?.mo?.disconnect();
    ctx = null;
    document.body.classList.remove('ggc-flow');
    if (!document.body.classList.contains('ggc-l2')) { root.style.removeProperty('--l2-bs'); root.style.removeProperty('--l2-bty'); }
  }

  function check() {
    if (ctx && !ctx.scroller.isConnected) teardown();
    const id = slideId();
    if (!id || SKIP.has(id) || isReduced()) { if (ctx) teardown(); return; }
    if (!ctx) build();
  }

  // La rueda sobre el avatar o los márgenes también recorre la lámina
  stage.addEventListener('wheel', e => {
    if (!ctx || ctx.scroller.contains(e.target)) return;
    const s = ctx.scroller, max = s.scrollHeight - s.clientHeight;
    if ((e.deltaY > 0 && s.scrollTop < max) || (e.deltaY < 0 && s.scrollTop > 0)) { s.scrollTop += e.deltaY; e.preventDefault(); }
  }, { passive: false });

  new MutationObserver(check).observe(stage, { childList: true, subtree: true });
  new ResizeObserver(() => size()).observe(stage);
  addEventListener('resize', size);
  check();
})();
