<?php
class GhostModel
{
    private ?PDO $pdo;
    private string $fallbackFile;
    private static bool $tableChecked = false;

    public function __construct(?PDO $pdo)
    {
        $this->pdo = $pdo;
        $this->fallbackFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'zebubattle_ghosts.json';
    }

    public function listGhostSummaries(int $limit = 7): array
    {
        $limit = max(1, min(15, $limit));
        if ($this->pdo !== null) {
            try {
                $this->ensureGhostTable();
                $stmt = $this->pdo->query("SELECT player_name, paleta_index, bull_type, score, UNIX_TIMESTAMP(updated_at) AS updated_ts FROM zb_ghosts ORDER BY updated_at DESC LIMIT {$limit}");
                return $stmt->fetchAll();
            } catch (Throwable $e) { }
        }
        if (!is_file($this->fallbackFile)) return [];
        $list = json_decode((string)@file_get_contents($this->fallbackFile), true);
        if (!is_array($list)) return [];
        return array_map(fn($g) => [
            'player_name'  => (string)($g['player_name'] ?? 'Boi'),
            'paleta_index' => (int)($g['paleta_index'] ?? 0),
            'bull_type'    => (string)($g['bull_type'] ?? 'nelore'),
            'score'        => (int)($g['score'] ?? 0),
        ], array_slice($list, 0, $limit));
    }

    public function getGhosts(int $limit = 7, string $excludeName = ''): array
    {
        $limit = max(1, min(15, $limit));
        $excludeName = trim($excludeName);
        if ($this->pdo !== null) {
            try {
                $this->ensureGhostTable();
                if ($excludeName !== '') {
                    $stmt = $this->pdo->prepare("SELECT player_name, paleta_index, bull_type, score, frames_json FROM zb_ghosts WHERE player_name <> :ex ORDER BY updated_at DESC LIMIT {$limit}");
                    $stmt->execute([':ex' => $excludeName]);
                } else {
                    $stmt = $this->pdo->query("SELECT player_name, paleta_index, bull_type, score, frames_json FROM zb_ghosts ORDER BY updated_at DESC LIMIT {$limit}");
                }
                $out = [];
                foreach ($stmt->fetchAll() as $r) {
                    $frames = json_decode((string)$r['frames_json'], true);
                    if (!is_array($frames) || count($frames) < 4) continue;
                    $out[] = [
                        'player_name'  => (string)$r['player_name'],
                        'paleta_index' => (int)$r['paleta_index'],
                        'bull_type'    => (string)$r['bull_type'],
                        'score'        => (int)$r['score'],
                        'frames'       => $frames,
                    ];
                }
                return $out;
            } catch (Throwable $e) { }
        }
        if (!is_file($this->fallbackFile)) return [];
        $list = json_decode((string)@file_get_contents($this->fallbackFile), true);
        if (!is_array($list)) return [];
        return array_slice(array_values(array_filter($list, fn($g) => ($g['player_name'] ?? '') !== $excludeName)), 0, $limit);
    }

    public function saveGhost(string $name, int $paleta, string $bullType, int $score, array $frames): bool
    {
        $name = mb_substr(trim(strip_tags($name)), 0, 15, 'UTF-8');
        if ($name === '' || count($frames) < 8) return false;
        $paleta = max(0, min(6, $paleta));
        if (!in_array($bullType, ['nelore', 'bufalo', 'rodeio', 'vaidoso'], true)) $bullType = 'nelore';
        $score = max(0, min(999999, $score));

        $cleanFrames = [];
        foreach (array_slice($frames, 0, 380) as $f) {
            if (!is_array($f) || count($f) < 3) continue;
            $cleanFrames[] = [
                max(0, (int)$f[0]), max(0, min(960, (int)$f[1])), max(50, min(380, (int)$f[2])),
                !empty($f[3]) ? 1 : 0, !empty($f[4]) ? 1 : 0, !empty($f[5]) ? 1 : 0, max(0, (int)($f[6] ?? 0)),
            ];
        }
        if (count($cleanFrames) < 8) return false;
        $json = json_encode($cleanFrames);
        if (!$json || strlen($json) > 32000) return false;

        if ($this->pdo !== null) {
            try {
                $this->ensureGhostTable();
                $stmt = $this->pdo->prepare("INSERT INTO zb_ghosts (player_name, paleta_index, bull_type, score, frames_json) VALUES (:name, :pal, :bt, :score, :frames) ON DUPLICATE KEY UPDATE paleta_index = VALUES(paleta_index), bull_type = VALUES(bull_type), score = GREATEST(score, VALUES(score)), frames_json = VALUES(frames_json), updated_at = CURRENT_TIMESTAMP");
                return $stmt->execute([':name' => $name, ':pal' => $paleta, ':bt' => $bullType, ':score' => $score, ':frames' => $json]);
            } catch (Throwable $e) { }
        }
        $list = is_file($this->fallbackFile) ? (json_decode((string)@file_get_contents($this->fallbackFile), true) ?: []) : [];
        $list = array_values(array_filter($list, fn($g) => ($g['player_name'] ?? '') !== $name));
        array_unshift($list, ['player_name' => $name, 'paleta_index' => $paleta, 'bull_type' => $bullType, 'score' => $score, 'frames' => $cleanFrames]);
        return @file_put_contents($this->fallbackFile, json_encode(array_slice($list, 0, 12))) !== false;
    }

    private function ensureGhostTable(): void
    {
        if (self::$tableChecked || $this->pdo === null) return;
        self::$tableChecked = true;
        $this->pdo->exec("CREATE TABLE IF NOT EXISTS `zb_ghosts` (`id` INT UNSIGNED NOT NULL AUTO_INCREMENT, `player_name` VARCHAR(20) NOT NULL, `paleta_index` TINYINT UNSIGNED NOT NULL DEFAULT 0, `bull_type` VARCHAR(16) NOT NULL DEFAULT 'nelore', `score` INT UNSIGNED NOT NULL DEFAULT 0, `frames_json` MEDIUMTEXT NOT NULL, `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (`id`), UNIQUE KEY `uniq_ghost_player` (`player_name`), KEY `idx_ghost_updated` (`updated_at` DESC)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    }
}
