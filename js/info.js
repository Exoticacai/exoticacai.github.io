(function () {
  'use strict';
  const { $, esc, money, icon } = EA;
  EA.trackOnce('info');
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-ev]'); if (a) EA.track(a.dataset.ev); });
  const li = (t) => '<li>' + icon('check') + '<span>' + t + '</span></li>';
  EA.config().then((c) => {
    EA.waFab(c);
    const lanz = c.en_lanzamiento, n = c.almuerzos_plan, r = c.radio_incluido_km;
    $('#plan').innerHTML = '<div>' + (lanz ? '<span class="lanz">Precio de lanzamiento</span>' : '') + '<p class="nom" style="margin-top:12px">Plan mensual</p>' +
      '<h2 style="margin:6px 0 10px">' + n + ' almuerzos · lunes a viernes</h2>' +
      '<div class="precio"><b>' + money(c.precio_actual) + '</b>' + (lanz ? '<s>' + money(c.precio_plan) + '</s>' : '') + '</div>' +
      '<p class="hint" style="margin-top:6px">' + (lanz ? 'Lanzamiento hasta el ' + EA.fechaCorta(c.lanzamiento_hasta) + ', luego ' + money(c.precio_plan) + '. ' : '') + 'IVA incluido.</p></div>' +
      '<div class="col2"><ul>' + [
        'Un almuerzo saludable cada día laborable',
        'Envases incluidos',
        'Delivery incluido hasta ' + r + ' km del local',
        'Menú de la semana abierto: míralo antes de pedir',
        'Quita los ingredientes que no quieras, día por día',
        'Come en el local, retira o recibe a domicilio'].map(li).join('') + '</ul>' +
      '<div class="aviso" style="margin-top:16px">' + icon('info') + '<span>Cancela en cualquier momento. Sin permanencia mínima: desde Mi menú o por WhatsApp.</span></div>' +
      '<a class="btn btn-acai" style="margin-top:16px;width:100%" href="/pedir.html" data-ev="cta_plan">Pedir mi plan ' + icon('arrow', 'go') + '</a></div>';
    $('#prueba').innerHTML = '<div style="display:grid;gap:10px"><p class="nom" style="font:800 .74rem/1 var(--f-sans);letter-spacing:.14em;text-transform:uppercase;color:var(--hoja)">Para probar</p><h2 style="font-size:1.6rem;color:var(--acai)">Reserva 1 almuerzo por ' + money(c.precio_prueba) + '</h2>' +
      '<p class="hint">Un solo almuerzo para conocernos. Incluye envase y delivery hasta ' + r + ' km. IVA incluido.</p><div><a class="btn btn-ghost" href="/pedir.html?plan=prueba" data-ev="cta_prueba">Probar 1 día</a></div></div>';
    $('#mods').innerHTML = [['store', 'En el local', 'Come aquí, en ' + esc(c.direccion) + '.'], ['bag', 'Para retirar', 'Pasa por el local y llévatelo.'], ['truck', 'Delivery', 'Hasta ' + r + ' km del local el delivery va incluido. Más lejos se suma un costo según la distancia.']]
      .map((m) => '<div class="cd mod">' + icon(m[0]) + '<h3>' + m[1] + '</h3><p>' + m[2] + '</p></div>').join('');
    const rg = c.rangos || [];
    $('#delivery').innerHTML = '<h3 style="font-size:1.2rem;color:var(--acai)">' + icon('pin') + ' ¿Cuánto cuesta el delivery?</h3>' +
      '<p class="hint" style="margin-top:6px">Calculamos la distancia en línea recta desde el local hasta tu ubicación y te mostramos el costo antes de confirmar.</p>' +
      '<table class="rg"><thead><tr><th>Distancia</th><th>Costo</th></tr></thead><tbody><tr><td>Hasta ' + r + ' km</td><td><b>Incluido</b></td></tr>' +
      (rg.length ? rg.map((x, i) => '<tr><td>Hasta ' + x.hasta_km + ' km</td><td>+' + money(x.costo, true) + (c.delivery_cobro === 'mensual' ? ' al mes' : ' por entrega') + '</td></tr>').join('') : '<tr><td>Más de ' + r + ' km</td><td>Te lo mostramos al poner tu ubicación</td></tr>') + '</tbody></table>';
    const faq = [
      ['¿Puedo cancelar cuando quiera?', 'Sí, en cualquier momento y sin permanencia mínima. Lo haces desde Mi menú o escribiéndonos por WhatsApp.'],
      ['¿Puedo saltarme un día?', 'Sí. Desde Mi menú omites un día hasta las ' + c.corte_hora + ':00 del día anterior y se repone al final de tu plan.'],
      ['¿Cómo quito un ingrediente?', 'Al final del pedido eliges, día por día, lo que no quieres. Después puedes cambiarlo desde Mi menú hasta las ' + c.corte_hora + ':00 del día anterior.'],
      ['¿Y si tengo una alergia?', 'Marca el ingrediente y escríbenos por WhatsApp para confirmarlo. Nuestra cocina maneja varios ingredientes, así que no podemos asegurar ausencia total de trazas.'],
      ['¿Puedo cambiar cómo recibo mi almuerzo?', 'Sí, por emergencia puedes cambiar la modalidad de un día desde Mi menú hasta las ' + c.emergencia_hora + ':00 de ese mismo día.'],
      ['¿Cómo pago?', 'Por transferencia o con tarjeta: te enviamos un link de pago por WhatsApp. Los precios incluyen IVA.'],
      ['¿Entregan en feriados?', 'No. Tus ' + n + ' almuerzos se reparten solo en días laborables, y los feriados se saltan.']];
    $('#faq').innerHTML = faq.map((f, i) => '<details' + (i === 0 ? ' open' : '') + '><summary>' + f[0] + icon('arrow') + '</summary><p>' + esc(f[1]) + '</p></details>').join('');
    $('#local').textContent = c.direccion + (c.horario_local ? ' · ' + c.horario_local : '');
    $('#pie-dir').textContent = c.direccion;
  }).catch((e) => { $('#plan').innerHTML = '<p>' + esc(EA.msg(e)) + '</p>'; });
})();
