-- Cuentas de demostración (P-14): con valor, la cuenta y todos sus datos se borran pasada esa fecha.
ALTER TABLE usuarios ADD COLUMN demo_hasta TIMESTAMPTZ;
