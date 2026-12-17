<?php
declare(strict_types=1);
$config = require __DIR__ . '/app/Config/config.php';
require_once __DIR__ . '/app/Core/Database.php';
require_once __DIR__ . '/app/Core/Router.php';
require_once __DIR__ . '/app/Models/RankingModel.php';
require_once __DIR__ . '/app/Models/RoomModel.php';
require_once __DIR__ . '/app/Models/GhostModel.php';
require_once __DIR__ . '/app/Controllers/GameController.php';
require_once __DIR__ . '/app/Controllers/ApiController.php';
(new Router($config))->dispatch();
