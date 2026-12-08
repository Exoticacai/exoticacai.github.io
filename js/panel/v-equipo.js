/* Equipo · personas con acceso al panel y su rol */
(function () {
  'use strict';
  const P = PANEL, { $, $$, esc, icon } = EA;
  const DESC = { admin: 'Ve y edita todo', ventas: 'Pedidos y clientes', marketing: 'Solo marketing' };
  P.views.equipo = async (el) => {
    const L = await P.call('admin_equipo');
    el.innerHTML = '<div class="pgh"><div><h2>Equipo</h2><p>Quién entra al panel y qué ve cada rol.</p></div><button class="btn btn-acai btn-sm" id="ne">' + icon('plus') + ' Agregar persona</button></div><div class="cd">' +
      L.map((u) => '<div class="item"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div><b>' + esc(u.nombre) + '</b> <span class="st ' + (u.activo ? 'v' : '') + '">' + (u.activo ? P.ROL[u.rol] : 'inactivo') + '</span><br><small>Usuario: ' + esc(u.usuario) + ' · ' + DESC[u.rol] + (u.debe_cambiar ? ' · aún no cambió su contraseña' : '') + '</small></div><button class="mini" data-eu="' + u.id + '">' + icon('edit') + ' Editar</button></div></div>').join('') + '</div>';
    const form = (u) => {
      const m = EA.modal(u ? 'Editar a ' + u.nombre : 'Agregar persona', '<form id="fe" class="fgrid"><label class="f"><span>Nombre</span><input class="inp" name="nombre" required value="' + esc(u ? u.nombre : '') + '"></label>' + (u ? '' : '<label class="f"><span>Usuario (minúsculas, sin espacios)</span><input class="inp" name="usuario" required autocapitalize="none"></label>') +
        '<label class="f"><span>Rol</span><select class="inp" name="rol">' + Object.keys(P.ROL).map((r) => '<option value="' + r + '"' + (u && u.rol === r ? ' selected' : '') + '>' + P.ROL[r] + ' · ' + DESC[r] + '</option>').join('') + '</select></label>' +
        '<label class="f"><span>' + (u ? 'Contraseña nueva (vacía = no cambiarla)' : 'Contraseña inicial (mínimo 8)') + '</span><input class="inp" name="clave" type="text" autocomplete="off" ' + (u ? '' : 'required') + '></label><p class="hint">La persona deberá cambiarla en su primer ingreso.</p>' +
        (u ? '<label class="row" style="gap:10px"><input type="checkbox" name="activo" ' + (u.activo ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:var(--acai)"> <span>Activo</span></label>' : '') + '<div class="fila fin"><button type="button" class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm" type="submit">Guardar</button></div></form>');
      m.el.querySelector('#fe').onsubmit = (e) => { e.preventDefault(); const f = e.target; EA.busy(f.querySelector('[type=submit]'), async () => {
        try { await P.call('admin_equipo_guardar', { p: { id: u ? u.id : null, nombre: f.nombre.value, usuario: u ? u.usuario : f.usuario.value, rol: f.rol.value, clave: f.clave.value || null, activo: u ? f.activo.checked : true } }); m.close(); EA.toast('Guardado'); P.recargar(); } catch (er) { P.fail(er); } }); };
    };
    $('#ne').onclick = () => form(null); $$('[data-eu]', el).forEach((b) => (b.onclick = () => form(L.find((u) => u.id === b.dataset.eu))));
  };
})();
