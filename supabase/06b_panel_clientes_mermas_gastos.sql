-- Panel completo (parte 2): clientes con historial, mermas y gastos.

create or replace function exoticacai.admin_clientes(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'ventas']);
begin
  return coalesce((select jsonb_agg(q.x order by q.u desc nulls last) from (
    select max(p.creado) u, jsonb_build_object('id', c.id, 'nombre', c.nombre, 'telefono', c.telefono, 'email', c.email, 'creado', c.creado,
      'pedidos', count(p.id), 'gastado', coalesce(sum(p.total) filter (where p.estado_pago = 'pagado'), 0), 'ultimo', max(p.creado),
      'activo', coalesce(bool_or(p.estado = 'activo'), false),
      'restantes', (select count(*) from exoticacai.entregas e join exoticacai.pedidos p2 on p2.id = e.pedido_id where p2.cliente_id = c.id and p2.estado = 'activo' and e.estado = 'programado')) x
    from exoticacai.clientes c left join exoticacai.pedidos p on p.cliente_id = c.id group by c.id order by max(p.creado) desc nulls last limit 500) q), '[]'::jsonb);
end $$;

create or replace function exoticacai.admin_cliente(p_token text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'ventas']);
begin
  if not exists (select 1 from exoticacai.clientes where id = p_id) then raise exception 'no_encontrado'; end if;
  return jsonb_build_object(
    'cliente', (select to_jsonb(c) - 'pin_hash' from exoticacai.clientes c where c.id = p_id),
    'pedidos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'codigo', p.codigo, 'tipo', p.tipo, 'almuerzos', p.almuerzos, 'modalidad', p.modalidad, 'direccion', p.direccion,
        'total', p.total, 'metodo_pago', p.metodo_pago, 'estado_pago', p.estado_pago, 'estado', p.estado, 'inicio', p.inicio, 'creado', p.creado, 'fuente', p.fuente,
        'entregados', (select count(*) from exoticacai.entregas e where e.pedido_id = p.id and e.estado = 'entregado'),
        'restantes', (select count(*) from exoticacai.entregas e where e.pedido_id = p.id and e.estado = 'programado'),
        'omitidos', (select count(*) from exoticacai.entregas e where e.pedido_id = p.id and e.estado = 'omitido')) order by p.creado desc)
      from exoticacai.pedidos p where p.cliente_id = p_id), '[]'::jsonb),
    'excluidos', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select x k, count(*) n from exoticacai.entregas e join exoticacai.pedidos p on p.id = e.pedido_id, unnest(e.excluir) x
                  where p.cliente_id = p_id group by x order by count(*) desc limit 10) q));
end $$;

