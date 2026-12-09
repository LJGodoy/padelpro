-- Cada circuito es de un solo tipo (femenino, masculino o mixto): sus torneos lo heredan y su
-- ranking anual es uno solo. Pedido del 9/12/2026.
ALTER TABLE circuitos ADD COLUMN tipo tipo_torneo;

-- Cada circuito que ya existe queda con el tipo de la mayoría de sus torneos (en un empate, el
-- primero del enum). Sin torneos, masculino.
UPDATE circuitos c
SET tipo = COALESCE(
  (SELECT t.tipo FROM torneos t WHERE t.circuito_id = c.id
   GROUP BY t.tipo ORDER BY COUNT(*) DESC, t.tipo LIMIT 1),
  'MASCULINO');

-- Los torneos de otro tipo pasan a un circuito nuevo por tipo, con el mismo dueño y la misma
-- categoría, y se llevan sus puntos (puntajes cuelga del torneo). El circuito original conserva
-- su nombre y su dirección pública; el nuevo suma el tipo al final de los dos.
WITH nuevos AS (
  INSERT INTO circuitos (dueno_id, nombre, slug, tipo_categoria, valor_categoria, tipo, creado_en)
  SELECT DISTINCT c.dueno_id,
         left(c.nombre, 89) || ' ' || CASE t.tipo WHEN 'FEMENINO' THEN 'Femenino'
                                                 WHEN 'MASCULINO' THEN 'Masculino'
                                                 ELSE 'Mixto' END,
         left(c.slug, 108) || '-' || lower(t.tipo::text),
         c.tipo_categoria, c.valor_categoria, t.tipo, c.creado_en
  FROM circuitos c
  JOIN torneos t ON t.circuito_id = c.id AND t.tipo <> c.tipo
  RETURNING id, slug
)
UPDATE torneos t
SET circuito_id = n.id
FROM circuitos c, nuevos n
WHERE t.circuito_id = c.id
  AND t.tipo <> c.tipo
  AND n.slug = left(c.slug, 108) || '-' || lower(t.tipo::text);

ALTER TABLE circuitos ALTER COLUMN tipo SET NOT NULL;

-- Un torneo siempre es del tipo de su circuito.
ALTER TABLE circuitos ADD CONSTRAINT ux_circuitos_id_tipo UNIQUE (id, tipo);
ALTER TABLE torneos ADD CONSTRAINT fk_torneos_circuito_tipo
  FOREIGN KEY (circuito_id, tipo) REFERENCES circuitos (id, tipo);
