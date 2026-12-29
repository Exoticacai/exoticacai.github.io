/* Mi menú: cuenta del cliente. Entra con WhatsApp + PIN (sin contraseñas largas). */
(function () {
  'use strict';
  const { $, $$, esc, money, icon } = EA;
  let C = null, R = null, idx = 0;
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const lunes = (iso) => EA.addDias(iso, -((EA.dow(iso) + 6) % 7));
  const token = () => EA.session.get('ctok');

  function entrada(msg) {
    $('#salir').hidden = true;
    $('#app').innerHTML = '<section class="card"><h1>Mi menú</h1><p class="hint" style="margin:8px 0 16px">Entra con el WhatsApp y el PIN que usaste al pedir.</p>' +
      '<form id="lf" class="fgrid" style="display:grid;gap:12px"><label class="f"><span>Tu WhatsApp</span><input class="inp" id="tel" inputmode="tel" placeholder="09XXXXXXXX" autocomplete="tel"></label>' +
      '<label class="f"><span>PIN de 4 números</span><input class="inp" id="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password" placeholder="••••"></label>' +
      '<em class="err-msg' + (msg ? ' on' : '') + '" id="le">' + esc(msg || '') + '</em><button class="btn btn-acai" type="submit">Entrar</button></form>' +
      '<p class="hint" style="margin-top:14px">¿Primera vez? <a href="/pedir.html">Pide tu plan</a>. ¿Olvidaste tu PIN? <a id="olv" target="_blank" rel="noopener" href="#">Escríbenos por WhatsApp</a>.</p></section>';
    if (C) $('#olv').href = EA.wa(C, 'Hola Exotic Açaí, olvidé mi PIN de Mi menú.');
    $('#lf').onsubmit = (e) => { e.preventDefault(); const b = $('#lf button'); EA.busy(b, async () => {
      try { const r = await EA.rpc('cliente_login', { p_tel: $('#tel').value, p_pin: $('#pin').value }); if (r.error) return entrada(EA.msg({ code: r.error })); EA.session.set('ctok', r.token); cargar(); }
      catch (er) { const m = $('#le'); m.textContent = EA.msg(er); m.classList.add('on'); } }); };
  }

  async function cargar() {
    $('#app').innerHTML = '<p class="hint">Cargando tu menú…</p>';
    try { R = await EA.rpc('cliente_resumen', { p_token: token() }); } catch (e) { if (e.code === 'sesion_invalida') { EA.session.set('ctok', ''); return entrada(); } $('#app').innerHTML = '<div class="card"><p>' + esc(EA.msg(e)) + '</p></div>'; return; }
    $('#salir').hidden = false; idx = Math.min(idx, Math.max(0, R.pedidos.length - 1)); pintar();
    if (location.hash === '#resena') { const el = $('#resena'); if (el) el.scrollIntoView({ block: 'center' }); }
  }
  const ahora = () => new Date(R.config.ahora);
  const fd = (iso) => { const [y, m, d] = iso.split('-').map(Number); return [y, m - 1, d]; };
  const cierreDia = (iso) => { const [y, m, d] = fd(iso); return new Date(y, m, d - 1, R.config.corte_hora); };
  const cierreEmerg = (iso) => { const [y, m, d] = fd(iso); return new Date(y, m, d, R.config.emergencia_hora); };

  function pintar() {
    if (!R.pedidos.length) { $('#app').innerHTML = '<section class="card vacio"><h2>Aún no tienes pedidos</h2><p style="margin:8px 0 14px">Cuando hagas tu primer pedido, lo verás aquí.</p><a class="btn btn-acai" href="/pedir.html">Pedir mi plan</a></section>'; return; }
    const p = R.pedidos[idx], es = p.entregas, prog = es.filter((e) => e.estado === 'programado').length, hechas = es.filter((e) => e.estado === 'entregado').length;
    const pagoTxt = { pendiente: 'Pago pendiente', pagado: 'Pagado', anulado: 'Pago anulado' }[p.estado_pago];
    const modTxt = { local: 'Comer en el local', retiro: 'Retiro en el local', delivery: 'Delivery' }[p.modalidad];
    let h = '';
    if (R.pedidos.length > 1) h += '<div class="tabs">' + R.pedidos.map((x, i) => '<button class="tab" aria-selected="' + (i === idx) + '" data-ped="' + i + '">' + esc(x.codigo) + '</button>').join('') + '</div>';
    h += '<section class="resumen"><div class="pills"><span class="pill ' + (p.estado === 'activo' ? 'v' : 'n') + '">' + esc(p.estado) + '</span><span class="pill ' + (p.estado_pago === 'pagado' ? 'v' : '') + '">' + pagoTxt + '</span></div><h1>Hola, ' + esc(R.cliente.nombre.split(' ')[0]) + '</h1>' +
      '<div class="meta"><div><span>Pedido</span><b>' + esc(p.codigo) + ' · ' + (p.tipo === 'plan' ? 'Plan mensual' : 'Almuerzos sueltos') + '</b></div><div><span>Total</span><b>' + money(p.total, p.total % 1 !== 0) + '</b></div><div><span>Recibes</span><b>' + modTxt + (p.direccion ? ' · ' + esc(p.direccion) : '') + '</b></div><div><span>Almuerzos</span><b>' + hechas + ' de ' + p.almuerzos + ' entregados · ' + prog + ' por venir</b></div></div>' +
      '<div class="barra"><i style="width:' + Math.round((hechas / Math.max(1, p.almuerzos)) * 100) + '%"></i></div></section>';
    if (p.estado_pago === 'pendiente' && p.estado === 'activo') {
      const tx = R.config.transferencia || {}, hay = EA.cuentas(tx).length > 0, esT = p.metodo_pago === 'transferencia';
      h += '<section class="pago"><b>Falta tu pago · ' + money(p.total, p.total % 1 !== 0) + '</b>' + (esT ? (hay ? EA.cuentasHTML(tx, money(p.total, p.total % 1 !== 0)) : '<span>Te enviamos los datos por WhatsApp.</span>') : '<span>Pídenos tu link de pago con tarjeta por WhatsApp.</span>') +
        '<a class="btn btn-verde btn-sm" style="justify-self:start" target="_blank" rel="noopener" href="' + esc('https://wa.me/' + R.config.whatsapp + '?text=' + encodeURIComponent(esT ? 'Hola, soy ' + R.cliente.nombre + '. Te envío el comprobante del pedido ' + p.codigo + '.' : 'Hola, soy ' + R.cliente.nombre + '. ¿Me envías el link de pago del pedido ' + p.codigo + '?')) + '">' + icon('wa') + (esT ? ' Enviar comprobante' : ' Pedir link de pago') + '</a></section>';
    }
    if (p.delivery_pendiente) h += '<section class="pago"><b>Delivery por confirmar</b><span>Te confirmamos por WhatsApp el costo de tu ubicación.</span></section>';
    if (p.estado === 'activo') h += '<section class="pago notas"><b>Recomendaciones para cocina</b><span>' + (p.notas ? esc(p.notas) : 'Sin recomendaciones. Si debemos tener en cuenta algo muy importante (alergias, enfermedades), escríbelo aquí.') + '</span><button class="mini" id="notas" style="justify-self:start">' + (p.notas ? 'Editar' : 'Agregar') + ' recomendaciones</button></section>';
    h += '<section class="pago resena" id="resena"><b>Tu reseña</b><span>Cuéntanos cómo te va. Tu reseña la podrá ver cualquier persona en la página, con tu nombre y la inicial de tu apellido.</span><button class="mini" id="rsn" style="justify-self:start">' + icon('star') + ' Dejar o editar mi reseña</button></section>';
    let sem = '';
    es.forEach((e) => {
      const w = lunes(e.fecha); if (w !== sem) { sem = w; h += '<p class="sem">Semana del ' + EA.fechaCorta(w) + '</p>'; }
      h += dia(p, e);
    });
    if (p.estado === 'activo') h += '<div class="fila" style="margin-top:8px"><button class="btn btn-ghost btn-sm" id="cancelar">Cancelar mi plan</button><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(EA.wa({ whatsapp: R.config.whatsapp }, 'Hola Exotic Açaí, soy ' + R.cliente.nombre + ' (pedido ' + p.codigo + ').')) + '">' + icon('wa') + ' Escribir por WhatsApp</a></div>';
    $('#app').innerHTML = h;
  }
  function dia(p, e) {
    const hoy = R.config.hoy, pl = e.plato, activo = e.estado === 'programado' && p.estado === 'activo';
    const antes = activo && ahora() < cierreDia(e.fecha), emer = activo && ahora() < cierreEmerg(e.fecha);
    const estTxt = { programado: e.fecha === hoy ? 'Hoy' : 'Programado', entregado: 'Entregado', omitido: 'Omitido', cancelado: 'Cancelado' }[e.estado];
    const mod = { local: 'En el local', retiro: 'Retiro', delivery: 'Delivery' }[e.modalidad];
    return '<article class="dia ' + (e.estado === 'entregado' ? 'hecho ' : e.estado === 'programado' ? '' : e.estado + ' ') + (e.fecha === hoy ? 'hoy' : '') + '"><div class="dh">' + (pl && pl.foto ? '<img src="' + esc(pl.foto) + '" alt="" loading="lazy">' : '<div class="ph"></div>') +
      '<div><b>' + cap(EA.fecha(e.fecha)) + '</b><small>' + (pl ? esc(pl.nombre) : 'Menú por publicar') + '</small></div><span class="est ' + (e.estado === 'entregado' ? 'v' : '') + '">' + estTxt + '</span></div>' +
      '<div class="dc">' + (pl ? '<div class="ings">' + (pl.ingredientes || []).map((i) => '<span>' + esc(i) + '</span>').join('') + '</div>' : '') +
      '<div class="acc"><span class="hint" style="align-self:center">' + icon('pin') + ' ' + mod + '</span>' +
      (activo ? '<button class="mini" data-mod="' + e.id + '"' + (emer ? '' : ' disabled title="Ya pasó la hora límite"') + '>Cambiar cómo lo recibo</button><button class="mini pel" data-om="' + e.id + '"' + (antes ? '' : ' disabled title="Ya pasó la hora límite"') + '>Omitir día</button>' : '') + '</div>' +
      (activo && !antes ? '<p class="hint">Para omitir el día: hasta las ' + R.config.corte_hora + ':00 del día anterior.' + (emer ? ' Puedes cambiar cómo lo recibes hasta las ' + R.config.emergencia_hora + ':00 de hoy.' : '') + '</p>' : '') + '</div></article>';
  }

  async function accion(fn, args, ok, btn) {
    try { const r = await EA.busy(btn || document.createElement('button'), () => EA.rpc(fn, Object.assign({ p_token: token() }, args))); if (ok) EA.toast(typeof ok === 'function' ? ok(r) : ok); await cargar(); return true; }
    catch (e) { if (e.code === 'sesion_invalida') { EA.session.set('ctok', ''); return entrada(EA.msg(e)); } EA.toast(EA.msg(e)); return false; }
  }

  document.addEventListener('click', (ev) => {
    if (!R) return; const t = ev.target, p = R.pedidos[idx]; let b;
    if ((b = t.closest('[data-ped]'))) { idx = +b.dataset.ped; pintar(); }
    else if ((b = t.closest('#rsn'))) {
      EA.rpc('resena_mia', { p_token: token() }).catch(() => null).then((mia) => {
        let est = (mia && mia.estrellas) || 0;
        const m = EA.modal('Tu reseña', '<p class="hint" style="margin-bottom:10px">Es pública: la ve cualquier persona.</p><div class="star-pick" id="sp">' + [1, 2, 3, 4, 5].map((i) => '<button type="button" data-s="' + i + '" class="' + (i <= est ? 'on' : '') + '" aria-label="' + i + ' estrellas">★</button>').join('') + '</div><textarea class="inp" id="rt" rows="5" maxlength="400" style="margin-top:10px" placeholder="¿Qué te pareció la comida, el servicio, la entrega?">' + esc((mia && mia.texto) || '') + '</textarea><div class="fila fin"><button class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm" id="gs">Publicar</button></div>');
        m.el.querySelector('#sp').onclick = (x) => { const bt = x.target.closest('[data-s]'); if (!bt) return; est = +bt.dataset.s; m.el.querySelectorAll('#sp button').forEach((q) => q.classList.toggle('on', +q.dataset.s <= est)); };
        m.el.querySelector('#gs').onclick = async (x) => { if (await accion('resena_crear', { p_estrellas: est, p_texto: m.el.querySelector('#rt').value }, '¡Gracias! Tu reseña ya es pública', x.currentTarget)) m.close(); };
      });
    } else if ((b = t.closest('#notas'))) {
      const m = EA.modal('Recomendaciones para cocina', '<p class="hint" style="margin-bottom:12px">Si debemos tener en cuenta algo muy importante para la preparación de tu almuerzo, alergias o enfermedades, descríbelo aquí.</p><textarea class="inp" id="nt" rows="5" maxlength="300">' + esc(p.notas || '') + '</textarea><div class="fila fin"><button class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm" id="gs">Guardar</button></div>');
      m.el.querySelector('#gs').onclick = async (x) => { if (await accion('cliente_notas', { p_pedido: p.id, p_notas: m.el.querySelector('#nt').value }, 'Guardado', x.currentTarget)) m.close(); };
    } else if ((b = t.closest('[data-mod]'))) {
      const e = p.entregas.find((x) => x.id === b.dataset.mod);
      const op = (v, tx) => '<label class="opt"><input type="radio" name="mo" value="' + v + '"' + (e.modalidad === v ? ' checked' : '') + (v === 'delivery' && (!p.direccion || (C && C.delivery_activo === false)) ? ' disabled' : '') + '><span>' + tx + (v === 'delivery' && C && C.delivery_activo === false ? '<br><small class="hint">Suspendido por el momento (escasez de gasolina)</small>' : v === 'delivery' && !p.direccion ? '<br><small class="hint">Tu pedido no tiene dirección guardada</small>' : '') + '</span></label>';
      const m = EA.modal('Cambiar cómo lo recibo · ' + cap(EA.fecha(e.fecha)), '<p class="hint" style="margin-bottom:12px">Solo para este día, por emergencia.</p><div class="opts">' + op('local', 'Comer en el local') + op('retiro', 'Retirar en el local') + op('delivery', 'Delivery') + '</div><div class="fila fin"><button class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm" id="gs">Cambiar</button></div>');
      m.el.querySelector('#gs').onclick = async (x) => { const v = m.el.querySelector('input[name=mo]:checked'); if (!v) return; if (await accion('cliente_modalidad', { p_entrega: e.id, p_modalidad: v.value }, 'Listo, cambiamos tu día', x.currentTarget)) m.close(); };
    } else if ((b = t.closest('[data-om]'))) {
      const e = p.entregas.find((x) => x.id === b.dataset.om);
      EA.confirmar('¿Omitir este día?', 'No te llegará el almuerzo del ' + EA.fechaLarga(e.fecha) + ' y lo repondremos al final de tu plan.', 'Sí, omitir', () => accion('cliente_omitir', { p_entrega: e.id }, (r) => 'Omitido. Lo repusimos el ' + EA.fechaLarga(r.repuesto_en)));
    } else if (t.closest('#cancelar')) {
      EA.confirmar('¿Cancelar tu plan?', 'Dejarás de recibir los días que faltan. Puedes cancelar cuando quieras. Para dudas sobre días ya pagados, escríbenos por WhatsApp.', 'Sí, cancelar', () => accion('cliente_cancelar', { p_pedido: p.id }, 'Plan cancelado'));
    }
  });
  $('#salir').onclick = () => { EA.session.set('ctok', ''); R = null; entrada(); };

  EA.config().then((c) => { C = c; EA.waFab(c); }).catch(() => {}).finally(() => { if (token()) cargar(); else entrada(); });
})();
