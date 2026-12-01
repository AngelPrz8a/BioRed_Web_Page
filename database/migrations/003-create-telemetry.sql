CREATE TABLE IF NOT EXISTS readings (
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

CREATE TABLE IF NOT EXISTS temperature_readings (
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

CREATE TABLE IF NOT EXISTS humidity_readings (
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

CREATE TABLE IF NOT EXISTS light_readings (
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

CREATE TABLE IF NOT EXISTS gas_readings (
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

CREATE TABLE IF NOT EXISTS gas_estimates (
  reading_id BIGINT UNSIGNED NOT NULL,
  gas ENUM('CO2','CO','NH3','ALCOHOL','TOLUENE','ACETONE') NOT NULL,
  ppm DECIMAL(10,2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reading_id, gas),
  CONSTRAINT fk_gas_estimates_reading FOREIGN KEY (reading_id) REFERENCES gas_readings (reading_id),
  CONSTRAINT chk_gas_estimates_ppm CHECK (ppm >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audio_readings (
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
