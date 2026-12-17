<?php
class ApiController
{
    private array $config;
    private ?PDO $pdo = null;
    private bool $dbLoaded = false;

    public function __construct(array $config) { $this->config = $config; }
    private function getDb(): ?PDO { if (!$this->dbLoaded) { $this->dbLoaded = true; $this->pdo = Database::getConnection($this->config['db']); } return $this->pdo; }

    private function getClientIp(): string
    {
        foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $key) {
            if (!empty($_SERVER[$key])) {
                $ip = trim(explode(',', (string)$_SERVER[$key])[0]);
                if (filter_var($ip, FILTER_VALIDATE_IP)) return $ip;
            }
        }
        return '';
    }

    private function jsonResponse(array $payload, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    }

    private function getJsonInput(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw) { $decoded = json_decode($raw, true); if (is_array($decoded)) return $decoded; }
        return $_POST;
    }

    public function ping(): void { $this->jsonResponse(['ok' => true, 'ts' => (int)(microtime(true) * 1000)]); }

    public function getRanking(): void
    {
        $pdo = $this->getDb(); $room = isset($_GET['room']) ? trim((string)$_GET['room']) : null;
        $this->jsonResponse(['ok' => true, 'db' => $pdo !== null ? 'mysql' : 'fallback', 'ranking' => (new RankingModel($pdo))->getTop((int)$this->config['app']['max_ranking'], $room ?: null)]);
    }

    public function saveRanking(): void
    {
        $data = $this->getJsonInput(); $model = new RankingModel($this->getDb());
        $saved = $model->saveScore((string)($data['name'] ?? ''), (int)($data['score'] ?? 0), (string)($data['room'] ?? $this->config['app']['default_room']), (int)($data['knockouts'] ?? 0));
        $this->jsonResponse(['ok' => $saved, 'ranking' => $model->getTop((int)$this->config['app']['max_ranking'])]);
    }

    public function getGhosts(): void
    {
        $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 7; $exclude = isset($_GET['exclude']) ? (string)$_GET['exclude'] : '';
        $this->jsonResponse(['ok' => true, 'ghosts' => (new GhostModel($this->getDb()))->getGhosts($limit, $exclude)]);
    }

    public function saveGhost(): void
    {
        $data = $this->getJsonInput();
        $ok = (new GhostModel($this->getDb()))->saveGhost((string)($data['name'] ?? ''), (int)($data['pal'] ?? 0), (string)($data['bull_type'] ?? 'nelore'), (int)($data['score'] ?? 0), is_array($data['frames'] ?? null) ? $data['frames'] : []);
        $this->jsonResponse(['ok' => $ok]);
    }

    public function listRooms(): void
    {
        $pdo = $this->getDb();
        $roomModel = new RoomModel($pdo, (int)$this->config['app']['room_ttl_seconds']);
        $ghostModel = new GhostModel($pdo);
        $this->jsonResponse([
            'ok'            => true,
            'db'            => $pdo !== null ? 'mysql' : 'fallback',
            'rooms'         => $roomModel->listPublicRooms(),
            'offline_rooms' => $ghostModel->listGhostSummaries(7),
        ]);
    }

    public function joinOrHostRoom(): void
    {
        $data = $this->getJsonInput(); $peerId = (string)($data['peer_id'] ?? '');
        if ($peerId === '') { $this->jsonResponse(['ok' => false, 'error' => 'peer_id obrigatorio'], 400); return; }
        $res = (new RoomModel($this->getDb(), (int)$this->config['app']['room_ttl_seconds']))->joinOrHost((string)($data['room'] ?? $this->config['app']['default_room']), $peerId, (string)($data['name'] ?? 'Boi'), !isset($data['is_public']) || (bool)$data['is_public'], !empty($data['prefer_host']), $this->getClientIp());
        $this->jsonResponse(array_merge(['ok' => true], $res));
    }

    public function heartbeatRoom(): void
    {
        $data = $this->getJsonInput();
        $ok = (new RoomModel($this->getDb(), (int)$this->config['app']['room_ttl_seconds']))->heartbeat((string)($data['room'] ?? $this->config['app']['default_room']), (string)($data['peer_id'] ?? ''), (int)($data['players_count'] ?? 1));
        $this->jsonResponse(['ok' => $ok]);
    }

    public function claimHost(): void
    {
        $data = $this->getJsonInput(); $newHost = (string)($data['new_host_peer_id'] ?? '');
        if ($newHost === '') { $this->jsonResponse(['ok' => false, 'error' => 'new_host_peer_id obrigatorio'], 400); return; }
        $res = (new RoomModel($this->getDb(), (int)$this->config['app']['room_ttl_seconds']))->claimHost((string)($data['room'] ?? $this->config['app']['default_room']), (string)($data['old_host_peer_id'] ?? ''), $newHost, (string)($data['name'] ?? 'Boi'), $this->getClientIp());
        $this->jsonResponse(array_merge(['ok' => true], $res));
    }

    public function signalSend(): void
    {
        $data = $this->getJsonInput();
        $ok = (new RoomModel($this->getDb(), (int)$this->config['app']['room_ttl_seconds']))->signalSend((string)($data['room'] ?? $this->config['app']['default_room']), (string)($data['from_id'] ?? ''), (string)($data['to_id'] ?? ''), (string)($data['type'] ?? 'offer'), (string)($data['sdp'] ?? ''));
        $this->jsonResponse(['ok' => $ok]);
    }

    public function signalPoll(): void
    {
        $data = $this->getJsonInput();
        $signals = (new RoomModel($this->getDb(), (int)$this->config['app']['room_ttl_seconds']))->signalPoll((string)($data['room'] ?? $this->config['app']['default_room']), (string)($data['to_id'] ?? ''), (int)($data['after_id'] ?? 0));
        $this->jsonResponse(['ok' => true, 'signals' => $signals]);
    }

    public function relaySync(): void
    {
        $data = $this->getJsonInput(); $payload = isset($data['payload']) ? json_encode($data['payload'], JSON_UNESCAPED_UNICODE) : '';
        $messages = (new RoomModel($this->getDb(), (int)$this->config['app']['room_ttl_seconds']))->relaySync((string)($data['room'] ?? $this->config['app']['default_room']), (string)($data['sender_id'] ?? ''), !empty($data['is_host']), $payload ?: '');
        $this->jsonResponse(['ok' => true, 'ts' => (int)(microtime(true) * 1000), 'messages' => $messages]);
    }
}
