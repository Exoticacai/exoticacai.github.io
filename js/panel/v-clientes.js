/* Clientes · lista con historial y WhatsApp */
(function () {
  'use strict';
  const P = PANEL, { $, $$, esc, icon } = EA;
  P.views.clientes = async (el) => {
    const L = await P.call('admin_clientes'); let q = '', f = '';
    const lista = () => L.filter((c) => (!q || (c.nombre + ' ' + c.telefono + ' ' + (c.email || '')).toLowerCase().includes(q)) && (!f || (f === 'activo' ? c.activo : !c.activo)));
    const draw = () => { const x = lista(); $('#cnt').textContent = x.length + ' de ' + L.length + ' clientes';
      $('#tb').innerHTML = x.map((c) => '<tr class="click" data-id="' + c.id + '" tabindex="0"><td><b>' + esc(c.nombre) + '</b><br><small class="hint">' + esc(c.telefono) + '</small></td><td class="r">' + c.pedidos + '</td><td class="r">' + P.m(c.gastado) + '</td><td>' + (c.ultimo ? EA.fecha(c.ultimo.slice(0, 10)) : '—') + '</td><td class="r">' + c.restantes + '</td><td><span class="st ' + (c.activo ? 'v' : '') + '">' + (c.activo ? 'Con plan activo' : 'Sin plan activo') + '</span></td></tr>').join('') || '<tr><td colspan="6" class="vacio">No hay clientes con estos filtros.</td></tr>'; };
    const cols = [{ t: 'Nombre', v: (c) => c.nombre }, { t: 'WhatsApp', v: (c) => c.telefono }, { t: 'Correo', v: (c) => c.email }, { t: 'Pedidos', v: (c) => c.pedidos }, { t: 'Total pagado', v: (c) => c.gastado }, { t: 'Último pedido', v: (c) => c.ultimo }, { t: 'Almuerzos por entregar', v: (c) => c.restantes }, { t: 'Cliente desde', v: (c) => c.creado }];
    el.innerHTML = '<div class="pgh"><div><h2>Clientes</h2><p id="cnt"></p></div>' + P.exportBtns('xc') + '</div><div class="cd"><div class="fbar" style="grid-template-columns:1fr"><div class="row"><input class="inp" id="q" type="search" placeholder="Buscar por nombre, WhatsApp o correo" style="flex:1;min-width:220px"><select class="inp" id="f" style="max-width:220px"><option value="">Todos</option><option value="activo">Con plan activo</option><option value="no">Sin plan activo</option></select></div></div><div class="tw"><table class="tb2"><thead><tr><th>Cliente</th><th class="r">Pedidos</th><th class="r">Pagado</th><th>Último pedido</th><th class="r">Por entregar</th><th>Estado</th></tr></thead><tbody id="tb"></tbody></table></div></div>';
    $('#q').oninput = (e) => { q = e.target.value.toLowerCase().trim(); draw(); }; $('#f').onchange = (e) => { f = e.target.value; draw(); };
    $$('[data-x]', el).forEach((b) => (b.onclick = () => (b.dataset.x === 'csv' ? P.csv : P.xls)('clientes-exotic-acai', cols, L)));
    const abrir = async (id) => { try {
      const r = await P.call('admin_cliente', { p_id: id }), c = r.cliente, ex = Object.entries(r.excluidos || {});
      P.drawer('<h3 style="font-size:1.5rem">' + esc(c.nombre) + '</h3><p class="hint">Cliente desde ' + EA.fecha(c.creado.slice(0, 10)) + '</p><div class="row" style="margin:10px 0"><a class="mini" target="_blank" rel="noopener" href="' + P.wa(c.telefono, 'Hola ' + c.nombre.split(' ')[0] + ', soy de Exotic Açaí. ') + '">' + icon('wa') + ' ' + esc(c.telefono) + '</a>' + (c.email ? '<a class="mini" href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : '') + '</div>' +
        (ex.length ? '<h3 style="font-size:1rem;margin-top:14px">Ingredientes que más quita</h3><div class="ings" style="margin-top:6px">' + ex.map(([k, n]) => '<span class="x">sin ' + esc(k) + ' × ' + n + '</span>').join('') + '</div>' : '') +
        '<h3 style="font-size:1.1rem;margin-top:18px">Pedidos</h3>' + (r.pedidos.map((p) => '<div class="item"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b>' + esc(p.codigo) + ' · ' + (p.tipo === 'plan' ? 'Plan de ' + p.almuerzos : 'Día de prueba') + '</b><span>' + P.m(p.total) + '</span></div><small>' + EA.fecha(p.creado.slice(0, 10)) + ' · ' + esc(p.modalidad) + (p.direccion ? ' · ' + esc(p.direccion) : '') + ' · ' + (p.metodo_pago === 'payphone' ? 'tarjeta' : 'transferencia') + '</small>' +
          '<div class="row"><span class="st ' + (p.estado_pago === 'pagado' ? 'v' : '') + '">' + p.estado_pago + '</span><span class="st ' + (p.estado === 'activo' ? 'v' : 'n') + '">' + p.estado + '</span><small>' + p.entregados + ' entregados · ' + p.restantes + ' por venir' + (p.omitidos ? ' · ' + p.omitidos + ' omitidos' : '') + '</small></div></div>').join('') || '<p class="vacio">Sin pedidos.</p>'));
    } catch (e) { P.fail(e); } };
    el.onclick = (e) => { const r = e.target.closest('[data-id]'); if (r) abrir(r.dataset.id); }; el.onkeydown = (e) => { if (e.key === 'Enter') { const r = e.target.closest('[data-id]'); if (r) abrir(r.dataset.id); } };
    draw();
  };
})();
