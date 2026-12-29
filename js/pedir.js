/* Flujo de pedido: 1 Plan · 2 Entrega · 3 Tus datos · 4 Pago · 5 Último paso: recomendaciones (opcional) → confirmar.
   El servidor recalcula precio y costo de delivery; lo que se ve aquí es una vista previa. */
(function () {
  'use strict';
  const { $, $$, esc, money, icon } = EA, Q = new URLSearchParams(location.search), KEY = 'ea_ped';
  let C = null, mapa = null, FULL = [];
  const ST = { paso: 1, tipo: Q.get('plan') === 'prueba' ? 'prueba' : 'plan', inicio: '', modalidad: '', direccion: '', referencia: '', lat: null, lng: null, ventana: '', nombre: '', telefono: '', pin: '', email: '', metodo: '', notas: '', cantidad: 1, hecho: null };
  try { const g = JSON.parse(EA.session.get('ped') || '{}'); Object.keys(g).forEach((k) => { if (!['pin', 'hecho'].includes(k) && k in ST) ST[k] = g[k]; }); if (Q.get('plan')) ST.tipo = Q.get('plan') === 'prueba' ? 'prueba' : 'plan'; } catch (e) { /* sin estado previo */ }
  const save = () => { const c = Object.assign({}, ST); delete c.pin; delete c.hecho; EA.session.set('ped', JSON.stringify(c)); };
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const cant = () => Math.max(1, Math.min(60, parseInt(ST.cantidad, 10) || 1));
  const n = () => (ST.tipo === 'plan' ? C.almuerzos_plan : cant());
  const base = () => (ST.tipo === 'prueba' ? C.precio_prueba * cant() : C.precio_actual);
  const resumenPedido = () => (ST.tipo === 'plan' ? 'Plan mensual · ' + n() + ' almuerzos' : cant() === 1 ? '1 almuerzo suelto' : cant() + ' almuerzos sueltos');
  const dv = () => (ST.modalidad === 'delivery' && ST.lat != null ? EA.delivery(C, ST.lat, ST.lng) : null);
  const extra = () => { const d = dv(); return d && d.extra ? (C.delivery_cobro === 'por_entrega' ? d.extra * n() : d.extra) : 0; };
  const total = () => base() + extra();
  /* Primer día posible: el plan mensual empieza desde plan_inicio_min; el almuerzo de prueba puede ser hoy si se confirma antes de la hora de corte. */
  function desde() {
    const man = EA.addDias(C.hoy, 1), hora = +String(C.ahora || '').slice(11, 13), w = EA.dow(C.hoy), fer = (C.feriados || []).includes(C.hoy);
    if (ST.tipo === 'plan') return C.plan_inicio_min && C.plan_inicio_min > man ? C.plan_inicio_min : man;
    return w >= 1 && w <= 5 && !fer && hora < (C.prueba_corte_hora == null ? 11 : C.prueba_corte_hora) ? C.hoy : man;
  }
  /* Comer en el local: se cierra si algún día de su plan ya llegó al aforo. */
  const aforo = () => C.aforo_local || 8;
  const localLleno = () => { const f = new Set(FULL); return EA.laborables(C, ST.inicio, n()).some((d) => f.has(d)); };
  const PASOS = ['Plan', 'Entrega', 'Tus datos', 'Pago', 'Último paso'];

  function renderProg() {
    const p = ST.hecho ? 6 : ST.paso;
    $('#prog').innerHTML = '<div class="barra" role="progressbar" aria-valuemin="1" aria-valuemax="5" aria-valuenow="' + Math.min(p, 5) + '">' + PASOS.map((x, i) => '<i class="' + (i + 1 < p ? 'ok' : i + 1 === p ? 'on' : '') + '"></i>').join('') + '</div><p class="prog-t">' + (ST.hecho ? '¡Pedido recibido!' : 'Paso ' + p + ' de 5 · <b>' + PASOS[p - 1] + '</b>') + '</p>';
  }
  function renderTot() {
    const t = $('#tot'); if (ST.hecho || ST.paso < 1) { t.className = 'tot'; return; }
    const d = dv(), ex = extra();
    t.className = 'tot on';
    t.innerHTML = '<div class="fila"><span>' + resumenPedido() + '</span></div><div class="fila" style="margin-top:6px"><b>' + money(total(), ex > 0 && total() % 1 !== 0) + '</b></div><small>IVA incluido' +
      (ST.modalidad === 'delivery' ? (d && d.pendiente ? ' · delivery por confirmar' : ex ? ' · incluye delivery extra ' + money(ex, true) : ' · delivery incluido') : '') + '</small>';
  }

  /* ───── paso 1: plan ───── */
  const V = {};
  V[1] = () => {
    const dias = EA.laborables(C, desde(), 8); if (!ST.inicio || !dias.includes(ST.inicio)) ST.inicio = dias[0];
    const op = (id, ic, t, d, pr, s) => '<button type="button" class="opt' + (ST.tipo === id ? ' on' : '') + '" role="radio" aria-checked="' + (ST.tipo === id) + '" data-tipo="' + id + '"><span class="oi">' + icon(ic) + '</span><span><b>' + t + '</b><small>' + d + '</small></span><span class="pr">' + pr + (s ? '<s>' + s + '</s>' : '') + '</span></button>';
    return '<h1>¿Qué quieres pedir?</h1><p class="sub">Plan mensual, o almuerzos sueltos sin suscripción: tú eliges cuántos.</p><div class="opts" role="radiogroup" aria-label="Tipo de pedido">' +
      op('plan', 'leaf', 'Plan mensual', C.almuerzos_plan + ' almuerzos, de lunes a viernes · empieza desde el ' + EA.fechaCorta(desde()) + (C.en_lanzamiento ? ' · lanzamiento hasta el ' + EA.fechaCorta(C.lanzamiento_hasta) : ''), money(C.precio_actual), C.en_lanzamiento ? money(C.precio_plan) : '') +
      op('prueba', 'clock', 'Almuerzos sueltos', 'Sin suscripción, cada uno a ' + money(C.precio_prueba) + ': elige cuántos, desde 1 · confirma hasta las ' + (C.prueba_corte_hora == null ? 11 : C.prueba_corte_hora) + ':00 y puede ser hoy', money(C.precio_prueba), '') + '</div>' +
      (ST.tipo === 'prueba' ? '<div class="cant"><span>¿Cuántos almuerzos?</span><div class="cant-c"><button type="button" class="mini" data-q="-1" aria-label="Uno menos">−</button><input class="inp" id="cantidad" type="number" inputmode="numeric" min="1" max="60" value="' + cant() + '" aria-label="Cantidad de almuerzos"><button type="button" class="mini" data-q="1" aria-label="Uno más">+</button></div><small class="hint">' + cant() + ' × ' + money(C.precio_prueba) + ' = <b>' + money(C.precio_prueba * cant()) + '</b>. Se entregan en días laborables seguidos desde la fecha que elijas.</small></div>' : '') +
      '<label class="f" style="margin-top:18px"><span>' + (ST.tipo === 'plan' ? 'Primer almuerzo' : cant() > 1 ? 'Primer día' : 'Día del almuerzo') + '</span><select class="inp" id="inicio">' + dias.map((d) => '<option value="' + d + '"' + (ST.inicio === d ? ' selected' : '') + '>' + cap(EA.fechaLarga(d)) + '</option>').join('') + '</select></label>' +
      '<p class="hint" style="margin-top:8px">Los feriados se saltan. Precios con IVA incluido. Puedes cancelar en cualquier momento.</p>';
  };

  /* ───── paso 2: entrega ───── */
  V[2] = () => {
    const dOn = C.delivery_activo !== false; if (!dOn && ST.modalidad === 'delivery') ST.modalidad = '';
    const lleno = localLleno(); if (lleno && ST.modalidad === 'local') ST.modalidad = '';
    const off = (ic, t, d) => '<div class="opt off" aria-disabled="true"><span class="oi">' + icon(ic) + '</span><span><b>' + t + '</b><small>' + d + '</small></span><span></span></div>';
    const op = (id, ic, t, d) => '<button type="button" class="opt' + (ST.modalidad === id ? ' on' : '') + '" role="radio" aria-checked="' + (ST.modalidad === id) + '" data-mod="' + id + '"><span class="oi">' + icon(ic) + '</span><span><b>' + t + '</b><small>' + d + '</small></span><span></span></button>';
    return '<h1>¿Cómo lo recibes?</h1><p class="sub">Lo eliges una vez. Si tienes una emergencia, podrás cambiar un día desde Mi menú.</p><div class="opts" role="radiogroup" aria-label="Modalidad">' +
      (lleno ? off('store', 'Comer en el local · cupos llenos', 'Ya están ocupados los ' + aforo() + ' lugares de esos días. Puedes retirar tu almuerzo.') : op('local', 'store', 'Comer en el local', esc(C.direccion) + ' · aforo de ' + aforo() + ' personas')) + op('retiro', 'bag', 'Retirar en el local', 'Te lo llevas en nuestro envase (ya incluido). No podemos usar envases propios.') + (dOn ? op('delivery', 'truck', 'Delivery', 'Incluido hasta ' + C.radio_incluido_km + ' km del local') : off('truck', 'Delivery · cupos llenos', 'Por ahora no hay cupos disponibles para delivery. Elige retirar o comer en el local.')) + '</div>' +
      (ST.modalidad === 'local' ? '<div class="aviso2">' + icon('info') + '<span>El local tiene un aforo de ' + aforo() + ' personas por día. Cuando se completan, este botón se cierra y puedes elegir retirar.</span></div>' : '') +
      (ST.modalidad === 'retiro' ? '<div class="aviso2">' + icon('bag') + '<span>El almuerzo se entrega en nuestro envase, que ya está incluido en el precio. Por higiene no podemos usar envases que traigas de casa.</span></div>' : '') +
      (ST.modalidad === 'delivery' ? '<h2>Tu ubicación</h2><p class="hint">Toca el mapa o arrastra el punto. Calculamos la distancia en línea recta desde el local.</p><div id="mapa" role="application" aria-label="Mapa para marcar tu ubicación"></div>' +
        '<div class="mapa-acc"><button type="button" class="btn btn-ghost btn-sm" id="geo">' + icon('pin') + ' Usar mi ubicación</button></div><div id="dist"></div>' +
        '<div class="grid2"><label class="f full"><span>Dirección</span><input class="inp" id="direccion" value="' + esc(ST.direccion) + '" placeholder="Calle principal y secundaria" autocomplete="street-address"><em class="err-msg" data-e="direccion">Escribe tu dirección</em></label>' +
        '<label class="f full"><span>Referencia (opcional)</span><input class="inp" id="referencia" value="' + esc(ST.referencia) + '" placeholder="Casa, edificio, color del portón…"></label></div>' : '') +
      (C.ventanas && C.ventanas.length && ST.modalidad ? '<label class="f" style="margin-top:14px"><span>Horario</span><select class="inp" id="ventana"><option value="">Elige un horario</option>' + C.ventanas.map((v) => '<option' + (ST.ventana === v ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select><em class="err-msg" data-e="ventana">Elige un horario</em></label>' : '');
  };
  function pintaDist() {
    const box = $('#dist'); if (!box) return; const d = dv();
    if (!d) { box.innerHTML = '<div class="dist">' + icon('info') + '<span>Marca tu ubicación para ver el costo del delivery.</span></div>'; return; }
    if (d.fuera) box.innerHTML = '<div class="dist mal">' + icon('x') + '<span>Estás a ' + d.km + ' km del local, fuera de la zona de entrega. Puedes retirar o comer en el local.</span></div>';
    else if (d.pendiente) box.innerHTML = '<div class="dist">' + icon('info') + '<span>' + (d.km != null ? 'Estás a ' + d.km + ' km. ' : '') + 'Te confirmamos el costo del delivery por WhatsApp.</span></div>';
    else if (d.incluido) box.innerHTML = '<div class="dist ok">' + icon('check') + '<span>Estás a ' + d.km + ' km del local: el delivery va <b>incluido</b>.</span></div>';
    else box.innerHTML = '<div class="dist">' + icon('truck') + '<span>Estás a ' + d.km + ' km del local: <b>+' + money(d.extra, true) + (C.delivery_cobro === 'por_entrega' ? ' por entrega' : ' al mes') + '</b>' + (C.delivery_cobro === 'por_entrega' && n() > 1 ? ' (+' + money(d.extra * n(), true) + ' en tu plan)' : '') + '.</span></div>';
    $('#sig').classList.toggle('off', !!d.fuera);
  }
  function initMapa() {
    const el = $('#mapa'); if (!el || !window.L) return;
    if (mapa) { mapa.remove(); mapa = null; }
    L.Icon.Default.imagePath = '/vendor/leaflet/images/';
    const loc = C.local_lat != null ? [C.local_lat, C.local_lng] : [-1.2417, -78.6197];
    const m = (mapa = L.map(el, { scrollWheelZoom: false }).setView(ST.lat != null ? [ST.lat, ST.lng] : loc, 15));
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    if (C.local_lat != null) { L.circle(loc, { radius: C.radio_incluido_km * 1000, color: '#82AB5F', weight: 2, fillOpacity: 0.12 }).addTo(m); L.circleMarker(loc, { radius: 7, color: '#483469', fillColor: '#483469', fillOpacity: 1 }).bindTooltip('Exotic Açaí').addTo(m); }
    let mk = null;
    const poner = (lat, lng, centrar) => {
      ST.lat = +lat.toFixed(6); ST.lng = +lng.toFixed(6);
      if (!mk) { mk = L.marker([lat, lng], { draggable: true }).addTo(m); mk.on('dragend', () => { const p = mk.getLatLng(); poner(p.lat, p.lng); }); } else mk.setLatLng([lat, lng]);
      if (centrar) m.setView([lat, lng], 16); pintaDist(); renderTot(); save();
    };
    if (ST.lat != null) poner(ST.lat, ST.lng); else pintaDist();
    m.on('click', (e) => poner(e.latlng.lat, e.latlng.lng));
    $('#geo').onclick = () => {
      if (!navigator.geolocation) return EA.toast('Tu navegador no permite ubicarte. Marca el punto en el mapa.');
      navigator.geolocation.getCurrentPosition((p) => poner(p.coords.latitude, p.coords.longitude, true), () => EA.toast('No pudimos ubicarte. Marca el punto en el mapa.'), { enableHighAccuracy: true, timeout: 10000 });
    };
    setTimeout(() => m.invalidateSize(), 150);
  }

  /* ───── paso 3: datos ───── */
  V[3] = () => '<h1>Tus datos</h1><p class="sub">Con tu WhatsApp y un PIN entras después a Mi menú para ver y cambiar tus días.</p><div class="grid2">' +
    '<label class="f full"><span>Nombre completo</span><input class="inp" id="nombre" value="' + esc(ST.nombre) + '" autocomplete="name"><em class="err-msg" data-e="nombre">Escribe tu nombre</em></label>' +
    '<label class="f"><span>WhatsApp</span><input class="inp" id="telefono" value="' + esc(ST.telefono) + '" inputmode="tel" placeholder="09XXXXXXXX" autocomplete="tel"><em class="err-msg" data-e="telefono">10 números que empiecen con 09</em></label>' +
    '<label class="f"><span>Crea tu PIN de 4 números</span><input class="inp" id="pin" value="' + esc(ST.pin) + '" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" placeholder="••••"><small class="hint">Solo la primera vez: es la clave de tu suscripción. La pedimos para reconocerte y que solo tú veas y cambies tus almuerzos en Mi menú.</small><em class="err-msg" data-e="pin">Escribe 4 números</em></label>' +
    '<label class="f full"><span>Correo (opcional)</span><input class="inp" id="email" type="email" value="' + esc(ST.email) + '" autocomplete="email"><em class="err-msg" data-e="email">Revisa el correo</em></label></div>' +
    '<p class="hint" style="margin-top:12px">Usamos tus datos solo para tu pedido. <a href="/privacidad.html" target="_blank" rel="noopener">Política de privacidad</a>.</p>';

  /* ───── paso 4: pago ───── */
  V[4] = () => {
    const op = (id, ic, t, d) => '<button type="button" class="opt' + (ST.metodo === id ? ' on' : '') + '" role="radio" aria-checked="' + (ST.metodo === id) + '" data-pago="' + id + '"><span class="oi">' + icon(ic) + '</span><span><b>' + t + '</b><small>' + d + '</small></span><span></span></button>';
    const modTxt = { local: 'Comer en el local', retiro: 'Retiro en el local', delivery: 'Delivery' }[ST.modalidad];
    return '<h1>¿Cómo vas a pagar?</h1><p class="sub">Tu pedido queda reservado y lo confirmamos cuando recibamos el pago.</p><div class="opts" role="radiogroup" aria-label="Método de pago">' +
      op('transferencia', 'bank', 'Transferencia', 'Te mostramos los datos al terminar') + op('payphone', 'card', 'Tarjeta', 'Te enviamos un link de pago por WhatsApp') + '</div>' +
      '<h2>Resumen</h2><div class="rev"><div><span>Pedido</span><b>' + resumenPedido() + '</b></div><div><span>Primer almuerzo</span><b>' + cap(EA.fechaLarga(ST.inicio)) + '</b></div>' +
      '<div><span>Recibes</span><b>' + modTxt + (ST.modalidad === 'delivery' ? ' · ' + esc(ST.direccion) : '') + '</b></div><div><span>Total</span><b>' + money(total(), total() % 1 !== 0) + ' (IVA incl.)</b></div></div>';
  };

  /* ───── paso 5: recomendaciones (opcional) ───── */
  V[5] = () => '<h1>Último paso</h1><p class="sub">¿Hay algo muy importante que debamos tener en cuenta al preparar tus almuerzos?</p>' +
    '<label class="f"><span>Recomendaciones (opcional)</span><textarea class="inp" id="notas" maxlength="300" rows="5" placeholder="Alergias, enfermedades o algo importante para la preparación">' + esc(ST.notas) + '</textarea><small class="hint">Si debemos tener en cuenta algo muy importante para la preparación de tu almuerzo, alergias o enfermedades, descríbelo aquí. Máximo 300 caracteres.</small></label>' +
    '<div class="aviso2">' + icon('info') + '<span>Cocinamos todos los platos con el mismo menú del día; lo que escribas lo ve cocina junto a tu pedido. Puedes editarlo después desde Mi menú.</span></div>';

  /* ───── render y navegación ───── */
  function render() {
    renderProg(); renderTot();
    $('#paso').innerHTML = V[ST.paso]();
    $('#atras').style.visibility = ST.paso === 1 ? 'hidden' : 'visible';
    $('#sig').innerHTML = ST.paso === 5 ? 'Confirmar pedido' : 'Continuar'; $('#sig').className = 'btn ' + (ST.paso === 5 ? 'btn-verde' : 'btn-acai');
    $('#sig').classList.toggle('off', (ST.paso === 2 && !ST.modalidad) || (ST.paso === 4 && !ST.metodo));
    if (ST.paso === 2 && ST.modalidad === 'delivery') initMapa(); else if (mapa) { mapa.remove(); mapa = null; }
    save();
  }
  function leer() { ['nombre', 'telefono', 'pin', 'email', 'direccion', 'referencia', 'ventana', 'inicio', 'notas'].forEach((k) => { const el = $('#' + k); if (el) ST[k] = el.value.trim(); }); }
  const marca = (k, mal) => { const e = $('[data-e="' + k + '"]'); if (e) e.classList.toggle('on', mal); const i = $('#' + k); if (i) i.classList.toggle('err', mal); return mal; };
  function valida() {
    leer(); let mal = false;
    if (ST.paso === 2) {
      if (!ST.modalidad) { EA.toast('Elige cómo quieres recibirlo.'); return false; }
      if (ST.modalidad === 'delivery') {
        if (ST.lat == null) { EA.toast('Marca tu ubicación en el mapa.'); return false; }
        if (dv() && dv().fuera) { EA.toast('Esa ubicación está fuera de la zona de entrega.'); return false; }
        mal = marca('direccion', ST.direccion.length < 5) || mal;
      }
      if (C.ventanas && C.ventanas.length) mal = marca('ventana', !ST.ventana) || mal;
    }
    if (ST.paso === 3) {
      ST.telefono = ST.telefono.replace(/[\s-]/g, '').replace(/^\+?593/, '0');
      mal = marca('nombre', ST.nombre.length < 3) || mal; mal = marca('telefono', !/^09\d{8}$/.test(ST.telefono)) || mal;
      mal = marca('pin', !/^\d{4}$/.test(ST.pin)) || mal; mal = marca('email', !!ST.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ST.email)) || mal;
    }
    if (ST.paso === 4 && !ST.metodo) { EA.toast('Elige cómo vas a pagar.'); return false; }
    if (mal) { const f = $('.err'); if (f) f.focus(); }
    return !mal;
  }
  async function ir(p) {
    ST.paso = p;
    if (p === 2) { try { FULL = await EA.rpc('aforo_lleno', { p_desde: ST.inicio, p_dias: 70 }); if (!Array.isArray(FULL)) FULL = []; } catch (e) { FULL = []; } }
    render(); scrollTo({ top: 0, behavior: 'smooth' });
  }

  $('#paso').addEventListener('click', (e) => {
    const t = e.target; let b;
    if ((b = t.closest('[data-q]'))) { leer(); ST.cantidad = Math.max(1, Math.min(60, cant() + (+b.dataset.q))); render(); }
    else if ((b = t.closest('[data-tipo]'))) { leer(); ST.tipo = b.dataset.tipo; render(); }
    else if ((b = t.closest('[data-mod]'))) { leer(); ST.modalidad = b.dataset.mod; render(); }
    else if ((b = t.closest('[data-pago]'))) { ST.metodo = b.dataset.pago; render(); }
  });
  $('#paso').addEventListener('input', () => { clearTimeout(EA._sv); EA._sv = setTimeout(() => { const pin = ST.pin; leer(); ST.pin = pin; save(); }, 300); });
  $('#paso').addEventListener('change', (e) => { if (e.target.id === 'inicio') { ST.inicio = e.target.value; save(); } if (e.target.id === 'cantidad') { ST.cantidad = parseInt(e.target.value, 10) || 1; ST.cantidad = cant(); render(); } });
  $('#atras').addEventListener('click', () => { leer(); if (ST.paso > 1) ir(ST.paso - 1); });
  $('#sig').addEventListener('click', async () => {
    if (!valida()) return;
    if (ST.paso < 5) { EA.track('paso_' + ST.paso); return ir(ST.paso + 1); }
    EA.track('paso_5');
    const btn = $('#sig');
    await EA.busy(btn, async () => {
      const u = EA.fuente();
      try {
        const r = await EA.rpc('pedido_crear', { p: { nombre: ST.nombre, telefono: ST.telefono, pin: ST.pin, email: ST.email || null, tipo: ST.tipo, cantidad: ST.tipo === 'prueba' ? cant() : undefined, modalidad: ST.modalidad, direccion: ST.direccion, referencia: ST.referencia, lat: ST.lat, lng: ST.lng,
          metodo_pago: ST.metodo, inicio: ST.inicio, ventana: ST.ventana || null, notas: ST.notas || null, fuente: u.fuente, campana: u.campana, sesion: EA.sid() } });
        if (r && r.error) { EA.toast(EA.msg({ code: r.error })); if (r.error === 'pin_incorrecto') ir(3); return; }
        listo(r);
      } catch (e) { EA.toast(EA.msg(e)); if (['telefono_invalido', 'nombre_invalido', 'pin_invalido'].includes(e.code)) ir(3); else if (e.code === 'aforo_lleno') ir(2); }
    });
  });

  /* ───── pedido creado ───── */
  function listo(r) {
    ST.hecho = r; EA.session.set('ctok', r.token); try { sessionStorage.removeItem(KEY); } catch (e) { /* nada */ }
    const t = r.total, tx = r.transferencia || {}, hay = EA.cuentas(tx).length > 0;
    const msg = r.metodo_pago === 'transferencia'
      ? 'Hola Exotic Açaí, soy ' + ST.nombre + '. Hice el pedido ' + r.codigo + ' y pagué ' + money(t, t % 1 !== 0) + ' por transferencia. Te envío el comprobante.'
      : 'Hola Exotic Açaí, soy ' + ST.nombre + '. Quiero pagar con tarjeta el pedido ' + r.codigo + ' por ' + money(t, t % 1 !== 0) + '. ¿Me envías el link de pago?';
    const wa = 'https://wa.me/' + r.whatsapp + '?text=' + encodeURIComponent(msg);
    $('#fnav').style.display = 'none'; $('#tot').className = 'tot'; renderProg();
    $('#paso').innerHTML = '<div class="listo"><span class="ok-ic">' + icon('check') + '</span><h1>¡Gracias, ' + esc(ST.nombre.split(' ')[0]) + '!</h1><p class="sub" style="margin:0">Tu pedido quedó reservado. Primer almuerzo: <b>' + EA.fechaLarga(r.inicio) + '</b>.</p>' +
      '<div class="cod" aria-label="Código de pedido">' + esc(r.codigo) + '</div><p class="hint">Guarda este código. Total a pagar: <b>' + money(t, t % 1 !== 0) + '</b> (IVA incluido).</p>' +
      (r.metodo_pago === 'transferencia'
        ? (hay ? EA.cuentasHTML(tx, money(t, t % 1 !== 0)) : '<div class="aviso2">' + icon('info') + '<span>Te enviamos los datos de la cuenta por WhatsApp.</span></div>') +
          '<p class="hint">Cuando transfieras, envíanos el comprobante por WhatsApp.</p>'
        : '<div class="aviso2">' + icon('card') + '<span>Pídenos tu link de pago por WhatsApp y paga con tu tarjeta.</span></div>') +
      (r.delivery_pendiente ? '<div class="aviso2">' + icon('truck') + '<span>Te confirmamos por WhatsApp el costo del delivery de tu ubicación.</span></div>' : '') +
      '<div class="acts"><a class="btn btn-verde" target="_blank" rel="noopener" href="' + esc(wa) + '">' + icon('wa') + (r.metodo_pago === 'transferencia' ? ' Enviar comprobante' : ' Pedir link de pago') + '</a><a class="btn btn-acai" href="/mi-menu.html">Ver Mi menú</a></div></div>';
    scrollTo(0, 0);
  }

  EA.trackOnce('pedir_inicio');
  EA.config().then((c) => { C = c; EA.waFab(c); render(); }).catch((e) => { $('#paso').innerHTML = '<p>' + esc(EA.msg(e)) + '</p>'; });
})();
