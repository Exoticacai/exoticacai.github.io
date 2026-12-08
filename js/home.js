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
  function pintaPrecio(c) {
    const lanz = c.en_lanzamiento; let quedan = '';
    if (lanz && c.lanzamiento_hasta) { const n = Math.round((new Date(c.lanzamiento_hasta + 'T12:00:00') - new Date(c.hoy + 'T12:00:00')) / 864e5); if (n >= 0) quedan = n === 0 ? 'Último día' : 'Quedan ' + n + (n === 1 ? ' día' : ' días'); }
    $('#precio').innerHTML = '<div class="pc-l"><b>' + money(c.precio_actual) + '</b>' + (lanz ? '<s>' + money(c.precio_plan) + '</s>' : '') + '</div>' +
      '<div class="pc-r"><strong>' + c.almuerzos_plan + ' almuerzos</strong><span>de lunes a viernes · IVA incluido</span></div>' +
      (lanz ? '<div class="pc-b">' + EA.icon('star') + '<span>Lanzamiento' + (quedan ? ' · ' + quedan : '') + '</span></div>' : '');
    $('#perks').innerHTML = [['bag', 'Envase incluido'], ['truck', 'Delivery incluido hasta ' + c.radio_incluido_km + ' km'], ['store', 'Local, retiro o delivery'], ['check', 'Cancela cuando quieras']]
      .map((p) => '<li>' + EA.icon(p[0]) + '<span>' + p[1] + '</span></li>').join('');
  }
  function pintaDias(hoy) {
    $('#dias').innerHTML = dias.map((d, i) => '<button class="dia" role="tab" aria-selected="' + (i === sel) + '" data-i="' + i + '">' + esc(fecha(d.fecha)) + (d.fecha === hoy ? ' <i>hoy</i>' : '') + '</button>').join('');
    const s = $('.dia[aria-selected="true"]'), bar = $('#dias'); if (s && bar) bar.scrollTo({ left: s.offsetLeft - bar.clientWidth / 2 + s.clientWidth / 2, behavior: 'smooth' });
  }
  function pintaPlato() {
    const d = dias[sel], el = $('#plato'), esHoy = d.fecha === hoyStr, p = d.fecha.split('-');
    const dd = new Date(d.fecha + 'T12:00:00'), dnom = dd.toLocaleDateString('es-EC', { weekday: 'long' });
    el.innerHTML = '<img class="ph" src="' + esc(d.foto || '/assets/img/logo.webp') + '" alt="' + esc(d.nombre) + '" ' + (sel ? '' : 'fetchpriority="high"') + '>' +
      (dias.length > 1 ? '<div class="seg" aria-hidden="true">' + dias.map((_, i) => '<i class="' + (i < sel ? 'ok' : i === sel ? 'cur' + (auto ? ' run' : ' ok') : '') + '"></i>').join('') + '</div>' : '') +
      '<div class="dtag"><b>' + (+p[2]) + '</b><span>' + esc(dnom) + (esHoy ? ' · hoy' : '') + '</span></div>' +
      '<div class="vel"><h2>' + esc(d.nombre) + '</h2><div class="ing">' + (d.ingredientes || []).map((i) => '<span>' + esc(i) + '</span>').join('') + '</div>' +
      '<p class="quita">' + EA.icon('leaf') + ' ¿Algo no te gusta? Lo quitas al final del pedido.</p></div>' +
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
    $('#precio').innerHTML = '<div class="pc-r"><strong>20 almuerzos</strong><span>de lunes a viernes</span></div>';
    $('#plato').innerHTML = '<div class="vacio"><img src="/assets/img/logo.webp" alt=""><h2>No pudimos cargar el menú</h2><p>' + esc(EA.msg(e)) + '</p><a class="btn btn-verde btn-sm" style="justify-self:center" href="https://wa.me/593983139928">Escribir por WhatsApp</a></div>';
  });
})();
