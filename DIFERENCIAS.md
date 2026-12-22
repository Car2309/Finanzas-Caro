# Diferencias: app de Caro (Apps Script) → versión Cloudflare

Fuente: repo `github.com/Car2309/Mis-Finanzas` (frontend `app.js`/`index.html`; el `Code.gs` se recuperó del
historial, commit `35db7f0^`) y el Excel `Control_de_Gastos_V2.xlsx`.

El `Code.gs` que quedó en el repo es igual al de la app vieja de Dilan (mismas 16 acciones). El módulo de
comisiones se programó directo en el editor de Apps Script y nunca se subió: su lógica se reconstruye desde el
frontend, el log de accesos y las hojas `Comisiones` / `Gastos Comision`.

## Lo que ella tiene de más o distinto

| # | Qué es distinto | Dónde está en su repo / Excel | Cómo se lleva a Cloudflare |
|---|---|---|---|
| 1 | **Comisiones (viajes de trabajo).** Cada comisión tiene destino, fecha, una bolsa de **Viáticos** y otra de **Transporte**, y estado Activa/Cerrada. Los gastos de la comisión se anotan contra una bolsa y **no cuentan** en el gasto del mes. Al cerrarla, lo que sobra de viáticos "es tuyo" y lo que sobra de transporte **se debe devolver** (alerta "Debes devolver $X" + botón "Marcar devuelto"). | `app.js` 834-930 (`cargarComisiones`, `renderTarjetaComision_`, `crearComision`, `cerrarComision`, `marcarTransporteDevuelto`), `index.html` 521-530 y 658-680; hojas `Comisiones` y `Gastos Comision` | Migración nueva `0004_comisiones.sql` con tablas `comisiones` y `gastos_comision` (con papelera `eliminado_en`). Acciones nuevas en `src/acciones.ts`: `getComisiones`, `crearComision`, `registrarGastoComision`, `cerrarComision`, `marcarTransporteDevuelto`, `eliminarGastoComision` (con Deshacer). Frontend: pantalla **Más → Comisiones** (tarjetas con barras de cada bolsa) y un tercer botón **Comisión** en la hoja "Nuevo movimiento" (Gasto / Reembolso / Comisión), con selector de comisión activa y bolsa. Importador: lee las dos hojas. |
| 2 | **Racha de días registrando** ("🔥 N días seguidos" en Inicio, desde 2 días). | `app.js` 226-255 | Solo frontend: insignia en Inicio, calculada con los gastos que ya trae la pantalla. |
| 3 | **Confeti** al marcar un fijo como pagado y al marcar transporte devuelto. | `app.js` 265-280, 624, 899 | Solo frontend + un bloque CSS pequeño (respeta `prefers-reduced-motion`). |
| 4 | **Mascota animada** (`mascota.gif`) que se asoma arriba cada 15 s durante 4 s. | `app.js` 210-216, 370; `index.html` 357-365, 398 | Copiar `mascota.gif` a `public/`, mismo comportamiento, con interruptor en Ajustes para apagarla. Entra a la caché del service worker. |

## Diferencias de datos (importador, no de funciones)

| Qué | Dónde | Qué hago |
|---|---|---|
| Sus **fijos no están en `Categorías`**; solo existen en `Estado Pagos`. | Excel | El importador crea esas categorías como *Fijo* y una plantilla mensual por cada una con el monto del último mes; los meses Jul-Dic se cargan tal cual (monto, pagado, fecha). |
| **7 filas repetidas** en `Estado Pagos` (filas 25-31: Sep/Ago otra vez, ninguna pagada). | Excel | Se descartan (se queda la primera de cada mes+categoría+parte) y se informa en `seed/reporte.txt`. |
| Partes `1/2` y `2/2` sueltas, sin la otra mitad. | Excel | Se importan como `1/1` (un solo pago por mes, que es lo que hay en la hoja). |
| Descripción con texto de fecha de JavaScript: "… (parte Thu Jan 01 2026 … GMT-0500 (…))". | `Registro` | Se quita ese texto. |
| `Categorías` solo hasta la fila 15 y sin columna de día de pago. | Excel | El importador para en la primera fila sin nombre; día de pago vacío. |

## Igual o peor que la versión Cloudflare (se queda como está aquí)

Reembolsos, editar/borrar gastos, cola sin conexión, Face ID, modo oscuro, saludo según la hora, análisis
por mes con dona/ranking/tendencia, fijos con checklist, ahorro, ingresos: la versión nueva ya los tiene
(mejorados). Las frases aleatorias de carga no se llevan (la app nueva abre al instante desde caché).
Su pestaña **Ahorro** la había cambiado por Comisiones; en la nueva quedan las dos (Ahorro sigue en Más).

## Aspecto

- Tema por defecto **morado** (su app usa fondo `#171225`, morado oscuro). Quedan los 9 temas en Ajustes.
- Ícono: la misma billetera, en morado.
- Nombre visible: "Finanzas" (como la de Dilan). Instancia `finanzas-caro`.

## Seguridad

Su `config.js` público tiene escrita la llave de la API de Apps Script y la URL `/exec`: **está filtrada**. No se
reutiliza. Cuando la app nueva funcione, hay que desactivar esa implementación de Apps Script (o cambiarle la
llave) y borrar `config.js` del repo viejo.

## Pensando en lo que viene después (cuentas, tarjetas, cuotas)

No se implementa ahora. El esquema de comisiones no lo estorba: más adelante entra una migración `0005_cuentas.sql`
con una tabla `cuentas` (nombre, tipo débito/crédito, cupo, día de corte, día de pago) y una columna opcional
`cuenta_id` en `gastos` (y en `gastos_comision` si se quiere), más una tabla de compras a cuotas. Ninguna tabla de
`0004` depende de eso.
