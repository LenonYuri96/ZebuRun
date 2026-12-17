<?php
class RoomModel
{
    private ?PDO $pdo;
    private int $ttl;
    private string $fallbackFile;
    private string $relayFallbackFile;
    private string $signalFallbackFile;
    private static bool $relayTableChecked = false;
    private static bool $signalTableChecked = false;
    private static bool $hostIpColChecked = false;

    public function __construct(?PDO $pdo, int $ttlSeconds = 35)
    {
        $this->pdo = $pdo; $this->ttl = max(15, $ttlSeconds);
        $this->fallbackFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'zebubattle_rooms.json';
        $this->relayFallbackFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'zebubattle_relay.json';
        $this->signalFallbackFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'zebubattle_signal.json';
    }

    public function listPublicRooms(): array
    {
        if ($this->pdo !== null) {
            try {
                $this->cleanupExpiredDb();
                return $this->pdo->query("SELECT room_code, host_name, players_count, UNIX_TIMESTAMP(updated_at) AS updated_ts FROM zb_rooms WHERE is_public = 1 ORDER BY players_count DESC, updated_at DESC LIMIT 12")->fetchAll();
            } catch (Throwable $e) { }
        }
        $out = [];
        foreach ($this->readFallbackRooms() as $code => $r) {
            if (!empty($r['is_public'])) $out[] = ['room_code' => $code, 'host_name' => $r['host_name'], 'players_count' => (int)$r['players_count'], 'updated_ts' => (int)$r['updated_ts']];
        }
        return $out;
    }

    public function joinOrHost(string $roomCode, string $peerId, string $playerName, bool $isPublic = true, bool $preferHost = false, string $clientIp = ''): array
    {
        $roomCode = $this->sanitizeRoom($roomCode);
        $peerId = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', $peerId), 0, 75);
        $playerName = mb_substr(trim(strip_tags($playerName)) ?: 'Boi', 0, 15, 'UTF-8');
        $clientIp = substr(trim($clientIp), 0, 45);

        if ($this->pdo !== null) {
            try {
                $this->ensureHostIpColumn(); $this->cleanupExpiredDb();
                $stmt = $this->pdo->prepare("SELECT room_code, host_peer_id, host_name, host_ip, players_count FROM zb_rooms WHERE room_code = :room LIMIT 1");
                $stmt->execute([':room' => $roomCode]); $existing = $stmt->fetch();
                if (!$existing || $existing['host_peer_id'] === $peerId || $preferHost) {
                    $up = $this->pdo->prepare("INSERT INTO zb_rooms (room_code, host_peer_id, host_name, host_ip, players_count, is_public) VALUES (:room, :peer, :name, :ip, 1, :pub) ON DUPLICATE KEY UPDATE host_peer_id = VALUES(host_peer_id), host_name = VALUES(host_name), host_ip = VALUES(host_ip), is_public = VALUES(is_public), updated_at = CURRENT_TIMESTAMP");
                    $up->execute([':room' => $roomCode, ':peer' => $peerId, ':name' => $playerName, ':ip' => $clientIp, ':pub' => $isPublic ? 1 : 0]);
                    return ['role' => 'host', 'room_code' => $roomCode, 'host_peer_id' => $peerId, 'host_name' => $playerName, 'same_network' => true, 'db_mode' => 'mysql'];
                }
                $hostIp = (string)($existing['host_ip'] ?? '');
                return ['role' => 'client', 'room_code' => $roomCode, 'host_peer_id' => $existing['host_peer_id'], 'host_name' => $existing['host_name'], 'same_network' => ($clientIp !== '' && $hostIp !== '' && $clientIp === $hostIp), 'db_mode' => 'mysql'];
            } catch (Throwable $e) { }
        }
        $rooms = $this->readFallbackRooms();
        if (!isset($rooms[$roomCode]) || $rooms[$roomCode]['host_peer_id'] === $peerId || $preferHost) {
            $rooms[$roomCode] = ['host_peer_id' => $peerId, 'host_name' => $playerName, 'host_ip' => $clientIp, 'players_count' => 1, 'is_public' => $isPublic ? 1 : 0, 'updated_ts' => time()];
            $this->writeFallbackRooms($rooms);
            return ['role' => 'host', 'room_code' => $roomCode, 'host_peer_id' => $peerId, 'host_name' => $playerName, 'same_network' => true, 'db_mode' => 'fallback'];
        }
        $hostIp = (string)($rooms[$roomCode]['host_ip'] ?? '');
        return ['role' => 'client', 'room_code' => $roomCode, 'host_peer_id' => $rooms[$roomCode]['host_peer_id'], 'host_name' => $rooms[$roomCode]['host_name'], 'same_network' => ($clientIp !== '' && $hostIp !== '' && $clientIp === $hostIp), 'db_mode' => 'fallback'];
    }

