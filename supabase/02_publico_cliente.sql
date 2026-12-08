-- Funciones públicas (visitantes) y de la cuenta del cliente. Tokens de sesión propios (12 h); sin usar auth.users compartido.
-- Las que registran intentos fallidos devuelven {"error": "..."} en vez de lanzar excepción (una excepción revertiría el registro).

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
    'hoy', exoticacai._hoy(),
    'feriados', (select coalesce(jsonb_agg(f.fecha order by f.fecha), '[]'::jsonb) from exoticacai.feriados f where f.fecha >= exoticacai._hoy()))
  from exoticacai.config where id = 1 $$;

create or replace function exoticacai.menu_publico(p_desde date default null, p_hasta date default null) returns jsonb
language sql stable security definer set search_path = exoticacai, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('fecha', m.fecha, 'plato_id', p.id, 'nombre', p.nombre, 'descripcion', p.descripcion,
           'ingredientes', to_jsonb(p.ingredientes), 'foto', p.foto) order by m.fecha), '[]'::jsonb)
  from exoticacai.menu_dias m join exoticacai.platos p on p.id = m.plato_id
  where m.publicado and p.activo and m.fecha between coalesce(p_desde, exoticacai._hoy()) and coalesce(p_hasta, exoticacai._hoy() + 21) $$;

create or replace function exoticacai.evento_registrar(p_tipo text, p_sesion text default null, p_fuente text default null, p_campana text default null, p_detalle jsonb default null) returns void
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
begin
  if p_tipo is null or p_tipo !~ '^[a-z0-9_]{2,30}$' then return; end if;
  if p_sesion is not null and (select count(*) from exoticacai.eventos where sesion = left(p_sesion, 40) and ts > now() - interval '1 hour') >= 200 then return; end if;
  insert into exoticacai.eventos (sesion, tipo, fuente, campana, detalle)
  values (left(p_sesion, 40), p_tipo, left(lower(coalesce(p_fuente, 'directo')), 30), left(p_campana, 60), case when p_detalle is null or length(p_detalle::text) > 800 then null else p_detalle end);
end $$;

create or replace function exoticacai.pedido_crear(p jsonb) returns jsonb
language plpgsql security definer set search_path = exoticacai, extensions, pg_temp as $$
declare
  c exoticacai.config; v_tel text; v_nombre text; v_pin text; v_tipo text; v_mod text; v_metodo text;
  v_lat double precision; v_lng double precision; v_km numeric; v_extra numeric := 0; v_costo numeric; v_pend boolean := false;
  v_base numeric; v_total numeric; v_cli exoticacai.clientes; v_ped exoticacai.pedidos; v_cod text; v_dir text; v_vent text;
  v_ini date; v_n int; v_d date; v_i int := 0; v_k text; v_v jsonb; v_clave text;
