<!DOCTYPE html>
<html lang="pt-br">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
    <meta name="theme-color" content="#0b0c10">
    <title>ZebuBattle 🐂 — Arena Multiplayer, Offline &amp; Telão</title>
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Rubik:wght@500;700;900&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="public/css/style.css?v=6.2">
</head>
<body>
    <div id="game-wrapper">
        <div id="canvas-container">
            <canvas id="gameCanvas" width="960" height="420"></canvas>
            <div id="vignette-overlay"></div>

            <div id="ui-overlay">
                <div id="top3-hud" onclick="toggleRanking(event)">
                    <div class="top3-toggle">🏆</div>
                    <div class="top3-content">
                        <div class="top3-header">🏆 REIS DO SERTÃO <span id="room-pill" class="room-pill"></span></div>
                        <div id="top3-list"><div class="top3-row"><span>Carregando...</span></div></div>
                        <div id="network-badge" title="Toque para alternar / reconectar" onclick="alternarModoRedeManual(event)">
                            <span id="network-text">⚡ Conectando...</span>
                            <span id="hud-ping-text">-- ms</span>
                        </div>
                    </div>
                </div>

                <div id="score-hud-wrapper">
                    <div id="score-hud">
                        <span class="score-label" id="score-label-txt">PONTOS</span>
                        <span id="score-live">00000</span>
                        <span id="music-toggle" class="sound-btn" title="Música 8-bit">🎵</span>
                        <span id="sound-toggle" class="sound-btn" title="Efeitos Sonoros">🔊</span>
                        <span id="share-toggle" class="sound-btn" title="Convidar Amigos" onclick="compartilharSala(event)">🔗</span>
                        <span id="fullscreen-toggle" class="sound-btn" title="Tela Cheia" onclick="toggleFullscreen(event)">⛶</span>
                    </div>
                    <div id="badge-turbo" class="powerup-active-badge"><span>🔥 TURBO</span></div>
                    <div id="badge-chapeu" class="powerup-active-badge"><span>🤠 ESCUDO</span></div>
                </div>
            </div>

            <div id="aviso-lider">👑 VOCÊ É O NOVO LÍDER!</div>
            <div id="aviso-velocidade">⚡ VELOCIDADE ACELERADA! ⚡</div>
            <div id="aviso-toast">🔗 Link copiado!</div>
            <div id="kill-feed"></div>

            <div id="telao-waiting-banner">
                <h3>📺 TRANSMISSÃO AO VIVO</h3>
                <p>Aguardando competidores online... Escaneie o QR Code ou assista uma Sala Offline abaixo!</p>
            </div>

            <div id="telao-broadcast-bar">
                <div class="broadcast-status">
                    <span class="live-dot"></span>
                    <span>AO VIVO: <b id="telao-room-name">sertao_oficial</b></span>
                    <span id="telao-players-count" class="telao-count">👥 0</span>
                </div>
                <div class="broadcast-actions">
                    <button type="button" class="btn-tbar" onclick="toggleTelaoRooms()">📺 Trocar Sala</button>
                    <button type="button" class="btn-tbar" onclick="toggleTelaoQr()">📱 QR Code</button>
                    <button type="button" class="btn-tbar btn-tbar-exit" onclick="voltarLobby()">🏠 Lobby</button>
                </div>
                <div id="telao-room-picker" class="telao-room-picker">
                    <div class="mini-panel-title">📡 Salas (Online &amp; Offline) <button type="button" class="btn-refresh" onclick="atualizarSalasTelao()">↻</button></div>
                    <div id="telao-rooms-list" class="mini-list">Buscando salas...</div>
                </div>
            </div>

            <div id="telao-qrcode-box">
                <div class="qr-title">📱 ESCANEIE PARA CORRER</div>
                <img id="qr-image" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'/%3E" alt="QR Code">
                <div class="qr-desc">Entre ao vivo no telão pelo celular</div>
            </div>
        </div>

        <div id="mobile-ping-chip" onclick="alternarModoRedeManual(event)">
            <span class="ping-dot" id="ping-indicator"></span>
            <span id="mobile-ping-val">-- ms</span>
        </div>

        <div id="mobile-name-chip" onclick="mudarNomeMobile()">🐂 <span id="chip-name">Boi</span> ✏️</div>

        <div id="mobile-controls">
            <div class="control-group">
                <button id="btn-left" class="btn-touch btn-dir" type="button" aria-label="Esquerda">◀</button>
                <button id="btn-right" class="btn-touch btn-dir" type="button" aria-label="Direita">▶</button>
            </div>
            <div class="control-group">
                <button id="btn-punch" class="btn-touch btn-soco" type="button" aria-label="Soco">🥊</button>
                <button id="btn-jump" class="btn-touch btn-pulo" type="button" aria-label="Pulo">PULO</button>
            </div>
        </div>
    </div>

    <div id="modal-start" class="game-modal show">
        <div class="modal-box modal-lobby">
            <h2 class="modal-title">ZEBU BATTLE 🐂</h2>
            <p id="lobby-subtitle" class="modal-subtitle">Jogue Online, Local c/ Fantasmas 👻 ou Retransmita no Telão 📺</p>
            <div id="qr-sala-banner" class="qr-sala-banner" style="display:none;">
                📱 Conectando na sala do Telão: <b id="qr-sala-nome">sertao_oficial</b>
            </div>

            <div class="lobby-grid">
                <div class="lobby-col">
                    <div class="preview-card"><canvas id="bull-preview-canvas" width="220" height="105"></canvas></div>
                    <label class="field-label" for="player-name">Nome do seu Touro</label>
                    <input type="text" id="player-name" class="input-game" placeholder="Apelido (ex: ReiGado)" maxlength="12">

                    <label class="field-label">Tipo / Raça do Boi</label>
                    <div id="type-picker" class="type-picker">
                        <button type="button" class="type-btn active" data-type="nelore">🐂 Nelore</button>
                        <button type="button" class="type-btn" data-type="bufalo">🐃 Búfalo</button>
                        <button type="button" class="type-btn" data-type="rodeio">🐮 Rodeio</button>
                        <button type="button" class="type-btn" data-type="vaidoso">🐄 Malhado</button>
                    </div>

                    <label class="field-label">Cor do Touro</label>
                    <div id="skin-picker" class="skin-picker">
                        <button type="button" class="skin-btn active" data-pal="0" style="background:#f2f4f4"></button>
                        <button type="button" class="skin-btn" data-pal="1" style="background:#2c3e50"></button>
                        <button type="button" class="skin-btn" data-pal="2" style="background:#b9770e"></button>
                        <button type="button" class="skin-btn" data-pal="3" style="background:#7f8c8d"></button>
                        <button type="button" class="skin-btn" data-pal="4" style="background:#f39c12"></button>
                        <button type="button" class="skin-btn" data-pal="5" style="background:#8e24aa"></button>
                        <button type="button" class="skin-btn" data-pal="6" style="background:#c0392b"></button>
                    </div>
                </div>

                <div class="lobby-col" id="lobby-extra-col">
                    <div id="room-config-block">
                        <label class="field-label" for="room-code">Código da Sala (Online / Assistir)</label>
                        <div class="room-input-row">
                            <input type="text" id="room-code" class="input-game" placeholder="sertao_oficial" maxlength="25">
                            <button type="button" class="btn-mini-copy" onclick="compartilharSala(event)" title="Copiar link">🔗</button>
                        </div>
                        <div id="active-rooms-box" class="mini-panel">
                            <div class="mini-panel-title">🌐 Salas (Online &amp; Offline) <button type="button" class="btn-refresh" onclick="atualizarSalasLobby()">↻</button></div>
                            <div id="active-rooms-list" class="mini-list">Carregando salas...</div>
                        </div>
                    </div>

                    <div class="mini-panel">
                        <div class="mini-panel-title">🏆 Hall da Fama Global</div>
                        <div id="lobby-global-ranking" class="mini-list">Carregando...</div>
                    </div>

                    <div class="controls-hint-box">
                        <b>📺 Retransmissão + Salas Offline 👻:</b>
                        <ul>
                            <li>Salas Online e Offline (Fantasmas) aparecem juntas — clique em <b>📺 Assistir</b> em qualquer uma!</li>
                            <li><b>◀ / ▶ (ou A / D):</b> Move | <b>PULO:</b> Espaço | <b>🥊:</b> F</li>
                        </ul>
                    </div>
                </div>
            </div>

            <button class="btn-game btn-primary-game" onclick="entrarNaArena(false)">🏁 ENTRAR ONLINE (MULTIPLAYER)</button>
            <button class="btn-game btn-ghost-game" onclick="entrarModoLocalFantasmas()">👻 JOGAR LOCAL (OFFLINE + 7 FANTASMAS)</button>
            <button id="btn-modo-telao" class="btn-game btn-secondary-game" onclick="entrarNaArena(true)">📺 MODO TELÃO (TRANSMITIR / ASSISTIR AO VIVO)</button>
        </div>
    </div>

    <div id="modal-connecting" class="game-modal">
        <div class="modal-box">
            <h2 class="modal-title">CONEXÃO DIRETA ⚡</h2>
            <div class="loading-spinner"></div>
            <p id="connect-status" class="modal-subtitle">Localizando sala na arena...</p>
        </div>
    </div>

    <div id="modal-death" class="game-modal">
        <div class="modal-box">
            <h2 class="modal-title danger">VOCÊ VIROU CHURRASCO! 🥩</h2>
            <p class="modal-subtitle">Sua pontuação e seu fantasma foram salvos!</p>
            <div class="death-score-card">
                <div class="label">PONTUAÇÃO DA CORRIDA</div>
                <div id="death-score">0</div>
                <div id="death-ko" class="death-ko-badge">🥊 0 nocautes</div>
            </div>
            <div id="death-global-top" class="mini-panel" style="margin-bottom:14px;">
                <div class="mini-panel-title">🏆 Top 5 Global</div>
                <div id="death-ranking-list" class="mini-list">Atualizando...</div>
            </div>
            <button class="btn-game btn-danger-game" onclick="respawnPlayer()">RENASCER COM ESCUDO 🤠</button>
            <button class="btn-game btn-secondary-game" onclick="voltarLobby()">TROCAR BOI / LOBBY 🏠</button>
        </div>
    </div>

    <script>
        window.ZEBU_BOOT = {
            defaultRoom: <?= json_encode($defaultRoom, JSON_UNESCAPED_UNICODE) ?>,
            initialRanking: <?= json_encode($initialRanking, JSON_UNESCAPED_UNICODE) ?>,
            activeRooms: <?= json_encode($activeRooms, JSON_UNESCAPED_UNICODE) ?>,
            initialGhosts: <?= json_encode($initialGhosts, JSON_UNESCAPED_UNICODE) ?>,
            offlineRooms: <?= json_encode($offlineRooms, JSON_UNESCAPED_UNICODE) ?>,
            iceServers: <?= json_encode($iceServers, JSON_UNESCAPED_UNICODE) ?>,
            dbConnected: <?= $dbConnected ? 'true' : 'false' ?>
        };
    </script>
    <script src="public/js/audio.js?v=6.2"></script>
    <script src="public/js/entities.js?v=6.2"></script>
    <script src="public/js/network.js?v=6.2"></script>
    <script src="public/js/game.js?v=6.2"></script>
</body>
</html>
