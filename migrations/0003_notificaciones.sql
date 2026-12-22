-- Notificaciones push (Web Push): dispositivos suscritos y avisos ya enviados.

-- Cada celular/navegador que activó las notificaciones. El endpoint lo da el
-- navegador (servidor de Apple/Google); p256dh y auth sirven para cifrar el mensaje.
CREATE TABLE push_suscripciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  ultimo_error TEXT
);

-- Para no repetir el mismo aviso (p. ej. "Mercado pasó el presupuesto" una sola vez al mes).
CREATE TABLE avisos_enviados (
  clave TEXT PRIMARY KEY,
  enviado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Qué avisos están activos ('1' sí, '0' no).
INSERT OR IGNORE INTO ajustes (clave, valor) VALUES
  ('aviso_fijos', '1'),
  ('aviso_presupuesto', '1'),
  ('aviso_noche', '1'),
  ('aviso_semanal', '1');