    public function heartbeat(string $roomCode, string $peerId, int $playersCount): bool
    {
        $roomCode = $this->sanitizeRoom($roomCode); $playersCount = max(0, min(100, $playersCount));
        if ($this->pdo !== null) {
            try {
                $stmt = $this->pdo->prepare("UPDATE zb_rooms SET players_count = :cnt, updated_at = CURRENT_TIMESTAMP WHERE room_code = :room AND host_peer_id = :peer");
                $stmt->execute([':cnt' => $playersCount, ':room' => $roomCode, ':peer' => $peerId]);
                return $stmt->rowCount() > 0;
            } catch (Throwable $e) { }
        }
        $rooms = $this->readFallbackRooms();
        if (isset($rooms[$roomCode]) && $rooms[$roomCode]['host_peer_id'] === $peerId) {
            $rooms[$roomCode]['players_count'] = $playersCount; $rooms[$roomCode]['updated_ts'] = time(); $this->writeFallbackRooms($rooms); return true;
        }
        return false;
    }

    public function claimHost(string $roomCode, string $oldHostPeerId, string $newHostPeerId, string $hostName, string $clientIp = ''): array
    {
        $roomCode = $this->sanitizeRoom($roomCode);
        $newHostPeerId = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', $newHostPeerId), 0, 75);
        $hostName = mb_substr(trim(strip_tags($hostName)) ?: 'Boi', 0, 15, 'UTF-8');
        $clientIp = substr(trim($clientIp), 0, 45);
        if ($this->pdo !== null) {
            try {
                $this->ensureHostIpColumn(); $this->cleanupExpiredDb();
                $stmt = $this->pdo->prepare("SELECT host_peer_id, host_name, host_ip FROM zb_rooms WHERE room_code = :room LIMIT 1");
                $stmt->execute([':room' => $roomCode]); $existing = $stmt->fetch();
                if (!$existing || $existing['host_peer_id'] === $oldHostPeerId) {
                    $up = $this->pdo->prepare("INSERT INTO zb_rooms (room_code, host_peer_id, host_name, host_ip, players_count, is_public) VALUES (:room, :new_peer, :name, :ip, 1, 1) ON DUPLICATE KEY UPDATE host_peer_id = VALUES(host_peer_id), host_name = VALUES(host_name), host_ip = VALUES(host_ip), updated_at = CURRENT_TIMESTAMP");
                    $up->execute([':room' => $roomCode, ':new_peer' => $newHostPeerId, ':name' => $hostName, ':ip' => $clientIp]);
                    return ['role' => 'host', 'room_code' => $roomCode, 'host_peer_id' => $newHostPeerId, 'same_network' => true];
                }
                $hostIp = (string)($existing['host_ip'] ?? '');
                return ['role' => 'client', 'room_code' => $roomCode, 'host_peer_id' => $existing['host_peer_id'], 'same_network' => ($clientIp !== '' && $hostIp !== '' && $clientIp === $hostIp)];
            } catch (Throwable $e) { }
        }
        $rooms = $this->readFallbackRooms();
        if (!isset($rooms[$roomCode]) || $rooms[$roomCode]['host_peer_id'] === $oldHostPeerId) {
            $rooms[$roomCode] = ['host_peer_id' => $newHostPeerId, 'host_name' => $hostName, 'host_ip' => $clientIp, 'players_count' => 1, 'is_public' => 1, 'updated_ts' => time()];
            $this->writeFallbackRooms($rooms);
            return ['role' => 'host', 'room_code' => $roomCode, 'host_peer_id' => $newHostPeerId, 'same_network' => true];
        }
        $hostIp = (string)($rooms[$roomCode]['host_ip'] ?? '');
        return ['role' => 'client', 'room_code' => $roomCode, 'host_peer_id' => $rooms[$roomCode]['host_peer_id'], 'same_network' => ($clientIp !== '' && $hostIp !== '' && $clientIp === $hostIp)];
    }

