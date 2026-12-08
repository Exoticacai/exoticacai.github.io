-- Datos iniciales (no incluye contraseñas). Ya aplicado en el proyecto.
insert into exoticacai.feriados (fecha, nombre) values
 ('2026-12-25','Navidad'), ('2027-01-01','Año Nuevo'), ('2027-02-08','Carnaval'), ('2027-02-09','Carnaval'), ('2027-03-26','Viernes Santo'), ('2027-05-24','Batalla de Pichincha')
on conflict do nothing;
-- Platos y menú inicial: ver el panel (Menú). Los 3 primeros platos y los días 14–16 de diciembre se cargaron con las fotos de /assets/img/platos/.
-- Equipo: se crean desde el panel (Equipo). El primer admin se creó con:
--   insert into exoticacai.staff (nombre, usuario, clave_hash, rol) values ('Nicolás','nicolas', extensions.crypt('<clave inicial>', extensions.gen_salt('bf', 8)), 'admin');
-- IMPORTANTE: para que la API (PostgREST) vea el schema, agregar `exoticacai` en Supabase › Project Settings › Data API › Exposed schemas.
