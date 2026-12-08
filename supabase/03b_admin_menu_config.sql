-- Panel: menú de la semana, platos, ajustes, feriados, equipo y marketing.

create or replace function exoticacai._ingredientes(j jsonb) returns text[] language sql immutable as $$
  select coalesce(array(select x from (select left(btrim(e), 40) x, min(ord) o from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) with ordinality t(e, ord)
                                     where btrim(e) <> '' group by 1 order by 2 limit 30) q order by o), '{}')
$$;

create or replace function exoticacai.admin_menu(p_token text, p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin
  return jsonb_build_object(
    'platos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'descripcion', descripcion, 'ingredientes', to_jsonb(ingredientes), 'foto', foto, 'activo', activo) order by creado) from exoticacai.platos), '[]'::jsonb),
    'dias', coalesce((select jsonb_agg(jsonb_build_object('fecha', fecha, 'plato_id', plato_id, 'publicado', publicado) order by fecha) from exoticacai.menu_dias
                       where fecha between coalesce(p_desde, exoticacai._hoy() - 7) and coalesce(p_hasta, exoticacai._hoy() + 42)), '[]'::jsonb),
    'feriados', coalesce((select jsonb_agg(jsonb_build_object('fecha', fecha, 'nombre', nombre) order by fecha) from exoticacai.feriados where fecha >= exoticacai._hoy() - 7), '[]'::jsonb));
end $$;

create or replace function exoticacai.admin_plato_guardar(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']); v_id uuid := nullif(p->>'id', '')::uuid; v_nom text := exoticacai._limpio(p->>'nombre', 100); v_foto text := p->>'foto';
begin
  if v_nom is null then raise exception 'nombre_requerido'; end if;
  if p ? 'foto' and v_foto is not null and v_foto <> '' and not ((v_foto like 'data:image/%' and length(v_foto) <= 260000) or (v_foto like '/assets/%' and length(v_foto) <= 200)) then raise exception 'foto_invalida'; end if;
  if v_id is null then
    insert into exoticacai.platos (nombre, descripcion, ingredientes, foto, activo)
    values (v_nom, exoticacai._limpio(p->>'descripcion', 300), exoticacai._ingredientes(p->'ingredientes'), nullif(v_foto, ''), coalesce((p->>'activo')::boolean, true)) returning id into v_id;
  else
    update exoticacai.platos set nombre = v_nom, descripcion = exoticacai._limpio(p->>'descripcion', 300), ingredientes = exoticacai._ingredientes(p->'ingredientes'),
           foto = case when p ? 'foto' then nullif(v_foto, '') else foto end, activo = coalesce((p->>'activo')::boolean, activo) where id = v_id;
    if not found then raise exception 'no_encontrado'; end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function exoticacai.admin_menu_guardar(p_token text, p_fecha date, p_plato uuid, p_publicado boolean default true) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin
  if p_fecha is null or not exoticacai._laborable(p_fecha) then raise exception 'dia_no_laborable'; end if;
  if not exists (select 1 from exoticacai.platos where id = p_plato) then raise exception 'plato_no_existe'; end if;
  insert into exoticacai.menu_dias (fecha, plato_id, publicado) values (p_fecha, p_plato, coalesce(p_publicado, true))
  on conflict (fecha) do update set plato_id = excluded.plato_id, publicado = excluded.publicado;
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.admin_menu_quitar(p_token text, p_fecha date) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin delete from exoticacai.menu_dias where fecha = p_fecha; return jsonb_build_object('ok', true); end $$;

create or replace function exoticacai.admin_config(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin return (select to_jsonb(c) - 'id' from exoticacai.config c where id = 1); end $$;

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

create or replace function exoticacai.admin_feriado(p_token text, p_fecha date, p_nombre text default null, p_quitar boolean default false) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin
  if p_fecha is null then raise exception 'fecha_requerida'; end if;
  if coalesce(p_quitar, false) then delete from exoticacai.feriados where fecha = p_fecha;
  else insert into exoticacai.feriados (fecha, nombre) values (p_fecha, exoticacai._limpio(p_nombre, 60)) on conflict (fecha) do update set nombre = excluded.nombre; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.admin_equipo(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'usuario', usuario, 'rol', rol, 'activo', activo, 'debe_cambiar', debe_cambiar) order by creado) from exoticacai.staff), '[]'::jsonb);
end $$;

create or replace function exoticacai.admin_equipo_guardar(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = exoticacai, extensions, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin']); v_id uuid := nullif(p->>'id', '')::uuid; v_nom text := exoticacai._limpio(p->>'nombre', 60);
        v_usu text := lower(btrim(coalesce(p->>'usuario', ''))); v_rol text := p->>'rol'; v_clave text := p->>'clave';
begin
  if v_nom is null then raise exception 'nombre_requerido'; end if;
  if v_rol is null or v_rol not in ('admin', 'marketing', 'ventas') then raise exception 'rol_invalido'; end if;
  if v_id is null then
    if v_usu !~ '^[a-z0-9._-]{3,30}$' then raise exception 'usuario_invalido'; end if;
    if length(coalesce(v_clave, '')) < 8 then raise exception 'clave_corta'; end if;
    if exists (select 1 from exoticacai.staff where usuario = v_usu) then raise exception 'usuario_existe'; end if;
    insert into exoticacai.staff (nombre, usuario, clave_hash, rol, activo, debe_cambiar)
    values (v_nom, v_usu, extensions.crypt(v_clave, extensions.gen_salt('bf', 8)), v_rol, true, true) returning id into v_id;
  else
    if v_clave is not null and v_clave <> '' and length(v_clave) < 8 then raise exception 'clave_corta'; end if;
    update exoticacai.staff set nombre = v_nom, rol = v_rol, activo = coalesce((p->>'activo')::boolean, activo),
           clave_hash = case when v_clave is not null and v_clave <> '' then extensions.crypt(v_clave, extensions.gen_salt('bf', 8)) else clave_hash end,
           debe_cambiar = case when v_clave is not null and v_clave <> '' then true else debe_cambiar end
     where id = v_id;
    if not found then raise exception 'no_encontrado'; end if;
    if v_clave is not null and v_clave <> '' then delete from exoticacai.sesiones where tipo = 'staff' and ref = v_id; end if;
  end if;
  if not exists (select 1 from exoticacai.staff where rol = 'admin' and activo) then raise exception 'ultimo_admin'; end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function exoticacai.admin_marketing(p_token text, p_desde date default null, p_hasta date default null) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'marketing']); d1 date := coalesce(p_desde, exoticacai._hoy() - 29); d2 date := coalesce(p_hasta, exoticacai._hoy());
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
          from exoticacai.eventos where (ts at time zone 'America/Guayaquil')::date between d1 and d2 group by 1) q));
end $$;

grant execute on function exoticacai.admin_menu(text, date, date), exoticacai.admin_plato_guardar(text, jsonb), exoticacai.admin_menu_guardar(text, date, uuid, boolean),
  exoticacai.admin_menu_quitar(text, date), exoticacai.admin_config(text), exoticacai.admin_config_guardar(text, jsonb), exoticacai.admin_feriado(text, date, text, boolean),
  exoticacai.admin_equipo(text), exoticacai.admin_equipo_guardar(text, jsonb), exoticacai.admin_marketing(text, date, date) to anon, authenticated;
