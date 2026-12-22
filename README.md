# finanzas-caro

Worker de Cloudflare (plan gratis) que reemplaza el Apps Script: misma API
(`POST /api` con `{ key, action, params }`) sobre D1, y el frontend en `public/`.

**Repo público: nunca subir `.dev.vars`, `seed/` ni archivos .xlsx/.csv** (ya están en `.gitignore`).

## Local
```
npm install
npx wrangler types
copy .dev.vars.ejemplo .dev.vars        # y pon una llave de desarrollo
python -I scripts/importar_xlsx.py "ruta\Control_de_Gastos.xlsx"   # genera seed/
npx wrangler d1 migrations apply finanzas-caro --local
npx wrangler d1 execute finanzas-caro --local --file seed/datos.sql
npx wrangler dev
python -I scripts/verificar.py            # modifica la base local
```
Si la carpeta del proyecto tiene una ruta muy larga, Windows rompe la D1 local
(límite de 260 caracteres). Solución: agrega `--persist-to C:\ruta\corta` a los
comandos `--local` y a `wrangler dev`.

## Recursos de Cloudflare que usa (todos del plan Free)
- 1 Worker (`finanzas-caro`) con static assets y subdominio workers.dev
- 1 base D1 (`finanzas-caro`)
- 3 secretos (`API_KEY`, `VAPID_PUBLICA`, `VAPID_PRIVADA`)
- 2 Cron Triggers (avisos de la mañana y de la noche; el plan Free permite 5)

Nada de R2, KV, Zero Trust/Access, Images, Stream, Logpush ni Workers Paid.
Workers Logs está apagado (`[observability] enabled = false`).

## Esquema (migrations/0001_inicial.sql)
- `categorias`, `gastos` (con `comercio`, `id_externo` único y papelera `eliminado_en`)
- `plantillas_fijos` (regla: monto por parte, partes, día de pago, cada N meses, desde/hasta)
  → genera `fijos` (cada pago concreto de un mes; `omitido` = quitado de ese mes)
- `ingresos_recurrentes` (con vigencia desde/hasta) + `ingresos_extra` (prima, bonos)
- `ahorro`, `reglas` (categorización de SMS, fase 6), `ajustes`, `log_accesos`
- Pendiente para migraciones futuras: cuentas/tarjeta de crédito, metas de ahorro,
  suscripciones push y resumen mensual.

## Acciones nuevas (además de las 16 de Apps Script)
`getGastos {mesAbr, categoria?, incluirEliminados?}`, `editarGasto {id, fecha?, categoria?, descripcion?, monto?}`,
`eliminarGasto {id}`, `restaurarGasto {id}`, `getIngresos {mesAbr}`, `agregarIngresoExtra {fecha, concepto, monto}`,
`eliminarIngresoExtra {id}`, `guardarIngresoRecurrente {id?, concepto, monto, desdeMes}`,
`finalizarIngresoRecurrente {id, hastaMes}`. `registrarGasto` acepta además `idExterno` y `comercio`.
`getUltimosGastos` devuelve también `id`.

## Pruebas
`python -I scripts/verificar.py` (completa, modifica la base local),
`--solo-lectura` (para la base real), `--febrero` (con `wrangler dev --var HOY_FORZADO:2027-02-10`).
`HOY_FORZADO` es solo para pruebas locales: nunca va en wrangler.toml.

## Decisiones respecto a Apps Script
- `fila` ahora es el id de la fila en D1 (el frontend solo lo devuelve tal cual).
- Meses: ventana móvil de 6 meses que termina en el mes actual (en dic-2026 = Jul..Dic).
  También acepta `mesAbr` como `YYYY-MM`.
- La checklist de cada mes nuevo (desde 2027-01) sale de las plantillas, respetando la
  frecuencia. Los meses importados (Jul..Dic 2026) quedan tal como estaban en la hoja.
- Las filas de ahorro que falten hasta el mes actual se crean con el último aporte.
- `agregarFijoEstado` con "todos" crea una plantilla mensual desde ese mes; sin "todos", solo ese mes.
- `eliminarFijoEstado` sin "todos" lo quita solo de ese mes (no se regenera); con "todos"
  termina la plantilla y lo quita de ese mes en adelante (todas sus partes). El pasado queda.
- `actualizarMontoFijo` con futuro cambia la plantilla y los meses siguientes no pagados
  (todas las partes).
- `actualizarDiaPago` guarda el día en la plantilla del fijo.
- Borrar el gasto de un fijo lo deja pendiente; restaurar el gasto no lo vuelve a marcar.
- Marcar un fijo dos veces no duplica el gasto. Desmarcar borra exactamente el gasto
  vinculado (en la hoja "Fila Registro" podía apuntar a otro gasto).
