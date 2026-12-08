-- Funciones del panel (equipo). Cada una valida el token de sesión y el rol: admin (Nicolás), marketing, ventas.

create or replace function exoticacai.staff_login(p_usuario text, p_clave text) returns jsonb
language plpgsql security definer set search_path = exoticacai, extensions, pg_temp as $$
declare u text := lower(btrim(coalesce(p_usuario, ''))); s exoticacai.staff; k text;
begin
  k := 'stf:' || u;
  if exoticacai._bloqueado(k, 6) then return jsonb_build_object('error', 'demasiados_intentos'); end if;
  select * into s from exoticacai.staff where usuario = u and activo;
  if not found or s.clave_hash <> extensions.crypt(coalesce(p_clave, ''), s.clave_hash) then
    perform exoticacai._fallo(k);
    return jsonb_build_object('error', 'credenciales_invalidas');
  end if;
  return jsonb_build_object('token', exoticacai._nuevo_token('staff', s.id, 10), 'nombre', s.nombre, 'rol', s.rol, 'debe_cambiar', s.debe_cambiar);
end $$;

create or replace function exoticacai.staff_yo(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'marketing', 'ventas']);
begin return jsonb_build_object('nombre', s.nombre, 'rol', s.rol, 'debe_cambiar', s.debe_cambiar, 'usuario', s.usuario); end $$;

create or replace function exoticacai.staff_cambiar_clave(p_token text, p_actual text, p_nueva text) returns jsonb
language plpgsql security definer set search_path = exoticacai, extensions, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'marketing', 'ventas']); k text := 'stf:' || s.usuario;
begin
  if exoticacai._bloqueado(k, 6) then return jsonb_build_object('error', 'demasiados_intentos'); end if;
  if s.clave_hash <> extensions.crypt(coalesce(p_actual, ''), s.clave_hash) then perform exoticacai._fallo(k); return jsonb_build_object('error', 'clave_actual_incorrecta'); end if;
  if length(coalesce(p_nueva, '')) < 8 then raise exception 'clave_corta'; end if;
  if p_nueva = p_actual then raise exception 'clave_igual'; end if;
  update exoticacai.staff set clave_hash = extensions.crypt(p_nueva, extensions.gen_salt('bf', 8)), debe_cambiar = false where id = s.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.admin_pedidos(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'ventas']);
begin
  return jsonb_build_object(
    'kpis', (select jsonb_build_object(
        'activos', count(*) filter (where estado = 'activo'),
        'por_cobrar', coalesce(sum(total) filter (where estado = 'activo' and estado_pago = 'pendiente'), 0),
        'cobrado_mes', coalesce(sum(total) filter (where estado_pago = 'pagado' and pagado_en >= date_trunc('month', now())), 0),
        'entregas_hoy', (select count(*) from exoticacai.entregas where fecha = exoticacai._hoy() and estado = 'programado')) from exoticacai.pedidos),
    'pedidos', coalesce((select jsonb_agg(q.x order by q.c desc) from (
        select p.creado c, jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombre', cl.nombre, 'telefono', cl.telefono, 'tipo', p.tipo, 'almuerzos', p.almuerzos,
          'restantes', (select count(*) from exoticacai.entregas e where e.pedido_id = p.id and e.estado = 'programado'),
          'modalidad', p.modalidad, 'direccion', p.direccion, 'distancia_km', p.distancia_km, 'delivery_pendiente', p.delivery_pendiente,
          'costo_extra_delivery', p.costo_extra_delivery, 'total', p.total, 'metodo_pago', p.metodo_pago, 'estado_pago', p.estado_pago, 'estado', p.estado,
          'inicio', p.inicio, 'fuente', p.fuente, 'campana', p.campana, 'notas', p.notas, 'creado', p.creado) x
        from exoticacai.pedidos p join exoticacai.clientes cl on cl.id = p.cliente_id order by p.creado desc limit 300) q), '[]'::jsonb));
end $$;