    public function signalSend(string $roomCode, string $fromId, string $toId, string $type, string $sdp): bool
    {
        $roomCode = $this->sanitizeRoom($roomCode);
        $fromId = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', $fromId), 0, 40);
        $toId = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', $toId), 0, 40);
        $type = in_array($type, ['offer', 'answer'], true) ? $type : 'offer';
        if ($fromId === '' || $toId === '' || $sdp === '') return false;
        if ($this->pdo !== null) {
            try {
                $this->ensureSignalTable();
                if (mt_rand(1, 15) === 1) $this->pdo->exec("DELETE FROM zb_signal WHERE created_at < (NOW() - INTERVAL 25 SECOND)");
                $this->pdo->prepare("DELETE FROM zb_signal WHERE room_code = :room AND from_id = :from AND to_id = :to AND type = :type")->execute([':room' => $roomCode, ':from' => $fromId, ':to' => $toId, ':type' => $type]);
                return $this->pdo->prepare("INSERT INTO zb_signal (room_code, from_id, to_id, type, sdp) VALUES (:room, :from, :to, :type, :sdp)")->execute([':room' => $roomCode, ':from' => $fromId, ':to' => $toId, ':type' => $type, ':sdp' => $sdp]);
            } catch (Throwable $e) { }
        }
        $all = is_file($this->signalFallbackFile) ? (json_decode((string)@file_get_contents($this->signalFallbackFile), true) ?: []) : [];
        $now = time(); $all = array_values(array_filter($all, fn($s) => ($now - (int)($s['ts'] ?? 0)) <= 25));
        $all[] = ['id' => (int)(microtime(true) * 10000), 'room_code' => $roomCode, 'from_id' => $fromId, 'to_id' => $toId, 'type' => $type, 'sdp' => $sdp, 'ts' => $now];
        return @file_put_contents($this->signalFallbackFile, json_encode($all)) !== false;
    }

    public function signalPoll(string $roomCode, string $toId, int $afterId = 0): array
    {
        $roomCode = $this->sanitizeRoom($roomCode); $toId = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', $toId), 0, 40);
        if ($toId === '') return [];
        if ($this->pdo !== null) {
            try {
                $this->ensureSignalTable();
                $sel = $this->pdo->prepare("SELECT id, from_id, type, sdp FROM zb_signal WHERE room_code = :room AND to_id = :to AND id > :after AND created_at >= (NOW() - INTERVAL 25 SECOND) ORDER BY id ASC LIMIT 20");
                $sel->execute([':room' => $roomCode, ':to' => $toId, ':after' => $afterId]);
                $rows = $sel->fetchAll();
                if (!empty($rows)) $this->pdo->exec("DELETE FROM zb_signal WHERE id IN (" . implode(',', array_map(fn($r) => (int)$r['id'], $rows)) . ")");
                return $rows;
            } catch (Throwable $e) { }
        }
        $all = is_file($this->signalFallbackFile) ? (json_decode((string)@file_get_contents($this->signalFallbackFile), true) ?: []) : [];
        $now = time(); $matched = []; $remaining = [];
        foreach ($all as $s) {
            if (($now - (int)($s['ts'] ?? 0)) > 25) continue;
            if (($s['room_code'] ?? '') === $roomCode && ($s['to_id'] ?? '') === $toId && (int)($s['id'] ?? 0) > $afterId) $matched[] = ['id' => (int)$s['id'], 'from_id' => $s['from_id'], 'type' => $s['type'], 'sdp' => $s['sdp']];
            else $remaining[] = $s;
        }
        if (!empty($matched)) @file_put_contents($this->signalFallbackFile, json_encode($remaining));
        return $matched;
    }

