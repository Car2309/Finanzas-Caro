-- Saldo real por cuenta (app de Caro).
-- Cuentas que no son de crédito: saldo_inicial = saldo que tenía el día saldo_fecha (a la hora saldo_en);
-- desde ahí suman los ingresos y transferencias que entran y restan los gastos, pagos de tarjeta y
-- transferencias que salen. "Ajustar saldo" vuelve a fijar los tres valores.
-- La cuenta principal recibe por defecto los gastos sin cuenta y los ingresos sin cuenta.
ALTER TABLE cuentas ADD COLUMN principal INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cuentas ADD COLUMN saldo_fecha TEXT;
ALTER TABLE cuentas ADD COLUMN saldo_en TEXT;

ALTER TABLE pagos_tarjeta ADD COLUMN origen_id INTEGER REFERENCES cuentas(id);   -- de qué cuenta salió el pago

ALTER TABLE ingresos_extra ADD COLUMN cuenta_id INTEGER REFERENCES cuentas(id);  -- NULL = principal
ALTER TABLE ingresos_extra ADD COLUMN creado_en TEXT;                            -- NULL en los importados
ALTER TABLE ingresos_recurrentes ADD COLUMN cuenta_id INTEGER REFERENCES cuentas(id);
ALTER TABLE ingresos_recurrentes ADD COLUMN dia INTEGER CHECK (dia BETWEEN 1 AND 31);  -- NULL = día 1

CREATE TABLE transferencias (
  id           INTEGER PRIMARY KEY,
  fecha        TEXT    NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  origen_id    INTEGER NOT NULL REFERENCES cuentas(id),
  destino_id   INTEGER NOT NULL REFERENCES cuentas(id),
  monto        INTEGER NOT NULL CHECK (monto > 0),
  nota         TEXT    NOT NULL DEFAULT '',
  creado_en    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  eliminado_en TEXT
);
CREATE INDEX idx_transf_origen ON transferencias(origen_id) WHERE eliminado_en IS NULL;
CREATE INDEX idx_transf_destino ON transferencias(destino_id) WHERE eliminado_en IS NULL;
