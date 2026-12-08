-- Panel completo (parte 3): finanzas, ajustes con costo/IVA y marketing con tendencia semanal.

create or replace function exoticacai.admin_finanzas(p_token text, p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']); c exoticacai.config; hoy date := exoticacai._hoy();
  d2 date := coalesce(p_hasta, exoticacai._hoy()); d1 date := coalesce(p_desde, date_trunc('month', coalesce(p_hasta, exoticacai._hoy()))::date);
  i numeric; bruto numeric; neto numeric; gastos_t numeric; entregados int; costo_dir numeric; contrib numeric; fijos30 numeric; precio numeric;
begin
  if d1 > d2 then d1 := d2; end if;
  select * into c from exoticacai.config where id = 1; i := c.iva;
  bruto := coalesce((select sum(total) from exoticacai.pedidos where estado_pago = 'pagado' and (pagado_en at time zone 'America/Guayaquil')::date between d1 and d2), 0);
  neto := round(bruto / (1 + i), 2);
  gastos_t := coalesce((select sum(monto) from exoticacai.gastos where fecha between d1 and d2), 0);
  select count(*) into entregados from exoticacai.entregas where estado = 'entregado' and (entregado_en at time zone 'America/Guayaquil')::date between d1 and d2;
  costo_dir := case when c.costo_almuerzo is null then null else round(entregados * c.costo_almuerzo, 2) end;
  precio := case when hoy <= c.lanzamiento_hasta then c.precio_lanzamiento else c.precio_plan end;
  contrib := case when c.costo_almuerzo is null then null else round(precio / (1 + i) - c.almuerzos_plan * c.costo_almuerzo, 2) end;
  fijos30 := coalesce((select sum(monto) from exoticacai.gastos where fecha between hoy - 29 and hoy and categoria in ('sueldos', 'marketing', 'arriendo', 'servicios', 'otros')), 0);
  return jsonb_build_object('desde', d1, 'hasta', d2, 'iva_tasa', i, 'costo_almuerzo', c.costo_almuerzo,
    'bruto', bruto, 'iva', bruto - neto, 'neto', neto, 'gastos', gastos_t, 'utilidad', neto - gastos_t, 'margen', case when neto > 0 then round((neto - gastos_t) / neto * 100, 1) else null end,
    'por_cobrar', (select coalesce(sum(total), 0) from exoticacai.pedidos where estado = 'activo' and estado_pago = 'pendiente'),
    'mermas', (select coalesce(sum(costo), 0) from exoticacai.mermas where fecha between d1 and d2),
    'entregados', entregados, 'costo_directo', costo_dir, 'margen_bruto', case when costo_dir is null then null else neto - costo_dir end,
    'por_categoria', (select coalesce(jsonb_object_agg(categoria, t), '{}'::jsonb) from (select categoria, round(sum(monto), 2) t from exoticacai.gastos where fecha between d1 and d2 group by 1) q),
    'dias', (select coalesce(jsonb_agg(jsonb_build_object('fecha', g.d::date, 'bruto', coalesce(v.t, 0)) order by g.d), '[]'::jsonb) from generate_series(d1, d2, interval '1 day') g(d)
             left join (select (pagado_en at time zone 'America/Guayaquil')::date d, sum(total) t from exoticacai.pedidos where estado_pago = 'pagado' group by 1) v on v.d = g.d::date),
    'planes', (select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'pedidos', k, 'bruto', t) order by tipo), '[]'::jsonb) from (select tipo, count(*) k, sum(total) t from exoticacai.pedidos
               where estado_pago = 'pagado' and (pagado_en at time zone 'America/Guayaquil')::date between d1 and d2 group by tipo) q),
    'mensual', (select coalesce(jsonb_agg(jsonb_build_object('mes', m.d::date, 'entradas', round(coalesce((select sum(total) from exoticacai.pedidos p where p.estado_pago = 'pagado' and date_trunc('month', p.pagado_en at time zone 'America/Guayaquil') = m.d), 0) / (1 + i), 2),
                'salidas', coalesce((select sum(monto) from exoticacai.gastos g where date_trunc('month', g.fecha::timestamp) = m.d), 0)) order by m.d), '[]'::jsonb)
                from generate_series(date_trunc('month', hoy::timestamp) - interval '5 months', date_trunc('month', hoy::timestamp), interval '1 month') m(d)),
    'equilibrio', jsonb_build_object('fijos_mensuales', fijos30, 'contribucion', contrib, 'precio_neto', round(precio / (1 + i), 2),
                'planes_necesarios', case when contrib is not null and contrib > 0 then ceil(fijos30 / contrib) else null end,
                'planes_activos', (select count(*) from exoticacai.pedidos where estado = 'activo' and tipo = 'plan')));
end $$;

