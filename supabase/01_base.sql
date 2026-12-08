-- Exotic Açaí · almuerzos por suscripción · schema propio en el proyecto compartido.
-- Todo el acceso del sitio pasa por funciones (SECURITY DEFINER). Las tablas no tienen políticas: anon/authenticated no leen ni escriben directo.
create schema if not exists exoticacai;

create table if not exists exoticacai.config (
  id int primary key default 1 check (id = 1),
  nombre text not null default 'Exotic Açaí',
  whatsapp text not null default '593983139928',
  direccion text not null default 'Azorín y Becquer (Cdla. España), Ambato',
  horario_local text,
  local_lat double precision, local_lng double precision,
  precio_plan numeric(8,2) not null default 137,
  precio_lanzamiento numeric(8,2) not null default 135,
  lanzamiento_hasta date not null default '2027-01-01',
  almuerzos_plan int not null default 20,
  precio_prueba numeric(8,2) not null default 7,
  radio_incluido_km numeric(4,1) not null default 2,
  delivery_cobro text not null default 'por_entrega' check (delivery_cobro in ('por_entrega', 'mensual')),
  rangos jsonb not null default '[]',               -- [{"hasta_km":3,"costo":0.5}, ...] recargo fuera del radio incluido
  ventanas jsonb not null default '[]',             -- ["12:00 – 12:30", ...] (vacío = sin selector de horario)
  transferencia jsonb not null default '{}',        -- {banco,tipo,numero,titular,identificacion}
  corte_hora int not null default 18 check (corte_hora between 0 and 23),       -- hora límite del día anterior para cambiar ingredientes u omitir
  emergencia_hora int not null default 9 check (emergencia_hora between 0 and 23), -- hora límite del mismo día para cambiar la modalidad
  razon_social text, ruc text,
  actualizado timestamptz not null default now()
);
insert into exoticacai.config (id) values (1) on conflict do nothing;

create table if not exists exoticacai.staff (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  usuario text not null unique check (usuario ~ '^[a-z0-9._-]{3,30}$'),
  clave_hash text not null,
  rol text not null check (rol in ('admin', 'marketing', 'ventas')),
  activo boolean not null default true,
  debe_cambiar boolean not null default true,
  creado timestamptz not null default now()
);
create table if not exists exoticacai.sesiones (
  token_hash text primary key,
  tipo text not null check (tipo in ('staff', 'cliente')),
  ref uuid not null,
  expira timestamptz not null,
  creado timestamptz not null default now()
);
create table if not exists exoticacai.intentos (id bigserial primary key, clave text not null, ts timestamptz not null default now());
create index if not exists intentos_clave_ts on exoticacai.intentos (clave, ts);

create table if not exists exoticacai.platos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null, descripcion text,
  ingredientes text[] not null default '{}',
  foto text,
  activo boolean not null default true,
  creado timestamptz not null default now()
);
create table if not exists exoticacai.menu_dias (
  fecha date primary key,
  plato_id uuid not null references exoticacai.platos (id),
  publicado boolean not null default true
);
create table if not exists exoticacai.feriados (fecha date primary key, nombre text);

create table if not exists exoticacai.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null, telefono text not null unique, email text,
  pin_hash text not null,
  creado timestamptz not null default now()
);
create table if not exists exoticacai.pedidos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  cliente_id uuid not null references exoticacai.clientes (id),
  tipo text not null check (tipo in ('plan', 'prueba')),
  almuerzos int not null,
  modalidad text not null check (modalidad in ('local', 'retiro', 'delivery')),
  direccion text, referencia text, lat double precision, lng double precision, distancia_km numeric(5,2),
  costo_extra_delivery numeric(8,2) not null default 0,
  delivery_pendiente boolean not null default false,
  precio_base numeric(8,2) not null, total numeric(8,2) not null,
  metodo_pago text not null check (metodo_pago in ('transferencia', 'payphone')),
  estado_pago text not null default 'pendiente' check (estado_pago in ('pendiente', 'pagado', 'anulado')),
  estado text not null default 'activo' check (estado in ('activo', 'cancelado', 'completado')),
  ventana text, notas text, fuente text, campana text,
  inicio date, creado timestamptz not null default now(), pagado_en timestamptz, cancelado_en timestamptz
);
create index if not exists pedidos_cliente on exoticacai.pedidos (cliente_id);
create table if not exists exoticacai.entregas (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references exoticacai.pedidos (id) on delete cascade,
  fecha date not null,
  modalidad text not null check (modalidad in ('local', 'retiro', 'delivery')),
  excluir text[] not null default '{}',
  nota text,
  estado text not null default 'programado' check (estado in ('programado', 'entregado', 'omitido', 'cancelado')),
  entregado_en timestamptz,
  unique (pedido_id, fecha)
);
create index if not exists entregas_fecha on exoticacai.entregas (fecha);
create table if not exists exoticacai.eventos (
  id bigserial primary key, ts timestamptz not null default now(),
  sesion text, tipo text not null, fuente text, campana text, detalle jsonb
);
create index if not exists eventos_ts on exoticacai.eventos (ts, tipo);

