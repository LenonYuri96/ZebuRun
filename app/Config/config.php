<?php
return [
    'db' => [
        'host' => 'sql200.infinityfree.com', 'port' => 3306,
        'name' => 'if0_43246759_zeburun', 'user' => 'if0_43246759',
        'pass' => '102696Lys', 'charset' => 'utf8mb4',
    ],
    'app' => ['default_room' => 'sertao_oficial', 'room_ttl_seconds' => 35, 'max_ranking' => 15],
    'rtc' => ['iceServers' => [
        ['urls' => 'stun:stun.l.google.com:19302'],
        ['urls' => 'stun:stun1.l.google.com:19302'],
        ['urls' => 'stun:stun.cloudflare.com:3478'],
    ]],
];
