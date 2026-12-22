-- Mejoras de tarjetas (app de Caro).
ALTER TABLE cuentas ADD COLUMN color TEXT;                                          -- color de la tarjeta en la app
ALTER TABLE plantillas_fijos ADD COLUMN cuenta_id INTEGER REFERENCES cuentas(id);   -- con qué se paga el fijo
