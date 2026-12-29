(function () {
  'use strict';
  const { $, $$, esc, money, icon } = EA;
  EA.trackOnce('info');
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-ev]'); if (a) EA.track(a.dataset.ev); });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function reveal() {
    const els = $$('.rv'); if (!('IntersectionObserver' in window) || reduce) return els.forEach((e) => e.classList.add('in'));
    const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .15 });
    els.forEach((e) => io.observe(e));
  }
  function countUp(el, to, fmt) {
    if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), d = 900; (function f(t) { const k = Math.min(1, (t - t0) / d); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
  }

  EA.config().then((c) => {
    EA.waFab(c);
    const n = c.almuerzos_plan, r = c.radio_incluido_km, lanz = c.en_lanzamiento, rg = c.rangos || [];
    const por = c.delivery_cobro === 'mensual' ? ' al mes' : ' por entrega';
    const dOn = c.delivery_activo !== false;
    const ahorro = Math.round((c.precio_prueba * n - c.precio_actual) * 100) / 100;
    let quedan = null; if (lanz && c.lanzamiento_hasta) { quedan = Math.round((new Date(c.lanzamiento_hasta + 'T12:00:00') - new Date(c.hoy + 'T12:00:00')) / 864e5); if (quedan < 0) quedan = null; }

    /* Hero: cifras animadas */
    $('#stats').innerHTML = '<div class="st"><b data-n="' + n + '">0</b><span>almuerzos al mes</span></div><div class="st"><b data-n="' + c.precio_actual + '" data-m="1">0</b><span>' + (lanz ? 'precio lanzamiento' : 'todo incluido') + '</span></div><div class="st"><b>0</b><span>permanencia mínima</span></div>';
    $$('#stats b[data-n]').forEach((b) => countUp(b, +b.dataset.n, b.dataset.m ? (v) => String(Math.round(v)) : (v) => String(Math.round(v))));

    /* Modalidades interactivas */
    const modos = [
      { id: 'local', ic: 'store', t: 'En el local', d: 'Come aquí, recién servido.', det: () => '<h3>' + icon('store') + ' Come en el local</h3><p>Ven a ' + esc(c.direccion) + (c.horario_local ? '.<br><b>Horario:</b> ' + esc(c.horario_local) : '') + '</p><ul class="mini"><li>' + icon('check') + 'Sin costo extra</li><li>' + icon('check') + 'Cupo limitado: máximo ' + (c.aforo_local || 8) + ' almuerzos por día</li></ul>' },
      { id: 'retiro', ic: 'bag', t: 'Para retirar', d: 'Pasa y llévatelo.', det: () => '<h3>' + icon('bag') + ' Retira tu almuerzo</h3><p>Pasa por el local, lo tenemos listo en nuestro envase.</p><ul class="mini"><li>' + icon('check') + 'Envase nuestro, ya incluido</li><li>' + icon('check') + 'No usamos envases traídos de casa</li><li>' + icon('check') + 'Sin costo extra</li></ul>' },
      { id: 'delivery', ic: 'truck', t: 'Delivery', d: dOn ? 'Te lo llevamos.' : 'Suspendido por ahora.', det: () => deliveryHTML() }];
    function deliveryHTML() {
      if (!dOn) return '<h3>' + icon('truck') + ' Delivery suspendido</h3><p>Por la escasez de gasolina en la ciudad, por ahora no hacemos entregas a domicilio. Puedes <b>comer en el local</b> o <b>retirar tu almuerzo</b>, con envase incluido. Te avisaremos cuando volvamos a llevarlo a tu casa.</p>';
      const max = rg.length ? rg[rg.length - 1].hasta_km : Math.max(r + 4, 6);
      return '<h3>' + icon('truck') + ' Te lo llevamos</h3><p>Hasta <b>' + r + ' km</b> del local va incluido. Más lejos, se suma un costo según la distancia en línea recta.</p>' +
        '<div class="sim"><div class="sim-top"><span>Mi casa está a</span><output id="km-out">' + r + ' km</output></div>' +
        '<input type="range" id="km" min="0.5" max="' + max + '" step="0.5" value="' + r + '" aria-label="Distancia en kilómetros"><div class="sim-scale"><span>0 km</span><span>' + max + ' km</span></div>' +
        '<div class="sim-res" id="km-res"></div></div>';
    }
    function simCosto(km) {
      if (km <= r) return { t: 'Incluido', s: 'Sin costo extra de delivery', ok: true };
      if (!rg.length) return { t: 'Se calcula al pedir', s: 'Pon tu ubicación en el mapa y te lo mostramos antes de confirmar', ok: false };
      const x = rg.find((y) => km <= y.hasta_km); if (!x) return { t: 'Consúltanos', s: 'Estás un poco lejos: escríbenos por WhatsApp', ok: false };
      return { t: '+' + money(x.costo, true), s: x.costo ? por.trim() : '', ok: false };
    }
    function pintaSim() {
      const k = $('#km'); if (!k) return; const km = +k.value, x = simCosto(km); $('#km-out').textContent = km.toString().replace('.', ',') + ' km';
      $('#km-res').className = 'sim-res' + (x.ok ? ' ok' : ''); $('#km-res').innerHTML = '<b>' + x.t + '</b><span>' + esc(x.s) + '</span>';
      k.style.setProperty('--p', ((km - k.min) / (k.max - k.min) * 100) + '%');
    }
    let modo = 2;
    function pintaModo() {
      $('#modos').innerHTML = modos.map((m, i) => '<button role="tab" aria-selected="' + (i === modo) + '" data-m="' + i + '">' + icon(m.ic) + '<b>' + m.t + '</b><small>' + m.d + '</small></button>').join('');
      const p = $('#modo-panel'); p.innerHTML = modos[modo].det(); p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
      const k = $('#km'); if (k) { k.addEventListener('input', pintaSim); pintaSim(); }
    }
    $('#modos').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { modo = +b.dataset.m; pintaModo(); } });
    pintaModo();

    /* Bento: qué incluye */
    const tile = (cls, ic, t, d) => '<div class="tile ' + cls + ' rv"><span class="ti">' + icon(ic) + '</span><b>' + t + '</b>' + (d ? '<small>' + d + '</small>' : '') + '</div>';
    $('#bento').innerHTML =
      '<div class="tile precio-t rv"><span class="lz">' + (lanz ? 'Precio de lanzamiento' : 'Plan mensual') + '</span><div class="pp"><b>' + money(c.precio_actual) + '</b>' + (lanz ? '<s>' + money(c.precio_plan) + '</s>' : '') + '</div>' +
      '<p>' + n + ' almuerzos · lunes a viernes · IVA incluido</p>' + (quedan != null ? '<div class="cuenta">' + icon('clock') + (quedan === 0 ? 'Último día' : 'Quedan <b>' + quedan + '</b> ' + (quedan === 1 ? 'día' : 'días')) + ' al precio de lanzamiento</div>' : '') +
      (ahorro > 0 ? '<div class="ahorro">Ahorras ' + money(ahorro) + ' vs. pedir ' + n + ' almuerzos sueltos</div>' : '') +
      '<a class="btn btn-verde" href="/pedir.html" data-ev="cta_plan">Pedir mi plan ' + icon('arrow', 'go') + '</a></div>' +
      tile('', 'leaf', 'Almuerzo saludable', 'Uno cada día laborable') + tile('', 'bag', 'Envase incluido', 'Sin costo extra') + (dOn ? tile('', 'truck', 'Delivery incluido', 'Hasta ' + r + ' km del local') : tile('', 'truck', 'Delivery suspendido', 'Por ahora: en el local o retiro')) +
      tile('', 'search', 'Menú abierto', 'Míralo antes de pedir') + tile('', 'edit', 'Cuidamos lo importante', 'Alergias o enfermedades: nos cuentas al pedir') +
      '<div class="tile prueba-t rv"><span class="lz p">Sin suscripción</span><b>Almuerzos sueltos a ' + money(c.precio_prueba) + ' c/u</b><small>Pide desde 1 hasta los que quieras, sin compromiso. ' + (dOn ? 'Envase y delivery hasta ' + r + ' km incluidos.' : 'Envase incluido, en el local o para retirar.') + '</small><a class="btn btn-ghost btn-sm" href="/pedir.html?plan=prueba" data-ev="cta_prueba">Pedir sueltos</a></div>';

    /* Calendario interactivo: 4 semanas x 5 días */
    const dn = ['L', 'M', 'X', 'J', 'V'], wk = Math.ceil((n + 1) / 5);
    function pintaCal(omit) {
      let html = '<div class="cal-h">' + dn.map((d) => '<span>' + d + '</span>').join('') + '</div><div class="cal-g">';
      const total = n + (omit == null ? 0 : 1);
      for (let i = 0; i < wk * 5; i++) {
        const esOmit = omit === i, vis = i < total, num = i < (omit == null ? 1e9 : omit) ? i + 1 : i;
        html += '<button class="cc ' + (esOmit ? 'om' : vis ? 'on' : 'off') + '" data-d="' + i + '" style="--i:' + i + '"' + (vis ? '' : ' disabled tabindex="-1"') + ' aria-label="' + (esOmit ? 'Día omitido' : 'Almuerzo ' + num) + '">' + (esOmit ? icon('x') : vis ? num : '') + '</button>';
      }
      const msg = omit == null ? 'Cada casilla es un almuerzo. <b>Toca una</b> para omitir ese día.' : 'Omitiste un día: <b>se repone al final</b> y tu plan sigue sumando ' + n + ' almuerzos. <button class="lnk" id="cal-r">Deshacer</button>';
      $('#cal').innerHTML = html + '</div><p class="cal-m">' + msg + '</p><div class="cal-l"><span><i class="on"></i>Almuerzo</span><span><i class="om"></i>Día omitido</span><span>Feriados: no se entregan</span></div>';
    }
    let omit = null; pintaCal(null);
    $('#cal').addEventListener('click', (e) => { const b = e.target.closest('.cc.on'); if (b) { omit = +b.dataset.d; pintaCal(omit); } const r2 = e.target.closest('#cal-r'); if (r2) { omit = null; pintaCal(null); } });

    /* Tarjetas que se voltean */
    const flips = [['check', 'Cancela cuando quieras', 'Sin permanencia mínima. Desde Mi menú o escribiéndonos por WhatsApp.'], ['calendar', 'Omite un día', 'Hasta las ' + c.corte_hora + ':00 del día anterior. Se repone al final de tu plan.'],
      ['leaf', 'Recomendaciones', 'Al pedir puedes dejar una nota (alergias, enfermedades). Cocina la ve y la editas desde Mi menú.'], ['truck', 'Cambia de modalidad', 'Por emergencia, hasta las ' + c.emergencia_hora + ':00 del mismo día desde Mi menú.']];
    $('#flips').innerHTML = flips.map((f, i) => '<button class="flip rv" style="--d:' + i * 70 + 'ms" aria-pressed="false"><span class="fl-in"><span class="fl-f"><span class="ti">' + icon(f[0]) + '</span><b>' + f[1] + '</b><small>Toca para ver</small></span><span class="fl-b"><b>' + f[1] + '</b><span>' + esc(f[2]) + '</span></span></span></button>').join('');
    $('#flips').addEventListener('click', (e) => { const b = e.target.closest('.flip'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });

    /* Semana en fotos */
    EA.rpc('menu_publico', {}).then((menu) => {
      const dias = (menu || []).slice(0, 5), w = $('#week');
      if (!dias.length) { w.innerHTML = '<div class="cd"><p>Estamos preparando el menú de la semana. <a href="' + esc(EA.wa(c, 'Hola Exotic Açaí, quiero saber el menú de esta semana.')) + '" target="_blank" rel="noopener"><b>Pregúntanos por WhatsApp</b></a>.</p></div>'; return; }
      w.innerHTML = dias.map((d, i) => { const dd = new Date(d.fecha + 'T12:00:00'); return '<button class="wk rv" style="--d:' + i * 60 + 'ms" data-i="' + i + '"><img src="' + esc(d.foto || '/assets/img/logo.webp') + '" alt="' + esc(d.nombre) + '" loading="lazy"><span class="wk-d">' + esc(dd.toLocaleDateString('es-EC', { weekday: 'short' }).replace('.', '')) + ' ' + dd.getDate() + '</span><span class="wk-n">' + esc(d.nombre) + '</span></button>'; }).join('');
      w.addEventListener('click', (e) => { const b = e.target.closest('.wk'); if (!b) return; const d = dias[+b.dataset.i];
        EA.modal(d.nombre, '<img class="wk-big" src="' + esc(d.foto || '/assets/img/logo.webp') + '" alt="' + esc(d.nombre) + '"><div class="ing2">' + (d.ingredientes || []).map((x) => '<span>' + esc(x) + '</span>').join('') + '</div><p class="hint" style="margin-top:12px">¿Alergia o algo importante? Déjalo en la caja de recomendaciones al pedir.</p>'); });
      reveal();
    }).catch(() => { $('#week').innerHTML = '<div class="cd"><p>No pudimos cargar el menú ahora. Míralo en la <a href="/"><b>página principal</b></a>.</p></div>'; });

    /* Plan vs pedir suelto */
    const suelto = Math.round(c.precio_prueba * n * 100) / 100, pct = Math.max(30, Math.round(c.precio_actual / suelto * 100));
    $('#vs').innerHTML = '<div class="cd vs-bars rv"><div class="vb"><div class="vb-h"><span>Pidiendo ' + n + ' veces suelto</span><b>' + money(suelto) + '</b></div><div class="vb-t"><i style="--w:100%" class="g"></i></div></div>' +
      '<div class="vb"><div class="vb-h"><span>Plan mensual</span><b>' + money(c.precio_actual) + '</b></div><div class="vb-t"><i style="--w:' + (suelto > c.precio_actual ? pct : 100) + '%" class="v"></i></div></div>' +
      (ahorro > 0 ? '<p class="vs-a">Ahorras <b>' + money(ahorro) + '</b> y te olvidas de pedir cada día.</p>' : '<p class="vs-a">Te olvidas de pedir cada día.</p>') + '</div>' +
      '<div class="cd vs-l rv"><ul><li>' + icon('check') + '<span><b>Pides una sola vez</b> y tienes ' + n + ' almuerzos resueltos.</span></li><li>' + icon('check') + '<span><b>Envase incluido</b>' + (dOn ? ' y delivery hasta ' + r + ' km.' : ' en el local o para retirar.') + '</span></li><li>' + icon('check') + '<span><b>Tú mandas:</b> omite un día o cambia cómo lo recibes cuando quieras.</span></li><li>' + icon('check') + '<span><b>Sin permanencia:</b> cancelas cuando quieras.</span></li></ul></div>';

    /* Equipo */
    const eq = [['leo', 'Leo', 'Nutricionista', 'Cuida que cada menú sea balanceado y variado.'], ['nicolas', 'Nicolás', 'Chef y dueño', 'Cocina cada plato con ingredientes frescos.']];
    $('#team').innerHTML = eq.map((p) => '<div class="cd tm rv"><div class="av"><span>' + p[1][0] + '</span><img src="/assets/img/equipo/' + p[0] + '.jpg" alt="' + p[1] + '" loading="lazy" onerror="this.remove()"></div><div><h3>' + p[1] + '</h3><b>' + p[2] + '</b><p>' + p[3] + '</p></div></div>').join('');

    /* Reseñas reales de clientes (visibles para todos) */
    EA.rpc('resenas_publicas', { p_limite: 6 }).then((r) => {
      const L = r.lista || [];
      $('#testi-r').innerHTML = L.length ? '<p class="rs-avg"><b>' + String(r.promedio).replace('.', ',') + '</b> ' + EA.estrellas(Math.round(r.promedio)) + ' <span>' + r.total + (r.total === 1 ? ' reseña' : ' reseñas') + '</span></p>' : '<p class="hint">Aún no hay reseñas. Si ya probaste Exotic Açaí, ¡sé la primera persona en dejar la tuya!</p>';
      $('#testi-l').innerHTML = L.map((x) => '<figure class="cd qt rv"><div>' + EA.estrellas(x.estrellas) + '</div><blockquote>“' + esc(x.texto) + '”</blockquote><figcaption>' + esc(x.nombre) + '</figcaption></figure>').join('');
      reveal();
    }).catch(() => { const t = $('#testi'); if (t) t.hidden = true; });

    /* Pasos */
    const pasos = [['search', 'Mira el menú', 'Está abierto en la página principal: ves el plato de cada día y sus ingredientes.'], ['bag', 'Arma tu pedido', 'Plan mensual o un día de prueba, y cómo lo recibes.'],
      ['leaf', 'Cuéntanos lo importante', 'Al final, en una caja opcional, nos dices si hay alergias o enfermedades que debamos tener en cuenta.'], ['card', 'Paga y listo', 'Por transferencia o con link de pago con tarjeta. Entras a Mi menú con tu WhatsApp y tu PIN.']];
    let ps = 0;
    function pintaPasos() {
      $('#stepper').innerHTML = '<div class="st-tabs" role="tablist">' + pasos.map((p, i) => '<button role="tab" class="' + (i < ps ? 'hecho' : '') + '" aria-selected="' + (i === ps) + '" data-p="' + i + '"><i>' + (i < ps ? icon('check') : i + 1) + '</i><span>' + p[1] + '</span></button>').join('') + '</div>' +
        '<div class="st-p cd pop"><span class="ti big">' + icon(pasos[ps][0]) + '</span><div><h3>' + pasos[ps][1] + '</h3><p>' + pasos[ps][2] + '</p></div></div>' +
        '<div class="st-n"><button class="btn btn-ghost btn-sm" data-s="-1"' + (ps ? '' : ' disabled') + '>Anterior</button>' + (ps < 3 ? '<button class="btn btn-acai btn-sm" data-s="1">Siguiente</button>' : '<a class="btn btn-verde btn-sm" href="/pedir.html" data-ev="cta_pasos">Empezar</a>') + '</div>';
    }
    pintaPasos();
    $('#stepper').addEventListener('click', (e) => { const t = e.target.closest('[data-p]'), s = e.target.closest('[data-s]'); if (t) ps = +t.dataset.p; else if (s) ps = Math.max(0, Math.min(3, ps + +s.dataset.s)); else return; pintaPasos(); });

    /* Preguntas */
    const faq = [['¿Cómo pago?', 'Por transferencia o con tarjeta: te enviamos un link de pago por WhatsApp. Los precios incluyen IVA.'],
      ['¿Entregan en feriados?', 'No. Tus ' + n + ' almuerzos se reparten solo en días laborables y los feriados se saltan.'],
      ['¿Y si tengo una alergia?', 'Descríbela en la caja de recomendaciones al final del pedido (o desde Mi menú) y cocina la verá junto a tu pedido. Nuestra cocina maneja varios ingredientes, así que no podemos asegurar ausencia total de trazas.'],
      dOn ? ['¿A qué zonas llegan?', 'Entregamos en Ambato. Hasta ' + r + ' km del local el delivery va incluido; más lejos se suma un costo según la distancia. Si estás muy lejos, escríbenos y lo vemos.'] : ['¿Hacen delivery?', 'Por la escasez de gasolina en la ciudad, por ahora no hacemos entregas a domicilio. Puedes comer en el local o retirar tu almuerzo, con envase incluido. Cuando volvamos a las entregas lo avisaremos aquí.'],
      ['¿Cuándo empiezo?', 'El plan mensual empieza desde el ' + EA.fechaLarga(c.plan_inicio_min || c.hoy) + '. El almuerzo de prueba de un día lo confirmas hasta las ' + (c.prueba_corte_hora == null ? 11 : c.prueba_corte_hora) + ':00 y puede ser el mismo día.'],
      ['¿Cómo entro a Mi menú?', 'Con tu número de WhatsApp y el PIN de 4 dígitos que creas solo la primera vez, al hacer tu primer pedido. Sirve para identificar tu suscripción.']];
    let q = 0;
    function pintaQ() {
      $('#qchips').innerHTML = faq.map((f, i) => '<button class="qc" role="tab" aria-selected="' + (i === q) + '" data-q="' + i + '">' + f[0] + '</button>').join('');
      const b = $('#burbuja'); b.innerHTML = '<p class="pop">' + esc(faq[q][1]) + '</p>';
    }
    pintaQ(); $('#qchips').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) { q = +b.dataset.q; pintaQ(); } });

    /* Local */
    const mapa = c.local_lat != null ? 'https://www.google.com/maps/search/?api=1&query=' + c.local_lat + ',' + c.local_lng : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.direccion);
    $('#local-card').innerHTML = '<span class="ti big">' + icon('pin') + '</span><h3>Exotic Açaí</h3><p>' + esc(c.direccion) + '</p>' + (c.horario_local ? '<p class="hor">' + icon('clock') + esc(c.horario_local) + '</p>' : '') +
      '<div class="fila"><a class="btn btn-acai btn-sm" target="_blank" rel="noopener" href="' + mapa + '">Cómo llegar</a><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(EA.wa(c, 'Hola Exotic Açaí, tengo una pregunta.')) + '">WhatsApp</a></div>';
    $('#pie-dir').textContent = c.direccion;
    $('#barra').innerHTML = '<div><b>' + money(c.precio_actual) + '</b><span>' + n + ' almuerzos · IVA incl.</span></div><a class="btn btn-verde btn-sm" href="/pedir.html" data-ev="cta_barra">Pedir mi plan</a>';
    reveal();
    const bar = $('#barra'); const hero = $('.cabeza'); addEventListener('scroll', () => bar.classList.toggle('on', scrollY > hero.offsetHeight + 120), { passive: true });
  }).catch((e) => { $('#modo-panel').innerHTML = '<p>' + esc(EA.msg(e)) + '</p>'; });
})();