create or replace function exoticacai.admin_pago(p_token text, p_pedido uuid, p_estado text) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'ventas']);
begin
  if p_estado is null or p_estado not in ('pendiente', 'pagado', 'anulado') then raise exception 'estado_invalido'; end if;
  update exoticacai.pedidos set estado_pago = p_estado, pagado_en = case when p_estado = 'pagado' then now() else null end where id = p_pedido;
  if not found then raise exception 'no_encontrado'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.admin_cancelar(p_token text, p_pedido uuid) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'ventas']);
begin
  update exoticacai.pedidos set estado = 'cancelado', cancelado_en = now() where id = p_pedido and estado = 'activo';
  if not found then raise exception 'no_encontrado'; end if;
  update exoticacai.entregas set estado = 'cancelado' where pedido_id = p_pedido and estado = 'programado';
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.admin_cocina(p_token text, p_fecha date default null) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']); f date := coalesce(p_fecha, exoticacai._hoy());
begin
  return jsonb_build_object('fecha', f,
    'plato', (select jsonb_build_object('nombre', pl.nombre, 'descripcion', pl.descripcion, 'ingredientes', to_jsonb(pl.ingredientes), 'foto', pl.foto)
                from exoticacai.menu_dias m join exoticacai.platos pl on pl.id = m.plato_id where m.fecha = f),
    'totales', (select jsonb_build_object('total', count(*), 'local', count(*) filter (where e.modalidad = 'local'), 'retiro', count(*) filter (where e.modalidad = 'retiro'),
                  'delivery', count(*) filter (where e.modalidad = 'delivery'), 'entregados', count(*) filter (where e.estado = 'entregado'))
                from exoticacai.entregas e join exoticacai.pedidos p on p.id = e.pedido_id where e.fecha = f and e.estado in ('programado', 'entregado') and p.estado = 'activo'),
    'excluidos', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select x k, count(*) n from exoticacai.entregas e join exoticacai.pedidos p on p.id = e.pedido_id, unnest(e.excluir) x
                  where e.fecha = f and e.estado in ('programado', 'entregado') and p.estado = 'activo' group by x) q),
    'entregas', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'codigo', p.codigo, 'nombre', c.nombre, 'telefono', c.telefono, 'modalidad', e.modalidad,
                  'direccion', p.direccion, 'referencia', p.referencia, 'distancia_km', p.distancia_km, 'ventana', p.ventana, 'excluir', to_jsonb(e.excluir), 'nota', e.nota,
                  'estado', e.estado, 'estado_pago', p.estado_pago, 'lat', p.lat, 'lng', p.lng)
                  order by case e.modalidad when 'delivery' then 0 when 'retiro' then 1 else 2 end, p.distancia_km nulls last, c.nombre)
                from exoticacai.entregas e join exoticacai.pedidos p on p.id = e.pedido_id join exoticacai.clientes c on c.id = p.cliente_id
                where e.fecha = f and e.estado in ('programado', 'entregado') and p.estado = 'activo'), '[]'::jsonb));
end $$;

create or replace function exoticacai.admin_entrega(p_token text, p_entrega uuid, p_estado text) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']); v_ped uuid;
begin
  if p_estado is null or p_estado not in ('programado', 'entregado') then raise exception 'estado_invalido'; end if;
  update exoticacai.entregas set estado = p_estado, entregado_en = case when p_estado = 'entregado' then now() else null end
   where id = p_entrega and estado in ('programado', 'entregado') returning pedido_id into v_ped;
  if v_ped is null then raise exception 'no_encontrado'; end if;
  update exoticacai.pedidos set estado = case when exists (select 1 from exoticacai.entregas where pedido_id = v_ped and estado = 'programado') then 'activo' else 'completado' end
   where id = v_ped and estado in ('activo', 'completado');
  return jsonb_build_object('ok', true);
end $$;

grant execute on function exoticacai.staff_login(text, text), exoticacai.staff_yo(text), exoticacai.staff_cambiar_clave(text, text, text), exoticacai.admin_pedidos(text),
  exoticacai.admin_pago(text, uuid, text), exoticacai.admin_cancelar(text, uuid), exoticacai.admin_cocina(text, date), exoticacai.admin_entrega(text, uuid, text) to anon, authenticated;
