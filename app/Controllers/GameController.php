<?php
class GameController
{
    private array $config;
    public function __construct(array $config) { $this->config = $config; }

    public function index(): void
    {
        $pdo = Database::getConnection($this->config['db']);
        $rankingModel = new RankingModel($pdo);
        $roomModel = new RoomModel($pdo, (int)$this->config['app']['room_ttl_seconds']);
        $ghostModel = new GhostModel($pdo);

        $initialRanking = $rankingModel->getTop((int)$this->config['app']['max_ranking']);
        $activeRooms = $roomModel->listPublicRooms();
        $initialGhosts = $ghostModel->getGhosts(7);
        $offlineRooms = $ghostModel->listGhostSummaries(7);
        $defaultRoom = (string)($this->config['app']['default_room'] ?? 'sertao_oficial');
        $iceServers = $this->config['rtc']['iceServers'] ?? [];
        $dbConnected = $pdo !== null;

        require __DIR__ . '/../Views/game/index.php';
    }
}