begin
  select * into c from exoticacai.config where id = 1;
  v_tel := exoticacai._tel(p->>'telefono');           if v_tel is null then raise exception 'telefono_invalido'; end if;
  v_nombre := exoticacai._limpio(p->>'nombre', 80);   if v_nombre is null or length(v_nombre) < 3 then raise exception 'nombre_invalido'; end if;
  v_pin := coalesce(p->>'pin', '');                   if v_pin !~ '^[0-9]{4}$' then raise exception 'pin_invalido'; end if;
  v_tipo := coalesce(p->>'tipo', 'plan');             if v_tipo not in ('plan', 'prueba') then raise exception 'tipo_invalido'; end if;
  v_mod := p->>'modalidad';                           if v_mod is null or v_mod not in ('local', 'retiro', 'delivery') then raise exception 'modalidad_invalida'; end if;
  v_metodo := p->>'metodo_pago';                      if v_metodo is null or v_metodo not in ('transferencia', 'payphone') then raise exception 'pago_invalido'; end if;
  v_vent := exoticacai._limpio(p->>'ventana', 30);
  if jsonb_array_length(c.ventanas) > 0 and (v_vent is null or not (c.ventanas ? v_vent)) then raise exception 'ventana_invalida'; end if;

  if (select count(*) from exoticacai.pedidos pe join exoticacai.clientes cl on cl.id = pe.cliente_id where cl.telefono = v_tel and pe.creado > now() - interval '1 hour') >= 4
  then raise exception 'demasiados_pedidos'; end if;

  v_clave := 'cli:' || v_tel;
  select * into v_cli from exoticacai.clientes where telefono = v_tel;
  if found then
    if exoticacai._bloqueado(v_clave, 6) then return jsonb_build_object('error', 'demasiados_intentos'); end if;
    if v_cli.pin_hash <> extensions.crypt(v_pin, v_cli.pin_hash) then
      perform exoticacai._fallo(v_clave);
      return jsonb_build_object('error', 'pin_incorrecto');
    end if;
    update exoticacai.clientes set nombre = v_nombre, email = coalesce(exoticacai._limpio(p->>'email', 120), email) where id = v_cli.id;
  else
    insert into exoticacai.clientes (nombre, telefono, email, pin_hash)
    values (v_nombre, v_tel, exoticacai._limpio(p->>'email', 120), extensions.crypt(v_pin, extensions.gen_salt('bf', 8))) returning * into v_cli;
  end if;

  v_n := case when v_tipo = 'plan' then c.almuerzos_plan else 1 end;
  v_base := case when v_tipo = 'prueba' then c.precio_prueba when exoticacai._hoy() <= c.lanzamiento_hasta then c.precio_lanzamiento else c.precio_plan end;

  if v_mod = 'delivery' then
    v_dir := exoticacai._limpio(p->>'direccion', 200);  if v_dir is null then raise exception 'direccion_requerida'; end if;
    v_lat := (p->>'lat')::double precision;             v_lng := (p->>'lng')::double precision;
    if v_lat is null or v_lng is null or v_lat not between -90 and 90 or v_lng not between -180 and 180 then raise exception 'ubicacion_requerida'; end if;
    if c.local_lat is null or c.local_lng is null then
      v_pend := true;
    else
      v_km := exoticacai._km(c.local_lat, c.local_lng, v_lat, v_lng);
      if v_km > c.radio_incluido_km then
        select (r->>'costo')::numeric into v_costo from jsonb_array_elements(c.rangos) r where v_km <= (r->>'hasta_km')::numeric order by (r->>'hasta_km')::numeric limit 1;
        if found then v_extra := v_costo;
        elsif jsonb_array_length(c.rangos) = 0 then v_pend := true;
        else raise exception 'fuera_de_cobertura'; end if;
      end if;
    end if;
  end if;
  v_total := v_base + case when c.delivery_cobro = 'por_entrega' then v_extra * v_n else v_extra end;

  v_ini := exoticacai._sig_laborable(greatest(exoticacai._hoy() + 1, coalesce(nullif(p->>'inicio', '')::date, exoticacai._hoy() + 1)));
  loop
    v_cod := 'EA-' || (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 4));
    exit when not exists (select 1 from exoticacai.pedidos where codigo = v_cod);
  end loop;

  insert into exoticacai.pedidos (codigo, cliente_id, tipo, almuerzos, modalidad, direccion, referencia, lat, lng, distancia_km, costo_extra_delivery, delivery_pendiente,
                                  precio_base, total, metodo_pago, ventana, notas, fuente, campana, inicio)
  values (v_cod, v_cli.id, v_tipo, v_n, v_mod, v_dir, exoticacai._limpio(p->>'referencia', 160), v_lat, v_lng, v_km, v_extra, v_pend,
          v_base, v_total, v_metodo, v_vent, exoticacai._limpio(p->>'notas', 300), left(lower(coalesce(p->>'fuente', 'directo')), 30), left(p->>'campana', 60), v_ini)
  returning * into v_ped;

  v_d := v_ini;
  while v_i < v_n loop
    if exoticacai._laborable(v_d) then insert into exoticacai.entregas (pedido_id, fecha, modalidad) values (v_ped.id, v_d, v_mod); v_i := v_i + 1; end if;
    v_d := v_d + 1;
  end loop;

  if jsonb_typeof(p->'exclusiones') = 'object' then
    for v_k, v_v in select * from jsonb_each(p->'exclusiones') loop
      update exoticacai.entregas set excluir = exoticacai._lista(v_v) where pedido_id = v_ped.id and fecha::text = v_k;
    end loop;
  end if;

  insert into exoticacai.eventos (sesion, tipo, fuente, campana, detalle)
  values (left(p->>'sesion', 40), 'pedido', v_ped.fuente, v_ped.campana, jsonb_build_object('codigo', v_cod, 'tipo', v_tipo, 'modalidad', v_mod, 'total', v_total));

  return jsonb_build_object('codigo', v_cod, 'total', v_total, 'precio_base', v_base, 'extra_delivery', v_extra, 'delivery_pendiente', v_pend, 'distancia_km', v_km,
    'almuerzos', v_n, 'inicio', v_ini, 'metodo_pago', v_metodo, 'transferencia', c.transferencia, 'whatsapp', c.whatsapp,
    'token', exoticacai._nuevo_token('cliente', v_cli.id, 12));
end $$;

create or replace function exoticacai.cliente_login(p_tel text, p_pin text) returns jsonb
language plpgsql security definer set search_path = exoticacai, extensions, pg_temp as $$
declare v_tel text := exoticacai._tel(p_tel); c exoticacai.clientes; k text;
begin
  if v_tel is null then return jsonb_build_object('error', 'telefono_invalido'); end if;
  k := 'cli:' || v_tel;
  if exoticacai._bloqueado(k, 6) then return jsonb_build_object('error', 'demasiados_intentos'); end if;
  select * into c from exoticacai.clientes where telefono = v_tel;
  if not found or c.pin_hash <> extensions.crypt(coalesce(p_pin, ''), c.pin_hash) then
    perform exoticacai._fallo(k);
    return jsonb_build_object('error', 'credenciales_invalidas');
  end if;
  return jsonb_build_object('token', exoticacai._nuevo_token('cliente', c.id, 12), 'nombre', c.nombre);
end $$;

