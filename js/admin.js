/* Panel del equipo. Roles: admin (Nicolás: todo), ventas (pedidos), marketing (embudo). Sesión propia por token (10 h). */
(function () {
  'use strict';
  const { $, $$, esc, money, icon } = EA;
  const root = $('#root');
  let C = null, ME = null;
  const T = () => EA.session.get('stok');
  const call = (fn, args) => EA.rpc(fn, Object.assign({ p_token: T() }, args || {}));
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const wa = (tel, txt) => 'https://wa.me/593' + String(tel).replace(/^0/, '') + (txt ? '?text=' + encodeURIComponent(txt) : '');
  const TABS = [{ id: 'cocina', t: 'Cocina', ic: 'pot', r: ['admin'] }, { id: 'pedidos', t: 'Pedidos', ic: 'receipt', r: ['admin', 'ventas'] }, { id: 'menu', t: 'Menú', ic: 'leaf', r: ['admin'] },
    { id: 'marketing', t: 'Marketing', ic: 'funnel', r: ['admin', 'marketing'] }, { id: 'ajustes', t: 'Ajustes', ic: 'gear', r: ['admin'] }, { id: 'equipo', t: 'Equipo', ic: 'users', r: ['admin'] }];
  const ROL = { admin: 'Administrador', ventas: 'Ventas', marketing: 'Marketing' };

  const fail = (e) => { if (e.code === 'sesion_invalida') { EA.session.set('stok', ''); login(EA.msg(e)); return; } EA.toast(EA.msg(e)); };

  /* ───────── acceso ───────── */
  function login(msg) {
    root.innerHTML = '<div class="login"><form class="login-box" id="lf"><a class="marca" href="/"><img src="/assets/img/logo.webp" alt=""><span>Exotic Açaí<small>Panel del equipo</small></span></a><h1>Ingresar</h1>' +
      '<label class="f"><span>Usuario</span><input class="inp" id="u" autocomplete="username" autocapitalize="none" required></label><label class="f"><span>Contraseña</span><input class="inp" id="c" type="password" autocomplete="current-password" required></label>' +
      '<em class="err-msg' + (msg ? ' on' : '') + '" id="le">' + esc(msg || '') + '</em><button class="btn btn-acai" type="submit">Entrar</button></form></div>';
    $('#lf').onsubmit = (e) => { e.preventDefault(); EA.busy($('#lf button'), async () => {
      try { const r = await EA.rpc('staff_login', { p_usuario: $('#u').value, p_clave: $('#c').value }); if (r.error) { $('#le').textContent = EA.msg({ code: r.error }); $('#le').classList.add('on'); return; } EA.session.set('stok', r.token); boot(); }
      catch (er) { $('#le').textContent = EA.msg(er); $('#le').classList.add('on'); } }); };
  }
  function cambiarClave(forzado) {
    const m = EA.modal(forzado ? 'Crea tu contraseña' : 'Cambiar mi contraseña', (forzado ? '<p class="hint" style="margin-bottom:12px">Es tu primer ingreso. Cambia la contraseña inicial por una tuya (mínimo 8 caracteres).</p>' : '') +
      '<div class="fgrid"><label class="f"><span>Contraseña actual</span><input class="inp" id="ca" type="password" autocomplete="current-password"></label><label class="f"><span>Contraseña nueva</span><input class="inp" id="cn" type="password" autocomplete="new-password"></label><em class="err-msg" id="ce"></em></div>' +
      '<div class="fila fin"><button class="btn btn-acai btn-sm" id="gc">Guardar</button></div>');
    if (forzado) m.el.querySelector('[data-close]').style.display = 'none';
    m.el.querySelector('#gc').onclick = (ev) => EA.busy(ev.currentTarget, async () => {
      try { const r = await call('staff_cambiar_clave', { p_actual: $('#ca', m.el).value, p_nueva: $('#cn', m.el).value }); if (r.error) { $('#ce', m.el).textContent = EA.msg({ code: r.error }); $('#ce', m.el).classList.add('on'); return; } m.close(); EA.toast('Contraseña actualizada'); ME.debe_cambiar = false; }
      catch (e) { $('#ce', m.el).textContent = EA.msg(e); $('#ce', m.el).classList.add('on'); } });
  }
  async function boot() {
    if (!T()) return login();
    try { ME = await call('staff_yo'); C = await EA.config(); } catch (e) { return fail(e); }
    const tabs = TABS.filter((t) => t.r.includes(ME.rol));
    root.innerHTML = '<header class="top"><div class="top-in"><a class="marca" href="/"><img src="/assets/img/logo.webp" alt=""><span>Exotic Açaí<small>Panel</small></span></a><div class="yo"><span>' + esc(ME.nombre) + '<small>' + ROL[ME.rol] + '</small></span><button id="clave" aria-label="Cambiar mi contraseña" title="Cambiar mi contraseña">' + icon('lock') + '</button><button id="salir" aria-label="Salir" title="Salir">' + icon('logout') + '</button></div></div></header>' +
      '<nav class="tabs"><div class="tabs-in">' + tabs.map((t) => '<a href="#/' + t.id + '" data-t="' + t.id + '">' + icon(t.ic) + t.t + '</a>').join('') + '</div></nav><main class="main" id="vista"></main>';
    $('#salir').onclick = () => { EA.session.set('stok', ''); login(); }; $('#clave').onclick = () => cambiarClave(false);
    window.onhashchange = ruta; ruta();
    if (ME.debe_cambiar) cambiarClave(true);
  }
  function ruta() {
    const tabs = TABS.filter((t) => t.r.includes(ME.rol)); let id = location.hash.replace('#/', '');
    if (!tabs.some((t) => t.id === id)) { id = tabs[0].id; history.replaceState(null, '', '#/' + id); }
    $$('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.t === id));
    const el = $('#vista'); el.innerHTML = '<p class="hint">Cargando…</p>'; ({ cocina, pedidos, menu, marketing, ajustes, equipo })[id](el).catch(fail);
  }

  /* ───────── cocina ───────── */
  async function cocina(el) {
    let f = C.hoy; const fer = new Set(C.feriados || []);
    const lab = (iso) => { const w = EA.dow(iso); return w >= 1 && w <= 5 && !fer.has(iso); };
    const paso = (iso, d) => { let x = EA.addDias(iso, d); while (!lab(x)) x = EA.addDias(x, d); return x; };
    if (!lab(f)) f = paso(f, 1);
    async function draw() {
      const r = await call('admin_cocina', { p_fecha: f }), tt = r.totales, ex = Object.entries(r.excluidos || {});
      el.innerHTML = '<div class="fecha"><button class="mini" id="ant" aria-label="Día anterior">' + icon('back') + '</button><h2>' + cap(EA.fechaLarga(f)) + (f === C.hoy ? ' · hoy' : '') + '</h2><button class="mini" id="sig" aria-label="Día siguiente">' + icon('arrow') + '</button><button class="mini" id="hoy">Hoy</button></div>' +
        '<div class="cd">' + (r.plato ? '<div class="plato-h"><img src="' + esc(r.plato.foto || '/assets/img/logo.webp') + '" alt=""><div><h3 style="margin:0 0 6px">' + esc(r.plato.nombre) + '</h3><div class="ings">' + (r.plato.ingredientes || []).map((i) => '<span>' + esc(i) + '</span>').join('') + '</div></div></div>' : '<p class="vacio">No hay plato asignado a este día. Asígnalo en la pestaña Menú.</p>') + '</div>' +
        '<div class="kpis"><div class="kpi"><span>Almuerzos</span><b>' + tt.total + '</b></div><div class="kpi"><span>En el local</span><b>' + tt.local + '</b></div><div class="kpi"><span>Retiro</span><b>' + tt.retiro + '</b></div><div class="kpi"><span>Delivery</span><b>' + tt.delivery + '</b></div></div>' +
        (ex.length ? '<div class="cd"><h3>Ingredientes a quitar</h3><div class="ings">' + ex.map(([k, v]) => '<span class="x">sin ' + esc(k) + ' × ' + v + '</span>').join('') + '</div></div>' : '') +
        '<div class="cd"><h3>Entregas · ' + tt.entregados + ' de ' + tt.total + ' listas</h3><div class="bar" style="margin-bottom:6px"><i style="width:' + (tt.total ? (tt.entregados / tt.total) * 100 : 0) + '%"></i></div>' +
        (r.entregas.length ? r.entregas.map((e) => '<div class="item"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div><b>' + esc(e.nombre) + '</b> <span class="st ' + (e.modalidad === 'delivery' ? 'n' : '') + '">' + { local: 'Local', retiro: 'Retiro', delivery: 'Delivery' }[e.modalidad] + '</span> ' + (e.estado_pago !== 'pagado' ? '<span class="st">pago pendiente</span>' : '') + '<br><small>' + esc(e.codigo) + (e.ventana ? ' · ' + esc(e.ventana) : '') + '</small></div>' +
          '<button class="mini ' + (e.estado === 'entregado' ? 'ok' : '') + '" data-ent="' + e.id + '" data-e="' + e.estado + '">' + (e.estado === 'entregado' ? icon('check') + ' Entregado' : 'Marcar entregado') + '</button></div>' +
          (e.modalidad === 'delivery' ? '<small>' + icon('pin') + ' ' + esc(e.direccion || '') + (e.referencia ? ' · ' + esc(e.referencia) : '') + (e.distancia_km != null ? ' · ' + (+e.distancia_km).toFixed(1) + ' km' : '') + (e.lat != null ? ' · <a href="https://www.google.com/maps?q=' + e.lat + ',' + e.lng + '" target="_blank" rel="noopener">mapa</a>' : '') + '</small>' : '') +
          (e.excluir.length ? '<div class="ings">' + e.excluir.map((x) => '<span class="x">sin ' + esc(x) + '</span>').join('') + '</div>' : '') + '<div class="row"><a class="mini" target="_blank" rel="noopener" href="' + wa(e.telefono) + '">' + icon('wa') + ' WhatsApp</a></div></div>').join('') : '<p class="vacio">No hay entregas este día.</p>') + '</div>';
      $('#ant').onclick = () => { f = paso(f, -1); draw().catch(fail); }; $('#sig').onclick = () => { f = paso(f, 1); draw().catch(fail); }; $('#hoy').onclick = () => { f = lab(C.hoy) ? C.hoy : paso(C.hoy, 1); draw().catch(fail); };
      $$('[data-ent]').forEach((b) => (b.onclick = () => EA.busy(b, async () => { try { await call('admin_entrega', { p_entrega: b.dataset.ent, p_estado: b.dataset.e === 'entregado' ? 'programado' : 'entregado' }); await draw(); } catch (e) { fail(e); } })));
    }
    await draw();
  }

  /* ───────── pedidos ───────── */
  async function pedidos(el) {
    const r = await call('admin_pedidos'), k = r.kpis; let fe = 'activo', fp = '', q = '';
    const draw = () => {
      const L = r.pedidos.filter((p) => (!fe || p.estado === fe) && (!fp || p.estado_pago === fp) && (!q || (p.nombre + ' ' + p.telefono + ' ' + p.codigo).toLowerCase().includes(q)));
      $('#lp').innerHTML = L.length ? L.map((p) => '<div class="item"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div><b>' + esc(p.nombre) + '</b> · ' + esc(p.codigo) + '<br><small>' + (p.tipo === 'plan' ? 'Plan ' + p.almuerzos : 'Prueba') + ' · ' + { local: 'Local', retiro: 'Retiro', delivery: 'Delivery' }[p.modalidad] + (p.direccion ? ' · ' + esc(p.direccion) : '') + (p.delivery_pendiente ? ' · <b>costo de delivery por confirmar</b>' : '') + '</small></div><div style="text-align:right"><b>' + money(p.total, p.total % 1 !== 0) + '</b><br><span class="st ' + (p.estado_pago === 'pagado' ? 'v' : '') + '">' + p.estado_pago + '</span></div></div>' +
        '<small>Inicio ' + EA.fecha(p.inicio) + ' · quedan ' + p.restantes + ' · ' + (p.metodo_pago === 'payphone' ? 'tarjeta (Payphone)' : 'transferencia') + (p.fuente ? ' · ' + esc(p.fuente) : '') + ' · <span class="st ' + (p.estado === 'activo' ? 'v' : 'n') + '">' + p.estado + '</span></small>' +
        '<div class="row"><a class="mini" target="_blank" rel="noopener" href="' + wa(p.telefono, p.estado_pago === 'pagado' ? 'Hola ' + p.nombre.split(' ')[0] + ', gracias por tu pedido ' + p.codigo + '.' : 'Hola ' + p.nombre.split(' ')[0] + ', soy de Exotic Açaí. Sobre tu pedido ' + p.codigo + ' por ' + money(p.total, p.total % 1 !== 0) + ': ') + '">' + icon('wa') + ' WhatsApp</a>' +
        (p.estado_pago !== 'pagado' ? '<button class="mini ok" data-pg="' + p.id + '" data-s="pagado">Marcar pagado</button>' : '<button class="mini" data-pg="' + p.id + '" data-s="pendiente">Quitar pago</button>') + (p.estado === 'activo' ? '<button class="mini pel" data-cn="' + p.id + '">Cancelar pedido</button>' : '') + '</div></div>').join('') : '<p class="vacio">No hay pedidos con estos filtros.</p>';
      $$('[data-pg]').forEach((b) => (b.onclick = () => EA.busy(b, async () => { try { await call('admin_pago', { p_pedido: b.dataset.pg, p_estado: b.dataset.s }); EA.toast('Actualizado'); ruta(); } catch (e) { fail(e); } })));
      $$('[data-cn]').forEach((b) => (b.onclick = () => EA.confirmar('¿Cancelar este pedido?', 'Se cancelan los almuerzos que faltan. No se puede deshacer.', 'Sí, cancelar', async () => { try { await call('admin_cancelar', { p_pedido: b.dataset.cn }); EA.toast('Pedido cancelado'); ruta(); } catch (e) { fail(e); } })));
    };
    el.innerHTML = '<div class="pgh"><h2>Pedidos</h2></div><div class="kpis"><div class="kpi"><span>Activos</span><b>' + k.activos + '</b></div><div class="kpi"><span>Por cobrar</span><b>' + money(k.por_cobrar, true) + '</b></div><div class="kpi"><span>Cobrado este mes</span><b>' + money(k.cobrado_mes, true) + '</b></div><div class="kpi"><span>Entregas hoy</span><b>' + k.entregas_hoy + '</b></div></div>' +
      '<div class="cd"><div class="fgrid c3" style="margin-bottom:8px"><input class="inp" id="q" type="search" placeholder="Buscar nombre, WhatsApp o código"><select class="inp" id="fe"><option value="activo">Activos</option><option value="">Todos</option><option value="completado">Completados</option><option value="cancelado">Cancelados</option></select><select class="inp" id="fp"><option value="">Todos los pagos</option><option value="pendiente">Pago pendiente</option><option value="pagado">Pagados</option></select></div><div id="lp"></div></div>';
    $('#q').oninput = (e) => { q = e.target.value.toLowerCase().trim(); draw(); }; $('#fe').onchange = (e) => { fe = e.target.value; draw(); }; $('#fp').onchange = (e) => { fp = e.target.value; draw(); }; draw();
  }

  /* ───────── menú y platos ───────── */
  function reducir(file) {
    return new Promise((ok, no) => {
      const fr = new FileReader(), img = new Image();
      fr.onload = () => { img.onload = () => { let w = Math.min(900, img.width), q = 0.8; const cv = document.createElement('canvas'); const d = () => { cv.width = w; cv.height = Math.round((img.height * w) / img.width); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', q); };
        let s = d(); while (s.length > 250000 && (q > 0.45 || w > 480)) { if (q > 0.45) q -= 0.1; else w = Math.round(w * 0.85); s = d(); } ok(s); }; img.onerror = no; img.src = fr.result; };
      fr.onerror = no; fr.readAsDataURL(file);
    });
  }
  async function menu(el) {
    const d0 = EA.addDias(C.hoy, -((EA.dow(C.hoy) + 6) % 7)), r = await call('admin_menu', { p_desde: d0, p_hasta: EA.addDias(d0, 55) }), mp = Object.fromEntries(r.dias.map((d) => [d.fecha, d])), fer = new Set(r.feriados.map((f) => f.fecha));
    const act = r.platos.filter((p) => p.activo);
    let h = '<div class="pgh"><h2>Menú</h2><button class="btn btn-acai btn-sm" id="np">' + icon('plus') + ' Nuevo plato</button></div><div class="cd"><h3>Plato de cada día</h3><p class="hint">Lo que elijas aquí aparece en la página principal. Los feriados no tienen almuerzo.</p>';
    for (let w = 0; w < 8; w++) {
      const lun = EA.addDias(d0, w * 7); h += '<p class="sem">Semana del ' + EA.fechaCorta(lun) + '</p>';
      for (let i = 0; i < 5; i++) {
        const f = EA.addDias(lun, i), fr = fer.has(f);
        h += '<div class="dmenu"><b>' + cap(EA.fecha(f)) + '</b>' + (fr ? '<span class="hint">Feriado</span>' : '<select class="inp" data-f="' + f + '"><option value="">— Sin menú —</option>' + act.map((p) => '<option value="' + p.id + '"' + (mp[f] && mp[f].plato_id === p.id ? ' selected' : '') + '>' + esc(p.nombre) + '</option>').join('') + '</select>') + '</div>';
      }
    }
    h += '</div><div class="cd"><h3>Platos</h3>' + (r.platos.map((p) => '<div class="item"><div class="plato-h" style="grid-template-columns:64px 1fr auto"><img style="width:64px;height:64px" src="' + esc(p.foto || '/assets/img/logo.webp') + '" alt=""><div><b>' + esc(p.nombre) + '</b>' + (p.activo ? '' : ' <span class="st">inactivo</span>') + '<div class="ings" style="margin-top:6px">' + (p.ingredientes || []).map((i) => '<span>' + esc(i) + '</span>').join('') + '</div></div><button class="mini" data-ed="' + p.id + '">' + icon('edit') + ' Editar</button></div></div>').join('') || '<p class="vacio">Aún no hay platos.</p>') + '</div>';
    el.innerHTML = h;
    $$('[data-f]').forEach((s) => (s.onchange = async () => { try { if (s.value) await call('admin_menu_guardar', { p_fecha: s.dataset.f, p_plato: s.value }); else await call('admin_menu_quitar', { p_fecha: s.dataset.f }); EA.toast('Guardado'); } catch (e) { fail(e); } }));
    $('#np').onclick = () => formPlato(null); $$('[data-ed]').forEach((b) => (b.onclick = () => formPlato(r.platos.find((p) => p.id === b.dataset.ed))));
  }
  function formPlato(p) {
    const n = p || { nombre: '', descripcion: '', ingredientes: [], foto: '', activo: true }; let foto = n.foto || '';
    const m = EA.modal(p ? 'Editar plato' : 'Nuevo plato', '<form id="fp" class="fgrid"><label class="f"><span>Nombre</span><input class="inp" name="nombre" required value="' + esc(n.nombre) + '"></label><label class="f"><span>Descripción corta</span><textarea class="inp" name="desc">' + esc(n.descripcion || '') + '</textarea></label>' +
      '<label class="f"><span>Ingredientes (uno por línea o separados por coma)</span><textarea class="inp" name="ing" style="min-height:130px">' + esc((n.ingredientes || []).join('\n')) + '</textarea></label><p class="hint">Estos ingredientes son los que el cliente puede quitar. Revísalos bien: sirven para las alergias.</p>' +
      '<div class="f"><span style="display:block;margin-bottom:6px;font-weight:600">Foto</span><div class="row"><img id="fv" src="' + esc(foto || '/assets/img/logo.webp') + '" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:14px;background:var(--acai-100)"><label class="mini" style="cursor:pointer">' + icon('camera') + ' Subir foto<input type="file" id="fup" accept="image/*" hidden></label></div></div>' +
      (p ? '<label class="row" style="gap:10px"><input type="checkbox" name="activo" ' + (n.activo ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:var(--acai)"> <span>Plato activo (aparece al elegir el menú)</span></label>' : '') +
      '<div class="fila fin"><button type="button" class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm" type="submit">Guardar</button></div></form>');
    m.el.querySelector('#fup').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { foto = await reducir(f); m.el.querySelector('#fv').src = foto; } catch (er) { EA.toast('No pudimos leer esa foto.'); } };
    m.el.querySelector('#fp').onsubmit = (e) => { e.preventDefault(); const f = e.target; EA.busy(f.querySelector('[type=submit]'), async () => {
      try { await call('admin_plato_guardar', { p: { id: p ? p.id : null, nombre: f.nombre.value, descripcion: f.desc.value, ingredientes: f.ing.value.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean), foto: foto || null, activo: p ? f.activo.checked : true } }); m.close(); EA.toast('Plato guardado'); ruta(); } catch (er) { fail(er); } }); };
  }

  /* ───────── marketing ───────── */
  async function marketing(el) {
    let dias = 30;
    async function draw() {
      const r = await call('admin_marketing', { p_desde: EA.addDias(C.hoy, -(dias - 1)), p_hasta: C.hoy }), em = r.embudo || {};
      const pasos = [['visita', 'Visitas a la página'], ['info', 'Vieron Info y +'], ['pedir_inicio', 'Empezaron a pedir'], ['paso_1', 'Paso 1 · Plan'], ['paso_2', 'Paso 2 · Entrega'], ['paso_3', 'Paso 3 · Datos'], ['paso_4', 'Paso 4 · Pago'], ['paso_5', 'Paso 5 · Último paso'], ['pedido', 'Pedidos hechos']], v = em.visita || 0, mx = Math.max(1, ...pasos.map(([k]) => em[k] || 0));
      const pd = r.por_dia, mxd = Math.max(1, ...pd.map((x) => x.visitas));
      el.innerHTML = '<div class="pgh"><h2>Marketing</h2><div class="row">' + [7, 30, 90].map((d) => '<button class="chip' + (d === dias ? ' on' : '') + '" data-d="' + d + '">' + d + ' días</button>').join('') + '</div></div>' +
        '<div class="kpis"><div class="kpi"><span>Visitas</span><b>' + v + '</b></div><div class="kpi"><span>Pedidos</span><b>' + (em.pedido || 0) + '</b></div><div class="kpi"><span>Conversión</span><b>' + (v ? Math.round(((em.pedido || 0) / v) * 1000) / 10 : 0) + '%</b></div><div class="kpi"><span>Clics a WhatsApp</span><b>' + (em.wa_click || 0) + '</b></div></div>' +
        '<div class="cd"><h3>Embudo</h3>' + pasos.map(([k, t]) => '<div style="margin-bottom:10px"><div class="row" style="justify-content:space-between"><span>' + t + '</span><b>' + (em[k] || 0) + (v ? ' · ' + Math.round(((em[k] || 0) / v) * 100) + '%' : '') + '</b></div><div class="bar"><i style="width:' + ((em[k] || 0) / mx) * 100 + '%"></i></div></div>').join('') + '</div>' +
        '<div class="cd"><h3>Visitas por día</h3><div class="dias7">' + pd.map((x) => '<div title="' + x.fecha + ': ' + x.visitas + ' visitas, ' + x.pedidos + ' pedidos" style="height:' + (x.visitas / mxd) * 100 + '%"' + (x.pedidos ? ' class="p"' : '') + '></div>').join('') + '</div><p class="hint" style="margin-top:6px">Verde: días con pedidos.</p></div>' +
        '<div class="cd"><h3>De dónde vienen</h3><div class="tw"><table class="tb"><thead><tr><th>Fuente</th><th class="r">Visitas</th><th class="r">Pedidos</th><th class="r">Ventas</th></tr></thead><tbody>' + (r.por_fuente.map((x) => '<tr><td>' + esc(x.fuente) + '</td><td class="r">' + x.visitas + '</td><td class="r">' + x.pedidos + '</td><td class="r">' + money(x.total, true) + '</td></tr>').join('') || '<tr><td colspan="4" class="vacio">Aún no hay datos.</td></tr>') + '</tbody></table></div></div>' +
        '<div class="cd"><h3>Campañas</h3><div class="tw"><table class="tb"><thead><tr><th>Campaña</th><th>Fuente</th><th class="r">Visitas</th><th class="r">Pedidos</th></tr></thead><tbody>' + (r.campanas.map((x) => '<tr><td>' + esc(x.campana) + '</td><td>' + esc(x.fuente) + '</td><td class="r">' + x.visitas + '</td><td class="r">' + x.pedidos + '</td></tr>').join('') || '<tr><td colspan="4" class="vacio">Usa enlaces con campaña para ver cuál vende.</td></tr>') + '</tbody></table></div></div>' +
        '<div class="cd"><h3>Crear enlace con campaña</h3><div class="fgrid c2"><label class="f"><span>Fuente</span><select class="inp" id="us"><option>instagram</option><option>whatsapp</option><option>facebook</option><option>tiktok</option><option>referidos</option></select></label><label class="f"><span>Campaña</span><input class="inp" id="uc" placeholder="reel-menu-semana"></label></div><div class="inp" id="uo" style="margin-top:10px;word-break:break-all;background:var(--acai-50)"></div><div class="row" style="margin-top:10px"><button class="btn btn-acai btn-sm" id="ucp">Copiar enlace</button></div></div>';
      $$('[data-d]').forEach((b) => (b.onclick = () => { dias = +b.dataset.d; draw().catch(fail); }));
      const out = () => { const q = new URLSearchParams({ utm_source: $('#us').value }); if ($('#uc').value.trim()) q.set('utm_campaign', $('#uc').value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')); $('#uo').textContent = location.origin + '/?' + q; };
      $('#us').onchange = out; $('#uc').oninput = out; out(); $('#ucp').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText($('#uo').textContent).then(() => EA.toast('Enlace copiado'), () => EA.toast('Copia el enlace manualmente')) : EA.toast('Copia el enlace manualmente'));
    }
    await draw();
  }

  /* ───────── ajustes ───────── */
  async function ajustes(el) {
    const c = await call('admin_config'), fer = (await call('admin_menu', { p_desde: C.hoy, p_hasta: C.hoy })).feriados;
    const inp = (id, t, v, tipo, ex) => '<label class="f"><span>' + t + '</span><input class="inp" id="' + id + '" type="' + (tipo || 'text') + '" value="' + esc(v == null ? '' : v) + '" ' + (ex || '') + '></label>';
    const tx = c.transferencia || {};
    el.innerHTML = '<div class="pgh"><h2>Ajustes</h2></div>' +
      '<div class="cd"><h3>Negocio</h3><div class="fgrid c2">' + inp('whatsapp', 'WhatsApp (con 593)', c.whatsapp) + inp('direccion', 'Dirección', c.direccion) + inp('horario_local', 'Horario del local', c.horario_local) + inp('razon_social', 'Razón social', c.razon_social) + inp('ruc', 'RUC', c.ruc) + '</div><div class="fila fin"><button class="btn btn-acai btn-sm" data-g="neg">Guardar</button></div></div>' +
      '<div class="cd"><h3>Precios</h3><div class="fgrid c3">' + inp('precio_plan', 'Precio normal del plan ($)', c.precio_plan, 'number', 'step="0.01" min="0"') + inp('precio_lanzamiento', 'Precio de lanzamiento ($)', c.precio_lanzamiento, 'number', 'step="0.01" min="0"') + inp('lanzamiento_hasta', 'Lanzamiento válido hasta', c.lanzamiento_hasta, 'date') + inp('almuerzos_plan', 'Almuerzos del plan', c.almuerzos_plan, 'number', 'min="1" max="60"') + inp('precio_prueba', 'Almuerzo de prueba ($)', c.precio_prueba, 'number', 'step="0.01" min="0"') + '</div><p class="hint" style="margin-top:8px">Todos los precios incluyen IVA. Cuando pase la fecha de lanzamiento, se cobra el precio normal automáticamente.</p><div class="fila fin"><button class="btn btn-acai btn-sm" data-g="pre">Guardar</button></div></div>' +
      '<div class="cd"><h3>Delivery</h3><p class="hint">Ubica el local: toca el mapa o usa tu ubicación estando en el local. Con eso se calcula la distancia a cada cliente.</p><div id="mapaL"></div><div class="row"><button class="mini" id="gl">' + icon('pin') + ' Usar mi ubicación</button></div>' +
      '<div class="fgrid c2" style="margin-top:10px">' + inp('local_lat', 'Latitud del local', c.local_lat, 'number', 'step="any"') + inp('local_lng', 'Longitud del local', c.local_lng, 'number', 'step="any"') + inp('radio_incluido_km', 'Radio incluido (km)', c.radio_incluido_km, 'number', 'step="0.1" min="0"') +
      '<label class="f"><span>El recargo se cobra</span><select class="inp" id="delivery_cobro"><option value="por_entrega"' + (c.delivery_cobro === 'por_entrega' ? ' selected' : '') + '>Por cada entrega</option><option value="mensual"' + (c.delivery_cobro === 'mensual' ? ' selected' : '') + '>Una vez al mes</option></select></label></div>' +
      '<h3 style="margin-top:16px">Recargo por distancia (fuera del radio incluido)</h3><div id="rg"></div><button class="mini" id="ar">' + icon('plus') + ' Agregar rango</button><div class="fila fin"><button class="btn btn-acai btn-sm" data-g="del">Guardar</button></div></div>' +
      '<div class="cd"><h3>Horarios de entrega</h3><label class="f"><span>Uno por línea (déjalo vacío si no hay horarios)</span><textarea class="inp" id="ventanas" placeholder="12:00 – 12:30">' + esc((c.ventanas || []).join('\n')) + '</textarea></label><div class="fila fin"><button class="btn btn-acai btn-sm" data-g="ven">Guardar</button></div></div>' +
      '<div class="cd"><h3>Datos para transferencias</h3><div class="fgrid c2">' + inp('t_banco', 'Banco', tx.banco) + inp('t_tipo', 'Tipo de cuenta', tx.tipo) + inp('t_numero', 'Número de cuenta', tx.numero) + inp('t_titular', 'Titular', tx.titular) + inp('t_identificacion', 'Cédula / RUC', tx.identificacion) + '</div><div class="fila fin"><button class="btn btn-acai btn-sm" data-g="tra">Guardar</button></div></div>' +
      '<div class="cd"><h3>Cambios de los clientes</h3><div class="fgrid c2">' + inp('corte_hora', 'Hora límite del día anterior (0–23)', c.corte_hora, 'number', 'min="0" max="23"') + inp('emergencia_hora', 'Hora límite del mismo día para cambiar modalidad (0–23)', c.emergencia_hora, 'number', 'min="0" max="23"') + '</div><p class="hint" style="margin-top:8px">Hasta esa hora el cliente puede quitar ingredientes u omitir un día (día anterior) y cambiar cómo lo recibe (mismo día).</p><div class="fila fin"><button class="btn btn-acai btn-sm" data-g="cor">Guardar</button></div></div>' +
      '<div class="cd"><h3>Feriados (sin entrega)</h3><div id="fl">' + (fer.map((f) => '<div class="row" style="justify-content:space-between;padding:6px 0"><span>' + cap(EA.fechaLarga(f.fecha)) + (f.nombre ? ' · ' + esc(f.nombre) : '') + '</span><button class="mini pel" data-qf="' + f.fecha + '">' + icon('trash') + '</button></div>').join('') || '<p class="hint">Sin feriados próximos.</p>') + '</div><div class="row" style="margin-top:10px"><input class="inp" id="nf" type="date" style="max-width:190px"><input class="inp" id="nfn" placeholder="Nombre (opcional)" style="max-width:220px"><button class="mini" id="af">' + icon('plus') + ' Agregar</button></div></div>';

    let rangos = (c.rangos || []).map((x) => ({ hasta_km: x.hasta_km, costo: x.costo }));
    const pintaRg = () => { $('#rg').innerHTML = rangos.length ? rangos.map((x, i) => '<div class="row" style="margin-bottom:8px"><span>Hasta</span><input class="inp" style="max-width:90px" type="number" step="0.1" min="0" data-rk="' + i + '" value="' + x.hasta_km + '"><span>km: +$</span><input class="inp" style="max-width:100px" type="number" step="0.01" min="0" data-rc="' + i + '" value="' + x.costo + '"><button class="mini pel" data-rq="' + i + '">' + icon('trash') + '</button></div>').join('') : '<p class="hint">Sin rangos: a los clientes les decimos que el costo se confirma por WhatsApp.</p>';
      $$('[data-rk]').forEach((i) => (i.oninput = () => (rangos[+i.dataset.rk].hasta_km = +i.value))); $$('[data-rc]').forEach((i) => (i.oninput = () => (rangos[+i.dataset.rc].costo = +i.value))); $$('[data-rq]').forEach((b) => (b.onclick = () => { rangos.splice(+b.dataset.rq, 1); pintaRg(); })); };
    pintaRg(); $('#ar').onclick = () => { const u = rangos.length ? rangos[rangos.length - 1].hasta_km : +c.radio_incluido_km; rangos.push({ hasta_km: u + 1, costo: 0 }); pintaRg(); };
    /* mapa del local */
    if (window.L) {
      L.Icon.Default.imagePath = '/vendor/leaflet/images/'; const lat = c.local_lat != null ? c.local_lat : -1.2417, lng = c.local_lng != null ? c.local_lng : -78.6197;
      const m = L.map('mapaL', { scrollWheelZoom: false }).setView([lat, lng], 15); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      let mk = c.local_lat != null ? L.marker([lat, lng], { draggable: true }).addTo(m) : null;
      const poner = (a, b) => { $('#local_lat').value = a.toFixed(6); $('#local_lng').value = b.toFixed(6); if (!mk) { mk = L.marker([a, b], { draggable: true }).addTo(m); mk.on('dragend', () => { const p = mk.getLatLng(); poner(p.lat, p.lng); }); } else mk.setLatLng([a, b]); };
      if (mk) mk.on('dragend', () => { const p = mk.getLatLng(); poner(p.lat, p.lng); }); m.on('click', (e) => poner(e.latlng.lat, e.latlng.lng));
      $('#gl').onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { poner(p.coords.latitude, p.coords.longitude); m.setView([p.coords.latitude, p.coords.longitude], 17); }, () => EA.toast('No pudimos ubicarte.')) : EA.toast('Tu navegador no permite ubicarte.'); setTimeout(() => m.invalidateSize(), 200);
    }
    const num = (id) => ($('#' + id).value === '' ? null : Number($('#' + id).value));
    const G = { neg: () => ({ whatsapp: $('#whatsapp').value, direccion: $('#direccion').value, horario_local: $('#horario_local').value, razon_social: $('#razon_social').value, ruc: $('#ruc').value }),
      pre: () => ({ precio_plan: num('precio_plan'), precio_lanzamiento: num('precio_lanzamiento'), lanzamiento_hasta: $('#lanzamiento_hasta').value, almuerzos_plan: num('almuerzos_plan'), precio_prueba: num('precio_prueba') }),
      del: () => ({ local_lat: $('#local_lat').value, local_lng: $('#local_lng').value, radio_incluido_km: num('radio_incluido_km'), delivery_cobro: $('#delivery_cobro').value, rangos }),
      ven: () => ({ ventanas: $('#ventanas').value.split('\n').map((x) => x.trim()).filter(Boolean) }),
      tra: () => ({ transferencia: { banco: $('#t_banco').value, tipo: $('#t_tipo').value, numero: $('#t_numero').value, titular: $('#t_titular').value, identificacion: $('#t_identificacion').value } }),
      cor: () => ({ corte_hora: num('corte_hora'), emergencia_hora: num('emergencia_hora') }) };
    $$('[data-g]').forEach((b) => (b.onclick = () => EA.busy(b, async () => { try { await call('admin_config_guardar', { p: G[b.dataset.g]() }); EA.toast('Guardado'); C = await (EA.config.reset ? EA.config.reset() : EA.rpc('config_publica')); } catch (e) { fail(e); } })));
    $$('[data-qf]').forEach((b) => (b.onclick = async () => { try { await call('admin_feriado', { p_fecha: b.dataset.qf, p_quitar: true }); ruta(); } catch (e) { fail(e); } }));
    $('#af').onclick = async () => { if (!$('#nf').value) return EA.toast('Elige la fecha.'); try { await call('admin_feriado', { p_fecha: $('#nf').value, p_nombre: $('#nfn').value || null }); ruta(); } catch (e) { fail(e); } };
  }

  /* ───────── equipo ───────── */
  async function equipo(el) {
    const L = await call('admin_equipo');
    el.innerHTML = '<div class="pgh"><h2>Equipo</h2><button class="btn btn-acai btn-sm" id="ne">' + icon('plus') + ' Agregar persona</button></div><div class="cd">' + L.map((u) => '<div class="item"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div><b>' + esc(u.nombre) + '</b> <span class="st ' + (u.activo ? 'v' : '') + '">' + (u.activo ? ROL[u.rol] : 'inactivo') + '</span><br><small>Usuario: ' + esc(u.usuario) + (u.debe_cambiar ? ' · aún no cambió su contraseña' : '') + '</small></div><button class="mini" data-eu="' + u.id + '">' + icon('edit') + ' Editar</button></div></div>').join('') + '</div>';
    const form = (u) => {
      const m = EA.modal(u ? 'Editar a ' + u.nombre : 'Agregar persona', '<form id="fe" class="fgrid"><label class="f"><span>Nombre</span><input class="inp" name="nombre" required value="' + esc(u ? u.nombre : '') + '"></label>' +
        (u ? '' : '<label class="f"><span>Usuario (minúsculas, sin espacios)</span><input class="inp" name="usuario" required autocapitalize="none"></label>') +
        '<label class="f"><span>Rol</span><select class="inp" name="rol">' + Object.keys(ROL).map((r) => '<option value="' + r + '"' + (u && u.rol === r ? ' selected' : '') + '>' + ROL[r] + '</option>').join('') + '</select></label>' +
        '<label class="f"><span>' + (u ? 'Contraseña nueva (déjala vacía para no cambiarla)' : 'Contraseña inicial (mínimo 8)') + '</span><input class="inp" name="clave" type="text" autocomplete="off" ' + (u ? '' : 'required') + '></label><p class="hint">La persona deberá cambiarla en su primer ingreso.</p>' +
        (u ? '<label class="row" style="gap:10px"><input type="checkbox" name="activo" ' + (u.activo ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:var(--acai)"> <span>Activo</span></label>' : '') +
        '<div class="fila fin"><button type="button" class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm" type="submit">Guardar</button></div></form>');
      m.el.querySelector('#fe').onsubmit = (e) => { e.preventDefault(); const f = e.target; EA.busy(f.querySelector('[type=submit]'), async () => {
        try { await call('admin_equipo_guardar', { p: { id: u ? u.id : null, nombre: f.nombre.value, usuario: u ? u.usuario : f.usuario.value, rol: f.rol.value, clave: f.clave.value || null, activo: u ? f.activo.checked : true } }); m.close(); EA.toast('Guardado'); ruta(); } catch (er) { fail(er); } }); };
    };
    $('#ne').onclick = () => form(null); $$('[data-eu]').forEach((b) => (b.onclick = () => form(L.find((u) => u.id === b.dataset.eu))));
  }

  boot();
})();
