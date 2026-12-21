# CONTEXTO · Exotic Açaí almuerzos (producción)

Para retomar el proyecto. Actualizado: 2026-12-07.

## Negocio
- Exotic Açaí, Ambato (Azorín y Becquer, Cdla. España). Dueño y chef: **Nicolás**. Equipo: Daniel (tecnología), Leo (nutricionista), Cris (contenido), Salo (finanzas). En el panel hay 3 usuarios: Nicolás (admin), Marketing, Ventas.
- **Un solo plan:** 20 almuerzos lun–vie. **100 de lanzamiento hasta el 1 de enero de 2027**, luego 137 (antes de 137, ahora 100). **Almuerzo de prueba: 7.** Todo con IVA incluido. Incluye envases y delivery hasta 2 km. Cancelación en cualquier momento.
- Modalidades: comer en el local, retirar, delivery. Delivery fuera de 2 km: recargo por rangos de km (lo define Nicolás en Ajustes; mientras no haya rangos se muestra "te confirmamos el costo por WhatsApp").
- Pago: transferencia o link de pago Payphone enviado por WhatsApp (se marca pagado a mano en el panel).
- Colores: del logo (morado #483469, crema #FBF3EE, verdes #477129/#82AB5F).

## Decisiones
- Landing de **una sola pantalla**; el menú de la semana es **abierto**. Solo hay botones a Pedir e **Info y +**.
- **Ya NO se quitan ingredientes.** Una sola caja opcional de "recomendaciones" (alergias/enfermedades) al final del pedido (paso 5), editable desde Mi menú; Cocina la muestra en el "pedido grande" del día.
- Plan mensual desde 2027-01-01 (`plan_inicio_min`); almuerzo de 1 día puede ser hoy si se confirma antes de las 11:00 (`prueba_corte_hora`); comer en el local tope 8/día (`aforo_local`); retiro en envase propio del local; PIN solo la primera vez. WhatsApp: +593 99 850 1357.
- Modalidad se elige una vez; por emergencia se cambia un día hasta las 9:00 de ese día (configurable).
- Un día omitido se repone al final del plan. Los feriados se saltan (tabla `feriados`).
- Distancia de delivery: línea recta (haversine); el servidor recalcula el costo (no se confía en el navegador).
- Supabase: **schema propio `exoticacai`** en el proyecto compartido `corestudio`. Acceso solo por funciones SECURITY DEFINER. Autenticación propia (staff con contraseña bcrypt; clientes con WhatsApp + PIN de 4 dígitos, con bloqueo tras 6 intentos fallidos en 15 min).
- Las funciones que registran intentos fallidos devuelven `{"error": "..."}` en vez de lanzar excepción (una excepción revertiría el registro).

## Pendientes
- Exponer el schema `exoticacai` en Supabase › Data API (solo el dueño del proyecto puede).
- Nicolás: ubicar el local en el mapa, cargar rangos de delivery, datos de transferencia, horarios y menú semanal (Ajustes y Menú).
- Fotos de los 2 platos que faltaron (pescado con carne; camarones con arroz de lenteja) y nombres/ingredientes correctos de los platos iniciales (los nombres se dedujeron de las fotos).
- Razón social y RUC para los legales; revisar privacidad y términos con un asesor.
- Cambiar las contraseñas iniciales (el sistema las pide en el primer ingreso).
- Futuro: avisos automáticos por WhatsApp, factura electrónica SRI, pasarela de pago integrada.

## Mapa
`index.html` + `js/home.js` · `info.html` + `js/info.js` · `pedir.html` + `js/pedir.js` · `mi-menu.html` + `js/mi-menu.js` · `admin/` + `js/admin.js` · `js/app.js` (API y utilidades) · `css/` · `supabase/` (SQL del schema) · `assets/img/`.
