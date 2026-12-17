<?php
class RankingModel
{
    private ?PDO $pdo;
    private string $fallbackFile;
    public function __construct(?PDO $pdo) { $this->pdo = $pdo; $this->fallbackFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'zebubattle_ranking.json'; }

    public function getTop(int $limit = 15, ?string $roomCode = null): array
    {
        $limit = max(1, min(50, $limit));
        if ($this->pdo !== null) {
            try {
                if ($roomCode !== null && $roomCode !== '') {
                    $stmt = $this->pdo->prepare("SELECT player_name AS nome, MAX(score) AS pontuacao, SUM(knockouts) AS nocautes, room_code FROM zb_ranking WHERE room_code = :room GROUP BY player_name, room_code ORDER BY pontuacao DESC LIMIT {$limit}");
                    $stmt->execute([':room' => $roomCode]);
                } else {
                    $stmt = $this->pdo->query("SELECT player_name AS nome, MAX(score) AS pontuacao, MAX(knockouts) AS nocautes FROM zb_ranking GROUP BY player_name ORDER BY pontuacao DESC LIMIT {$limit}");
                }
                $rows = $stmt->fetchAll();
                foreach ($rows as &$r) { $r['pontuacao'] = (int)$r['pontuacao']; $r['nocautes'] = (int)($r['nocautes'] ?? 0); }
                return $rows;
            } catch (Throwable $e) { }
        }
        return $this->readFallback($limit);
    }

    public function saveScore(string $playerName, int $score, string $roomCode = 'sertao_oficial', int $knockouts = 0): bool
    {
        $playerName = trim(strip_tags($playerName));
        if ($playerName === '' || $score <= 0) return false;
        $playerName = mb_substr($playerName, 0, 15, 'UTF-8');
        $roomCode = preg_replace('/[^a-zA-Z0-9_-]/', '', $roomCode) ?: 'sertao_oficial';
        $score = min($score, 999999); $knockouts = max(0, min($knockouts, 9999));

        if ($this->pdo !== null) {
            try {
                $stmt = $this->pdo->prepare("INSERT INTO zb_ranking (player_name, room_code, score, knockouts) VALUES (:name, :room, :score, :ko) ON DUPLICATE KEY UPDATE score = GREATEST(score, VALUES(score)), knockouts = GREATEST(knockouts, VALUES(knockouts)), updated_at = CURRENT_TIMESTAMP");
                return $stmt->execute([':name' => $playerName, ':room' => $roomCode, ':score' => $score, ':ko' => $knockouts]);
            } catch (Throwable $e) { }
        }
        return $this->writeFallback($playerName, $score, $knockouts);
    }

    private function readFallback(int $limit): array
    {
        $def = [['nome' => 'Boi Bandido', 'pontuacao' => 1850, 'nocautes' => 4], ['nome' => 'Nelore Brabo', 'pontuacao' => 1420, 'nocautes' => 2], ['nome' => 'Caracu Moleza', 'pontuacao' => 980, 'nocautes' => 1]];
        if (!is_file($this->fallbackFile)) return array_slice($def, 0, $limit);
        $data = json_decode((string)@file_get_contents($this->fallbackFile), true);
        if (!is_array($data) || empty($data)) return array_slice($def, 0, $limit);
        usort($data, fn($a, $b) => ($b['pontuacao'] ?? 0) <=> ($a['pontuacao'] ?? 0));
        return array_slice($data, 0, $limit);
    }

    private function writeFallback(string $name, int $score, int $knockouts): bool
    {
        $list = $this->readFallback(30); $found = false;
        foreach ($list as &$item) {
            if (($item['nome'] ?? '') === $name) {
                $item['pontuacao'] = max((int)$item['pontuacao'], $score); $item['nocautes'] = max((int)($item['nocautes'] ?? 0), $knockouts); $found = true; break;
            }
        }
        if (!$found) $list[] = ['nome' => $name, 'pontuacao' => $score, 'nocautes' => $knockouts];
        usort($list, fn($a, $b) => ($b['pontuacao'] ?? 0) <=> ($a['pontuacao'] ?? 0));
        return @file_put_contents($this->fallbackFile, json_encode(array_slice($list, 0, 30))) !== false;
    }
}