-- RLS cerrado: sin políticas, ningún rol de la API toca las tablas directo.
do $$ declare t text; begin
  foreach t in array array['config','staff','sesiones','intentos','platos','menu_dias','feriados','clientes','pedidos','entregas','eventos'] loop
    execute format('alter table exoticacai.%I enable row level security', t);
  end loop; end $$;
revoke all on all tables in schema exoticacai from public, anon, authenticated;
revoke all on all sequences in schema exoticacai from public, anon, authenticated;
grant usage on schema exoticacai to anon, authenticated;

-- ───────── ayudantes internos (no se exponen)
create or replace function exoticacai._hoy() returns date language sql stable as $$ select (now() at time zone 'America/Guayaquil')::date $$;
create or replace function exoticacai._ahora() returns timestamp language sql stable as $$ select now() at time zone 'America/Guayaquil' $$;
create or replace function exoticacai._limpio(t text, m int default 120) returns text language sql immutable as
$$ select nullif(left(btrim(regexp_replace(coalesce(t, ''), '[\r\n\t]+', ' ', 'g')), m), '') $$;
create or replace function exoticacai._tel(t text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(t, ''), '\D', '', 'g');
begin
  if d like '593%' then d := '0' || substr(d, 4); end if;
  if d ~ '^09[0-9]{8}$' then return d; end if;
  return null;
end $$;
create or replace function exoticacai._lista(j jsonb) returns text[] language sql immutable as $$
  select coalesce(array(select distinct x from (select left(lower(btrim(e)), 40) x from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) e limit 12) q where x <> ''), '{}')
$$;
create or replace function exoticacai._laborable(d date) returns boolean language sql stable as
$$ select extract(isodow from d) between 1 and 5 and not exists (select 1 from exoticacai.feriados f where f.fecha = d) $$;
create or replace function exoticacai._sig_laborable(d date) returns date language plpgsql stable as $$
begin while not exoticacai._laborable(d) loop d := d + 1; end loop; return d; end $$;
create or replace function exoticacai._km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) returns numeric language sql immutable as
$$ select round((2 * 6371 * asin(sqrt(sin(radians(lat2 - lat1) / 2) ^ 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2)))::numeric, 2) $$;

create or replace function exoticacai._nuevo_token(p_tipo text, p_ref uuid, p_horas int) returns text
language plpgsql security definer set search_path = exoticacai, extensions, pg_temp as $$
declare t text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  delete from exoticacai.sesiones where expira < now();
  insert into exoticacai.sesiones (token_hash, tipo, ref, expira) values (encode(extensions.digest(t, 'sha256'), 'hex'), p_tipo, p_ref, now() + make_interval(hours => p_horas));
  return t;
end $$;
create or replace function exoticacai._cliente(p_token text) returns uuid
language plpgsql security definer set search_path = exoticacai, extensions, pg_temp as $$
declare r uuid;
begin
  select ref into r from exoticacai.sesiones where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') and tipo = 'cliente' and expira > now();
  if r is null then raise exception 'sesion_invalida'; end if;
  return r;
end $$;
create or replace function exoticacai._staff(p_token text, p_roles text[]) returns exoticacai.staff
language plpgsql security definer set search_path = exoticacai, extensions, pg_temp as $$
declare s exoticacai.staff;
begin
  select st.* into s from exoticacai.sesiones se join exoticacai.staff st on st.id = se.ref
   where se.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') and se.tipo = 'staff' and se.expira > now() and st.activo;
  if not found then raise exception 'sesion_invalida'; end if;
  if not (s.rol = any (p_roles)) then raise exception 'sin_permiso'; end if;
  return s;
end $$;
create or replace function exoticacai._bloqueado(p_clave text, p_max int) returns boolean language sql stable as
$$ select (select count(*) from exoticacai.intentos where clave = p_clave and ts > now() - interval '15 minutes') >= p_max $$;
create or replace function exoticacai._fallo(p_clave text) returns void language sql as $$ insert into exoticacai.intentos (clave) values (p_clave) $$;

revoke execute on all functions in schema exoticacai from public, anon, authenticated;
alter default privileges in schema exoticacai revoke execute on functions from public, anon, authenticated;
