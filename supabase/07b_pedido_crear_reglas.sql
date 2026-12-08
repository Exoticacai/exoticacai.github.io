-- 07b · pedido_crear con reglas de Nicolás: inicio del plan desde plan_inicio_min, prueba el mismo día antes de prueba_corte_hora,
-- tope de aforo para comer en el local, una sola caja de recomendaciones (p->>'notas'), sin exclusiones por día.
create or replace function exoticacai.pedido_crear(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'exoticacai', 'extensions', 'pg_temp' as $function$
declare
  c exoticacai.config; v_tel text; v_nombre text; v_pin text; v_tipo text; v_mod text; v_metodo text;
  v_lat double precision; v_lng double precision; v_km numeric; v_extra numeric := 0; v_costo numeric; v_pend boolean := false;
  v_base numeric; v_total numeric; v_cli exoticacai.clientes; v_ped exoticacai.pedidos; v_cod text; v_dir text; v_vent text;
  v_ini date; v_min date; v_n int; v_d date; v_i int := 0; v_clave text; v_hoy date := exoticacai._hoy();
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
  v_base := case when v_tipo = 'prueba' then c.precio_prueba when v_hoy <= c.lanzamiento_hasta then c.precio_lanzamiento else c.precio_plan end;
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
  if v_tipo = 'plan' then
    v_min := exoticacai._sig_laborable(greatest(c.plan_inicio_min, v_hoy + 1));
  else
    v_min := case when exoticacai._laborable(v_hoy) and exoticacai._ahora()::time < make_time(c.prueba_corte_hora, 0, 0) then v_hoy else exoticacai._sig_laborable(v_hoy + 1) end;
  end if;
  v_ini := exoticacai._sig_laborable(greatest(v_min, coalesce(nullif(p->>'inicio', '')::date, v_min)));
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
  if v_mod = 'local' then
    for v_d in select e.fecha from exoticacai.entregas e where e.pedido_id = v_ped.id loop
      if exoticacai._local_ocupados(v_d) > c.aforo_local then raise exception 'aforo_lleno'; end if;
    end loop;
  end if;
  insert into exoticacai.eventos (sesion, tipo, fuente, campana, detalle)
  values (left(p->>'sesion', 40), 'pedido', v_ped.fuente, v_ped.campana, jsonb_build_object('codigo', v_cod, 'tipo', v_tipo, 'modalidad', v_mod, 'total', v_total));
  return jsonb_build_object('codigo', v_cod, 'total', v_total, 'precio_base', v_base, 'extra_delivery', v_extra, 'delivery_pendiente', v_pend, 'distancia_km', v_km,
    'almuerzos', v_n, 'inicio', v_ini, 'metodo_pago', v_metodo, 'transferencia', c.transferencia, 'whatsapp', c.whatsapp,
    'token', exoticacai._nuevo_token('cliente', v_cli.id, 12));
end $function$;
