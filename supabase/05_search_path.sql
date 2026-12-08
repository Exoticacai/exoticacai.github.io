-- Fija el search_path de los ayudantes internos (aviso de seguridad de Supabase). Ya aplicado.
alter function exoticacai._ahora() set search_path = pg_catalog, pg_temp;
alter function exoticacai._hoy() set search_path = pg_catalog, pg_temp;
alter function exoticacai._km(double precision, double precision, double precision, double precision) set search_path = pg_catalog, pg_temp;
alter function exoticacai._limpio(text, integer) set search_path = pg_catalog, pg_temp;
alter function exoticacai._tel(text) set search_path = pg_catalog, pg_temp;
alter function exoticacai._lista(jsonb) set search_path = pg_catalog, pg_temp;
alter function exoticacai._ingredientes(jsonb) set search_path = pg_catalog, pg_temp;
alter function exoticacai._laborable(date) set search_path = exoticacai, pg_catalog, pg_temp;
alter function exoticacai._sig_laborable(date) set search_path = exoticacai, pg_catalog, pg_temp;
alter function exoticacai._bloqueado(text, integer) set search_path = exoticacai, pg_catalog, pg_temp;
alter function exoticacai._fallo(text) set search_path = exoticacai, pg_catalog, pg_temp;
