-- 09 · Almuerzos sueltos (sin suscripción) y reseñas públicas.
-- a) pedido_crear: para tipo 'prueba' acepta p->>'cantidad' (1 a 60); precio = precio_prueba × cantidad. (Aplicado por reemplazo sobre la definición vigente.)
-- b) Reseñas: una por cliente, visibles para todos (solo nombre + inicial, estrellas, texto y fecha). Nicolás/marketing pueden ocultar una.

create table if not exists exoticacai.resenas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null unique references exoticacai.clientes(id) on delete cascade,
  nombre text not null,
  estrellas smallint not null check (estrellas between 1 and 5),
  texto text not null,
  visible boolean not null default true,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
alter table exoticacai.resenas enable row level security;
revoke all on exoticacai.resenas from public, anon, authenticated;

create or replace function exoticacai.resenas_publicas(p_limite int default 60) returns jsonb
language sql stable security definer set search_path = exoticacai, pg_temp as $$
  select jsonb_build_object(
    'total', (select count(*) from exoticacai.resenas where visible),
    'promedio', (select round(avg(estrellas)::numeric, 1) from exoticacai.resenas where visible),
    'lista', coalesce((select jsonb_agg(jsonb_build_object('nombre', r.nombre, 'estrellas', r.estrellas, 'texto', r.texto, 'fecha', (r.creado at time zone 'America/Guayaquil')::date) order by r.creado desc)
                        from (select * from exoticacai.resenas where visible order by creado desc limit greatest(1, least(coalesce(p_limite, 60), 200))) r), '[]'::jsonb));
$$;

create or replace function exoticacai.resena_mia(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token);
begin
  return (select jsonb_build_object('estrellas', estrellas, 'texto', texto, 'visible', visible) from exoticacai.resenas where cliente_id = cid);
end $$;

create or replace function exoticacai.resena_crear(p_token text, p_estrellas int, p_texto text) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare cid uuid := exoticacai._cliente(p_token); v_txt text := exoticacai._limpio(p_texto, 400); v_nom text; v_pub text; v_ult text;
begin
  if p_estrellas is null or p_estrellas not between 1 and 5 then raise exception 'estrellas_invalidas'; end if;
  if v_txt is null or length(v_txt) < 10 then raise exception 'resena_corta'; end if;
  if not exists (select 1 from exoticacai.pedidos where cliente_id = cid) then raise exception 'sin_pedidos'; end if;
  select nombre into v_nom from exoticacai.clientes where id = cid;
  v_ult := (regexp_split_to_array(btrim(v_nom), '\s+'))[array_length(regexp_split_to_array(btrim(v_nom), '\s+'), 1)];
  v_pub := initcap(split_part(btrim(v_nom), ' ', 1)) || case when v_ult <> split_part(btrim(v_nom), ' ', 1) then ' ' || upper(left(v_ult, 1)) || '.' else '' end;
  insert into exoticacai.resenas (cliente_id, nombre, estrellas, texto) values (cid, v_pub, p_estrellas, v_txt)
  on conflict (cliente_id) do update set nombre = excluded.nombre, estrellas = excluded.estrellas, texto = excluded.texto, actualizado = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function exoticacai.admin_resenas(p_token text) returns jsonb
language plpgsql stable security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'marketing']);
begin
  return jsonb_build_object('promedio', (select round(avg(estrellas)::numeric, 1) from exoticacai.resenas where visible), 'visibles', (select count(*) from exoticacai.resenas where visible),
    'lista', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'nombre', r.nombre, 'cliente', c.nombre, 'telefono', c.telefono, 'estrellas', r.estrellas, 'texto', r.texto, 'visible', r.visible, 'fecha', (r.creado at time zone 'America/Guayaquil')::date) order by r.creado desc)
                       from exoticacai.resenas r join exoticacai.clientes c on c.id = r.cliente_id), '[]'::jsonb));
end $$;

create or replace function exoticacai.admin_resena_estado(p_token text, p_id uuid, p_visible boolean) returns jsonb
language plpgsql security definer set search_path = exoticacai, pg_temp as $$
declare s exoticacai.staff := exoticacai._staff(p_token, array['admin', 'marketing']);
begin
  update exoticacai.resenas set visible = p_visible, actualizado = now() where id = p_id;
  if not found then raise exception 'no_encontrado'; end if;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function exoticacai.resenas_publicas(int), exoticacai.resena_mia(text), exoticacai.resena_crear(text, int, text),
  exoticacai.admin_resenas(text), exoticacai.admin_resena_estado(text, uuid, boolean) to anon, authenticated;
