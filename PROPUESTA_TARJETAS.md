# Propuesta: cuentas, tarjetas y compras a cuotas (app de Caro)

Estado: **implementada (opción A)**, probada en local. Agregado al diseño: "ya usado" (`saldo_inicial`) al registrar una tarjeta, para que el cupo arranque con la deuda que ya tenía.

## 1. Qué va a poder hacer

1. **Elegir con qué pagó** cada gasto: "Pagado con" = una de sus cuentas o tarjetas (Nequi, débito, efectivo, tarjeta de crédito…).
   Queda elegida la última que usó. Los gastos viejos quedan como "Sin especificar".
2. **Ver el cupo de cada tarjeta de crédito**: usado, disponible y una barra, como las de presupuesto.
3. **Compras a cuotas**: al elegir una tarjeta de crédito aparece "Cuotas" (1 por defecto). Con más de 1, la app
   muestra "12 cuotas de $100.000" y, si el banco cobra interés, ella puede corregir el valor de la cuota.
4. **Pagar la tarjeta**: botón "Registrar pago" en la tarjeta. Libera cupo y no cuenta como gasto (el gasto ya se contó al comprar).
5. **Alertas** (push, con interruptor en Ajustes como las demás):
   - **Día de corte**: "Mañana corta tu Visa: llevas $X este periodo".
   - **Día de pago**: 3 días antes y el mismo día: "Pagas tu Visa el 15: $Y en cuotas de este mes + compras de contado".
   - En Inicio sale la misma alerta (tarjeta roja) cuando faltan 3 días o menos para un pago.

## 2. Cómo afecta "Te queda" una compra a cuotas (la decisión importante)

| Opción | Qué pasa con una compra de $1.200.000 a 12 cuotas en enero | |
|---|---|---|
| **A. Por cuota (recomendada)** | Cada mes resta solo la cuota: $100.000 en enero, $100.000 en febrero… | Refleja lo que de verdad sale del bolsillo cada mes. |
| B. Todo al comprar | Enero resta los $1.200.000 completos; los demás meses no restan nada. | Es como funciona hoy, pero una compra grande deja enero en negativo. |

Con la **opción A**, la compra a cuotas crea **un gasto por cuota** (uno por mes, con "Cuota 3/12" en la descripción y la
misma categoría). Así "Te queda", presupuestos, gráficas y la tendencia siguen funcionando sin cambiar sus cálculos, y en los
meses futuros ya se ve lo comprometido. Las compras de contado (1 cuota) y los pagos con débito o efectivo cuentan el día de la
compra, como hoy.

Para simplificar: la cuota 1 cuenta en el mes de la compra y las siguientes en los meses siguientes (no se calcula si la compra
cayó antes o después del corte).

## 3. Pantallas

- **Más → Cuentas y tarjetas** (nueva): lista de cuentas; las tarjetas de crédito con barra de cupo, próximo corte y próximo pago.
  Botón "+ Nueva": nombre, tipo (crédito / débito / efectivo / otra), y para crédito: cupo, día de corte y día de pago.
- **Detalle de una tarjeta**: cupo usado/disponible, lo que se paga este mes, **cuotas pendientes** (compra, cuota 3/12, lo que falta),
  pagos registrados, botón "Registrar pago" y editar/archivar.
- **Nuevo movimiento** (hoja que ya existe): fila "Pagado con" con chips de las cuentas; si es crédito, campo "Cuotas" y el valor de
  cada una. También en el modo **Comisión** (para que esos gastos usen cupo).
- **Movimientos**: cada gasto muestra con qué se pagó; filtro por cuenta.
- **Ajustes**: interruptor "Tarjetas: corte y pago".

## 4. Base de datos: `migrations/0005_cuentas.sql` (nueva, sin tocar las anteriores)

