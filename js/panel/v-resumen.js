/* Resumen · indicadores con variación contra el periodo anterior, alertas y gráficos */
(function () {
  'use strict';
  const P = PANEL, { $, esc, icon } = EA;
  const MOD = { local: 'En el local', retiro: 'Retiro', delivery: 'Delivery' }, MET = { transferencia: 'Transferencia', payphone: 'Tarjeta (Payphone)' };
  P.views.resumen = async (el) => {
    const st = P.periodo('resumen', '30d');
    el.innerHTML = '<div class="pgh"><div><h2>Resumen del negocio</h2><p id="sub">Cómo van los pedidos y las ventas.</p></div><div id="per"></div></div><div id="cuerpo">' + P.skeleton() + '</div>';
    async function draw() {
      P.periodoUI($('#per'), 'resumen', st, () => draw().catch(P.fail));
      const r = P.rango(st), d = await P.call('admin_resultados', { p_desde: r.a, p_hasta: r.b }), a = d.actual, p = d.previo, s = d.stock;
      const tick = a.pagados ? a.ingresos / a.pagados : 0, tickP = p.pagados ? p.ingresos / p.pagados : 0, conv = a.visitas ? (a.pedidos_web / a.visitas) * 100 : 0, convP = p.visitas ? (p.pedidos_web / p.visitas) * 100 : 0;
      const al = d.alertas || [], puede = (id) => ['cocina', 'pedidos', 'clientes', 'menu', 'marketing', 'finanzas'].includes(id) && !(P.ME.rol === 'ventas' && ['cocina', 'menu', 'finanzas', 'marketing'].includes(id));
      $('#cuerpo').innerHTML =
        (P.ME.rol === 'admin' ? '<a class="cd no-print" href="#/cocina" style="display:flex;align-items:center;gap:14px;text-decoration:none;background:var(--acai);color:var(--crema)"><span class="av" style="background:var(--crema);color:var(--acai)">' + icon('pot') + '</span><span style="flex:1"><b style="display:block;font-size:1.05rem">' + (s.entregas_hoy ? 'Hoy hay ' + s.entregas_hoy + (s.entregas_hoy === 1 ? ' almuerzo' : ' almuerzos') + ' para preparar' : 'Hoy no hay almuerzos programados') + '</b><small style="color:var(--acai-200)">Abrir la lista de Cocina</small></span>' + icon('arrow') + '</a>' : '') +
        '<div class="kpis">' + P.kpi('Ingresos cobrados', P.m(a.ingresos), P.delta(a.ingresos, p.ingresos), 'IVA incluido') + P.kpi('Pedidos', P.n(a.pedidos), P.delta(a.pedidos, p.pedidos)) + P.kpi('Clientes nuevos', P.n(a.nuevos), P.delta(a.nuevos, p.nuevos), P.n(s.clientes) + ' en total') + P.kpi('Almuerzos entregados', P.n(a.entregados), P.delta(a.entregados, p.entregados)) +
        P.kpi('Planes activos', P.n(s.activos), '', 'ahora mismo') + P.kpi('Por cobrar', P.m(s.por_cobrar), '', 'pedidos activos sin pago') + P.kpi('Ticket promedio', P.m(tick), P.delta(tick, tickP), 'por pedido cobrado') + P.kpi('Conversión', P.n(conv, 1) + '%', P.delta(conv, convP), 'visitas que piden') + '</div>' +
        '<div class="cd"><div class="cd-h"><div><h3>Alertas</h3><p>Se calculan solas con los datos de hoy.</p></div></div><div class="alertas">' + (al.length ? al.map((x) => { const ok = puede(x.ir); return '<' + (ok ? 'a href="#/' + x.ir + '"' : 'div') + ' class="alerta">' + icon('alert') + '<div><b>' + esc(x.titulo) + '</b><span>' + esc(x.detalle) + '</span></div></' + (ok ? 'a' : 'div') + '>'; }).join('') : '<div class="alerta ok">' + icon('check') + '<div><b>Todo en orden</b><span>No hay nada urgente por revisar.</span></div></div>') + '</div></div>' +
        '<div class="cd"><div class="cd-h"><div><h3>Ventas por día</h3><p>Ingresos cobrados y pedidos creados</p></div></div>' + P.cv('g-v', 'alto') + '</div>' +
        '<div class="grid g2"><div class="cd"><div class="cd-h"><div><h3>Cómo lo reciben</h3><p>Pedidos del periodo</p></div></div>' + P.cv('g-m') + '</div><div class="cd"><div class="cd-h"><div><h3>De dónde llegan</h3><p>Pedidos por fuente</p></div></div>' + P.cv('g-f') + '</div></div>' +
        '<div class="grid g2"><div class="cd"><div class="cd-h"><div><h3>Almuerzos por día de la semana</h3><p>Promedio de las últimas 4 semanas</p></div></div>' + P.cv('g-d') + '</div><div class="cd"><div class="cd-h"><div><h3>Platos más pedidos</h3><p>Últimas 4 semanas y próximas 2</p></div></div>' + P.cv('g-p') + '</div></div>' +
        '<div class="cd"><div class="cd-h"><div><h3>Clientes nuevos por semana</h3><p>Últimas 12 semanas</p></div></div>' + P.cv('g-s', 'bajo') + '</div>';
      const C = P.COL, vd = d.ventas_dia;
      P.chart('g-v', { data: { labels: vd.map((x) => EA.fecha(x.fecha).replace(/^\S+ /, '')), datasets: [{ type: 'bar', label: 'Ingresos cobrados ($)', data: vd.map((x) => +x.ingresos), backgroundColor: C.ac, borderRadius: 6, yAxisID: 'y', order: 2 }, { type: 'line', label: 'Pedidos', data: vd.map((x) => x.pedidos), borderColor: C.ho2, backgroundColor: C.ho2, borderWidth: 3, tension: 0.3, pointRadius: vd.length > 45 ? 0 : 3, yAxisID: 'y1', order: 1 }] },
        options: { interaction: { mode: 'index', intersect: false }, scales: { y: { beginAtZero: true, grid: { color: C.ln }, title: { display: true, text: 'US$' } }, y1: { beginAtZero: true, position: 'right', grid: { display: false }, ticks: { precision: 0 }, title: { display: true, text: 'Pedidos' } }, x: { grid: { display: false }, ticks: { autoSkip: true, maxRotation: 0 } } } } });
      const mk = Object.keys(d.modalidad), me = Object.keys(d.metodo);
      P.chart('g-m', { type: 'doughnut', data: { labels: mk.map((k) => MOD[k] || k), datasets: [{ data: mk.map((k) => d.modalidad[k]), backgroundColor: [C.ac, C.ho, C.ac3], borderWidth: 2, borderColor: '#fff' }] }, options: { cutout: '58%' } });
      P.chart('g-f', { type: 'bar', data: { labels: d.fuente.map((x) => P.cap(x.fuente)), datasets: [{ label: 'Pedidos', data: d.fuente.map((x) => x.pedidos), backgroundColor: [C.ac, C.ho, C.ac3, C.ho2, C.ac6], borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } } } });
      P.chart('g-d', { type: 'bar', data: { labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'], datasets: [{ label: 'Almuerzos por día', data: d.dow, backgroundColor: C.ac, borderRadius: 8 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } });
      P.chart('g-p', { type: 'bar', data: { labels: d.platos.map((x) => x.nombre.length > (innerWidth < 600 ? 16 : 34) ? x.nombre.slice(0, innerWidth < 600 ? 15 : 32) + '…' : x.nombre), datasets: [{ label: 'Almuerzos', data: d.platos.map((x) => x.almuerzos), backgroundColor: C.ho, borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } } } });
      P.chart('g-s', { type: 'bar', data: { labels: d.semanas.map((x) => EA.fechaCorta(x.semana).replace(' de ', ' ')), datasets: [{ label: 'Clientes nuevos', data: d.semanas.map((x) => x.nuevos), backgroundColor: C.ac3, borderRadius: 6 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false }, ticks: { maxRotation: 0 } } } } });
    }
    await draw();
  };
})();