create or replace function exoticacai.admin_config_guardar(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin
  update exoticacai.config set
    whatsapp = case when p ? 'whatsapp' then coalesce(nullif(regexp_replace(p->>'whatsapp', '\D', '', 'g'), ''), whatsapp) else whatsapp end,
    direccion = case when p ? 'direccion' then coalesce(exoticacai._limpio(p->>'direccion', 200), direccion) else direccion end,
    horario_local = case when p ? 'horario_local' then exoticacai._limpio(p->>'horario_local', 200) else horario_local end,
    local_lat = case when p ? 'local_lat' then nullif(p->>'local_lat', '')::double precision else local_lat end,
    local_lng = case when p ? 'local_lng' then nullif(p->>'local_lng', '')::double precision else local_lng end,
    precio_plan = case when p ? 'precio_plan' then (p->>'precio_plan')::numeric else precio_plan end,
    precio_lanzamiento = case when p ? 'precio_lanzamiento' then (p->>'precio_lanzamiento')::numeric else precio_lanzamiento end,
    lanzamiento_hasta = case when p ? 'lanzamiento_hasta' then (p->>'lanzamiento_hasta')::date else lanzamiento_hasta end,
    almuerzos_plan = case when p ? 'almuerzos_plan' then (p->>'almuerzos_plan')::int else almuerzos_plan end,
    precio_prueba = case when p ? 'precio_prueba' then (p->>'precio_prueba')::numeric else precio_prueba end,
    costo_almuerzo = case when p ? 'costo_almuerzo' then nullif(p->>'costo_almuerzo', '')::numeric else costo_almuerzo end,
    iva = case when p ? 'iva' then (p->>'iva')::numeric else iva end,
    radio_incluido_km = case when p ? 'radio_incluido_km' then (p->>'radio_incluido_km')::numeric else radio_incluido_km end,
    delivery_cobro = case when p ? 'delivery_cobro' then p->>'delivery_cobro' else delivery_cobro end,
    rangos = case when p ? 'rangos' then (select coalesce(jsonb_agg(jsonb_build_object('hasta_km', (r->>'hasta_km')::numeric, 'costo', (r->>'costo')::numeric) order by (r->>'hasta_km')::numeric), '[]'::jsonb)
                                           from jsonb_array_elements(p->'rangos') r where (r->>'hasta_km')::numeric > 0 and (r->>'costo')::numeric >= 0) else rangos end,
    ventanas = case when p ? 'ventanas' then (select coalesce(jsonb_agg(left(btrim(v), 30)), '[]'::jsonb) from jsonb_array_elements_text(p->'ventanas') v where btrim(v) <> '') else ventanas end,
    transferencia = case when p ? 'transferencia' then (select coalesce(jsonb_object_agg(k, left(btrim(v), 80)), '{}'::jsonb) from jsonb_each_text(p->'transferencia') t(k, v)
                                                         where k in ('banco', 'tipo', 'numero', 'titular', 'identificacion') and btrim(v) <> '') else transferencia end,
    corte_hora = case when p ? 'corte_hora' then (p->>'corte_hora')::int else corte_hora end,
    emergencia_hora = case when p ? 'emergencia_hora' then (p->>'emergencia_hora')::int else emergencia_hora end,
    razon_social = case when p ? 'razon_social' then exoticacai._limpio(p->>'razon_social', 120) else razon_social end,
    ruc = case when p ? 'ruc' then exoticacai._limpio(p->>'ruc', 20) else ruc end,
    actualizado = now()
  where id = 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.admin_marketing(p_token text, p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'marketing']); hoy date := exoticacai._hoy();
  d1 date := coalesce(p_desde, exoticacai._hoy() - 29); d2 date := coalesce(p_hasta, exoticacai._hoy());
begin
  return jsonb_build_object('desde', d1, 'hasta', d2,
    'embudo', (select coalesce(jsonb_object_agg(tipo, n), '{}'::jsonb) from (select tipo, count(distinct coalesce(sesion, id::text)) n from exoticacai.eventos
               where (ts at time zone 'America/Guayaquil')::date between d1 and d2 group by tipo) q),
    'por_fuente', (select coalesce(jsonb_agg(jsonb_build_object('fuente', fuente, 'visitas', v, 'pedidos', pe, 'total', t) order by v desc, pe desc), '[]'::jsonb) from (
        select fuente, count(distinct sesion) filter (where tipo = 'visita') v, count(*) filter (where tipo = 'pedido') pe,
               coalesce(sum((detalle->>'total')::numeric) filter (where tipo = 'pedido'), 0) t
          from exoticacai.eventos where (ts at time zone 'America/Guayaquil')::date between d1 and d2 group by fuente) q),
    'campanas', (select coalesce(jsonb_agg(jsonb_build_object('campana', campana, 'fuente', fuente, 'visitas', v, 'pedidos', pe) order by pe desc, v desc), '[]'::jsonb) from (
        select campana, fuente, count(distinct sesion) filter (where tipo = 'visita') v, count(*) filter (where tipo = 'pedido') pe
          from exoticacai.eventos where campana is not null and (ts at time zone 'America/Guayaquil')::date between d1 and d2 group by campana, fuente) q),
    'por_dia', (select coalesce(jsonb_agg(jsonb_build_object('fecha', d, 'visitas', v, 'pedidos', pe) order by d), '[]'::jsonb) from (
        select (ts at time zone 'America/Guayaquil')::date d, count(distinct sesion) filter (where tipo = 'visita') v, count(*) filter (where tipo = 'pedido') pe
          from exoticacai.eventos where (ts at time zone 'America/Guayaquil')::date between d1 and d2 group by 1) q),
    'por_semana', (select coalesce(jsonb_agg(jsonb_build_object('semana', w.d::date,
        'visitas', (select count(distinct sesion) from exoticacai.eventos e where e.tipo = 'visita' and (e.ts at time zone 'America/Guayaquil')::date between w.d::date and w.d::date + 6),
        'pedidos', (select count(*) from exoticacai.pedidos p where (p.creado at time zone 'America/Guayaquil')::date between w.d::date and w.d::date + 6)) order by w.d), '[]'::jsonb)
        from generate_series(date_trunc('week', hoy::timestamp) - interval '11 weeks', date_trunc('week', hoy::timestamp), interval '1 week') w(d)));
end $$;

grant execute on function exoticacai.admin_finanzas(text, date, date) to anon, authenticated;
