-- Vistas y tareas programadas de BioRed.

CREATE OR REPLACE VIEW v_accesos_vigentes AS
SELECT a.*
FROM accesos AS a
WHERE a.estado = 'vigente'
  AND (a.fecha_expiracion IS NULL OR a.fecha_expiracion > CURRENT_TIMESTAMP);

DROP EVENT IF EXISTS ev_caducar_accesos;

CREATE EVENT ev_caducar_accesos
  ON SCHEDULE EVERY 1 HOUR
  DO
    UPDATE accesos
       SET estado = 'caducado'
     WHERE estado = 'vigente'
       AND fecha_expiracion IS NOT NULL
       AND fecha_expiracion <= CURRENT_TIMESTAMP;