create or replace function exoticacai.cliente_resumen(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token); c exoticacai.config;
begin
  select * into c from exoticacai.config where id = 1;
  return jsonb_build_object(
    'cliente', (select jsonb_build_object('nombre', nombre, 'telefono', telefono) from exoticacai.clientes where id = cid),
    'config', jsonb_build_object('whatsapp', c.whatsapp, 'corte_hora', c.corte_hora, 'emergencia_hora', c.emergencia_hora, 'transferencia', c.transferencia,
                                 'hoy', exoticacai._hoy(), 'ahora', exoticacai._ahora(), 'nombre', c.nombre),
    'pedidos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'codigo', p.codigo, 'tipo', p.tipo, 'almuerzos', p.almuerzos, 'modalidad', p.modalidad, 'direccion', p.direccion, 'total', p.total,
        'metodo_pago', p.metodo_pago, 'estado_pago', p.estado_pago, 'estado', p.estado, 'inicio', p.inicio, 'delivery_pendiente', p.delivery_pendiente, 'distancia_km', p.distancia_km,
        'entregas', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'fecha', e.fecha, 'modalidad', e.modalidad, 'excluir', to_jsonb(e.excluir), 'estado', e.estado,
            'plato', (select jsonb_build_object('nombre', pl.nombre, 'descripcion', pl.descripcion, 'ingredientes', to_jsonb(pl.ingredientes), 'foto', pl.foto)
                        from exoticacai.menu_dias m join exoticacai.platos pl on pl.id = m.plato_id where m.fecha = e.fecha and m.publicado)) order by e.fecha), '[]'::jsonb)
                     from exoticacai.entregas e where e.pedido_id = p.id)) order by p.creado desc)
      from (select * from exoticacai.pedidos where cliente_id = cid order by creado desc limit 5) p), '[]'::jsonb));
end $$;

create or replace function exoticacai.cliente_excluir(p_token text, p_entrega uuid, p_excluir jsonb) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token); e exoticacai.entregas; c exoticacai.config;
begin
  select * into c from exoticacai.config where id = 1;
  select en.* into e from exoticacai.entregas en join exoticacai.pedidos pe on pe.id = en.pedido_id where en.id = p_entrega and pe.cliente_id = cid;
  if not found then raise exception 'no_encontrado'; end if;
  if e.estado <> 'programado' then raise exception 'dia_cerrado'; end if;
  if (e.fecha - 1)::timestamp + make_interval(hours => c.corte_hora) <= exoticacai._ahora() then raise exception 'fuera_de_hora'; end if;
  update exoticacai.entregas set excluir = exoticacai._lista(p_excluir) where id = e.id;
  return jsonb_build_object('ok', true);
end $$;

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
  update exoticacai.entregas set modalidad = p_modalidad where id = e.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.cliente_omitir(p_token text, p_entrega uuid) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token); e exoticacai.entregas; c exoticacai.config; v_ult date; v_nueva date; v_mod text;
begin
  select * into c from exoticacai.config where id = 1;
  select en.* into e from exoticacai.entregas en join exoticacai.pedidos pe on pe.id = en.pedido_id where en.id = p_entrega and pe.cliente_id = cid and pe.estado = 'activo';
  if not found then raise exception 'no_encontrado'; end if;
  if e.estado <> 'programado' then raise exception 'dia_cerrado'; end if;
  if (e.fecha - 1)::timestamp + make_interval(hours => c.corte_hora) <= exoticacai._ahora() then raise exception 'fuera_de_hora'; end if;
  select max(fecha) into v_ult from exoticacai.entregas where pedido_id = e.pedido_id;
  v_nueva := exoticacai._sig_laborable(v_ult + 1);
  select modalidad into v_mod from exoticacai.pedidos where id = e.pedido_id;
  update exoticacai.entregas set estado = 'omitido' where id = e.id;
  insert into exoticacai.entregas (pedido_id, fecha, modalidad, excluir) values (e.pedido_id, v_nueva, v_mod, e.excluir);
  return jsonb_build_object('ok', true, 'repuesto_en', v_nueva);
end $$;

create or replace function exoticacai.cliente_cancelar(p_token text, p_pedido uuid) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token);
begin
  update exoticacai.pedidos set estado = 'cancelado', cancelado_en = now() where id = p_pedido and cliente_id = cid and estado = 'activo';
  if not found then raise exception 'no_encontrado'; end if;
  update exoticacai.entregas set estado = 'cancelado' where pedido_id = p_pedido and estado = 'programado' and fecha > exoticacai._hoy();
  return jsonb_build_object('ok', true);
end $$;

grant execute on function exoticacai.config_publica(), exoticacai.menu_publico(date, date), exoticacai.evento_registrar(text, text, text, text, jsonb),
  exoticacai.pedido_crear(jsonb), exoticacai.cliente_login(text, text), exoticacai.cliente_resumen(text), exoticacai.cliente_excluir(text, uuid, jsonb),
  exoticacai.cliente_modalidad(text, uuid, text), exoticacai.cliente_omitir(text, uuid), exoticacai.cliente_cancelar(text, uuid) to anon, authenticated;
