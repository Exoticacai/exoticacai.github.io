/* Exotic Açaí · almuerzos — núcleo compartido (API, utilidades, seguimiento). Sin dependencias.
   La llave "anon" es pública por diseño: las tablas están cerradas (RLS) y todo pasa por funciones del schema exoticacai. */
(function () {
  'use strict';
  const CFG = {
    url: 'https://jukpaqtriemqvxormrgb.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1a3BhcXRyaWVtcXZ4b3JtcmdiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAzODY1ODQsImV4cCI6MjEwNTk2MjU4NH0.4PPIVK2HvvgwrGEtNVn7CozqDCldvlFWnK2rpgrOmHE',
    schema: 'exoticacai'
  };
  const EA = (window.EA = {});
  EA.$ = (s, r) => (r || document).querySelector(s);
  EA.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  EA.esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ── API ── */
  EA.rpc = async (fn, args) => {
    let r;
    try {
      r = await fetch(CFG.url + '/rest/v1/rpc/' + fn, {
        method: 'POST',
        headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json', 'Content-Profile': CFG.schema, 'Accept-Profile': CFG.schema },
        body: JSON.stringify(args || {})
      });
    } catch (e) { const er = new Error('sin_conexion'); er.code = 'sin_conexion'; throw er; }
    let data = null; try { data = await r.json(); } catch (e) { /* respuesta vacía */ }
    if (!r.ok) { const m = (data && data.message) || 'http_' + r.status; const er = new Error(m); er.code = m; er.status = r.status; throw er; }
    return data;
  };
  const MSG = {
    sin_conexion: 'No pudimos conectar. Revisa tu internet e inténtalo de nuevo.',
    telefono_invalido: 'Revisa tu WhatsApp: 10 números que empiecen con 09.',
    nombre_invalido: 'Escribe tu nombre completo.',
    pin_invalido: 'El PIN debe tener 4 números.',
    pin_incorrecto: 'Ese número ya tiene cuenta con otro PIN. Escribe el PIN que ya usabas.',
    credenciales_invalidas: 'Datos incorrectos. Revísalos e inténtalo de nuevo.',
    demasiados_intentos: 'Demasiados intentos. Espera 15 minutos o escríbenos por WhatsApp.',
    aforo_lleno: 'Comer en el local ya está lleno uno de esos días (cupo máximo). Elige retiro o delivery, o escríbenos por WhatsApp.',
    delivery_suspendido: 'El delivery está suspendido por el momento (escasez de gasolina). Elige comer en el local o retirar.',
    estrellas_invalidas: 'Elige de 1 a 5 estrellas.',
    resena_corta: 'Cuéntanos un poco más (mínimo 10 letras).',
    sin_pedidos: 'Para dejar una reseña necesitas haber hecho un pedido.',
    demasiados_pedidos: 'Ya hiciste varios pedidos seguidos. Escríbenos por WhatsApp para ayudarte.',
    direccion_requerida: 'Escribe tu dirección de entrega.',
    ubicacion_requerida: 'Marca tu ubicación en el mapa.',
    fuera_de_cobertura: 'Tu ubicación está fuera de la zona de entrega. Puedes retirar o comer en el local.',
    ventana_invalida: 'Elige un horario de entrega.',
    modalidad_invalida: 'Elige cómo quieres recibir tu almuerzo.',
    pago_invalido: 'Elige cómo vas a pagar.',
    sesion_invalida: 'Tu sesión venció. Ingresa de nuevo.',
    sin_permiso: 'No tienes permiso para esto.',
    fuera_de_hora: 'Ya pasó la hora límite para cambiar este día. Escríbenos por WhatsApp.',
    dia_cerrado: 'Este día ya no se puede modificar.',
    sin_direccion: 'Tu pedido no tiene dirección de entrega guardada. Escríbenos por WhatsApp.',
    no_encontrado: 'No encontramos lo que buscas.',
    clave_corta: 'La contraseña debe tener al menos 8 caracteres.',
    clave_igual: 'La nueva contraseña debe ser distinta.',
    clave_actual_incorrecta: 'La contraseña actual no es correcta.',
    usuario_invalido: 'Usuario inválido: 3 a 30 letras minúsculas, números, punto, guion o guion bajo.',
    usuario_existe: 'Ese usuario ya existe.',
    ultimo_admin: 'Debe quedar al menos un administrador activo.',
    foto_invalida: 'La foto no es válida o pesa demasiado.',
    dia_no_laborable: 'Ese día es feriado o fin de semana.',
    fecha_futura: 'La fecha no puede ser futura.',
    nombre_requerido: 'Escribe un nombre o descripción.'
  };
  EA.msg = (e) => MSG[(e && e.code) || e] || 'Algo salió mal. Inténtalo de nuevo o escríbenos por WhatsApp.';

  let cfgP = null;
  EA.config = () => cfgP || (cfgP = EA.rpc('config_publica').catch((e) => { cfgP = null; throw e; }));

  /* ── fecha, dinero y geografía ── */
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  EA.DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  EA.D = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d, 12); };
  EA.iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  EA.addDias = (iso, n) => { const d = EA.D(iso); d.setDate(d.getDate() + n); return EA.iso(d); };
  EA.dow = (iso) => EA.D(iso).getDay();
  EA.fecha = (iso) => { const d = EA.D(iso); return EA.DIAS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MES[d.getMonth()]; };
  EA.fechaLarga = (iso) => { const d = EA.D(iso); return EA.DIAS[d.getDay()].toLowerCase() + ' ' + d.getDate() + ' de ' + MESL[d.getMonth()]; };
  EA.fechaCorta = (iso) => { const d = EA.D(iso); return d.getDate() + ' de ' + MESL[d.getMonth()]; };
  EA.money = (n, forzar) => { n = Number(n || 0); if (n < 0) return '-' + EA.money(-n, forzar); const ent = Math.abs(n - Math.round(n)) < 0.005 && !forzar; return '' + (ent ? String(Math.round(n)) : n.toFixed(2).replace('.', ',')); };
  EA.km = (a, b, c, d) => { const r = Math.PI / 180, s = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return Math.round(2 * 6371 * Math.asin(Math.sqrt(s)) * 100) / 100; };
  /* costo del delivery según la distancia (el servidor lo recalcula; esto es solo la vista previa) */
  EA.delivery = (cfg, lat, lng) => {
    if (cfg.local_lat == null || cfg.local_lng == null) return { km: null, pendiente: true, extra: 0 };
    const km = EA.km(cfg.local_lat, cfg.local_lng, lat, lng);
    if (km <= Number(cfg.radio_incluido_km)) return { km, incluido: true, extra: 0 };
    const r = (cfg.rangos || []).find((x) => km <= Number(x.hasta_km));
    if (r) return { km, extra: Number(r.costo) };
    if (!(cfg.rangos || []).length) return { km, pendiente: true, extra: 0 };
    return { km, fuera: true, extra: 0 };
  };
  /* Cuentas para transferir: acepta {cuentas:[...]} o el formato antiguo de una sola cuenta. Cada dato se copia con un toque. */
  EA.cuentas = (tx) => (tx && Array.isArray(tx.cuentas) ? tx.cuentas : tx && tx.numero ? [tx] : []);
  EA.cuentasHTML = (tx, total) => {
    const L = EA.cuentas(tx), E = EA.esc, cp = (v, t) => '<button type="button" class="cp" data-cp="' + E(v) + '" aria-label="Copiar ' + E(t) + '">' + EA.icon('copy') + '<span>Copiar</span></button>';
    if (!L.length) return '';
    return '<div class="cuentas"><p class="cu-t">Elige tu banco y copia los datos' + (total ? ' · monto a transferir: <b>' + total + '</b>' : '') + '</p>' + L.map((a) => '<div class="cu"><b class="cu-b">' + E(a.banco) + '</b>' + (a.tipo ? '<span class="cu-s">' + E(a.tipo) + '</span>' : '') +
      '<div class="cu-f"><div><small>Número de cuenta</small><b>' + E(a.numero) + '</b></div>' + cp(a.numero, 'número de cuenta') + '</div>' +
      (a.titular ? '<div class="cu-f"><div><small>Titular</small><b>' + E(a.titular) + '</b></div>' + cp(a.titular, 'titular') + '</div>' : '') +
      (a.identificacion ? '<div class="cu-f"><div><small>Cédula / RUC</small><b>' + E(a.identificacion) + '</b></div>' + cp(a.identificacion, 'cédula') + '</div>' : '') + '</div>').join('') + '</div>';
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-cp]'); if (!b) return; const v = b.dataset.cp;
    const ok = () => { b.classList.add('ok'); const sp = b.querySelector('span'); if (sp) sp.textContent = '¡Copiado!'; EA.toast('Copiado: ' + v); setTimeout(() => { b.classList.remove('ok'); if (sp) sp.textContent = 'Copiar'; }, 1800); };
    const viejo = () => { const t = document.createElement('textarea'); t.value = v; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (x) { EA.toast('No se pudo copiar'); } t.remove(); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(v).then(ok, viejo); else viejo();
  });
  EA.estrellas = (n) => '<span class="stars" role="img" aria-label="' + n + ' de 5 estrellas">' + [1, 2, 3, 4, 5].map((i) => '<i class="' + (i <= n ? 'on' : '') + '">★</i>').join('') + '</span>';
  EA.wa = (cfg, texto) => 'https://wa.me/' + cfg.whatsapp + (texto ? '?text=' + encodeURIComponent(texto) : '');
  EA.laborables = (cfg, desde, n) => { const out = [], fer = new Set(cfg.feriados || []); let d = desde; while (out.length < n) { const w = EA.dow(d); if (w >= 1 && w <= 5 && !fer.has(d)) out.push(d); d = EA.addDias(d, 1); } return out; };

  /* ── iconos ── */
  const IC = {
    wa: '<path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" fill="currentColor" stroke="none"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>', back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    store: '<path d="M3 9l1-5h16l1 5"/><path d="M4 9v11h16V9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M10 20v-5h4v5"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    card: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>', bank: '<path d="m3 10 9-6 9 6"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    edit: '<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/>',
    plus: '<path d="M5 12h14M12 5v14"/>', logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>', camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>', pot: '<path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z"/><path d="M6 17h12"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    funnel: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3Z"/>', receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 6v2M12 16v2"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>', shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>', copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>', calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>'
  };
  EA.icon = (n, c) => '<svg class="ic ' + (c || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>';

  /* ── UI ── */
  EA.toast = (msg) => {
    let t = EA.$('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(EA._tt); EA._tt = setTimeout(() => t.classList.remove('on'), 3200);
  };
  EA.modal = (titulo, cuerpo, opts) => {
    opts = opts || {};
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + EA.esc(titulo) + '"><header><h3>' + EA.esc(titulo) + '</h3><button class="icon-btn" data-close aria-label="Cerrar">' + EA.icon('x') + '</button></header><div class="modal-body">' + cuerpo + '</div></div>';
    const close = () => { w.remove(); document.body.classList.remove('lock'); document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    w.addEventListener('click', (e) => { if (e.target === w || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(w); document.body.classList.add('lock');
    return { el: w, close };
  };
  EA.confirmar = (titulo, texto, ok, cb) => {
    const m = EA.modal(titulo, '<p>' + EA.esc(texto) + '</p><div class="fila fin"><button class="btn btn-ghost btn-sm" data-close>Volver</button><button class="btn btn-acai btn-sm" id="ok">' + EA.esc(ok) + '</button></div>');
    m.el.querySelector('#ok').onclick = () => { m.close(); cb(); };
  };
  EA.busy = async (btn, fn) => {
    if (btn.disabled) return; const t = btn.innerHTML; btn.disabled = true; btn.classList.add('cargando');
    try { return await fn(); } finally { btn.disabled = false; btn.classList.remove('cargando'); btn.innerHTML = t; }
  };
  EA.waFab = (cfg) => {
    const a = document.createElement('a'); a.className = 'wa-fab'; a.target = '_blank'; a.rel = 'noopener'; a.href = EA.wa(cfg, 'Hola Exotic Açaí, quiero información de los almuerzos.');
    a.setAttribute('aria-label', 'Escríbenos por WhatsApp'); a.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28">' + IC.wa + '</svg>';
    a.addEventListener('click', () => EA.track('wa_click')); document.body.appendChild(a);
  };

  /* ── seguimiento (visitas y fuente) ── */
  const S = (k, v) => { try { if (v === undefined) return sessionStorage.getItem('ea_' + k); sessionStorage.setItem('ea_' + k, v); } catch (e) { return null; } };
  EA.sid = () => { let s = S('sid'); if (!s) { s = Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4); S('sid', s); } return s; };
  const normF = (f) => { f = (f || '').toLowerCase(); if (/insta|^ig$/.test(f)) return 'instagram'; if (/whats|^wa$/.test(f)) return 'whatsapp'; if (/face|^fb$/.test(f)) return 'facebook'; if (/tiktok/.test(f)) return 'tiktok'; if (/refer|amig/.test(f)) return 'referidos'; return f ? f.replace(/[^a-z0-9_-]/g, '').slice(0, 30) : 'directo'; };
  EA.fuente = () => {
    let u = null; try { u = JSON.parse(S('utm') || 'null'); } catch (e) { /* sin datos */ }
    if (u) return u;
    const q = new URLSearchParams(location.search); let f = q.get('utm_source');
    if (!f) { const r = document.referrer || ''; f = /instagram/.test(r) ? 'instagram' : /facebook|fb\./.test(r) ? 'facebook' : /whatsapp|wa\.me/.test(r) ? 'whatsapp' : /tiktok/.test(r) ? 'tiktok' : 'directo'; }
    u = { fuente: normF(f), campana: (q.get('utm_campaign') || '').slice(0, 60) };
    S('utm', JSON.stringify(u)); return u;
  };
  EA.track = (tipo, detalle) => { const u = EA.fuente(); EA.rpc('evento_registrar', { p_tipo: tipo, p_sesion: EA.sid(), p_fuente: u.fuente, p_campana: u.campana || null, p_detalle: detalle || null }).catch(() => {}); };
  EA.trackOnce = (tipo) => { if (S('t_' + tipo)) return; S('t_' + tipo, '1'); EA.track(tipo); };
  EA.session = { get: S, set: S };
  EA.pieEnlaces = () => '<a href="/privacidad.html">Privacidad</a> · <a href="/terminos.html">Términos</a>';
})();