```sql
CREATE TABLE cuentas (
  id INTEGER PRIMARY KEY, nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,
  tipo TEXT NOT NULL CHECK (tipo IN ('credito','debito','efectivo','otra')),
  cupo INTEGER,                 -- solo crédito
  dia_corte INTEGER, dia_pago INTEGER,  -- 1..31, solo crédito
  activa INTEGER NOT NULL DEFAULT 1, orden INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE compras_cuotas (   -- la compra "madre"; sus cuotas son filas de gastos
  id INTEGER PRIMARY KEY, cuenta_id INTEGER NOT NULL REFERENCES cuentas(id),
  fecha TEXT NOT NULL, categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  descripcion TEXT NOT NULL DEFAULT '', monto_total INTEGER NOT NULL, cuotas INTEGER NOT NULL CHECK (cuotas BETWEEN 2 AND 48),
  valor_cuota INTEGER NOT NULL, eliminado_en TEXT
);
CREATE TABLE pagos_tarjeta (
  id INTEGER PRIMARY KEY, cuenta_id INTEGER NOT NULL REFERENCES cuentas(id),
  fecha TEXT NOT NULL, monto INTEGER NOT NULL CHECK (monto > 0), nota TEXT NOT NULL DEFAULT '', eliminado_en TEXT
);
ALTER TABLE gastos ADD COLUMN cuenta_id INTEGER REFERENCES cuentas(id);       -- NULL = sin especificar
ALTER TABLE gastos ADD COLUMN compra_id INTEGER REFERENCES compras_cuotas(id); -- cuota de una compra
ALTER TABLE gastos ADD COLUMN cuota INTEGER;                                  -- número de cuota (1..n)
ALTER TABLE gastos_comision ADD COLUMN cuenta_id INTEGER REFERENCES cuentas(id);
INSERT OR IGNORE INTO ajustes (clave, valor) VALUES ('aviso_tarjetas', '1');
```

**Cupo usado** de una tarjeta = todo lo cargado a ella (gastos de contado + el **total** de las compras a cuotas, aunque las cuotas
sean de meses futuros, porque el banco bloquea el cupo completo + gastos de comisión) − pagos registrados.

## 5. API (nuevas acciones, las de hoy no cambian de forma)

`getCuentas`, `guardarCuenta`, `archivarCuenta`, `getTarjeta` (detalle), `registrarPagoTarjeta`, `eliminarPagoTarjeta`,
`eliminarCompraCuotas` (borra las cuotas futuras no pagadas, con Deshacer). `registrarGasto`, `editarGasto` y
`registrarGastoComision` aceptan `cuenta` y `cuotas` (opcionales: el Atajo de iPhone y la cola sin conexión siguen igual).

## 6. Avisos

En el cron de las 8:00 a. m. que ya existe (no se agrega otro: siguen 2 de los 5 gratis): revisa las tarjetas con día de corte
mañana o día de pago en 3 días / hoy y manda un push por tarjeta, una sola vez (tabla `avisos_enviados`, ya existe).

## 7. Pruebas

Se agregan a `scripts/verificar.py`: crear tarjeta, gasto con tarjeta, compra a 12 cuotas (12 gastos, cada mes resta solo la
cuota, cupo baja el total), pago de tarjeta (sube el disponible, "Te queda" igual), borrar la compra, y que las 0 fallas de
lectura de hoy se mantengan. Revisión en vista móvil.

## Saldos por cuenta (aprobado e implementado)

- Cada cuenta que no es de crédito tiene su saldo: el de cuando se registró (o el último "Ajustar saldo")
  + ingresos y transferencias que entran − gastos, pagos de tarjeta y transferencias que salen.
- Una cuenta **principal**: recibe los gastos e ingresos que no dicen cuenta, y su saldo sale grande en Inicio.
  Al cambiar de principal se congela el saldo de las dos, para que lo pasado no se mueva de cuenta.
- Las demás cuentas salen pequeñas en Inicio (las tarjetas con su disponible); "Te queda este mes" queda como línea.
- Pagos de tarjeta eligen de qué cuenta salen; "Pasar dinero" mueve saldo entre cuentas; los ingresos
  eligen a qué cuenta llegan (y los mensuales, qué día).

## Ajuste: la principal es el "Te queda" (aprobado)

- La cuenta principal no tiene saldo propio: su saldo es el "Te queda" de Inicio (ingresos del mes − gastos).
- Gastos con la principal o sin cuenta lo bajan. Con tarjeta de crédito solo gastan cupo; con otra cuenta bajan esa cuenta.
- Pagar la tarjeta desde la principal (o sin decir de dónde) baja el "Te queda" y libera cupo.
- Los presupuestos por categoría siguen contando todos los gastos, también los de tarjeta.

## Mejoras (aprobadas e implementadas)

1. "A pagar de este corte": lo cargado entre el corte anterior y el último corte, menos lo pagado después; sugerido al pagar y en el aviso.
2. Filtro por cuenta en Movimientos como chips.
3. Invitación en Inicio para agregar tarjetas (se puede cerrar).
4. Reconoce la tarjeta en SMS y en el gasto rápido por sus últimos dígitos ("*1234") o por su nombre.
5. Fijos con tarjeta: al pagarlo, el gasto queda en esa tarjeta (gasta cupo, no baja el "Te queda").
6. En el detalle de cada tarjeta, en qué se fue el mes por categoría.
7. Aviso de cupo alto (80 %) en Inicio y por notificación, una vez al mes.
8. Las cuentas se ven como tarjetas, con color a elección, banco y •••• dígitos.
9. Línea de tiempo con lo comprometido en cuotas cada mes.
