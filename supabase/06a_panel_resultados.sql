-- Panel completo (parte 1): costos/IVA en ajustes, tablas de mermas y gastos, y el resumen de resultados.

alter table exoticacai.config add column if not exists costo_almuerzo numeric(8,2);                 -- costo estimado por almuerzo (ingredientes + empaque)
alter table exoticacai.config add column if not exists iva numeric(4,3) not null default 0.15;     -- los precios publicados incluyen IVA

create table if not exists exoticacai.mermas (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  tipo text not null check (tipo in ('ingrediente', 'plato', 'empaque')),
  item text not null,
  cantidad numeric(10,2) not null check (cantidad > 0),
  unidad text not null,
  motivo text not null check (motivo in ('vencimiento', 'sobrante de producción', 'error de preparación', 'devolución de cliente', 'daño en transporte')),
  costo numeric(10,2) not null check (costo >= 0),
  nota text,
  creado timestamptz not null default now()
);
create index if not exists mermas_fecha on exoticacai.mermas (fecha);
create table if not exists exoticacai.gastos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  categoria text not null check (categoria in ('ingredientes', 'empaques', 'delivery', 'sueldos', 'marketing', 'arriendo', 'servicios', 'otros')),
  descripcion text not null,
  proveedor text,
  monto numeric(10,2) not null check (monto > 0),
  creado timestamptz not null default now()
);
create index if not exists gastos_fecha on exoticacai.gastos (fecha);
alter table exoticacai.mermas enable row level security;
alter table exoticacai.gastos enable row level security;
revoke all on exoticacai.mermas, exoticacai.gastos from public, anon, authenticated;

create or replace function exoticacai._kpis(d1 date, d2 date) returns jsonb
language sql stable set search_path = exoticacai, pg_catalog, pg_temp as $$
  select jsonb_build_object(
    'pedidos', (select count(*) from exoticacai.pedidos where (creado at time zone 'America/Guayaquil')::date between d1 and d2),
    'ingresos', (select coalesce(sum(total), 0) from exoticacai.pedidos where estado_pago = 'pagado' and (pagado_en at time zone 'America/Guayaquil')::date between d1 and d2),
    'pagados', (select count(*) from exoticacai.pedidos where estado_pago = 'pagado' and (pagado_en at time zone 'America/Guayaquil')::date between d1 and d2),
    'nuevos', (select count(*) from exoticacai.clientes where (creado at time zone 'America/Guayaquil')::date between d1 and d2),
    'entregados', (select count(*) from exoticacai.entregas where estado = 'entregado' and (entregado_en at time zone 'America/Guayaquil')::date between d1 and d2),
    'visitas', (select count(distinct sesion) from exoticacai.eventos where tipo = 'visita' and (ts at time zone 'America/Guayaquil')::date between d1 and d2),
    'pedidos_web', (select count(*) from exoticacai.eventos where tipo = 'pedido' and (ts at time zone 'America/Guayaquil')::date between d1 and d2)) $$;

create or replace function exoticacai.admin_resultados(p_token text, p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'ventas']);
  hoy date := exoticacai._hoy(); d2 date := coalesce(p_hasta, exoticacai._hoy()); d1 date := coalesce(p_desde, coalesce(p_hasta, exoticacai._hoy()) - 29); n int;
  al jsonb := '[]'; n1 int; m1 numeric; n2 int; n3 int; n4 int; n5 int; m5 numeric;
