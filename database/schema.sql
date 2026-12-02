-- Reinicio destructivo del esquema de BioRed.
-- Este archivo elimina y vuelve a crear las tablas de la aplicación.

SET FOREIGN_KEY_CHECKS = 0;

DROP EVENT IF EXISTS ev_caducar_accesos;
DROP VIEW IF EXISTS v_solicitudes_unificadas;
DROP VIEW IF EXISTS v_accesos_vigentes;

DROP TABLE IF EXISTS sesiones_app;
DROP TABLE IF EXISTS habilitaciones_creacion_grupos;
DROP TABLE IF EXISTS solicitudes_habilitacion_grupos;
DROP TABLE IF EXISTS accesos;
DROP TABLE IF EXISTS visualizacion;
DROP TABLE IF EXISTS gas_estimates;
DROP TABLE IF EXISTS audio_readings;
DROP TABLE IF EXISTS gas_readings;
DROP TABLE IF EXISTS light_readings;
DROP TABLE IF EXISTS humidity_readings;
DROP TABLE IF EXISTS temperature_readings;
DROP TABLE IF EXISTS readings;
DROP TABLE IF EXISTS estaciones;
DROP TABLE IF EXISTS grupo_usuarios;
DROP TABLE IF EXISTS solicitudes;
DROP TABLE IF EXISTS sensores;
DROP TABLE IF EXISTS modulos;
DROP TABLE IF EXISTS usuario_etiquetas;
DROP TABLE IF EXISTS etiquetas;
DROP TABLE IF EXISTS grupos;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS auditorias;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE usuarios (
  id_usuario INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(100) NOT NULL,
  correo VARCHAR(150) NOT NULL,
  contrasena_hash VARCHAR(255) NOT NULL,
  rol_global ENUM('administrador','usuario','coordinador') NOT NULL DEFAULT 'usuario',
  estado_cuenta ENUM('activa','inactiva','suspendida','pendiente') NOT NULL DEFAULT 'pendiente',
  fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario),
  UNIQUE KEY uk_usuarios_correo (correo),
  KEY idx_usuarios_rol_estado (rol_global, estado_cuenta)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE etiquetas (
  id_etiqueta INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(100) NOT NULL,
  estado ENUM('activa','inactiva') NOT NULL DEFAULT 'activa',
  PRIMARY KEY (id_etiqueta),
  UNIQUE KEY uk_etiquetas_nombre (nombre),
  KEY idx_etiquetas_estado (estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE usuario_etiquetas (
  id_usuario INT UNSIGNED NOT NULL,
  id_etiqueta INT UNSIGNED NOT NULL,
  asignado_por INT UNSIGNED NULL,
  fecha_asignacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario, id_etiqueta),
  KEY idx_usuario_etiquetas_etiqueta (id_etiqueta),
  CONSTRAINT fk_usuario_etiquetas_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_usuario_etiquetas_etiqueta
    FOREIGN KEY (id_etiqueta) REFERENCES etiquetas (id_etiqueta)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_usuario_etiquetas_asignador
    FOREIGN KEY (asignado_por) REFERENCES usuarios (id_usuario)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE grupos (
  id_grupo INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(100) NOT NULL,
  descripcion TEXT NULL,
  visibilidad ENUM('publico','privado') NOT NULL DEFAULT 'privado',
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_grupo),
  UNIQUE KEY uk_grupos_nombre (nombre),
  KEY idx_grupos_visibilidad_nombre (visibilidad, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE modulos (
  id_modulo INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_propietario INT UNSIGNED NOT NULL,
  id_grupo INT UNSIGNED NULL,
  nombre VARCHAR(100) NOT NULL DEFAULT 'Módulo sin nombre',
  descripcion TEXT NULL,
  visibilidad ENUM('publico','identificados','grupo','privado') NOT NULL DEFAULT 'privado',
  fecha_modificacion DATETIME NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  modificado_por INT UNSIGNED NULL,
  PRIMARY KEY (id_modulo),
  KEY idx_modulos_propietario (id_propietario),
  KEY idx_modulos_grupo_visibilidad (id_grupo, visibilidad),
  CONSTRAINT fk_modulos_propietario
    FOREIGN KEY (id_propietario) REFERENCES usuarios (id_usuario)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_modulos_grupo
    FOREIGN KEY (id_grupo) REFERENCES grupos (id_grupo),
  CONSTRAINT fk_modulos_modificador
    FOREIGN KEY (modificado_por) REFERENCES usuarios (id_usuario)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT ck_modulos_visibilidad_grupo
    CHECK (visibilidad <> 'grupo' OR id_grupo IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE estaciones (
  id_estacion INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_modulo INT UNSIGNED NOT NULL,
  device_uid CHAR(17) NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  location_detail VARCHAR(255) NULL,
  ip_address VARCHAR(45) NULL,
  device_api_key_hash CHAR(64) NULL,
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

CREATE TABLE solicitudes (
  id_solicitud INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_solicitante INT UNSIGNED NOT NULL,
  id_responsable INT UNSIGNED NULL,
  tipo ENUM(
    'acceso_modulo',
    'ingreso_grupo',
    'cambio_rol_grupo',
    'cambio_rol_global'
  ) NOT NULL,
  id_modulo INT UNSIGNED NULL,
  id_grupo INT UNSIGNED NULL,
  rol_solicitado ENUM('miembro','coordinador') NULL,
  nivel_acceso_solicitado ENUM('lectura','escritura') NULL,
  estado ENUM('pendiente','aprobada','rechazada','cancelada') NOT NULL DEFAULT 'pendiente',
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_resolucion DATETIME NULL,
  justificacion_solicitante TEXT NULL,
  respuesta_resolucion TEXT NULL,
  destino_pendiente BIGINT UNSIGNED
    GENERATED ALWAYS AS (COALESCE(id_grupo, id_modulo, 0)) STORED,
  pendiente_flag TINYINT UNSIGNED
    GENERATED ALWAYS AS (IF(estado = 'pendiente', 1, NULL)) STORED,
  PRIMARY KEY (id_solicitud),
  UNIQUE KEY uk_solicitudes_pendientes (
    id_solicitante, tipo, destino_pendiente, pendiente_flag
  ),
  KEY idx_solicitudes_solicitante_fecha (id_solicitante, fecha_creacion),
  KEY idx_solicitudes_responsable_estado (id_responsable, estado),
  KEY idx_solicitudes_grupo_estado_fecha (id_grupo, estado, fecha_creacion),
  KEY idx_solicitudes_modulo_estado_fecha (id_modulo, estado, fecha_creacion),
  CONSTRAINT fk_solicitudes_solicitante
    FOREIGN KEY (id_solicitante) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_solicitudes_responsable
    FOREIGN KEY (id_responsable) REFERENCES usuarios (id_usuario)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_solicitudes_modulo
    FOREIGN KEY (id_modulo) REFERENCES modulos (id_modulo),
  CONSTRAINT fk_solicitudes_grupo
    FOREIGN KEY (id_grupo) REFERENCES grupos (id_grupo),
  CONSTRAINT ck_solicitudes_destino CHECK (
    (tipo = 'acceso_modulo'
      AND id_modulo IS NOT NULL AND nivel_acceso_solicitado IS NOT NULL
      AND id_grupo IS NULL AND rol_solicitado IS NULL)
    OR
    (tipo IN ('ingreso_grupo','cambio_rol_grupo')
      AND id_grupo IS NOT NULL AND rol_solicitado IS NOT NULL
      AND id_modulo IS NULL AND nivel_acceso_solicitado IS NULL)
    OR
    (tipo = 'cambio_rol_global'
      AND id_modulo IS NULL AND id_grupo IS NULL
      AND rol_solicitado = 'coordinador'
      AND nivel_acceso_solicitado IS NULL)
  ),
  CONSTRAINT ck_solicitudes_resolucion CHECK (
    (estado = 'pendiente' AND fecha_resolucion IS NULL)
    OR (estado <> 'pendiente' AND fecha_resolucion IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE grupo_usuarios (
  id_grupo_usuarios INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL,
  id_grupo INT UNSIGNED NOT NULL,
  id_solicitud_origen INT UNSIGNED NULL,
  estado ENUM('activo','inactivo','pendiente') NOT NULL DEFAULT 'activo',
  rol_grupo ENUM('miembro','coordinador') NOT NULL DEFAULT 'miembro',
  fecha_ingreso DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_modificacion DATETIME NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_grupo_usuarios),
  UNIQUE KEY uk_grupo_usuarios_usuario_grupo (id_usuario, id_grupo),
  KEY idx_grupo_usuarios_grupo_estado_rol (id_grupo, estado, rol_grupo),
  CONSTRAINT fk_grupo_usuarios_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_grupo_usuarios_grupo
    FOREIGN KEY (id_grupo) REFERENCES grupos (id_grupo)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_grupo_usuarios_solicitud
    FOREIGN KEY (id_solicitud_origen) REFERENCES solicitudes (id_solicitud)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sensores (
  id_sensor INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_modulo INT UNSIGNED NOT NULL,
  tipo VARCHAR(50) NOT NULL,
  alias VARCHAR(100) NULL,
  PRIMARY KEY (id_sensor),
  KEY idx_sensores_modulo (id_modulo),
  CONSTRAINT fk_sensores_modulo
    FOREIGN KEY (id_modulo) REFERENCES modulos (id_modulo)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE readings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  station_id INT UNSIGNED NOT NULL,
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_uptime_s BIGINT UNSIGNED NULL,
  firmware_version VARCHAR(20) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_readings_station_time (station_id, received_at),
  CONSTRAINT fk_readings_station FOREIGN KEY (station_id) REFERENCES estaciones (id_estacion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE temperature_readings (
  reading_id BIGINT UNSIGNED NOT NULL,
  sensor_id INT UNSIGNED NOT NULL,
  value_c DECIMAL(4,1) NULL,
  is_valid BOOLEAN NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reading_id),
  KEY idx_temperature_sensor (sensor_id),
  CONSTRAINT fk_temperature_reading FOREIGN KEY (reading_id) REFERENCES readings (id),
  CONSTRAINT fk_temperature_sensor FOREIGN KEY (sensor_id) REFERENCES sensores (id_sensor),
  CONSTRAINT chk_temperature_value CHECK (
    (is_valid = 1 AND value_c IS NOT NULL AND value_c BETWEEN -40 AND 80)
    OR (is_valid = 0 AND value_c IS NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE humidity_readings (
  reading_id BIGINT UNSIGNED NOT NULL,
  sensor_id INT UNSIGNED NOT NULL,
  value_pct DECIMAL(4,1) NULL,
  is_valid BOOLEAN NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reading_id),
  KEY idx_humidity_sensor (sensor_id),
  CONSTRAINT fk_humidity_reading FOREIGN KEY (reading_id) REFERENCES readings (id),
  CONSTRAINT fk_humidity_sensor FOREIGN KEY (sensor_id) REFERENCES sensores (id_sensor),
  CONSTRAINT chk_humidity_value CHECK (
    (is_valid = 1 AND value_pct IS NOT NULL AND value_pct BETWEEN 0 AND 100)
    OR (is_valid = 0 AND value_pct IS NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE light_readings (
  reading_id BIGINT UNSIGNED NOT NULL,
  sensor_id INT UNSIGNED NOT NULL,
  raw_value SMALLINT UNSIGNED NOT NULL,
  percentage TINYINT UNSIGNED GENERATED ALWAYS AS (ROUND(raw_value * 100 / 4095)) STORED,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reading_id),
  KEY idx_light_sensor (sensor_id),
  CONSTRAINT fk_light_reading FOREIGN KEY (reading_id) REFERENCES readings (id),
  CONSTRAINT fk_light_sensor FOREIGN KEY (sensor_id) REFERENCES sensores (id_sensor),
  CONSTRAINT chk_light_raw CHECK (raw_value <= 4095)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE gas_readings (
  reading_id BIGINT UNSIGNED NOT NULL,
  sensor_id INT UNSIGNED NOT NULL,
  raw_value SMALLINT UNSIGNED NOT NULL,
  output_voltage DECIMAL(5,3) NOT NULL,
  rs_kohm DECIMAL(8,3) NULL,
  alarm_triggered BOOLEAN NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reading_id),
  KEY idx_gas_sensor (sensor_id),
  CONSTRAINT fk_gas_reading FOREIGN KEY (reading_id) REFERENCES readings (id),
  CONSTRAINT fk_gas_sensor FOREIGN KEY (sensor_id) REFERENCES sensores (id_sensor),
  CONSTRAINT chk_gas_raw CHECK (raw_value <= 4095),
  CONSTRAINT chk_gas_voltage CHECK (output_voltage BETWEEN 0 AND 5.5),
  CONSTRAINT chk_gas_rs CHECK (rs_kohm IS NULL OR rs_kohm >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE gas_estimates (
  reading_id BIGINT UNSIGNED NOT NULL,
  gas ENUM('CO2','CO','NH3','ALCOHOL','TOLUENE','ACETONE') NOT NULL,
  ppm DECIMAL(10,2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reading_id, gas),
  CONSTRAINT fk_gas_estimates_reading FOREIGN KEY (reading_id) REFERENCES gas_readings (reading_id),
  CONSTRAINT chk_gas_estimates_ppm CHECK (ppm >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audio_readings (
  reading_id BIGINT UNSIGNED NOT NULL,
  sensor_id INT UNSIGNED NOT NULL,
  rms_mv DECIMAL(7,2) NOT NULL,
  peak_to_peak_mv DECIMAL(7,2) NOT NULL,
  level_db DECIMAL(5,1) GENERATED ALWAYS AS (20 * LOG10(GREATEST(rms_mv, 0.1))) STORED,
  offset_mv DECIMAL(6,1) NOT NULL,
  sample_rate_hz SMALLINT UNSIGNED NOT NULL,
  is_valid BOOLEAN NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reading_id),
  KEY idx_audio_sensor (sensor_id),
  CONSTRAINT fk_audio_reading FOREIGN KEY (reading_id) REFERENCES readings (id),
  CONSTRAINT fk_audio_sensor FOREIGN KEY (sensor_id) REFERENCES sensores (id_sensor),
  CONSTRAINT chk_audio_values CHECK (
    rms_mv >= 0 AND peak_to_peak_mv >= 0 AND offset_mv >= 0
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE visualizacion (
  id_visualizacion INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_sensor INT UNSIGNED NOT NULL,
  id_usuario INT UNSIGNED NOT NULL,
  tipo VARCHAR(50) NOT NULL,
  configuracion JSON NULL,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_modificacion DATETIME NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_visualizacion),
  KEY idx_visualizacion_usuario (id_usuario),
  KEY idx_visualizacion_sensor (id_sensor),
  UNIQUE KEY uq_visualizacion_usuario_sensor (id_usuario, id_sensor),
  CONSTRAINT fk_visualizacion_sensor
    FOREIGN KEY (id_sensor) REFERENCES sensores (id_sensor)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_visualizacion_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE accesos (
  id_acceso INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_modulo INT UNSIGNED NOT NULL,
  id_usuario INT UNSIGNED NOT NULL,
  id_solicitud INT UNSIGNED NULL,
  nivel_acceso ENUM('lectura','escritura') NOT NULL DEFAULT 'lectura',
  estado ENUM('vigente','revocado','caducado') NOT NULL DEFAULT 'vigente',
  concedido_por INT UNSIGNED NULL,
  fecha_concesion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_expiracion DATETIME NULL,
  revocado_por INT UNSIGNED NULL,
  fecha_revocacion DATETIME NULL,
  motivo_revocacion TEXT NULL,
  vigente_flag TINYINT
    GENERATED ALWAYS AS (IF(estado = 'vigente', 1, NULL)) STORED,
  PRIMARY KEY (id_acceso),
  UNIQUE KEY uk_accesos_solicitud (id_solicitud),
  UNIQUE KEY uk_accesos_vigentes (id_modulo, id_usuario, vigente_flag),
  KEY idx_accesos_usuario_modulo (id_usuario, id_modulo),
  KEY idx_accesos_estado_expiracion (estado, fecha_expiracion),
  CONSTRAINT fk_accesos_modulo
    FOREIGN KEY (id_modulo) REFERENCES modulos (id_modulo)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_accesos_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_accesos_solicitud
    FOREIGN KEY (id_solicitud) REFERENCES solicitudes (id_solicitud)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_accesos_concedido_por
    FOREIGN KEY (concedido_por) REFERENCES usuarios (id_usuario)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_accesos_revocado_por
    FOREIGN KEY (revocado_por) REFERENCES usuarios (id_usuario)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT ck_accesos_revocacion
    CHECK (estado <> 'revocado' OR fecha_revocacion IS NOT NULL),
  CONSTRAINT ck_accesos_expiracion
    CHECK (fecha_expiracion IS NULL OR fecha_expiracion > fecha_concesion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auditorias (
  id_auditoria INT UNSIGNED NOT NULL AUTO_INCREMENT,
  entidad VARCHAR(100) NOT NULL,
  entidad_id INT UNSIGNED NOT NULL,
  accion ENUM('INSERT','UPDATE','DELETE') NOT NULL,
  campo VARCHAR(100) NULL,
  valor_anterior TEXT NULL,
  valor_nuevo TEXT NULL,
  usuario_id INT UNSIGNED NULL,
  id_grupo_contexto INT UNSIGNED NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_auditoria),
  KEY idx_auditorias_entidad_fecha (entidad, entidad_id, fecha),
  KEY idx_auditorias_usuario_fecha (usuario_id, fecha),
  KEY idx_auditorias_grupo_fecha (id_grupo_contexto, fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sesiones_app (
  id_sesion BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL,
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  creada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_en DATETIME NOT NULL,
  PRIMARY KEY (id_sesion),
  UNIQUE KEY uk_sesiones_app_token (token_hash),
  KEY idx_sesiones_app_usuario_expira (id_usuario, expira_en),
  KEY idx_sesiones_app_expira (expira_en),
  CONSTRAINT fk_sesiones_app_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