create or replace function exoticacai.admin_mermas(p_token text, p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
  d2 date := coalesce(p_hasta, exoticacai._hoy()); d1 date := coalesce(p_desde, coalesce(p_hasta, exoticacai._hoy()) - 29); n int; hoy date := exoticacai._hoy();
begin
  if d1 > d2 then d1 := d2; end if; n := d2 - d1 + 1;
  return jsonb_build_object('desde', d1, 'hasta', d2,
    'total', (select coalesce(sum(costo), 0) from exoticacai.mermas where fecha between d1 and d2),
    'previo', (select coalesce(sum(costo), 0) from exoticacai.mermas where fecha between d1 - n and d1 - 1),
    'registros', (select count(*) from exoticacai.mermas where fecha between d1 and d2),
    'compras', (select coalesce(sum(monto), 0) from exoticacai.gastos where categoria = 'ingredientes' and fecha between d1 and d2),
    'por_motivo', (select coalesce(jsonb_object_agg(motivo, t), '{}'::jsonb) from (select motivo, round(sum(costo), 2) t from exoticacai.mermas where fecha between d1 and d2 group by 1) q),
    'por_item', (select coalesce(jsonb_agg(jsonb_build_object('item', item, 'costo', t, 'registros', k) order by t desc), '[]'::jsonb) from (select item, round(sum(costo), 2) t, count(*) k from exoticacai.mermas where fecha between d1 and d2 group by item order by sum(costo) desc limit 8) q),
    'por_semana', (select coalesce(jsonb_agg(jsonb_build_object('semana', w.d::date, 'costo', (select coalesce(sum(costo), 0) from exoticacai.mermas m where m.fecha between w.d::date and w.d::date + 6)) order by w.d), '[]'::jsonb)
                   from generate_series(date_trunc('week', hoy::timestamp) - interval '7 weeks', date_trunc('week', hoy::timestamp), interval '1 week') w(d)),
    'lista', coalesce((select jsonb_agg(to_jsonb(m) - 'creado' order by m.fecha desc, m.creado desc) from (select * from exoticacai.mermas where fecha between d1 and d2 order by fecha desc, creado desc limit 200) m), '[]'::jsonb));
end $$;

create or replace function exoticacai.admin_merma_guardar(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']); v_f date := coalesce(nullif(p->>'fecha', '')::date, exoticacai._hoy());
begin
  if v_f > exoticacai._hoy() then raise exception 'fecha_futura'; end if;
  if exoticacai._limpio(p->>'item', 80) is null then raise exception 'nombre_requerido'; end if;
  insert into exoticacai.mermas (fecha, tipo, item, cantidad, unidad, motivo, costo, nota)
  values (v_f, p->>'tipo', exoticacai._limpio(p->>'item', 80), (p->>'cantidad')::numeric, coalesce(exoticacai._limpio(p->>'unidad', 12), 'u'), p->>'motivo', coalesce((p->>'costo')::numeric, 0), exoticacai._limpio(p->>'nota', 200));
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.admin_merma_borrar(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin delete from exoticacai.mermas where id = p_id; return jsonb_build_object('ok', true); end $$;

create or replace function exoticacai.admin_gastos(p_token text, p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
  d2 date := coalesce(p_hasta, exoticacai._hoy()); d1 date := coalesce(p_desde, date_trunc('month', coalesce(p_hasta, exoticacai._hoy()))::date);
begin
  if d1 > d2 then d1 := d2; end if;
  return jsonb_build_object('desde', d1, 'hasta', d2,
    'total', (select coalesce(sum(monto), 0) from exoticacai.gastos where fecha between d1 and d2),
    'por_categoria', (select coalesce(jsonb_object_agg(categoria, t), '{}'::jsonb) from (select categoria, round(sum(monto), 2) t from exoticacai.gastos where fecha between d1 and d2 group by 1) q),
    'lista', coalesce((select jsonb_agg(to_jsonb(g) - 'creado' order by g.fecha desc, g.creado desc) from (select * from exoticacai.gastos where fecha between d1 and d2 order by fecha desc, creado desc limit 500) g), '[]'::jsonb));
end $$;

create or replace function exoticacai.admin_gasto_guardar(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']); v_id uuid := nullif(p->>'id', '')::uuid; v_f date := coalesce(nullif(p->>'fecha', '')::date, exoticacai._hoy());
begin
  if v_f > exoticacai._hoy() then raise exception 'fecha_futura'; end if;
  if exoticacai._limpio(p->>'descripcion', 120) is null then raise exception 'nombre_requerido'; end if;
  if v_id is null then
    insert into exoticacai.gastos (fecha, categoria, descripcion, proveedor, monto) values (v_f, p->>'categoria', exoticacai._limpio(p->>'descripcion', 120), exoticacai._limpio(p->>'proveedor', 80), (p->>'monto')::numeric) returning id into v_id;
  else
    update exoticacai.gastos set fecha = v_f, categoria = p->>'categoria', descripcion = exoticacai._limpio(p->>'descripcion', 120), proveedor = exoticacai._limpio(p->>'proveedor', 80), monto = (p->>'monto')::numeric where id = v_id;
    if not found then raise exception 'no_encontrado'; end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function exoticacai.admin_gasto_borrar(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin delete from exoticacai.gastos where id = p_id; return jsonb_build_object('ok', true); end $$;

grant execute on function exoticacai.admin_clientes(text), exoticacai.admin_cliente(text, uuid), exoticacai.admin_mermas(text, date, date), exoticacai.admin_merma_guardar(text, jsonb),
  exoticacai.admin_merma_borrar(text, uuid), exoticacai.admin_gastos(text, date, date), exoticacai.admin_gasto_guardar(text, jsonb), exoticacai.admin_gasto_borrar(text, uuid) to anon, authenticated;
