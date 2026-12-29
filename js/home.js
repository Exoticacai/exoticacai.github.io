/* Landing: menú de la semana abierto + dos botones. Una sola pantalla. */
(function () {
  'use strict';
  const { $, esc, money, fecha } = EA;
  EA.trackOnce('visita');
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-ev]'); if (a) EA.track(a.dataset.ev); });

  let dias = [], sel = 0;
  const hoyIso = () => EA.iso(new Date());

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let auto = !reduce, hoyStr = '';
  const FOTO = (d) => esc(d.foto || '/assets/img/logo.webp');
  function pintaPrecio(c) {
    $('#precio').innerHTML = 'Plan mensual de ' + c.almuerzos_plan + ' almuerzos, lunes a viernes · desde ' + money(c.precio_actual) + ' · IVA incluido' + (c.delivery_activo === false ? ' · delivery suspendido por ahora' : '') + ' · <a href="/mi-menu.html">Mi menú</a> · <a class="by33r" href="https://33rec.github.io/?utm_source=exotic-acai" target="_blank" rel="noopener" style="--by33r-color:#82AB5F"><span>powered by</span> <b>33r</b></a>';
    EA.rpc('resenas_publicas', { p_limite: 1 }).then((r) => { const k = $('#precio .by33r'); if (r && r.total > 0 && k) k.insertAdjacentHTML('beforebegin', '<a href="/resenas.html">★ ' + String(r.promedio).replace('.', ',') + ' (' + r.total + ' reseñas)</a> · '); }).catch(() => {});
  }
  function pintaDias(hoy) {
    $('#dias').innerHTML = dias.map((d, i) => '<button class="dia" role="tab" aria-selected="' + (i === sel) + '" data-i="' + i + '" aria-label="' + esc(fecha(d.fecha) + ': ' + d.nombre) + '"><img src="' + FOTO(d) + '" alt="" loading="lazy"><span>' + esc(fecha(d.fecha)) + (d.fecha === hoy ? ' · hoy' : '') + '</span></button>').join('');
    const s = $('.dia[aria-selected="true"]'), bar = $('#dias'); if (s && bar) bar.scrollTo({ left: s.offsetLeft - bar.clientWidth / 2 + s.clientWidth / 2, behavior: 'smooth' });
  }
  function pintaPlato() {
    const d = dias[sel], el = $('#plato'), esHoy = d.fecha === hoyStr;
    const dd = new Date(d.fecha + 'T12:00:00'), dnom = dd.toLocaleDateString('es-EC', { weekday: 'long' });
    el.innerHTML = '<img class="ph" src="' + FOTO(d) + '" alt="' + esc(d.nombre) + '" ' + (sel ? '' : 'fetchpriority="high"') + '>' +
      (dias.length > 1 ? '<div class="seg" aria-hidden="true">' + dias.map((_, i) => '<i class="' + (i < sel ? 'ok' : i === sel ? 'cur' + (auto ? ' run' : ' ok') : '') + '"></i>').join('') + '</div>' : '') +
      '<div class="vel"><p class="dnom">' + esc(dnom) + ' ' + dd.getDate() + (esHoy ? ' · hoy' : '') + '</p><h2>' + esc(d.nombre) + '</h2><p class="ing">' + (d.ingredientes || []).map(esc).join(' · ') + '</p></div>' +
      (dias.length > 1 ? '<button class="nav l" aria-label="Día anterior" data-n="-1">' + EA.icon('back') + '</button><button class="nav r" aria-label="Día siguiente" data-n="1">' + EA.icon('arrow') + '</button>' : '');
    const run = $('.seg .run', el); if (run) run.addEventListener('animationend', () => { if (auto) ir(sel + 1); }, { once: true });
  }
  function ir(i, manual) { if (manual) auto = false; sel = (i + dias.length) % dias.length; pintaDias(hoyStr); pintaPlato(); }

  function sinMenu(c) {
    $('#dias').innerHTML = '';
    $('#plato').innerHTML = '<div class="vacio"><img src="/assets/img/logo.webp" alt=""><h2>Estamos preparando el menú de la semana</h2><p>Escríbenos y te contamos qué cocinamos esta semana.</p>' +
      '<a class="btn btn-verde btn-sm" style="justify-self:center" target="_blank" rel="noopener" href="' + esc(EA.wa(c, 'Hola Exotic Açaí, quiero saber el menú de esta semana.')) + '">Preguntar por WhatsApp</a></div>';
  }

  $('#plato').innerHTML = '<div class="cargando-menu"></div>';
  Promise.all([EA.config(), EA.rpc('menu_publico', {})]).then(([c, menu]) => {
    pintaPrecio(c); EA.waFab(c);
    const hoy = c.hoy; hoyStr = hoy; dias = menu || [];
    if (!dias.length) return sinMenu(c);
    sel = Math.max(0, dias.findIndex((d) => d.fecha >= hoy)); pintaDias(hoy); pintaPlato();
    $('#dias').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { EA.track('menu_dia'); ir(+b.dataset.i, true); } });
    $('#plato').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) ir(sel + +b.dataset.n, true); });
    let x0 = null;
    $('#plato').addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    $('#plato').addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50 && dias.length > 1) ir(sel + (dx < 0 ? 1 : -1), true); });
  }).catch((e) => {
    $('#precio').textContent = '20 almuerzos de lunes a viernes';
    $('#plato').innerHTML = '<div class="vacio"><img src="/assets/img/logo.webp" alt=""><h2>No pudimos cargar el menú</h2><p>' + esc(EA.msg(e)) + '</p><a class="btn btn-verde btn-sm" style="justify-self:center" href="https://wa.me/593998501357">Escribir por WhatsApp</a></div>';
  });
})();
