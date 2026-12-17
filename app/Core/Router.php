<?php
class Router
{
    private array $config;
    public function __construct(array $config) { $this->config = $config; }

    public function dispatch(): void
    {
        $route = trim((string)($_GET['route'] ?? 'game/index'), "/ \t\n\r\0\x0B");
        if ($route === '' || $route === 'index.php') $route = 'game/index';

        switch ($route) {
            case 'game/index': (new GameController($this->config))->index(); break;
            case 'api/ping': (new ApiController($this->config))->ping(); break;
            case 'api/ranking': (new ApiController($this->config))->getRanking(); break;
            case 'api/ranking_save': (new ApiController($this->config))->saveRanking(); break;
            case 'api/ghosts': (new ApiController($this->config))->getGhosts(); break;
            case 'api/ghost_save': (new ApiController($this->config))->saveGhost(); break;
            case 'api/rooms': (new ApiController($this->config))->listRooms(); break;
            case 'api/room_join': (new ApiController($this->config))->joinOrHostRoom(); break;
            case 'api/room_heartbeat': (new ApiController($this->config))->heartbeatRoom(); break;
            case 'api/room_claim_host': (new ApiController($this->config))->claimHost(); break;
            case 'api/signal_send': (new ApiController($this->config))->signalSend(); break;
            case 'api/signal_poll': (new ApiController($this->config))->signalPoll(); break;
            case 'api/relay_sync': (new ApiController($this->config))->relaySync(); break;
            default:
                if (str_starts_with($route, 'api/')) {
                    header('Content-Type: application/json; charset=utf-8', true, 404);
                    echo json_encode(['ok' => false, 'error' => 'Endpoint nao encontrado']);
                } else (new GameController($this->config))->index();
                break;
        }
    }
}
