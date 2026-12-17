CREATE TABLE IF NOT EXISTS `zb_ranking` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT, `player_name` VARCHAR(20) NOT NULL,
    `room_code` VARCHAR(40) NOT NULL DEFAULT 'sertao_oficial', `score` INT UNSIGNED NOT NULL DEFAULT 0,
    `knockouts` INT UNSIGNED NOT NULL DEFAULT 0, `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`), UNIQUE KEY `uniq_player_room` (`player_name`, `room_code`), KEY `idx_score` (`score` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `zb_rooms` (
    `room_code` VARCHAR(40) NOT NULL, `host_peer_id` VARCHAR(80) NOT NULL, `host_name` VARCHAR(20) NOT NULL,
    `host_ip` VARCHAR(45) NOT NULL DEFAULT '', `players_count` INT UNSIGNED NOT NULL DEFAULT 1,
    `is_public` TINYINT(1) NOT NULL DEFAULT 1, `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`room_code`), KEY `idx_updated` (`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `zb_signal` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT, `room_code` VARCHAR(40) NOT NULL, `from_id` VARCHAR(40) NOT NULL,
    `to_id` VARCHAR(40) NOT NULL, `type` VARCHAR(16) NOT NULL, `sdp` MEDIUMTEXT NOT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`), KEY `idx_signal_target` (`room_code`, `to_id`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `zb_relay` (
    `room_code` VARCHAR(40) NOT NULL, `sender_id` VARCHAR(40) NOT NULL, `is_host` TINYINT(1) NOT NULL DEFAULT 0,
    `payload` MEDIUMTEXT NOT NULL, `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`room_code`, `sender_id`), KEY `idx_relay_updated` (`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `zb_ghosts` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT, `player_name` VARCHAR(20) NOT NULL,
    `paleta_index` TINYINT UNSIGNED NOT NULL DEFAULT 0, `bull_type` VARCHAR(16) NOT NULL DEFAULT 'nelore',
    `score` INT UNSIGNED NOT NULL DEFAULT 0, `frames_json` MEDIUMTEXT NOT NULL,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`), UNIQUE KEY `uniq_ghost_player` (`player_name`), KEY `idx_ghost_updated` (`updated_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `zb_ranking` (`player_name`, `room_code`, `score`, `knockouts`) VALUES
('Boi Bandido', 'sertao_oficial', 1850, 4), ('Nelore Brabo', 'sertao_oficial', 1420, 2), ('Caracu Moleza', 'sertao_oficial', 980, 1);
