/* Demo GGC v0.1 — ajuste exacto de la lámina al escenario (sin desplazamiento interno).
   En pantallas de escritorio/tableta (>760 px) si la lámina es más alta que el escenario
   se reduce proporcionalmente con `zoom` (mínimo 62 %). En móvil la página se desplaza de forma natural. */
(() => {
  const stage = document.getElementById('stage');
  if (!stage) return;
  const mobile = matchMedia('(max-width:760px)');
  let raf = 0, busy = false, observed = null;
  const ro = new ResizeObserver(() => { if (!busy) request(); });

  function fit() {
    const scene = stage.querySelector('.scene');
    if (!scene) return;
    if (observed !== scene) { if (observed) ro.unobserve(observed); ro.observe(scene); observed = scene; }
    busy = true;
    if (mobile.matches) { scene.style.zoom = ''; stage.style.overflowY = ''; busy = false; return; }
    if (scene.querySelector('.l2-scroller, .gf-scroller')) { scene.style.zoom = ''; stage.scrollTop = 0; busy = false; return; }  // lámina 2: desplazamiento propio
    scene.style.zoom = '';
    const avail = stage.clientHeight;
    let need = stage.scrollHeight;
    if (need > avail + 1) {
      let z = avail / need;
      for (let i = 0; i < 4 && need > avail + 1; i++) {
        scene.style.zoom = Math.max(0.62, z).toFixed(4);
        need = stage.scrollHeight;
        z = z * avail / need;
      }
    }
    stage.scrollTop = 0;
    requestAnimationFrame(() => { busy = false; });
  }
  const request = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };

  // Alto real del pie para posicionar los subtítulos sobre los controles fijos en móvil
  const footer = document.querySelector('footer');
  if (footer) new ResizeObserver(() => document.documentElement.style.setProperty('--ggc-footer-h', footer.offsetHeight + 'px')).observe(footer);

  new MutationObserver(request).observe(stage, { childList: true });
  new ResizeObserver(request).observe(stage);
  addEventListener('resize', request);
  mobile.addEventListener?.('change', request);
  document.fonts?.ready.then(request);
  request();
})();

/* v02 — Pantalla completa dentro del landing: el botón amplía el visor del demo (no solo el iframe).
   1) Pide pantalla completa del iframe desde la página contenedora (mismo origen).
   2) Si el navegador lo impide, maximiza el diálogo del landing a toda la ventana. */
(() => {
  const b = document.getElementById('fullscreen');
  let frame = null;
  try { frame = window.frameElement; } catch { frame = null; }
  if (!b || !frame) return;               // fuera del landing se mantiene el comportamiento propio del curso
  const pdoc = frame.ownerDocument;
  const dlg = frame.closest('dialog');
  const fsEl = () => pdoc.fullscreenElement || pdoc.webkitFullscreenElement || null;
  const isOn = () => !!fsEl() || !!dlg?.classList.contains('max');
  const paint = () => {
    const on = isOn();
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
    b.title = on ? 'Salir de pantalla completa' : 'Pantalla completa';
    document.documentElement.classList.remove('modo-inmersivo-v16');
    setTimeout(() => dispatchEvent(new Event('resize')), 60);
  };
  async function enter() {
    const target = dlg || frame;
    const req = target.requestFullscreen || target.webkitRequestFullscreen;
    let ok = false;
    if (req) {
      try { await Promise.race([Promise.resolve(req.call(target)), new Promise(r => setTimeout(r, 900))]); ok = !!fsEl(); } catch { ok = false; }
    }
    if (!ok && dlg) dlg.classList.add('max');
    paint();
  }
  function exit() {
    if (fsEl()) (pdoc.exitFullscreen || pdoc.webkitExitFullscreen)?.call(pdoc);
    dlg?.classList.remove('max');
    paint();
  }
  b.onclick = e => { e.preventDefault(); isOn() ? exit() : enter(); };
  pdoc.addEventListener('fullscreenchange', paint);
  pdoc.addEventListener('webkitfullscreenchange', paint);
  dlg?.addEventListener('close', () => { dlg.classList.remove('max'); });
  paint();
})();
