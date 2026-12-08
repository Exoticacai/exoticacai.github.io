/* Menú · plato de cada día (con copiar semana) y biblioteca de platos con foto */
(function () {
  'use strict';
  const P = PANEL, { $, $$, esc, icon } = EA;
  function reducir(file) {
    return new Promise((ok, no) => {
      const fr = new FileReader(), img = new Image();
      fr.onload = () => { img.onload = () => { let w = Math.min(900, img.width), q = 0.8; const cv = document.createElement('canvas'); const d = () => { cv.width = w; cv.height = Math.round((img.height * w) / img.width); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', q); };
        let s = d(); while (s.length > 250000 && (q > 0.45 || w > 480)) { if (q > 0.45) q -= 0.1; else w = Math.round(w * 0.85); s = d(); } ok(s); }; img.onerror = no; img.src = fr.result; };
      fr.onerror = no; fr.readAsDataURL(file);
    });
  }
  function formPlato(p) {
    const n = p || { nombre: '', descripcion: '', ingredientes: [], foto: '', activo: true }; let foto = n.foto || '';
    const m = EA.modal(p ? 'Editar plato' : 'Nuevo plato', '<form id="fp" class="fgrid"><label class="f"><span>Nombre</span><input class="inp" name="nombre" required value="' + esc(n.nombre) + '"></label><label class="f"><span>Descripción corta</span><textarea class="inp" name="desc">' + esc(n.descripcion || '') + '</textarea></label>' +
      '<label class="f"><span>Ingredientes (uno por línea o separados por coma)</span><textarea class="inp" name="ing" style="min-height:130px">' + esc((n.ingredientes || []).join('\n')) + '</textarea></label><p class="hint">Son los que el cliente puede quitar. Revísalos bien: sirven para las alergias.</p>' +
      '<div class="f"><span style="display:block;margin-bottom:6px;font-weight:600">Foto</span><div class="row"><img id="fv" src="' + esc(foto || '/assets/img/logo.webp') + '" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:14px;background:var(--acai-100)"><label class="mini" style="cursor:pointer">' + icon('camera') + ' Subir foto<input type="file" id="fup" accept="image/*" hidden></label></div></div>' +
      (p ? '<label class="row" style="gap:10px"><input type="checkbox" name="activo" ' + (n.activo ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:var(--acai)"> <span>Plato activo (aparece al elegir el menú)</span></label>' : '') +
      '<div class="fila fin"><button type="button" class="btn btn-ghost btn-sm" data-close>Cancelar</button><button class="btn btn-acai btn-sm" type="submit">Guardar</button></div></form>');
    m.el.querySelector('#fup').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { foto = await reducir(f); m.el.querySelector('#fv').src = foto; } catch (er) { EA.toast('No pudimos leer esa foto.'); } };
    m.el.querySelector('#fp').onsubmit = (e) => { e.preventDefault(); const f = e.target; EA.busy(f.querySelector('[type=submit]'), async () => {
      try { await P.call('admin_plato_guardar', { p: { id: p ? p.id : null, nombre: f.nombre.value, descripcion: f.desc.value, ingredientes: f.ing.value.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean), foto: foto || null, activo: p ? f.activo.checked : true } }); m.close(); EA.toast('Plato guardado'); P.recargar(); } catch (er) { P.fail(er); } }); };
  }
  P.views.menu = async (el) => {
    const d0 = EA.addDias(P.C.hoy, -((EA.dow(P.C.hoy) + 6) % 7)), r = await P.call('admin_menu', { p_desde: d0, p_hasta: EA.addDias(d0, 55) }), mp = Object.fromEntries(r.dias.map((d) => [d.fecha, d])), fer = new Set(r.feriados.map((f) => f.fecha)), act = r.platos.filter((p) => p.activo);
    const dias = (lun) => [0, 1, 2, 3, 4].map((i) => EA.addDias(lun, i));
    let h = '<div class="pgh"><div><h2>Menú</h2><p>Lo que elijas aparece en la página principal y en el pedido. Los feriados no tienen almuerzo.</p></div><button class="btn btn-acai btn-sm" id="np">' + icon('plus') + ' Nuevo plato</button></div><div class="grid g2" style="align-items:start"><div class="cd"><div class="cd-h"><div><h3>Plato de cada día</h3></div></div>';
    for (let w = 0; w < 8; w++) {
      const lun = EA.addDias(d0, w * 7);
      h += '<p class="sem"><span>Semana del ' + EA.fechaCorta(lun) + '</span>' + (w < 7 ? '<button class="mini" data-cp="' + lun + '" title="Repetir estos platos la semana siguiente">' + icon('copy') + ' Repetir en la siguiente</button>' : '') + '</p>';
      dias(lun).forEach((f) => { h += '<div class="dmenu"><b>' + P.cap(EA.fecha(f)) + '</b>' + (fer.has(f) ? '<span class="hint">Feriado</span>' : '<select class="inp" data-f="' + f + '"><option value="">— Sin menú —</option>' + act.map((p) => '<option value="' + p.id + '"' + (mp[f] && mp[f].plato_id === p.id ? ' selected' : '') + '>' + esc(p.nombre) + '</option>').join('') + '</select>') + '</div>'; });
    }
    h += '</div><div class="cd"><div class="cd-h"><div><h3>Platos</h3><p>' + r.platos.length + ' en la biblioteca</p></div></div>' + (r.platos.map((p) => '<div class="item"><div class="plato-h" style="grid-template-columns:64px 1fr auto"><img style="width:64px;height:64px" src="' + esc(p.foto || '/assets/img/logo.webp') + '" alt=""><div><b>' + esc(p.nombre) + '</b>' + (p.activo ? '' : ' <span class="st">inactivo</span>') + '<div class="ings" style="margin-top:6px">' + (p.ingredientes || []).map((i) => '<span>' + esc(i) + '</span>').join('') + '</div></div><button class="mini" data-ed="' + p.id + '">' + icon('edit') + ' Editar</button></div></div>').join('') || '<p class="vacio">Aún no hay platos.</p>') + '</div></div>';
    el.innerHTML = h;
    $$('[data-f]', el).forEach((s) => (s.onchange = async () => { try { if (s.value) await P.call('admin_menu_guardar', { p_fecha: s.dataset.f, p_plato: s.value }); else await P.call('admin_menu_quitar', { p_fecha: s.dataset.f }); EA.toast('Guardado'); } catch (e) { P.fail(e); } }));
    $$('[data-cp]', el).forEach((b) => (b.onclick = () => EA.confirmar('¿Repetir esta semana?', 'Se copian los platos de esta semana a la siguiente (reemplaza lo que ya tenga).', 'Repetir', async () => {
      try { const lun = b.dataset.cp; for (const f of dias(lun)) { const g = EA.addDias(f, 7); if (fer.has(g)) continue; const o = mp[f]; if (o) await P.call('admin_menu_guardar', { p_fecha: g, p_plato: o.plato_id }); else await P.call('admin_menu_quitar', { p_fecha: g }); } EA.toast('Semana copiada'); P.recargar(); } catch (e) { P.fail(e); } })));
    $('#np').onclick = () => formPlato(null); $$('[data-ed]', el).forEach((b) => (b.onclick = () => formPlato(r.platos.find((p) => p.id === b.dataset.ed))));
  };
})();
