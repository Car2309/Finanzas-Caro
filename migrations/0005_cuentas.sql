-- Cuentas y tarjetas: con qué se pagó cada gasto, cupo de las tarjetas de crédito,
-- compras a cuotas y pagos a la tarjeta.
-- Una compra a cuotas crea UN GASTO POR CUOTA (uno por mes, origen 'cuota'): cada mes
-- "Te queda" resta solo la cuota y los meses futuros ya muestran lo comprometido.

CREATE TABLE cuentas (
  id        INTEGER PRIMARY KEY,
  nombre    TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  tipo      TEXT    NOT NULL CHECK (tipo IN ('credito', 'debito', 'efectivo', 'otra')),
  cupo      INTEGER CHECK (cupo IS NULL OR cupo >= 0),          -- solo crédito
  dia_corte INTEGER CHECK (dia_corte IS NULL OR dia_corte BETWEEN 1 AND 31),
  dia_pago  INTEGER CHECK (dia_pago IS NULL OR dia_pago BETWEEN 1 AND 31),
  saldo_inicial INTEGER NOT NULL DEFAULT 0,                     -- lo ya usado del cupo al registrar la tarjeta
  activa    INTEGER NOT NULL DEFAULT 1,
  orden     INTEGER NOT NULL DEFAULT 0
);

-- La compra "madre"; sus cuotas son filas de gastos con compra_id.
CREATE TABLE compras_cuotas (
  id           INTEGER PRIMARY KEY,
  cuenta_id    INTEGER NOT NULL REFERENCES cuentas(id),
  fecha        TEXT    NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  descripcion  TEXT    NOT NULL DEFAULT '',
  monto_total  INTEGER NOT NULL CHECK (monto_total > 0),
  cuotas       INTEGER NOT NULL CHECK (cuotas BETWEEN 2 AND 48),
  valor_cuota  INTEGER NOT NULL CHECK (valor_cuota > 0),
  creado_en    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  eliminado_en TEXT
);

-- Abonos a una tarjeta de crédito: liberan cupo y no son gasto (el gasto se contó al comprar).
CREATE TABLE pagos_tarjeta (
  id           INTEGER PRIMARY KEY,
  cuenta_id    INTEGER NOT NULL REFERENCES cuentas(id),
  fecha        TEXT    NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  monto        INTEGER NOT NULL CHECK (monto > 0),
  nota         TEXT    NOT NULL DEFAULT '',
  creado_en    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  eliminado_en TEXT
);

ALTER TABLE gastos ADD COLUMN cuenta_id INTEGER REFERENCES cuentas(id);       -- NULL = sin especificar
ALTER TABLE gastos ADD COLUMN compra_id INTEGER REFERENCES compras_cuotas(id); -- cuota de una compra
ALTER TABLE gastos ADD COLUMN cuota INTEGER;                                  -- número de cuota (1..n)
CREATE INDEX idx_gastos_cuenta ON gastos(cuenta_id) WHERE eliminado_en IS NULL;
CREATE INDEX idx_gastos_compra ON gastos(compra_id);

ALTER TABLE gastos_comision ADD COLUMN cuenta_id INTEGER REFERENCES cuentas(id);

INSERT OR IGNORE INTO ajustes (clave, valor) VALUES ('aviso_tarjetas', '1');
