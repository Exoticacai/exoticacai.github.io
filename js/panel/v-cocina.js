/* Cocina · lista del día por modalidad, mermas y platos más pedidos */
(function () {
  'use strict';
  const P = PANEL, { $, $$, esc, icon } = EA;
  const MOD = { delivery: ['Delivery', 'truck'], retiro: ['Retiro en el local', 'bag'], local: ['Comen en el local', 'store'] };
  const MOTIVOS = ['vencimiento', 'sobrante de producción', 'error de preparación', 'devolución de cliente', 'daño en transporte'], UNID = { ingrediente: 'kg', plato: 'porción', empaque: 'u' };

  async function dia(el) {
    const fer = new Set(P.C.feriados || []); let f = P.C.hoy;
    const lab = (iso) => { const w = EA.dow(iso); return w >= 1 && w <= 5 && !fer.has(iso); };
    const paso = (iso, d) => { let x = EA.addDias(iso, d); while (!lab(x)) x = EA.addDias(x, d); return x; };
    if (!lab(f)) f = paso(f, 1);
    async function draw() {
      const r = await P.call('admin_cocina', { p_fecha: f }), t = r.totales, notas = r.entregas.filter((e) => e.notas);
      const grupos = ['delivery', 'retiro', 'local'].map((m) => [m, r.entregas.filter((e) => e.modalidad === m)]).filter((g) => g[1].length);
      el.innerHTML = '<div class="fechas no-print"><button class="mini" id="ant" aria-label="Día anterior">' + icon('back') + '</button><h2>' + P.cap(EA.fechaLarga(f)) + (f === P.C.hoy ? ' · hoy' : '') + '</h2><button class="mini" id="sig" aria-label="Día siguiente">' + icon('arrow') + '</button><button class="mini" id="hoy">Hoy</button><button class="mini" id="imp">' + icon('printer') + ' Imprimir</button></div>' +
        '<div class="cd">' + (r.plato ? '<div class="plato-h"><img src="' + esc(r.plato.foto || '/assets/img/logo.webp') + '" alt=""><div><h3 style="margin:0 0 6px">' + esc(r.plato.nombre) + '</h3><div class="ings">' + (r.plato.ingredientes || []).map((i) => '<span>' + esc(i) + '</span>').join('') + '</div></div></div>' : '<p class="vacio">No hay plato asignado a este día. Asígnalo en Menú.</p>') + '</div>' +
        '<div class="kpis">' + P.kpi('Almuerzos a preparar', t.total, '', t.entregados + ' ya entregados') + P.kpi('Delivery', t.delivery) + P.kpi('Retiro', t.retiro) + P.kpi('En el local', t.local) + '</div>' +
        '<div class="cd pedido-grande"><div class="cd-h"><div><h3>Pedido grande del día</h3><p>Lo que cocina debe preparar hoy, junto.</p></div></div>' +
          '<div class="pg-grid"><div class="pg-n"><b>' + t.total + '</b><span>almuerzos</span></div>' + grupos.map(([m, L]) => '<div class="pg-n"><b>' + L.length + '</b><span>' + icon(MOD[m][1]) + ' ' + MOD[m][0] + '</span></div>').join('') + '</div>' +
          (r.plato ? '<p class="hint" style="margin-top:10px"><b>' + t.total + ' × ' + esc(r.plato.nombre) + '</b></p>' : '') +
          (r.aforo_local ? '<p class="hint">Cupo en el local: <b>' + t.local + ' de ' + r.aforo_local + '</b>' + (t.local >= r.aforo_local ? ' · lleno' : '') + '</p>' : '') +
          (notas.length ? '<h4 class="sem" style="margin-top:12px">' + icon('info') + ' Recomendaciones importantes (' + notas.length + ')</h4>' + notas.map((e) => '<div class="nota-c"><b>' + esc(e.nombre) + '</b> · <small>' + esc(e.codigo) + ' · ' + MOD[e.modalidad][0] + '</small><p>' + esc(e.notas) + '</p></div>').join('') : '<p class="hint" style="margin-top:10px">Sin recomendaciones especiales hoy.</p>') + '</div>' +
        '<div class="cd"><div class="cd-h"><div><h3>Entregas · ' + t.entregados + ' de ' + t.total + ' listas</h3></div></div><div class="bar v" style="margin-bottom:6px"><i style="width:' + (t.total ? (t.entregados / t.total) * 100 : 0) + '%"></i></div>' +
        (grupos.length ? grupos.map(([m, L]) => '<p class="sem">' + icon(MOD[m][1]) + ' ' + MOD[m][0] + ' · ' + L.length + '</p>' + L.map((e) => '<div class="item"><div class="row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start"><div><b>' + esc(e.nombre) + '</b> ' + (e.estado_pago !== 'pagado' ? '<span class="st">pago pendiente</span>' : '') + '<br><small>' + esc(e.codigo) + (e.ventana ? ' · ' + esc(e.ventana) : '') + '</small></div>' +
          '<button class="mini no-print ' + (e.estado === 'entregado' ? 'ok' : '') + '" data-ent="' + e.id + '" data-e="' + e.estado + '">' + (e.estado === 'entregado' ? icon('check') + ' Entregado' : 'Marcar entregado') + '</button></div>' +
          (m === 'delivery' ? '<small>' + icon('pin') + ' ' + esc(e.direccion || '') + (e.referencia ? ' · ' + esc(e.referencia) : '') + (e.distancia_km != null ? ' · ' + (+e.distancia_km).toFixed(1) + ' km' : '') + (e.lat != null ? ' · <a class="no-print" href="https://www.google.com/maps?q=' + e.lat + ',' + e.lng + '" target="_blank" rel="noopener">ver mapa</a>' : '') + '</small>' : '') +
          (e.notas ? '<div class="nota-c"><small>Recomendación:</small> ' + esc(e.notas) + '</div>' : '') + '<div class="row no-print"><a class="mini" target="_blank" rel="noopener" href="' + P.wa(e.telefono) + '">' + icon('wa') + ' ' + esc(e.telefono) + '</a></div></div>').join('')).join('') : '<p class="vacio">No hay entregas este día.</p>') + '</div>';
      $('#ant').onclick = () => { f = paso(f, -1); draw().catch(P.fail); }; $('#sig').onclick = () => { f = paso(f, 1); draw().catch(P.fail); }; $('#hoy').onclick = () => { f = lab(P.C.hoy) ? P.C.hoy : paso(P.C.hoy, 1); draw().catch(P.fail); }; $('#imp').onclick = () => window.print();
      $$('[data-ent]').forEach((b) => (b.onclick = () => EA.busy(b, async () => { try { await P.call('admin_entrega', { p_entrega: b.dataset.ent, p_estado: b.dataset.e === 'entregado' ? 'programado' : 'entregado' }); await draw(); } catch (e) { P.fail(e); } })));
    }
    await draw();
  }

  async function mermas(el) {
    const st = P.periodo('mermas', '30d');
    el.innerHTML = '<div class="pgh"><div><p>Registra lo que se pierde para saber qué ajustar en las compras.</p></div><div id="per"></div></div><div id="cuerpo"></div>';
    async function draw() {
      P.periodoUI($('#per'), 'mermas', st, () => draw().catch(P.fail), [['7d', '7 días'], ['30d', '30 días'], ['mes', 'Este mes'], ['mes_ant', 'Mes anterior'], ['custom', 'Personalizado']]);
      const rg = P.rango(st), r = await P.call('admin_mermas', { p_desde: rg.a, p_hasta: rg.b }), mot = Object.entries(r.por_motivo).sort((a, b) => b[1] - a[1]);
      $('#cuerpo').innerHTML = '<div class="kpis">' + P.kpi('Mermas del periodo', P.m(r.total), P.delta(r.total, r.previo, true), 'costo estimado') + P.kpi('% de las compras', r.compras ? P.n((r.total / r.compras) * 100, 1) + '%' : '—', '', r.compras ? 'sobre ' + P.m(r.compras) + ' en ingredientes' : 'registra compras en Finanzas') + P.kpi('Registros', r.registros) + P.kpi('Mayor motivo', mot.length ? esc(P.cap(mot[0][0])) : '—') + '</div>' +
        (r.por_item.length ? '<div class="alerta" style="margin-top:14px">' + icon('info') + '<div><b>Lo que más se pierde: ' + esc(r.por_item[0].item) + '</b><span>' + r.por_item[0].registros + ' registros por ' + P.m(r.por_item[0].costo) + '. Ajusta la compra o la porción de ese producto.</span></div></div>' : '') +
        '<div class="grid g2" style="margin-top:14px"><div class="cd"><div class="cd-h"><div><h3>Por motivo</h3></div></div>' + P.cv('g-mo') + '</div><div class="cd"><div class="cd-h"><div><h3>Por semana</h3><p>Últimas 8 semanas</p></div></div>' + P.cv('g-ms') + '</div></div>' +
        '<div class="cd" style="margin-top:14px"><div class="cd-h"><div><h3>Registro de mermas</h3></div><button class="btn btn-acai btn-sm" id="nm">' + icon('plus') + ' Registrar merma</button></div><div class="tw"><table class="tb2"><thead><tr><th>Fecha</th><th>Producto</th><th class="r">Cantidad</th><th>Motivo</th><th class="r">Costo</th><th></th></tr></thead><tbody>' +
        (r.lista.map((m) => '<tr><td>' + EA.fecha(m.fecha) + '</td><td><b>' + esc(m.item) + '</b><br><small class="hint">' + esc(m.tipo) + (m.nota ? ' · ' + esc(m.nota) : '') + '</small></td><td class="r">' + P.n(m.cantidad, m.cantidad % 1 ? 1 : 0) + ' ' + esc(m.unidad) + '</td><td>' + esc(m.motivo) + '</td><td class="r">' + P.m(m.costo) + '</td><td class="r"><button class="mini pel" data-mb="' + m.id + '" aria-label="Eliminar">' + icon('trash') + '</button></td></tr>').join('') || '<tr><td colspan="6" class="vacio">Sin mermas en este periodo.</td></tr>') + '</tbody></table></div></div>';
      P.chart('g-mo', { type: 'doughnut', data: { labels: mot.map((x) => P.cap(x[0])), datasets: [{ data: mot.map((x) => x[1]), backgroundColor: [P.COL.ac, P.COL.ho, P.COL.ac3, P.COL.ho2, P.COL.ac2], borderWidth: 2, borderColor: '#fff' }] }, options: { cutout: '58%' } });
      P.chart('g-ms', { type: 'bar', data: { labels: r.por_semana.map((x) => EA.fechaCorta(x.semana).replace(' de ', ' ')), datasets: [{ label: 'Mermas ($)', data: r.por_semana.map((x) => +x.costo), backgroundColor: P.COL.ac, borderRadius: 6 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } });
      $$('[data-mb]').forEach((b) => (b.onclick = () => EA.confirmar('¿Eliminar este registro?', 'No se puede deshacer.', 'Eliminar', async () => { try { await P.call('admin_merma_borrar', { p_id: b.dataset.mb }); EA.toast('Eliminado'); draw().catch(P.fail); } catch (e) { P.fail(e); } })));
      $('#nm').onclick = () => {
        const m = EA.modal('Registrar merma', '<form id="mf" class="fgrid"><div class="fgrid c2"><label class="f"><span>Fecha</span><input class="inp" type="date" name="fecha" required value="' + P.C.hoy + '" max="' + P.C.hoy + '"></label><label class="f"><span>Tipo</span><select class="inp" name="tipo"><option value="ingrediente">Ingrediente</option><option value="plato">Plato preparado</option><option value="empaque">Empaque</option></select></label></div>' +
          '<label class="f"><span>Producto</span><input class="inp" name="item" required placeholder="Ej.: Aguacate, pollo, envases"></label><div class="fgrid c2"><label class="f"><span>Cantidad</span><input class="inp" name="cantidad" type="number" step="0.1" min="0.1" required></label><label class="f"><span>Unidad</span><select class="inp" name="unidad"><option>kg</option><option>porción</option><option>u</option></select></label></div>' +
          '<div class="fgrid c2"><label class="f"><span>Motivo</span><select class="inp" name="motivo">' + MOTIVOS.map((x) => '<option>' + x + '</option>').join('') + '</select></label><label class="f"><span>Costo estimado (US$)</span><input class="inp" name="costo" type="number" step="0.01" min="0" required></label></div><label class="f"><span>Nota (opcional)</span><input class="inp" name="nota"></label><div class="fila fin"><button type="button" class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm">Guardar</button></div></form>');
        const f = m.el.querySelector('#mf'); f.tipo.onchange = () => { f.unidad.value = UNID[f.tipo.value]; };
        f.onsubmit = (e) => { e.preventDefault(); EA.busy(f.querySelector('.btn-acai'), async () => { try { await P.call('admin_merma_guardar', { p: { fecha: f.fecha.value, tipo: f.tipo.value, item: f.item.value, cantidad: +f.cantidad.value, unidad: f.unidad.value, motivo: f.motivo.value, costo: +f.costo.value, nota: f.nota.value } }); m.close(); EA.toast('Merma registrada'); draw().catch(P.fail); } catch (er) { P.fail(er); } }); };
      };
    }
    await draw();
  }

  async function ranking(el) {
    const d = await P.call('admin_resultados', { p_desde: EA.addDias(P.C.hoy, -29), p_hasta: P.C.hoy }), L = d.platos, tot = L.reduce((n, x) => n + x.almuerzos, 0) || 1;
    el.innerHTML = '<div class="cd"><div class="cd-h"><div><h3>Platos más pedidos</h3><p>Almuerzos de las últimas 4 semanas y las próximas 2. Sirve para saber qué cocinar más y qué ofrecer primero.</p></div></div>' +
      (L.length ? L.map((x, i) => '<div class="emb-r" style="margin-bottom:12px"><div class="t"><span><b>' + (i + 1) + '.</b> ' + esc(x.nombre) + '</span></div><div class="bar v"><i style="width:' + (x.almuerzos / L[0].almuerzos) * 100 + '%"></i></div><div class="t" style="justify-content:flex-end"><b>' + x.almuerzos + ' · ' + P.n((x.almuerzos / tot) * 100) + '%</b></div></div>').join('') : '<p class="vacio">Todavía no hay almuerzos programados con menú asignado.</p>') + '</div>';
  }

  P.views.cocina = async (el) => {
    let tab = 'dia';
    el.innerHTML = P.tabsUI([['dia', 'Día a día'], ['mermas', 'Mermas'], ['top', 'Más pedidos']], tab) + '<div id="cc" style="display:grid;gap:16px;margin-top:16px"></div>';
    const go = () => { P.kill(); $$('.tab', el).forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === tab)); const h = $('#cc'); h.innerHTML = P.skeleton(); ({ dia, mermas, top: ranking })[tab](h).catch(P.fail); };
    $('.tabs', el).onclick = (e) => { const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; go(); } };
    go();
  };
})();