begin
  if d1 > d2 then d1 := d2; end if;
  n := d2 - d1 + 1;
  select count(*), coalesce(sum(total), 0) into n1, m1 from exoticacai.pedidos where estado = 'activo' and estado_pago = 'pendiente' and creado < now() - interval '2 days';
  if n1 > 0 then al := al || jsonb_build_array(jsonb_build_object('id', 'pagos', 'titulo', n1 || (case when n1 = 1 then ' pago pendiente de más de 2 días' else ' pagos pendientes de más de 2 días' end), 'detalle', 'Suman $' || m1 || '. Escríbeles por WhatsApp desde Pedidos.', 'ir', 'pedidos')); end if;
  select count(*) into n2 from exoticacai.pedidos where estado = 'activo' and delivery_pendiente;
  if n2 > 0 then al := al || jsonb_build_array(jsonb_build_object('id', 'delivery', 'titulo', n2 || (case when n2 = 1 then ' pedido con' else ' pedidos con' end) || ' costo de delivery por confirmar', 'detalle', 'Cárgalo en Ajustes (ubicación del local y rangos) y confírmalo con el cliente.', 'ir', 'pedidos')); end if;
  select count(*) into n3 from generate_series(hoy, hoy + 6, interval '1 day') g(d) where exoticacai._laborable(g.d::date) and not exists (select 1 from exoticacai.menu_dias m where m.fecha = g.d::date and m.publicado);
  if n3 > 0 then al := al || jsonb_build_array(jsonb_build_object('id', 'menu', 'titulo', n3 || (case when n3 = 1 then ' día sin menú' else ' días sin menú' end) || ' en los próximos 7 días', 'detalle', 'Los clientes lo ven en la página principal. Asígnalo en Menú.', 'ir', 'menu')); end if;
  select count(*) into n4 from exoticacai.pedidos p where p.estado = 'activo' and p.tipo = 'plan' and (select count(*) from exoticacai.entregas e where e.pedido_id = p.id and e.estado = 'programado') between 1 and 3;
  if n4 > 0 then al := al || jsonb_build_array(jsonb_build_object('id', 'vencen', 'titulo', n4 || (case when n4 = 1 then ' plan está' else ' planes están' end) || ' por terminar', 'detalle', 'Les quedan 3 almuerzos o menos. Es buen momento para ofrecerles renovar.', 'ir', 'clientes')); end if;
  select count(*), coalesce(sum(total), 0) into n5, m5 from exoticacai.pedidos where estado = 'activo' and estado_pago = 'pendiente' and inicio <= hoy + 2;
  if n5 > 0 then al := al || jsonb_build_array(jsonb_build_object('id', 'inicio', 'titulo', n5 || (case when n5 = 1 then ' pedido empieza' else ' pedidos empiezan' end) || ' pronto sin pago', 'detalle', 'Confirma el pago antes de cocinar ($' || m5 || ').', 'ir', 'pedidos')); end if;

  return jsonb_build_object('desde', d1, 'hasta', d2, 'actual', exoticacai._kpis(d1, d2), 'previo', exoticacai._kpis(d1 - n, d1 - 1), 'alertas', al,
    'stock', jsonb_build_object('activos', (select count(*) from exoticacai.pedidos where estado = 'activo'),
        'por_cobrar', (select coalesce(sum(total), 0) from exoticacai.pedidos where estado = 'activo' and estado_pago = 'pendiente'),
        'entregas_hoy', (select count(*) from exoticacai.entregas e join exoticacai.pedidos p on p.id = e.pedido_id where e.fecha = hoy and e.estado in ('programado', 'entregado') and p.estado = 'activo'),
        'clientes', (select count(*) from exoticacai.clientes)),
    'ventas_dia', (select coalesce(jsonb_agg(jsonb_build_object('fecha', g.d::date, 'ingresos', coalesce(v.i, 0), 'pedidos', coalesce(c.n, 0)) order by g.d), '[]'::jsonb)
        from generate_series(d1, d2, interval '1 day') g(d)
        left join (select (pagado_en at time zone 'America/Guayaquil')::date d, sum(total) i from exoticacai.pedidos where estado_pago = 'pagado' group by 1) v on v.d = g.d::date
        left join (select (creado at time zone 'America/Guayaquil')::date d, count(*) n from exoticacai.pedidos group by 1) c on c.d = g.d::date),
    'modalidad', (select coalesce(jsonb_object_agg(modalidad, k), '{}'::jsonb) from (select modalidad, count(*) k from exoticacai.pedidos where (creado at time zone 'America/Guayaquil')::date between d1 and d2 group by 1) q),
    'metodo', (select coalesce(jsonb_object_agg(metodo_pago, k), '{}'::jsonb) from (select metodo_pago, count(*) k from exoticacai.pedidos where (creado at time zone 'America/Guayaquil')::date between d1 and d2 group by 1) q),
    'fuente', (select coalesce(jsonb_agg(jsonb_build_object('fuente', fuente, 'pedidos', k) order by k desc), '[]'::jsonb) from (select coalesce(fuente, 'directo') fuente, count(*) k from exoticacai.pedidos where (creado at time zone 'America/Guayaquil')::date between d1 and d2 group by 1) q),
    'dow', (select coalesce(jsonb_agg(round(coalesce(x.k, 0) / 4.0, 1) order by i.d), '[]'::jsonb) from generate_series(1, 5) i(d)
        left join (select extract(isodow from e.fecha)::int d, count(*) k from exoticacai.entregas e where e.fecha between hoy - 27 and hoy and e.estado in ('programado', 'entregado') group by 1) x on x.d = i.d),
    'platos', (select coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'almuerzos', k) order by k desc), '[]'::jsonb) from (
        select pl.nombre, count(*) k from exoticacai.entregas e join exoticacai.menu_dias m on m.fecha = e.fecha join exoticacai.platos pl on pl.id = m.plato_id
         where e.estado in ('programado', 'entregado') and e.fecha between hoy - 27 and hoy + 13 group by pl.nombre order by k desc limit 8) q),
    'semanas', (select coalesce(jsonb_agg(jsonb_build_object('semana', w.d::date, 'nuevos', (select count(*) from exoticacai.clientes c where (c.creado at time zone 'America/Guayaquil')::date between w.d::date and w.d::date + 6)) order by w.d), '[]'::jsonb)
        from generate_series(date_trunc('week', hoy::timestamp) - interval '11 weeks', date_trunc('week', hoy::timestamp), interval '1 week') w(d)));
end $$;

grant execute on function exoticacai.admin_resultados(text, date, date) to anon, authenticated;
