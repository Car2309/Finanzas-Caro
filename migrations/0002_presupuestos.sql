-- Presupuesto mensual explícito por categoría (lo pone el usuario desde la app).
-- NULL = automático: lo planeado en los fijos del mes, o el monto por periodo / meses del periodo.
ALTER TABLE categorias ADD COLUMN presupuesto INTEGER CHECK (presupuesto IS NULL OR presupuesto >= 0);

-- Porcentaje del presupuesto desde el que la app avisa "cerca del límite".
INSERT OR IGNORE INTO ajustes (clave, valor) VALUES ('alerta_pct', '80');
