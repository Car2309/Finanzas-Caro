-- Comisiones (viajes de trabajo): la empresa da una bolsa de viáticos y otra de transporte.
-- Sus gastos NO cuentan en el gasto del mes (no van en la tabla gastos).
-- Al cerrar: lo que sobra de viáticos queda para ella; lo que sobra de transporte se devuelve.

CREATE TABLE comisiones (
  id                  INTEGER PRIMARY KEY,
  fecha               TEXT    NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  destino             TEXT    NOT NULL,
  monto_viaticos      INTEGER NOT NULL DEFAULT 0 CHECK (monto_viaticos >= 0),
  monto_transporte    INTEGER NOT NULL DEFAULT 0 CHECK (monto_transporte >= 0),
  estado              TEXT    NOT NULL DEFAULT 'Activa' CHECK (estado IN ('Activa', 'Cerrada')),
  cerrada_en          TEXT,                              -- 'YYYY-MM-DD' (hoy en Bogotá al cerrar)
  transporte_devuelto INTEGER NOT NULL DEFAULT 0,
  creado_en           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  eliminado_en        TEXT                               -- papelera: NULL = vigente
);

CREATE TABLE gastos_comision (
  id           INTEGER PRIMARY KEY,
  comision_id  INTEGER NOT NULL REFERENCES comisiones(id),
  fecha        TEXT    NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  bolsa        TEXT    NOT NULL CHECK (bolsa IN ('Viáticos', 'Transporte')),
  descripcion  TEXT    NOT NULL DEFAULT '',
  monto        INTEGER NOT NULL CHECK (monto > 0),
  id_externo   TEXT UNIQUE,                              -- 'app-…' para que un reintento sin señal no duplique
  creado_en    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  eliminado_en TEXT
);
CREATE INDEX idx_gastos_comision ON gastos_comision(comision_id) WHERE eliminado_en IS NULL;
