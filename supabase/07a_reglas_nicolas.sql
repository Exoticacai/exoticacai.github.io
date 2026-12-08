-- Reglas pedidas por Nicolás (parte 1): plan mensual desde el 1 de enero, pedido de un día con corte 11:00, aforo del local,
-- recomendaciones en una sola caja (en lugar de quitar ingredientes por día) y nuevo WhatsApp.

alter table exoticacai.config add column if not exists plan_inicio_min date not null default '2027-01-01';
alter table exoticacai.config add column if not exists prueba_corte_hora int not null default 11;
alter table exoticacai.config add column if not exists aforo_local int not null default 8;
update exoticacai.config set whatsapp = '593998501357' where id = 1;

create or replace function exoticacai._local_ocupados(d date) returns int
language sql stable set search_path = exoticacai, pg_catalog, pg_temp as $$
  select count(*)::int from exoticacai.entregas e join exoticacai.pedidos p on p.id = e.pedido_id
   where e.fecha = d and e.modalidad = 'local' and e.estado in ('programado', 'entregado') and p.estado = 'activo' $$;

create or replace function exoticacai.aforo_lleno(p_desde date default null, p_dias int default 40) returns jsonb
language sql stable security definer set search_path = exoticacai, pg_temp as $$
  select coalesce(jsonb_agg(g.d::date order by g.d), '[]'::jsonb)
    from generate_series(coalesce(p_desde, exoticacai._hoy()), coalesce(p_desde, exoticacai._hoy()) + least(greatest(p_dias, 1), 90), interval '1 day') g(d),
         exoticacai.config c
   where c.id = 1 and exoticacai._laborable(g.d::date) and exoticacai._local_ocupados(g.d::date) >= c.aforo_local $$;

create or replace function exoticacai.config_publica() returns jsonb
language sql stable security definer set search_path = exoticacai, pg_temp as $$
  select jsonb_build_object(
    'nombre', nombre, 'whatsapp', whatsapp, 'direccion', direccion, 'horario_local', horario_local,
    'local_lat', local_lat, 'local_lng', local_lng,
    'precio_actual', case when exoticacai._hoy() <= lanzamiento_hasta then precio_lanzamiento else precio_plan end,
    'precio_plan', precio_plan, 'precio_lanzamiento', precio_lanzamiento, 'lanzamiento_hasta', lanzamiento_hasta,
    'en_lanzamiento', exoticacai._hoy() <= lanzamiento_hasta,
    'almuerzos_plan', almuerzos_plan, 'precio_prueba', precio_prueba, 'radio_incluido_km', radio_incluido_km,
    'delivery_cobro', delivery_cobro, 'rangos', rangos, 'ventanas', ventanas,
    'corte_hora', corte_hora, 'emergencia_hora', emergencia_hora, 'razon_social', razon_social, 'ruc', ruc,
    'plan_inicio_min', plan_inicio_min, 'prueba_corte_hora', prueba_corte_hora, 'aforo_local', aforo_local,
    'hoy', exoticacai._hoy(), 'ahora', exoticacai._ahora(),
    'feriados', (select coalesce(jsonb_agg(f.fecha order by f.fecha), '[]'::jsonb) from exoticacai.feriados f where f.fecha >= exoticacai._hoy()))
  from exoticacai.config where id = 1 $$;

create or replace function exoticacai.cliente_modalidad(p_token text, p_entrega uuid, p_modalidad text) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token); e exoticacai.entregas; pe exoticacai.pedidos; c exoticacai.config;
begin
  if p_modalidad is null or p_modalidad not in ('local', 'retiro', 'delivery') then raise exception 'modalidad_invalida'; end if;
  select * into c from exoticacai.config where id = 1;
  select en.* into e from exoticacai.entregas en join exoticacai.pedidos p2 on p2.id = en.pedido_id where en.id = p_entrega and p2.cliente_id = cid;
  if not found then raise exception 'no_encontrado'; end if;
  select * into pe from exoticacai.pedidos where id = e.pedido_id;
  if e.estado <> 'programado' then raise exception 'dia_cerrado'; end if;
  if e.fecha::timestamp + make_interval(hours => c.emergencia_hora) <= exoticacai._ahora() then raise exception 'fuera_de_hora'; end if;
  if p_modalidad = 'delivery' and (pe.direccion is null or pe.lat is null) then raise exception 'sin_direccion'; end if;
  if p_modalidad = 'local' and e.modalidad <> 'local' and exoticacai._local_ocupados(e.fecha) >= c.aforo_local then raise exception 'aforo_lleno'; end if;
  update exoticacai.entregas set modalidad = p_modalidad where id = e.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.cliente_notas(p_token text, p_pedido uuid, p_notas text) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token);
begin
  update exoticacai.pedidos set notas = exoticacai._limpio(p_notas, 300) where id = p_pedido and cliente_id = cid;
  if not found then raise exception 'no_encontrado'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.cliente_resumen(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token); c exoticacai.config;
begin
  select * into c from exoticacai.config where id = 1;
  return jsonb_build_object(
    'cliente', (select jsonb_build_object('nombre', nombre, 'telefono', telefono) from exoticacai.clientes where id = cid),
    'config', jsonb_build_object('whatsapp', c.whatsapp, 'corte_hora', c.corte_hora, 'emergencia_hora', c.emergencia_hora, 'transferencia', c.transferencia,
                                 'hoy', exoticacai._hoy(), 'ahora', exoticacai._ahora(), 'nombre', c.nombre, 'aforo_local', c.aforo_local),
    'pedidos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'codigo', p.codigo, 'tipo', p.tipo, 'almuerzos', p.almuerzos, 'modalidad', p.modalidad, 'direccion', p.direccion, 'total', p.total, 'notas', p.notas,
        'metodo_pago', p.metodo_pago, 'estado_pago', p.estado_pago, 'estado', p.estado, 'inicio', p.inicio, 'delivery_pendiente', p.delivery_pendiente, 'distancia_km', p.distancia_km,
        'entregas', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'fecha', e.fecha, 'modalidad', e.modalidad, 'estado', e.estado,
            'plato', (select jsonb_build_object('nombre', pl.nombre, 'descripcion', pl.descripcion, 'ingredientes', to_jsonb(pl.ingredientes), 'foto', pl.foto)
                        from exoticacai.menu_dias m join exoticacai.platos pl on pl.id = m.plato_id where m.fecha = e.fecha and m.publicado)) order by e.fecha), '[]'::jsonb)
                     from exoticacai.entregas e where e.pedido_id = p.id)) order by p.creado desc)
      from (select * from exoticacai.pedidos where cliente_id = cid order by creado desc limit 5) p), '[]'::jsonb));
end $$;

grant execute on function exoticacai.aforo_lleno(date, int), exoticacai.cliente_notas(text, uuid, text) to anon, authenticated;