- Fechas guardadas como `YYYY-MM-DD`; la importación corrige las horas 22:00 de la hoja
  (eran el día siguiente).

## Frontend (public/)
App propia, sin compilación: `index.html`, `css/app.css`, `js/app.js`, servida por la misma Worker.
Estilo oscuro con dorado (tema claro opcional en Ajustes).
- **Inicio**: cuánto queda del mes, % gastado, cuánto puedes gastar por día, aviso de presupuesto,
  pagos fijos (pagados/vencidos), ahorro y últimos movimientos por día. El ojo oculta ingresos y ahorro.
- **Movimientos**: búsqueda, filtro por categoría, papelera con restaurar; tocar un gasto lo edita.
- **Botón +**: monto grande, categorías más usadas primero, gasto o reembolso. Sin señal, queda en
  cola en el celular y se envía solo al volver la conexión.
- **Presupuesto**: anillo del mes, barras por categoría (ok / cerca / pasado), ritmo del mes,
  análisis (vs mes anterior, promedio diario, fijos vs variables, últimos 6 meses).
- **Más**: pagos fijos del mes, ingresos, ahorro, Categorías y fijos (crear/editar categorías,
  presupuestos y pagos programados), Ajustes (tema, Face ID, % de alerta, cambiar llave).
- La llave se escribe una vez por dispositivo (localStorage). Face ID (WebAuthn) es un candado local.
- Todo texto del usuario se escapa antes de pintarse. Service worker: red primero.

## Migración 0002 (presupuestos)
`categorias.presupuesto` (NULL = automático) y el ajuste `alerta_pct` (80 por defecto).
Presupuesto automático: lo planeado en los fijos del mes; si la categoría no tiene, 0.
Acciones: `getPresupuestos {mesAbr}`, `getGestion`, `editarCategoria {id, nombre?, tipo?, presupuesto?, activa?}`,
`guardarPlantilla {id?, categoria, monto, partes, diaPago, cadaMeses, desdeMes}`, `terminarPlantilla {id, desdeMes?}`,
`guardarAjuste {clave:'alerta_pct', valor}`. Compatibles con el Code.gs de GitHub: `getDatosIniciales`,
`getAnalisisMes`, `actualizarGasto`.

## Migración 0003 (notificaciones push)
Tablas `push_suscripciones` (un registro por celular) y `avisos_enviados` (para no repetir un aviso),
y los ajustes `aviso_fijos`, `aviso_presupuesto`, `aviso_noche`, `aviso_semanal` ('1'/'0').
El envío (`src/webpush.ts`) firma con VAPID y cifra con aes128gcm usando WebCrypto, sin librerías.

Avisos:
- **Mañana (8:00 Bogotá, cron `0 13 * * *`)**: pagos fijos que tocan hoy, mañana o están vencidos (necesitan día de pago).
- **Noche (21:00 Bogotá, cron `0 2 * * *`)**: el domingo, resumen de la semana; los demás días, recordatorio si no registraste nada.
- **Al guardar un gasto**: si una categoría llega al % de alerta o se pasa (una vez por mes y estado).
- El número del ícono (badge) = fijos sin pagar cuyo día ya llegó.

En iPhone solo funcionan con la app instalada en la pantalla de inicio (iOS 16.4+), activándolas en Ajustes.

Puesta en marcha (una vez):
```
npx wrangler d1 migrations apply finanzas-caro --remote
node scripts/vapid.mjs --produccion     # crea las llaves y las sube como secretos, sin mostrarlas
npx wrangler deploy
```
Local: `node scripts/vapid.mjs --local` (escribe en `.dev.vars`). Probar los cron en local:
`curl -X POST "http://127.0.0.1:8787/cdn-cgi/local/explorer/api/local/scheduled?worker=finanzas-caro" -H "Content-Type: application/json" -d '{"cron":"0 13 * * *"}'`

Acciones: `getAvisos {endpoint?}`, `guardarSuscripcion {endpoint, keys:{p256dh, auth}}`, `borrarSuscripcion {endpoint}`,
`guardarAviso {clave, valor}`, `probarNotificacion`.

## Atajo de iPhone
`getResumenAtajo` devuelve `{ texto, restante, porDia, diasRestantes, fijosPendientes, categorias }`: la frase para
"¿Cuánto me queda?" y la lista de categorías (variables primero, las más usadas en 90 días arriba) para elegir al
registrar con `registrarGasto`. La guía paso a paso está en la app: Ajustes → Atajo de iPhone.

## Ícono
`python scripts/icono.py` regenera `public/icon-*.png` y `apple-touch-icon.png` (billetera dorada).
En iPhone el ícono se toma al instalar: hay que quitar la app de la pantalla de inicio y agregarla otra vez.

