/* Panel · núcleo: acceso por usuario, estructura con barra lateral, rutas por rol y utilidades compartidas. */
(function () {
  'use strict';
  const { $, $$, esc, money, icon } = EA;
  const P = (window.PANEL = { views: {}, C: null, ME: null });
  const root = $('#root');
  P.COL = { ac: '#483469', ac6: '#5C4785', ac3: '#A596C6', ac2: '#CFC4E0', ac9: '#2B1F42', ho: '#82AB5F', ho2: '#477129', ln: '#E3DAE6', tx: '#5B5070' };
  P.ROL = { admin: 'Administrador', ventas: 'Ventas', marketing: 'Marketing' };
  const NAV = [
    { id: 'resumen', t: 'Resumen', ic: 'chart', r: ['admin', 'ventas'] },
    { sep: 'Operación' },
    { id: 'cocina', t: 'Cocina', ic: 'pot', r: ['admin'] },
    { id: 'pedidos', t: 'Pedidos', ic: 'receipt', r: ['admin', 'ventas'] },
    { id: 'clientes', t: 'Clientes', ic: 'users', r: ['admin', 'ventas'] },
    { id: 'menu', t: 'Menú', ic: 'leaf', r: ['admin'] },
    { sep: 'Crecimiento' },
    { id: 'marketing', t: 'Marketing', ic: 'funnel', r: ['admin', 'marketing'] },
    { id: 'resenas', t: 'Reseñas', ic: 'star', r: ['admin', 'marketing'] },
    { id: 'finanzas', t: 'Finanzas', ic: 'coins', r: ['admin'] },
    { sep: 'Administración' },
    { id: 'ajustes', t: 'Ajustes', ic: 'gear', r: ['admin'] },
    { id: 'equipo', t: 'Equipo', ic: 'shield', r: ['admin'] }];
  P.T = () => EA.session.get('stok');
  P.call = (fn, args) => EA.rpc(fn, Object.assign({ p_token: P.T() }, args || {}));
  P.cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
  P.wa = (tel, txt) => 'https://wa.me/593' + String(tel).replace(/^0/, '') + (txt ? '?text=' + encodeURIComponent(txt) : '');
  P.n = (v, d) => new Intl.NumberFormat('es-EC', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(v || 0);
  P.m = (v) => money(v, Math.abs(v - Math.round(v)) > 0.004);
  P.fail = (e) => { if (e && e.code === 'sesion_invalida') { EA.session.set('stok', ''); login(EA.msg(e)); return; } EA.toast(EA.msg(e)); };

  /* ── gráficos ── */
  const reg = {};
  P.chart = (id, cfg) => {
    const cv = document.getElementById(id); if (!cv || !window.Chart) return null; if (reg[id]) reg[id].destroy();
    const D = Chart.defaults; D.font.family = '"Plus Jakarta Sans", system-ui, sans-serif'; D.font.size = 12; D.color = P.COL.tx; D.borderColor = P.COL.ln;
    cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 450 }, plugins: {} }, cfg.options || {});
    cfg.options.plugins = Object.assign({ legend: { position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, padding: 14 } } }, cfg.options.plugins);
    return (reg[id] = new Chart(cv, cfg));
  };
  P.kill = () => { Object.keys(reg).forEach((k) => { reg[k].destroy(); delete reg[k]; }); };
  P.cv = (id, cls) => '<div class="cv ' + (cls || '') + '"><canvas id="' + id + '" role="img" aria-label="Gráfico"></canvas></div>';

  /* ── piezas de interfaz ── */
  P.delta = (cur, prev, inv) => {
    if (prev == null || prev === 0) return cur > 0 && prev === 0 ? '<span class="kd neu">nuevo</span>' : '<span class="kd neu">sin base</span>';
    const d = ((cur - prev) / prev) * 100; if (Math.abs(d) < 0.05) return '<span class="kd neu">= 0%</span>';
    const up = d > 0, good = inv ? !up : up; return '<span class="kd ' + (good ? 'good' : 'bad') + '">' + (up ? '▲' : '▼') + ' ' + P.n(Math.abs(d), 1) + '%</span>';
  };
  P.kpi = (label, val, extra, nota) => '<div class="kpi"><span class="kl">' + label + '</span><b class="kv">' + val + '</b>' + (extra || '') + (nota ? '<small>' + nota + '</small>' : '') + '</div>';
  P.tabsUI = (tabs, actual) => '<div class="tabs" role="tablist">' + tabs.map(([k, l]) => '<button class="tab" role="tab" aria-selected="' + (k === actual) + '" data-tab="' + k + '">' + l + '</button>').join('') + '</div>';
  P.drawer = (html) => {
    const w = document.createElement('div'); w.className = 'dr-wrap';
    w.innerHTML = '<aside class="dr" role="dialog" aria-modal="true"><div style="display:flex;justify-content:flex-end"><button class="icon-btn" data-close aria-label="Cerrar">' + icon('x') + '</button></div>' + html + '</aside>';
    const close = () => { w.remove(); document.body.classList.remove('lock'); };
    w.addEventListener('click', (e) => { if (e.target === w || e.target.closest('[data-close]')) close(); });
    document.body.appendChild(w); document.body.classList.add('lock'); return { el: w, close };
  };
  P.skeleton = () => '<div class="kpis"><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div><div class="sk" style="height:260px"></div>';

  /* ── periodos ── */
  const addM = (iso, k) => { const d = EA.D(iso); return EA.iso(new Date(d.getFullYear(), d.getMonth() + k, 1, 12)); };
  P.rango = (st) => {
    const hoy = P.C.hoy, mes = hoy.slice(0, 8) + '01';
    if (st.k === 'hoy') return { a: hoy, b: hoy, label: 'Hoy' };
    if (st.k === '7d') return { a: EA.addDias(hoy, -6), b: hoy, label: 'Últimos 7 días' };
    if (st.k === 'mes') return { a: mes, b: hoy, label: 'Este mes' };
    if (st.k === 'mes_ant') { const a = addM(mes, -1); return { a, b: EA.addDias(mes, -1), label: 'Mes anterior' }; }
    if (st.k === 'custom') { const a = st.a || mes, b = st.b || hoy; return a <= b ? { a, b, label: 'Personalizado' } : { a: b, b: a, label: 'Personalizado' }; }
    return { a: EA.addDias(hoy, -29), b: hoy, label: 'Últimos 30 días' };
  };
  P.periodo = (clave, def) => { let st; try { st = JSON.parse(EA.session.get('per_' + clave) || 'null'); } catch (e) { st = null; } return st || { k: def || '30d', a: '', b: '' }; };
  P.periodoUI = (host, clave, st, onChange, opciones) => {
    const T = (opciones || [['hoy', 'Hoy'], ['7d', '7 días'], ['30d', '30 días'], ['mes', 'Este mes'], ['mes_ant', 'Mes anterior'], ['custom', 'Personalizado']]), r = P.rango(st);
    host.innerHTML = '<div class="per" role="group" aria-label="Periodo">' + T.map(([k, l]) => '<button class="chip" type="button" aria-pressed="' + (st.k === k) + '" data-p="' + k + '">' + l + '</button>').join('') +
      (st.k === 'custom' ? '<input type="date" id="pa" value="' + r.a + '" max="' + P.C.hoy + '" aria-label="Desde"><input type="date" id="pb" value="' + r.b + '" max="' + P.C.hoy + '" aria-label="Hasta">' : '') + '</div><p class="per-r">' + EA.fechaCorta(r.a) + (r.a !== r.b ? ' – ' + EA.fechaCorta(r.b) : '') + '</p>';
    const save = () => EA.session.set('per_' + clave, JSON.stringify(st));
    host.onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; st.k = b.dataset.p; if (st.k === 'custom' && !st.a) { const x = P.rango({ k: 'mes' }); st.a = x.a; st.b = x.b; } save(); onChange(); };
    host.onchange = (e) => { if (e.target.id === 'pa') st.a = e.target.value; if (e.target.id === 'pb') st.b = e.target.value; if (e.target.id === 'pa' || e.target.id === 'pb') { save(); onChange(); } };
  };

  /* ── exportar ── */
  P.descarga = (nombre, contenido, mime) => { const b = new Blob([contenido], { type: mime || 'text/csv;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  P.csv = (nombre, cols, filas) => P.descarga(nombre + '.csv', '﻿' + [cols.map((c) => c.t).join(',')].concat(filas.map((f) => cols.map((c) => { let v = c.v(f); v = v == null ? '' : String(v).replace(/"/g, '""'); return /[",\n]/.test(v) ? '"' + v + '"' : v; }).join(','))).join('\r\n'));
  P.xls = (nombre, cols, filas) => P.descarga(nombre + '.xls', '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1"><tr>' + cols.map((c) => '<th>' + esc(c.t) + '</th>').join('') + '</tr>' + filas.map((f) => '<tr>' + cols.map((c) => '<td>' + esc(c.v(f)) + '</td>').join('') + '</tr>').join('') + '</table></body></html>', 'application/vnd.ms-excel');
  P.exportBtns = (id) => '<div class="row no-print"><button class="mini" data-x="csv" id="' + id + '">' + icon('download') + ' CSV</button><button class="mini" data-x="xls">' + icon('download') + ' Excel</button></div>';

  /* ── acceso ── */
  function login(msg) {
    root.innerHTML = '<div class="login"><form class="login-box" id="lf"><a class="marca" href="/"><img src="/assets/img/logo.webp" alt=""><span>Exotic Açaí<small>Panel del equipo</small></span></a><h1>Ingresar</h1>' +
      '<label class="f"><span>Usuario</span><input class="inp" id="u" autocomplete="username" autocapitalize="none" required></label><label class="f"><span>Contraseña</span><input class="inp" id="c" type="password" autocomplete="current-password" required></label>' +
      '<em class="err-msg' + (msg ? ' on' : '') + '" id="le">' + esc(msg || '') + '</em><button class="btn btn-acai" type="submit">Entrar</button></form></div>';
    $('#lf').onsubmit = (e) => { e.preventDefault(); EA.busy($('#lf button'), async () => {
      try { const r = await EA.rpc('staff_login', { p_usuario: $('#u').value, p_clave: $('#c').value }); if (r.error) { $('#le').textContent = EA.msg({ code: r.error }); $('#le').classList.add('on'); return; } EA.session.set('stok', r.token); boot(); }
      catch (er) { $('#le').textContent = EA.msg(er); $('#le').classList.add('on'); } }); };
  }
  P.cambiarClave = (forzado) => {
    const m = EA.modal(forzado ? 'Crea tu contraseña' : 'Cambiar mi contraseña', (forzado ? '<p class="hint" style="margin-bottom:12px">Es tu primer ingreso. Cambia la contraseña inicial por una tuya (mínimo 8 caracteres).</p>' : '') +
      '<div class="fgrid"><label class="f"><span>Contraseña actual</span><input class="inp" id="ca" type="password" autocomplete="current-password"></label><label class="f"><span>Contraseña nueva</span><input class="inp" id="cn" type="password" autocomplete="new-password"></label><em class="err-msg" id="ce"></em></div><div class="fila fin"><button class="btn btn-acai btn-sm" id="gc">Guardar</button></div>');
    if (forzado) m.el.querySelector('[data-close]').style.display = 'none';
    m.el.querySelector('#gc').onclick = (ev) => EA.busy(ev.currentTarget, async () => {
      try { const r = await P.call('staff_cambiar_clave', { p_actual: $('#ca', m.el).value, p_nueva: $('#cn', m.el).value }); if (r.error) { $('#ce', m.el).textContent = EA.msg({ code: r.error }); $('#ce', m.el).classList.add('on'); return; } m.close(); EA.toast('Contraseña actualizada'); P.ME.debe_cambiar = false; }
      catch (e) { $('#ce', m.el).textContent = EA.msg(e); $('#ce', m.el).classList.add('on'); } });
  };
  const items = () => NAV.filter((n) => n.sep || n.r.includes(P.ME.rol)).filter((n, i, a) => !n.sep || (a[i + 1] && !a[i + 1].sep));
  /* Alerta de pedidos nuevos (sin confirmar): insignia en el menú, título de la pestaña, aviso y sonido. */
  let vigTimer = null, vigPrev = null;
  P.vigila = { ahora: () => {}, parar: () => { clearInterval(vigTimer); vigTimer = null; vigPrev = null; document.title = document.title.replace(/^\(\d+\) /, ''); } };
  function vigilar() {
    if (!['admin', 'ventas'].includes(P.ME.rol)) return;
    const pitido = () => { try { const A = window.AudioContext || window.webkitAudioContext, c = new A(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.5); o.start(); o.stop(c.currentTime + 0.55); } catch (e) { /* sin sonido */ } };
    const tick = async () => {
      if (document.hidden || !P.T()) return;
      try {
        const r = await P.call('admin_pendientes'), n = r.nuevos;
        const a = $('#nav a[data-s="pedidos"]'); if (a) { let b = a.querySelector('.nb'); if (n > 0) { if (!b) { b = document.createElement('span'); b.className = 'nb'; a.appendChild(b); } b.textContent = n; } else if (b) b.remove(); }
        document.title = (n > 0 ? '(' + n + ') ' : '') + document.title.replace(/^\(\d+\) /, '');
        if (vigPrev !== null && n > vigPrev && r.lista.length) { const x = r.lista[0]; EA.toast('Nuevo pedido: ' + x.nombre + ' · ' + EA.money(x.total) + '. Confírmalo por WhatsApp desde Pedidos.'); pitido(); if (location.hash === '#/pedidos') P.recargar(); }
        vigPrev = n;
      } catch (e) { /* sin conexión: reintenta en el próximo ciclo */ }
    };
    P.vigila.ahora = tick; tick(); clearInterval(vigTimer); vigTimer = setInterval(tick, 40000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }
  async function boot() {
    if (!P.T()) return login();
    try { P.ME = await P.call('staff_yo'); P.C = await EA.config(); } catch (e) { return P.fail(e); }
    const nav = items();
    root.innerHTML = '<div class="shell"><aside class="sb" id="sb" aria-label="Menú"><a class="marca" href="/"><img src="/assets/img/logo.webp" alt=""><span>Exotic Açaí<small>Panel</small></span></a><nav class="nav" id="nav">' +
      nav.map((n) => (n.sep ? '<p class="sep">' + n.sep + '</p>' : '<a href="#/' + n.id + '" data-s="' + n.id + '">' + icon(n.ic) + '<span>' + n.t + '</span></a>')).join('') + '</nav>' +
      '<div class="sb-foot"><div class="yo"><span class="av">' + esc(P.ME.nombre.charAt(0).toUpperCase()) + '</span><span><b>' + esc(P.ME.nombre) + '</b><small>' + P.ROL[P.ME.rol] + '</small></span></div><a href="/" target="_blank" rel="noopener">' + icon('home') + ' Ver el sitio</a><button id="clave">' + icon('lock') + ' Cambiar contraseña</button><button id="salir">' + icon('logout') + ' Salir</button></div></aside><div class="scrim" id="scrim"></div>' +
      '<div class="main"><header class="tb"><div class="tb-in"><button class="icon-btn burger" id="burger" aria-label="Abrir menú">' + icon('menu') + '</button><h1 id="ttl"></h1><span class="fecha">' + P.cap(EA.fechaLarga(P.C.hoy)) + '</span></div></header><main class="content" id="vista"></main></div></div>';
    const sb = $('#sb'); $('#burger').onclick = () => sb.classList.add('open'); $('#scrim').onclick = () => sb.classList.remove('open'); $('#nav').onclick = () => sb.classList.remove('open');
    $('#salir').onclick = () => { EA.session.set('stok', ''); P.kill(); P.vigila.parar(); login(); }; $('#clave').onclick = () => { sb.classList.remove('open'); P.cambiarClave(false); };
    window.onhashchange = ruta; ruta(); vigilar(); if (P.ME.debe_cambiar) P.cambiarClave(true);
  }
  function ruta() {
    const nav = items().filter((n) => !n.sep); let id = location.hash.replace('#/', '').split('?')[0];
    if (!nav.some((n) => n.id === id)) { id = nav[0].id; history.replaceState(null, '', '#/' + id); }
    P.kill(); $$('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.s === id));
    const n = nav.find((x) => x.id === id); $('#ttl').textContent = n.t; document.title = n.t + ' · Panel Exotic Açaí';
    const el = $('#vista'); el.innerHTML = P.skeleton(); scrollTo(0, 0);
    Promise.resolve(P.views[id](el)).catch(P.fail);
  }
  P.recargar = ruta; P.ir = (id) => { location.hash = '#/' + id; };
  P.start = boot;
})();
