-- Esquema inicial (v1). Fechas como texto ISO 'YYYY-MM-DD', meses como 'YYYY-MM'.
-- Montos en pesos COP enteros (negativo = reembolso).
-- Lo que se agregue después (cuentas/tarjeta, metas, push...) entra en migraciones nuevas.

CREATE TABLE categorias (
  id            INTEGER PRIMARY KEY,
  nombre        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  tipo          TEXT    NOT NULL DEFAULT 'Variable' CHECK (tipo IN ('Fijo', 'Variable')),
  frecuencia    TEXT    NOT NULL DEFAULT 'Mensual'
                CHECK (frecuencia IN ('Mensual', 'Cada 3 meses', 'Cada 4 meses', 'Anual')),
  monto_periodo INTEGER NOT NULL DEFAULT 0,          -- presupuesto mensual = monto_periodo / meses de la frecuencia
  nota          TEXT    NOT NULL DEFAULT '',
  activa        INTEGER NOT NULL DEFAULT 1,          -- 0 = no sale en el selector, pero cuenta en totales
  orden         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE gastos (
  id           INTEGER PRIMARY KEY,
  fecha        TEXT    NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  descripcion  TEXT    NOT NULL DEFAULT '',
  monto        INTEGER NOT NULL,
  comercio     TEXT,                                 -- p. ej. del SMS del banco
  id_externo   TEXT UNIQUE,                          -- id del origen (SMS/Atajo) para no duplicar
  origen       TEXT    NOT NULL DEFAULT 'app',       -- app | fijo | sms | importado
  creado_en    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  eliminado_en TEXT                                  -- papelera: NULL = vigente
);
CREATE INDEX idx_gastos_fecha     ON gastos(fecha) WHERE eliminado_en IS NULL;
CREATE INDEX idx_gastos_cat_fecha ON gastos(categoria_id, fecha) WHERE eliminado_en IS NULL;

-- Regla de un pago fijo: "Spotify, 63.000, cada 12 meses desde 2027-03, día 5".
CREATE TABLE plantillas_fijos (
  id           INTEGER PRIMARY KEY,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  monto        INTEGER NOT NULL,                      -- por cada parte
  partes       INTEGER NOT NULL DEFAULT 1 CHECK (partes BETWEEN 1 AND 12),
  dia_pago     INTEGER CHECK (dia_pago BETWEEN 1 AND 31),
  cada_meses   INTEGER NOT NULL DEFAULT 1 CHECK (cada_meses BETWEEN 1 AND 24),
  desde_mes    TEXT    NOT NULL CHECK (desde_mes GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),  -- primer mes en que toca
  hasta_mes    TEXT,                                  -- NULL = sin fin
  orden        INTEGER NOT NULL DEFAULT 0
);

-- Cada pago fijo concreto de un mes (antes hoja "Estado Pagos").
CREATE TABLE fijos (
  id             INTEGER PRIMARY KEY,
  plantilla_id   INTEGER REFERENCES plantillas_fijos(id) ON DELETE SET NULL,  -- NULL = solo ese mes
  mes            TEXT    NOT NULL CHECK (mes GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
  categoria_id   INTEGER NOT NULL REFERENCES categorias(id),
  parte          TEXT    NOT NULL DEFAULT '1/1',
  monto_planeado INTEGER NOT NULL,
  pagado         INTEGER NOT NULL DEFAULT 0,
  monto_pagado   INTEGER,
  fecha_pago     TEXT,
  gasto_id       INTEGER REFERENCES gastos(id) ON DELETE SET NULL,
  omitido        INTEGER NOT NULL DEFAULT 0,          -- quitado de ese mes: no se vuelve a generar
  orden          INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_fijos_mes ON fijos(mes, orden);
CREATE UNIQUE INDEX idx_fijos_plantilla_mes ON fijos(plantilla_id, mes, parte) WHERE plantilla_id IS NOT NULL;

CREATE TABLE ingresos_recurrentes (
  id        INTEGER PRIMARY KEY,
  concepto  TEXT    NOT NULL,
  monto     INTEGER NOT NULL,
  desde_mes TEXT    NOT NULL CHECK (desde_mes GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
  hasta_mes TEXT                                      -- NULL = vigente
);

CREATE TABLE ingresos_extra (
  id           INTEGER PRIMARY KEY,
  fecha        TEXT    NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  concepto     TEXT    NOT NULL,
  monto        INTEGER NOT NULL,
  eliminado_en TEXT
);
CREATE INDEX idx_ingresos_extra_fecha ON ingresos_extra(fecha) WHERE eliminado_en IS NULL;

CREATE TABLE ahorro (
  id       INTEGER PRIMARY KEY,
  mes      TEXT    NOT NULL UNIQUE CHECK (mes GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
  aportado INTEGER NOT NULL DEFAULT 0,
  retiro   INTEGER NOT NULL DEFAULT 0,
  nota     TEXT    NOT NULL DEFAULT ''
);

-- Reglas para categorizar automáticamente (SMS del banco, fase 6).
CREATE TABLE reglas (
  id           INTEGER PRIMARY KEY,
  patron       TEXT    NOT NULL,                      -- texto a buscar (sin distinguir mayúsculas)
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  prioridad    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE ajustes (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);
INSERT INTO ajustes (clave, valor) VALUES
  ('ahorro_saldo_inicial', '0'),
  ('fijos_generar_desde', '0000-00');  -- meses anteriores no se autogeneran (historial importado)

CREATE TABLE log_accesos (
  id        INTEGER PRIMARY KEY,
  ts        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  accion    TEXT NOT NULL,
  resultado TEXT NOT NULL,
  detalle   TEXT NOT NULL DEFAULT ''
);
