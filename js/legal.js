EA.config().then((c) => {
  const set = (k, v) => EA.$$('[data-c="' + k + '"]').forEach((e) => (e.textContent = v));
  set('razon', c.razon_social || c.nombre); set('ruc', c.ruc ? ' (RUC ' + c.ruc + ')' : ''); set('dir', c.direccion); set('wa', '+' + c.whatsapp.replace(/^(\d{3})(\d{2})(\d{3})(\d+)$/, '$1 $2 $3 $4')); set('n', c.almuerzos_plan); set('radio', c.radio_incluido_km);
}).catch(() => {});
