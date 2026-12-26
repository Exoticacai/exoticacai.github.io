/* Cocina · lista del día por modalidad, mermas y platos más pedidos */
(function () {
  'use strict';
  const P = PANEL, { $, $$, esc, icon } = EA;
  const MOD = { delivery: ['Delivery', 'truck', 'Delivery'], retiro: ['Retiro en el local', 'bag', 'Retiro'], local: ['Comen en el local', 'store', 'Local'] };
  const MOTIVOS = ['vencimiento', 'sobrante de producción', 'error de preparación', 'devolución de cliente', 'daño en transporte'], UNID = { ingrediente: 'kg', plato: 'porción', empaque: 'u' };

  async function dia(el) {
    const fer = new Set(P.C.feriados || []); let f = P.C.hoy, r = null, filtro = 'todos', vista = 'pend', q = '';
    const lab = (iso) => { const w = EA.dow(iso); return w >= 1 && w <= 5 && !fer.has(iso); };
    const paso = (iso, d) => { let x = EA.addDias(iso, d); while (!lab(x)) x = EA.addDias(x, d); return x; };
    if (!lab(f)) f = paso(f, 1);
    const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const cuenta = () => { const A = r.entregas, c = { total: A.length, hechas: A.filter((e) => e.estado === 'entregado').length }; ['delivery', 'retiro', 'local'].forEach((m) => { c[m] = A.filter((e) => e.modalidad === m).length; c[m + '_p'] = A.filter((e) => e.modalidad === m && e.estado !== 'entregado').length; }); return c; };

    async function cargaDia() { r = await P.call('admin_cocina', { p_fecha: f }); draw(); }

    function tarjeta(e, n) {
      const hecho = e.estado === 'entregado', m = MOD[e.modalidad];
      return '<article class="ec ' + e.modalidad + (hecho ? ' hecho' : '') + '" data-id="' + e.id + '"><div class="ec-n">' + (e.modalidad === 'delivery' && !hecho && n ? n : icon(hecho ? 'check' : m[1])) + '</div><div class="ec-b">' +
        '<div class="ec-t"><b>' + esc(e.nombre) + '</b><span class="ec-m">' + icon(m[1]) + ' ' + m[2] + '</span></div>' +
        '<div class="ec-s"><span>' + esc(e.codigo) + '</span>' + (e.ventana ? '<span class="ec-v">' + icon('clock') + ' ' + esc(e.ventana) + '</span>' : '') + (e.estado_pago !== 'pagado' ? '<span class="ec-p">pago pendiente</span>' : '<span class="ec-ok">pagado</span>') + '</div>' +
        (e.modalidad === 'delivery' ? '<div class="ec-d">' + icon('pin') + '<span>' + esc(e.direccion || 'Sin dirección') + (e.referencia ? ' · ' + esc(e.referencia) : '') + (e.distancia_km != null ? ' · <b>' + (+e.distancia_km).toFixed(1) + ' km</b>' : '') + '</span></div>' : '') +
        (e.notas ? '<div class="nota-c"><small>Recomendación del cliente</small><p>' + esc(e.notas) + '</p></div>' : '') +
        '<div class="ec-a no-print"><a class="mini" target="_blank" rel="noopener" href="' + P.wa(e.telefono) + '">' + icon('wa') + ' WhatsApp</a>' + (e.modalidad === 'delivery' && e.lat != null ? '<a class="mini" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + e.lat + ',' + e.lng + '">' + icon('pin') + ' Mapa</a>' : '') +
        '<button class="ec-go ' + (hecho ? 'deshacer' : '') + '" data-ent="' + e.id + '" data-e="' + e.estado + '">' + (hecho ? 'Deshacer' : icon('check') + ' Entregado') + '</button></div></div></article>';
    }

    function draw() {
      const c = cuenta(), pct = c.total ? Math.round((c.hechas / c.total) * 100) : 0, t = r.totales;
      const notas = r.entregas.filter((e) => e.notas), pend = r.entregas.filter((e) => e.estado !== 'entregado');
      let L = r.entregas.filter((e) => (vista === 'pend' ? e.estado !== 'entregado' : e.estado === 'entregado') && (filtro === 'todos' || e.modalidad === filtro));
      if (q) L = L.filter((e) => norm(e.nombre + ' ' + e.codigo + ' ' + (e.direccion || '')).includes(norm(q)));
      const grupos = ['delivery', 'retiro', 'local'].map((m) => [m, L.filter((e) => e.modalidad === m)]).filter((g) => g[1].length);
      const chip = (id, txt, n) => '<button class="fc' + (filtro === id ? ' on' : '') + '" data-f="' + id + '">' + txt + ' <b>' + n + '</b></button>';
      el.innerHTML = '<div class="fechas no-print"><button class="mini" id="ant" aria-label="Día anterior">' + icon('back') + '</button><h2>' + P.cap(EA.fechaLarga(f)) + (f === P.C.hoy ? ' · hoy' : '') + '</h2><button class="mini" id="sig" aria-label="Día siguiente">' + icon('arrow') + '</button><button class="mini" id="hoy">Hoy</button><button class="mini" id="imp">' + icon('printer') + ' Imprimir</button></div>' +
        '<div class="cc-top"><div class="cd cc-plato">' + (r.plato ? '<img src="' + esc(r.plato.foto || '/assets/img/logo.webp') + '" alt=""><div><p class="kl">Plato del día</p><h3>' + esc(r.plato.nombre) + '</h3><div class="ings">' + (r.plato.ingredientes || []).map((i) => '<span>' + esc(i) + '</span>').join('') + '</div></div>' : '<p class="vacio" style="grid-column:1/-1">No hay plato asignado a este día. Asígnalo en Menú.</p>') + '</div>' +
        '<div class="cd cc-prog"><div class="ring" style="--p:' + pct + '"><b>' + pct + '%</b></div><div><p class="kl">Entregas</p><h3>' + c.hechas + ' de ' + c.total + '</h3><small class="hint">' + (c.total - c.hechas) + ' por entregar</small>' +
        (r.aforo_local ? '<div class="cupo"><div class="t"><span>Cupo del local</span><b>' + c.local + '/' + r.aforo_local + '</b></div><div class="bar ' + (c.local >= r.aforo_local ? 'lleno' : 'v') + '"><i style="width:' + Math.min(100, (c.local / r.aforo_local) * 100) + '%"></i></div></div>' : '') + '</div></div></div>' +
        '<details class="cd pgd" ' + (notas.length ? 'open' : '') + '><summary><span><b>Pedido grande del día</b><small>' + c.total + ' almuerzos' + (r.plato ? ' de ' + esc(r.plato.nombre) : '') + '</small></span>' + (notas.length ? '<span class="st">' + notas.length + (notas.length === 1 ? ' recomendación' : ' recomendaciones') + '</span>' : '') + '</summary>' +
        '<div class="pg-grid">' + [['Total', c.total, 'pot'], ['Delivery', c.delivery, 'truck'], ['Retiro', c.retiro, 'bag'], ['En el local', c.local, 'store']].map((x) => '<div class="pg-n"><b>' + x[1] + '</b><span>' + icon(x[2]) + ' ' + x[0] + '</span></div>').join('') + '</div>' +
        (notas.length ? '<h4 class="sem" style="margin-top:14px">' + icon('info') + ' Recomendaciones importantes</h4>' + notas.map((e) => '<div class="nota-c"><b>' + esc(e.nombre) + '</b> · <small>' + esc(e.codigo) + ' · ' + MOD[e.modalidad][0] + '</small><p>' + esc(e.notas) + '</p></div>').join('') : '<p class="hint" style="margin-top:12px">Sin recomendaciones especiales hoy.</p>') + '</details>' +
        '<div class="cd cc-lista"><div class="cc-tools no-print"><div class="fcs">' + chip('todos', 'Todos', c.total) + chip('delivery', 'Delivery', c.delivery) + chip('retiro', 'Retiro', c.retiro) + chip('local', 'Local', c.local) + '</div>' +
        '<input class="inp" id="bq" type="search" placeholder="Buscar nombre, código o dirección" value="' + esc(q) + '"><div class="tabs"><button class="tab" data-v="pend" aria-selected="' + (vista === 'pend') + '">Por entregar (' + pend.length + ')</button><button class="tab" data-v="hechas" aria-selected="' + (vista === 'hechas') + '">Entregadas (' + c.hechas + ')</button></div></div>' +
        (grupos.length ? grupos.map(([m, A]) => '<p class="sem">' + icon(MOD[m][1]) + ' ' + MOD[m][0] + ' · ' + A.length + (m === 'delivery' && vista === 'pend' ? ' <small style="text-transform:none;letter-spacing:0;font-weight:600">ordenadas de la más cerca a la más lejos</small>' : '') + '</p><div class="ec-l">' + A.map((e, i) => tarjeta(e, i + 1)).join('') + '</div>').join('') :
          '<p class="vacio">' + (c.total ? (vista === 'pend' ? '¡Todo entregado! 🎉' : 'Aún no hay entregas marcadas.') : 'No hay entregas este día.') + '</p>') + '</div>';
      $('#ant').onclick = () => { f = paso(f, -1); cargaDia().catch(P.fail); }; $('#sig').onclick = () => { f = paso(f, 1); cargaDia().catch(P.fail); }; $('#hoy').onclick = () => { f = lab(P.C.hoy) ? P.C.hoy : paso(P.C.hoy, 1); cargaDia().catch(P.fail); }; $('#imp').onclick = () => window.print();
      $$('[data-f]').forEach((b) => (b.onclick = () => { filtro = b.dataset.f; draw(); }));
      $$('[data-v]').forEach((b) => (b.onclick = () => { vista = b.dataset.v; draw(); }));
      const bq = $('#bq'); bq.oninput = () => { q = bq.value; const pos = bq.selectionStart; draw(); const n2 = $('#bq'); n2.focus(); n2.setSelectionRange(pos, pos); };
      $$('[data-ent]').forEach((b) => (b.onclick = () => EA.busy(b, async () => {
        const nuevo = b.dataset.e === 'entregado' ? 'programado' : 'entregado';
        try { await P.call('admin_entrega', { p_entrega: b.dataset.ent, p_estado: nuevo }); const e = r.entregas.find((x) => x.id === b.dataset.ent); if (e) e.estado = nuevo; EA.toast(nuevo === 'entregado' ? 'Marcado como entregado' : 'Devuelto a por entregar'); draw(); } catch (er) { P.fail(er); }
      })));
    }
    await cargaDia();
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
      P.chart('g-ms', { type: 'bar', data: { labels: r.por_semana.map((x) => EA.fechaCorta(x.semana).replace(' de ', ' ')), datasets: [{ label: 'Mermas', data: r.por_semana.map((x) => +x.costo), backgroundColor: P.COL.ac, borderRadius: 6 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } });
      $$('[data-mb]').forEach((b) => (b.onclick = () => EA.confirmar('¿Eliminar este registro?', 'No se puede deshacer.', 'Eliminar', async () => { try { await P.call('admin_merma_borrar', { p_id: b.dataset.mb }); EA.toast('Eliminado'); draw().catch(P.fail); } catch (e) { P.fail(e); } })));
      $('#nm').onclick = () => {
        const m = EA.modal('Registrar merma', '<form id="mf" class="fgrid"><div class="fgrid c2"><label class="f"><span>Fecha</span><input class="inp" type="date" name="fecha" required value="' + P.C.hoy + '" max="' + P.C.hoy + '"></label><label class="f"><span>Tipo</span><select class="inp" name="tipo"><option value="ingrediente">Ingrediente</option><option value="plato">Plato preparado</option><option value="empaque">Empaque</option></select></label></div>' +
          '<label class="f"><span>Producto</span><input class="inp" name="item" required placeholder="Ej.: Aguacate, pollo, envases"></label><div class="fgrid c2"><label class="f"><span>Cantidad</span><input class="inp" name="cantidad" type="number" step="0.1" min="0.1" required></label><label class="f"><span>Unidad</span><select class="inp" name="unidad"><option>kg</option><option>porción</option><option>u</option></select></label></div>' +
          '<div class="fgrid c2"><label class="f"><span>Motivo</span><select class="inp" name="motivo">' + MOTIVOS.map((x) => '<option>' + x + '</option>').join('') + '</select></label><label class="f"><span>Costo estimado</span><input class="inp" name="costo" type="number" step="0.01" min="0" required></label></div><label class="f"><span>Nota (opcional)</span><input class="inp" name="nota"></label><div class="fila fin"><button type="button" class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm">Guardar</button></div></form>');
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
