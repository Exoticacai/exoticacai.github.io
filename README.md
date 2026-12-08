# Exotic Açaí · Almuerzos (sitio oficial)

Sitio estático en GitHub Pages (`https://exoticacai.github.io/`) + base de datos en Supabase (schema `exoticacai`, proyecto compartido `corestudio`).

| Página | Qué es |
|---|---|
| `/` | Landing de una sola pantalla: menú de la semana abierto, **Pedir mi plan** e **Info y +** |
| `/info.html` | Plan, precio, cancelación, modalidades, costo del delivery, FAQ, local |
| `/pedir.html` | Pedido en 5 pasos: plan → entrega (mapa) → datos → pago → último paso: recomendaciones opcionales |
| `/mi-menu.html` | Cuenta del cliente (WhatsApp + PIN): ver días, editar recomendaciones, omitir, cambiar modalidad, cancelar |
| `/admin/` | Panel del equipo: Cocina, Pedidos, Menú, Marketing, Ajustes, Equipo (según rol) |
| `/privacidad.html`, `/terminos.html` | Legales |

Sin build ni dependencias: HTML/CSS/JS + Leaflet (en `vendor/`). Para verlo en local: `python3 -m http.server 8000` y abrir `http://localhost:8000`.

## Datos (Supabase)
- Todo vive en el schema `exoticacai`; las tablas tienen RLS activo **sin políticas** y todo el acceso pasa por funciones (`supabase/*.sql`). No toca `public` ni los schemas de otros clientes.
- El schema debe estar en *Exposed schemas* (Project Settings › Data API). La llave `anon` de `js/app.js` es pública por diseño.
- El equipo entra con usuario y contraseña propios (no usa `auth.users`, que es compartido). Roles: `admin` (Nicolás), `ventas`, `marketing`. Nicolás crea más usuarios en Equipo.
- Precio, lanzamiento, delivery (radio, rangos y ubicación del local), horarios, transferencia y feriados se editan en el panel › Ajustes.
