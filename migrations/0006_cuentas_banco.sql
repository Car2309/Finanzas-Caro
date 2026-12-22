-- Banco y últimos dígitos de cada cuenta o tarjeta (solo para reconocerla; nunca el número completo).
ALTER TABLE cuentas ADD COLUMN banco TEXT;
ALTER TABLE cuentas ADD COLUMN ultimos TEXT;
