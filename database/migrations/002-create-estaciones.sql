CREATE TABLE IF NOT EXISTS estaciones (
  id_estacion INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_modulo INT UNSIGNED NOT NULL,
  device_uid CHAR(17) NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  location_detail VARCHAR(255) NULL,
  ip_address VARCHAR(45) NULL,
  fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_modificacion DATETIME NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_estacion),
  UNIQUE KEY uk_estaciones_modulo (id_modulo),
  UNIQUE KEY uk_estaciones_device_uid (device_uid),
  CONSTRAINT fk_estaciones_modulo
    FOREIGN KEY (id_modulo) REFERENCES modulos (id_modulo)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT ck_estaciones_device_uid
    CHECK (REGEXP_LIKE(device_uid, '^([0-9A-F]{2}:){5}[0-9A-F]{2}$', 'c'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
