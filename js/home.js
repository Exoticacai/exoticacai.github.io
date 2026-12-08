/* Landing: menú de la semana abierto + dos botones. Una sola pantalla. */
(function () {
  'use strict';
  const { $, esc, money, fecha } = EA;
  EA.trackOnce('visita');
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-ev]'); if (a) EA.track(a.dataset.ev); });

  let dias = [], sel = 0;
  const hoyIso = () => EA.iso(new Date());

  function pintaPrecio(c) {
    const lanz = c.en_lanzamiento, base = '20 almuerzos de lunes a viernes';
    $('#precio').innerHTML = base.replace('20', c.almuerzos_plan) + ' · <b>' + money(c.precio_actual) + '</b>' + (lanz ? ' <s>' + money(c.precio_plan) + '</s>' : '') + '<br>' +
      (lanz ? 'Precio de lanzamiento hasta el ' + EA.fechaCorta(c.lanzamiento_hasta) + ' · ' : '') + 'IVA incluido';
  }
  function pintaDias(hoy) {
    $('#dias').innerHTML = dias.map((d, i) => '<button class="dia" role="tab" aria-selected="' + (i === sel) + '" data-i="' + i + '">' + esc(fecha(d.fecha)) + (d.fecha === hoy ? ' <i>hoy</i>' : '') + '</button>').join('');
    const s = $('.dia[aria-selected="true"]'); if (s && s.scrollIntoView) s.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
  function pintaPlato() {
    const d = dias[sel], el = $('#plato');
    el.innerHTML = '<img class="ph" src="' + esc(d.foto || '/assets/img/logo.webp') + '" alt="' + esc(d.nombre) + '" ' + (sel ? '' : 'fetchpriority="high"') + '>' +
      '<div class="vel"><h2>' + esc(d.nombre) + '</h2><div class="ing">' + (d.ingredientes || []).map((i) => '<span>' + esc(i) + '</span>').join('') + '</div></div>' +
      (dias.length > 1 ? '<button class="nav l" aria-label="Día anterior" data-n="-1">' + EA.icon('back') + '</button><button class="nav r" aria-label="Día siguiente" data-n="1">' + EA.icon('arrow') + '</button>' : '');
  }
  function ir(i, hoy) { sel = (i + dias.length) % dias.length; pintaDias(hoy); pintaPlato(); }

  function sinMenu(c) {
    $('#dias').innerHTML = '';
    $('#plato').innerHTML = '<div class="vacio"><img src="/assets/img/logo.webp" alt=""><h2>Estamos preparando el menú de la semana</h2><p>Escríbenos y te contamos qué cocinamos esta semana.</p>' +
      '<a class="btn btn-verde btn-sm" style="justify-self:center" target="_blank" rel="noopener" href="' + esc(EA.wa(c, 'Hola Exotic Açaí, quiero saber el menú de esta semana.')) + '">Preguntar por WhatsApp</a></div>';
  }

  $('#plato').innerHTML = '<div class="cargando-menu"></div>';
  Promise.all([EA.config(), EA.rpc('menu_publico', {})]).then(([c, menu]) => {
    pintaPrecio(c); EA.waFab(c);
    const hoy = c.hoy; dias = menu || [];
    if (!dias.length) return sinMenu(c);
    sel = Math.max(0, dias.findIndex((d) => d.fecha >= hoy)); pintaDias(hoy); pintaPlato();
    $('#dias').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { EA.track('menu_dia'); ir(+b.dataset.i, hoy); } });
    $('#plato').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) ir(sel + +b.dataset.n, hoy); });
    let x0 = null;
    $('#plato').addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    $('#plato').addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50 && dias.length > 1) ir(sel + (dx < 0 ? 1 : -1), hoy); });
  }).catch((e) => {
    $('#precio').textContent = '20 almuerzos de lunes a viernes';
    $('#plato').innerHTML = '<div class="vacio"><img src="/assets/img/logo.webp" alt=""><h2>No pudimos cargar el menú</h2><p>' + esc(EA.msg(e)) + '</p><a class="btn btn-verde btn-sm" style="justify-self:center" href="https://wa.me/593983139928">Escribir por WhatsApp</a></div>';
  });
})();
