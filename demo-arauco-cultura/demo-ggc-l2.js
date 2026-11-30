/* Demo GGC v02 — Lámina 2 (cm-s02) con desplazamiento vertical tipo parallax.
   El alumno recorre la lámina hacia abajo: el título sube, el texto aprobado aparece por frases
   y el fondo gana profundidad. Al volver hacia arriba todo se deshace (ida y vuelta).
   No agrega contenido: usa el mismo título y el mismo texto en pantalla del guion. */
(() => {
  const SLIDE = 'cm-s02';
  const stage = document.getElementById('stage');
  const M = window.MotorMapuche;
  if (!stage || !M) return;
  const root = document.documentElement;
  const mobile = matchMedia('(max-width:760px)');
  const reducedQ = matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => reducedQ.matches || root.dataset.reducedMotion === 'true' || !!M.ui?.getPreferences?.().reducedMotion;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const KEYS = ['autoridades tradicionales', 'cosmovisión', 'historia', 'respeto mutuo', 'confianza'];
  let ctx = null, raf = 0;

  const onSlide = () => { try { const s = M.getState(); return M.getData().slides[s.page]?.id === SLIDE; } catch { return false; } };
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mark = t => { let h = esc(t); KEYS.forEach(k => { h = h.replace(new RegExp(`(^|[\\s,])(${k})(?=[\\s,.]|$)`, 'i'), '$1<em class="l2-k">$2</em>'); }); return h; };

  function build() {
    const scene = stage.querySelector('.scene');
    const content = scene?.querySelector('.avatar-slide-content');
    const intro = content?.querySelector('.approved-intro');
    if (!intro || content.querySelector('.l2-scroller')) return;
    const heading = intro.querySelector('.v12-heading');
    const lead = intro.querySelector('p.lead');
    if (!heading || !lead) return;
    const text = lead.textContent.trim();
    // Divide la frase aprobada en tres tramos sin cambiar una sola palabra
    const m = text.match(/^(.*?tradicionales)\s+(.*?construir)\s+(.*)$/);
    const parts = m ? m.slice(1) : [text];
    lead.classList.add('l2-lead');
    lead.setAttribute('aria-label', text);
    lead.innerHTML = parts.map(p => `<span class="l2-phrase" aria-hidden="true"><span>${mark(p)}</span></span>`).join(' ');
    const scroller = document.createElement('div');
    scroller.className = 'l2-scroller';
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'group');
    scroller.setAttribute('aria-label', 'Cultura Mapuche. Desplázate hacia abajo para revisar la lámina');
    scroller.innerHTML = '<div class="l2-track"><div class="l2-sticky"><div class="l2-title"></div></div></div><span class="l2-rail" aria-hidden="true"><b></b></span><span class="l2-hint" aria-hidden="true"><i></i>Desliza</span>';
    const sticky = scroller.querySelector('.l2-sticky');
    sticky.querySelector('.l2-title').append(heading);
    const sepA = document.createElement('span'); sepA.className = 'gf-sep l'; sepA.setAttribute('aria-hidden', 'true'); sepA.innerHTML = '<span></span>';
    const sepB = document.createElement('span'); sepB.className = 'gf-sep r'; sepB.setAttribute('aria-hidden', 'true'); sepB.innerHTML = '<span></span>';
    sticky.append(sepA, lead, sepB);
    intro.replaceChildren(scroller);
    ctx = { scroller, title: sticky.querySelector('.l2-title'), phrases: [...lead.querySelectorAll('.l2-phrase')], lead,
      seps: [sepA, sepB], hint: scroller.querySelector('.l2-hint'), rail: scroller.querySelector('.l2-rail b'), cur: 0, static: false };
    document.body.classList.add('ggc-l2');
    size();
    scroller.addEventListener('scroll', kick, { passive: true });
    kick();
  }

  function size() {
    if (!ctx) return;
    const { scroller } = ctx;
    scroller.style.setProperty('--l2-h', '0px');
    const r = scroller.getBoundingClientRect();
    let h;
    if (mobile.matches) {
      const foot = document.querySelector('footer')?.offsetHeight || 0;
      const sup = document.querySelector('.support')?.offsetHeight || 0;
      h = innerHeight - (r.top + scrollY) - foot - sup - 10;
    } else {
      const cs = getComputedStyle(stage);
      h = stage.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    }
    scroller.style.setProperty('--l2-h', Math.max(300, Math.round(h)) + 'px');
    ctx.static = isReduced();
    scroller.classList.toggle('l2-static', ctx.static);
    const last = ctx.seps[1];
    ctx.leadH = (last.offsetTop + last.offsetHeight) - (ctx.title.offsetTop + ctx.title.offsetHeight);
    kick();
  }

  function frame() {
    raf = 0;
    if (!ctx || !ctx.scroller.isConnected) return teardown();
    const { scroller, title, phrases, hint, rail } = ctx;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const target = max > 0 ? scroller.scrollTop / max : 0;
    if (ctx.static) { ctx.cur = 1; root.style.setProperty('--l2-bs', '1'); root.style.setProperty('--l2-bty', '0px'); return; }
    ctx.cur += (target - ctx.cur) * 0.14;
    if (Math.abs(target - ctx.cur) < 0.0005) ctx.cur = target;
    const p = ctx.cur;
    // 1) Título: centrado y grande al inicio; sube a su lugar mientras se recorre
    const t = ease(clamp(p / 0.28));
    title.style.transform = `translate3d(0,${((1 - t) * (ctx.leadH / 2 + 8)).toFixed(1)}px,0) scale(${(1.22 - 0.22 * t).toFixed(4)})`;
    // 2) Texto aprobado: aparece por tramos y se deshace al volver
    phrases.forEach((el, i) => {
      const o = ease(clamp((p - (0.24 + i * 0.2)) / 0.16));
      el.style.opacity = o.toFixed(3);
      el.style.filter = o < 1 ? `blur(${((1 - o) * 6).toFixed(2)}px)` : 'none';
      el.firstElementChild.style.transform = `translate3d(0,${((1 - o) * 26).toFixed(1)}px,0)`;
    });
    // Separadores: se extienden desde lados opuestos mientras se recorre
    ctx.seps.forEach((sp, i) => {
      const so = ease(clamp((p - (i ? 0.7 : 0.16)) / 0.18));
      sp.style.opacity = so.toFixed(3);
      sp.style.transformOrigin = i ? '100% 50%' : '0 50%';
      sp.style.transform = `translate3d(${((i ? -1 : 1) * (1 - so) * 40).toFixed(1)}px,0,0) scaleX(${(0.2 + 0.8 * so).toFixed(3)})`;
    });
    // 3) Indicaciones y riel de avance
    hint.style.opacity = (1 - clamp(p / 0.08)).toFixed(3);
    rail.style.transform = `scaleY(${p.toFixed(4)})`;
    // 4) Fondo con profundidad
    root.style.setProperty('--l2-bs', (1.05 - 0.03 * p).toFixed(4));
    root.style.setProperty('--l2-bty', (-18 * p).toFixed(1) + 'px');
    if (ctx.cur !== target) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function teardown() {
    ctx = null;
    document.body.classList.remove('ggc-l2');
    root.style.removeProperty('--l2-bs'); root.style.removeProperty('--l2-bty');
  }

  function check() {
    if (ctx && !ctx.scroller.isConnected) teardown();
    if (onSlide()) build(); else if (ctx) teardown();
  }

  // La rueda sobre el avatar o márgenes de la lámina también recorre la lámina 2
  stage.addEventListener('wheel', e => {
    if (!ctx || ctx.static || ctx.scroller.contains(e.target)) return;
    const s = ctx.scroller, max = s.scrollHeight - s.clientHeight;
    if ((e.deltaY > 0 && s.scrollTop < max) || (e.deltaY < 0 && s.scrollTop > 0)) { s.scrollTop += e.deltaY; e.preventDefault(); }
  }, { passive: false });

  new MutationObserver(check).observe(stage, { childList: true, subtree: true });
  new ResizeObserver(() => size()).observe(stage);
  addEventListener('resize', size);
  reducedQ.addEventListener?.('change', size);
  new MutationObserver(size).observe(root, { attributes: true, attributeFilter: ['data-reduced-motion', 'class'] });
  check();
})();