    public function relaySync(string $roomCode, string $senderId, bool $isHost, string $payloadJson): array
    {
        $roomCode = $this->sanitizeRoom($roomCode); $senderId = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', $senderId), 0, 40);
        if ($senderId === '') return [];
        if ($this->pdo !== null) {
            try {
                $this->ensureRelayTable();
                if (mt_rand(1, 20) === 1) $this->pdo->exec("DELETE FROM zb_relay WHERE updated_at < (NOW() - INTERVAL 15 SECOND)");
                if ($payloadJson !== '') {
                    $this->pdo->prepare("INSERT INTO zb_relay (room_code, sender_id, is_host, payload) VALUES (:room, :sender, :ishost, :payload) ON DUPLICATE KEY UPDATE is_host = VALUES(is_host), payload = VALUES(payload), updated_at = CURRENT_TIMESTAMP")->execute([':room' => $roomCode, ':sender' => $senderId, ':ishost' => $isHost ? 1 : 0, ':payload' => $payloadJson]);
                }
                $sql = $isHost ? "SELECT sender_id, is_host, payload FROM zb_relay WHERE room_code = :room AND sender_id <> :sender AND is_host = 0 AND updated_at >= (NOW() - INTERVAL 12 SECOND)" : "SELECT sender_id, is_host, payload FROM zb_relay WHERE room_code = :room AND sender_id <> :sender AND updated_at >= (NOW() - INTERVAL 12 SECOND)";
                $sel = $this->pdo->prepare($sql); $sel->execute([':room' => $roomCode, ':sender' => $senderId]);
                return $sel->fetchAll();
            } catch (Throwable $e) { }
        }
        $all = is_file($this->relayFallbackFile) ? (json_decode((string)@file_get_contents($this->relayFallbackFile), true) ?: []) : [];
        $now = time(); if (!isset($all[$roomCode]) || !is_array($all[$roomCode])) $all[$roomCode] = [];
        foreach ($all[$roomCode] as $sid => $entry) { if (($now - (int)($entry['ts'] ?? 0)) > 12) unset($all[$roomCode][$sid]); }
        if ($payloadJson !== '') { $all[$roomCode][$senderId] = ['is_host' => $isHost ? 1 : 0, 'payload' => $payloadJson, 'ts' => $now]; @file_put_contents($this->relayFallbackFile, json_encode($all)); }
        $out = [];
        foreach ($all[$roomCode] as $sid => $entry) {
            if ($sid === $senderId || ($isHost && !empty($entry['is_host']))) continue;
            $out[] = ['sender_id' => $sid, 'is_host' => (int)$entry['is_host'], 'payload' => $entry['payload']];
        }
        return $out;
    }

    private function ensureHostIpColumn(): void { if (self::$hostIpColChecked || $this->pdo === null) return; self::$hostIpColChecked = true; try { $this->pdo->query("SELECT host_ip FROM zb_rooms LIMIT 1"); } catch (Throwable $e) { try { $this->pdo->exec("ALTER TABLE `zb_rooms` ADD COLUMN `host_ip` VARCHAR(45) NOT NULL DEFAULT '' AFTER `host_name`"); } catch (Throwable $e2) { } } }
    private function ensureSignalTable(): void { if (self::$signalTableChecked || $this->pdo === null) return; self::$signalTableChecked = true; $this->pdo->exec("CREATE TABLE IF NOT EXISTS `zb_signal` (`id` INT UNSIGNED NOT NULL AUTO_INCREMENT, `room_code` VARCHAR(40) NOT NULL, `from_id` VARCHAR(40) NOT NULL, `to_id` VARCHAR(40) NOT NULL, `type` VARCHAR(16) NOT NULL, `sdp` MEDIUMTEXT NOT NULL, `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (`id`), KEY `idx_signal_target` (`room_code`, `to_id`, `id`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"); }
    private function ensureRelayTable(): void { if (self::$relayTableChecked || $this->pdo === null) return; self::$relayTableChecked = true; $this->pdo->exec("CREATE TABLE IF NOT EXISTS `zb_relay` (`room_code` VARCHAR(40) NOT NULL, `sender_id` VARCHAR(40) NOT NULL, `is_host` TINYINT(1) NOT NULL DEFAULT 0, `payload` MEDIUMTEXT NOT NULL, `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (`room_code`, `sender_id`), KEY `idx_relay_updated` (`updated_at`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"); }
    private function cleanupExpiredDb(): void { if ($this->pdo !== null) $this->pdo->exec("DELETE FROM zb_rooms WHERE updated_at < (NOW() - INTERVAL {$this->ttl} SECOND)"); }
    private function sanitizeRoom(string $room): string { $c = preg_replace('/[^a-zA-Z0-9_-]/', '', trim($room)); return $c !== '' ? substr($c, 0, 35) : 'sertao_oficial'; }
    private function readFallbackRooms(): array {
        if (!is_file($this->fallbackFile)) return [];
        $data = json_decode((string)@file_get_contents($this->fallbackFile), true); if (!is_array($data)) return [];
        $now = time(); $active = [];
        foreach ($data as $k => $v) { if (($now - (int)($v['updated_ts'] ?? 0)) <= $this->ttl) $active[$k] = $v; }
        return $active;
    }
    private function writeFallbackRooms(array $rooms): void { @file_put_contents($this->fallbackFile, json_encode($rooms)); }
}
