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
    const ahorro = Math.round((c.precio_prueba * n - c.precio_actual) * 100) / 100;
    let quedan = null; if (lanz && c.lanzamiento_hasta) { quedan = Math.round((new Date(c.lanzamiento_hasta + 'T12:00:00') - new Date(c.hoy + 'T12:00:00')) / 864e5); if (quedan < 0) quedan = null; }

    /* Hero: cifras animadas */
    $('#stats').innerHTML = '<div class="st"><b data-n="' + n + '">0</b><span>almuerzos al mes</span></div><div class="st"><b data-n="' + c.precio_actual + '" data-m="1">$0</b><span>' + (lanz ? 'precio lanzamiento' : 'todo incluido') + '</span></div><div class="st"><b>0</b><span>permanencia mínima</span></div>';
    $$('#stats b[data-n]').forEach((b) => countUp(b, +b.dataset.n, b.dataset.m ? (v) => '$' + Math.round(v) : (v) => String(Math.round(v))));

    /* Modalidades interactivas */
    const modos = [
      { id: 'local', ic: 'store', t: 'En el local', d: 'Come aquí, recién servido.', det: () => '<h3>' + icon('store') + ' Come en el local</h3><p>Ven a ' + esc(c.direccion) + (c.horario_local ? '.<br><b>Horario:</b> ' + esc(c.horario_local) : '') + '</p><ul class="mini"><li>' + icon('check') + 'Sin costo extra</li><li>' + icon('check') + 'Sin esperas: tu almuerzo ya está reservado</li></ul>' },
      { id: 'retiro', ic: 'bag', t: 'Para retirar', d: 'Pasa y llévatelo.', det: () => '<h3>' + icon('bag') + ' Retira tu almuerzo</h3><p>Pasa por el local, lo tenemos listo en su envase.</p><ul class="mini"><li>' + icon('check') + 'Envase incluido</li><li>' + icon('check') + 'Sin costo extra</li></ul>' },
      { id: 'delivery', ic: 'truck', t: 'Delivery', d: 'Te lo llevamos.', det: () => deliveryHTML() }];
    function deliveryHTML() {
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
      (ahorro > 0 ? '<div class="ahorro">Ahorras ' + money(ahorro, true) + ' vs. pedir ' + n + ' almuerzos sueltos</div>' : '') +
      '<a class="btn btn-verde" href="/pedir.html" data-ev="cta_plan">Pedir mi plan ' + icon('arrow', 'go') + '</a></div>' +
      tile('', 'leaf', 'Almuerzo saludable', 'Uno cada día laborable') + tile('', 'bag', 'Envase incluido', 'Sin costo extra') + tile('', 'truck', 'Delivery incluido', 'Hasta ' + r + ' km del local') +
      tile('', 'search', 'Menú abierto', 'Míralo antes de pedir') + tile('', 'edit', 'A tu gusto', 'Quita ingredientes por día') +
      '<div class="tile prueba-t rv"><span class="lz p">Para probar</span><b>1 almuerzo por ' + money(c.precio_prueba) + '</b><small>Conócenos sin compromiso. Envase y delivery hasta ' + r + ' km incluidos.</small><a class="btn btn-ghost btn-sm" href="/pedir.html?plan=prueba" data-ev="cta_prueba">Probar 1 día</a></div>';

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
      ['leaf', 'Quita ingredientes', 'Al final del pedido eliges, día por día. Cámbialo hasta las ' + c.corte_hora + ':00 del día anterior.'], ['truck', 'Cambia de modalidad', 'Por emergencia, hasta las ' + c.emergencia_hora + ':00 del mismo día desde Mi menú.']];
    $('#flips').innerHTML = flips.map((f, i) => '<button class="flip rv" style="--d:' + i * 70 + 'ms" aria-pressed="false"><span class="fl-in"><span class="fl-f"><span class="ti">' + icon(f[0]) + '</span><b>' + f[1] + '</b><small>Toca para ver</small></span><span class="fl-b"><b>' + f[1] + '</b><span>' + esc(f[2]) + '</span></span></span></button>').join('');
    $('#flips').addEventListener('click', (e) => { const b = e.target.closest('.flip'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });

    /* Pasos */
    const pasos = [['search', 'Mira el menú', 'Está abierto en la página principal: ves el plato de cada día y sus ingredientes.'], ['bag', 'Arma tu pedido', 'Plan mensual o un día de prueba, y cómo lo recibes.'],
      ['leaf', 'Quita lo que no quieras', 'Al final, marcas los ingredientes que no quieres, día por día.'], ['card', 'Paga y listo', 'Por transferencia o con link de pago con tarjeta. Entras a Mi menú con tu WhatsApp y tu PIN.']];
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
      ['¿Y si tengo una alergia?', 'Marca el ingrediente y escríbenos por WhatsApp para confirmarlo. Nuestra cocina maneja varios ingredientes, así que no podemos asegurar ausencia total de trazas.'],
      ['¿Cuándo empiezo?', 'Eliges tu fecha de inicio al pedir. Empezamos en cuanto confirmamos tu pago.'],
      ['¿Cómo entro a Mi menú?', 'Con tu número de WhatsApp y el PIN de 4 dígitos que creas al pedir.']];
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
