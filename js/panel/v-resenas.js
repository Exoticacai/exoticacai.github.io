/* Reseñas · lo que ven todos en el sitio; se puede ocultar una reseña inapropiada */
(function () {
  'use strict';
  const P = PANEL, { $, $$, esc, icon } = EA;
  P.views.resenas = async (el) => {
    const r = await P.call('admin_resenas'), L = r.lista;
    el.innerHTML = '<div class="pgh"><div><h2>Reseñas</h2><p>Las que están visibles las ve cualquier persona en el sitio (solo nombre, estrellas y texto).</p></div><a class="mini" target="_blank" rel="noopener" href="/resenas.html">' + icon('arrow') + ' Ver como cliente</a></div>' +
      '<div class="kpis">' + P.kpi('Promedio', r.promedio ? String(r.promedio).replace('.', ',') + ' ★' : '—') + P.kpi('Visibles', r.visibles) + P.kpi('Ocultas', L.length - r.visibles) + '</div>' +
      '<div class="cd" style="margin-top:14px">' + (L.length ? L.map((x) => '<div class="item"><div class="row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start"><div><b>' + esc(x.nombre) + '</b> ' + EA.estrellas(x.estrellas) + (x.visible ? '' : ' <span class="st">oculta</span>') + '<br><small>' + EA.fechaLarga(x.fecha) + ' · ' + esc(x.cliente) + ' · ' + esc(x.telefono) + '</small></div>' +
        '<button class="mini ' + (x.visible ? 'pel' : 'ok') + '" data-rv="' + x.id + '" data-v="' + (x.visible ? 0 : 1) + '">' + (x.visible ? 'Ocultar' : 'Mostrar') + '</button></div><p style="margin:6px 0 0">' + esc(x.texto) + '</p></div>').join('') : '<p class="vacio">Todavía no hay reseñas. Los clientes la dejan desde Mi menú.</p>') + '</div>';
    $$('[data-rv]').forEach((b) => (b.onclick = () => EA.busy(b, async () => { try { await P.call('admin_resena_estado', { p_id: b.dataset.rv, p_visible: b.dataset.v === '1' }); EA.toast(b.dataset.v === '1' ? 'Reseña visible' : 'Reseña oculta'); P.views.resenas(el).catch(P.fail); } catch (e) { P.fail(e); } })));
  };
})();
