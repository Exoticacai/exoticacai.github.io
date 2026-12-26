/* Reseñas públicas: cualquiera las ve; solo clientes con pedido las escriben (desde Mi menú). */
(function () {
  'use strict';
  const { $, esc } = EA;
  EA.rpc('resenas_publicas', { p_limite: 100 }).then((r) => {
    const L = r.lista || [];
    $('#res').innerHTML = L.length
      ? '<div class="rs-sum"><div class="rs-n">' + String(r.promedio).replace('.', ',') + '</div><div>' + EA.estrellas(Math.round(r.promedio)) + '<p class="hint">' + r.total + (r.total === 1 ? ' reseña' : ' reseñas') + ' de clientes</p></div></div><a class="btn btn-acai" href="/mi-menu.html#resena">Dejar mi reseña</a>'
      : '<h1>Aún no hay reseñas</h1><p class="hint" style="margin:8px 0 14px">¿Ya probaste Exotic Açaí? Cuéntanos cómo te fue.</p><a class="btn btn-acai" href="/mi-menu.html#resena">Dejar mi reseña</a>';
    $('#lista').innerHTML = L.map((x) => '<figure class="card rs-c"><div class="rs-h"><b>' + esc(x.nombre) + '</b>' + EA.estrellas(x.estrellas) + '</div><blockquote>' + esc(x.texto) + '</blockquote><figcaption>' + EA.fechaLarga(x.fecha) + '</figcaption></figure>').join('');
  }).catch((e) => { $('#res').innerHTML = '<p>' + esc(EA.msg(e)) + '</p>'; });
})();
