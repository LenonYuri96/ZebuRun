function escapeHtml(str) { return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function isMobileDevice() { return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.innerWidth <= 1024; }
function mostrarToast(msg) { const t = document.getElementById('aviso-toast'); if (!t) return; t.innerText = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2400); }
function toggleFullscreen(e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    const d = document, el = d.documentElement, fs = d.fullscreenElement || d.webkitFullscreenElement || d.mozFullScreenElement || d.msFullscreenElement;
    if (!fs) { if (el.requestFullscreen) el.requestFullscreen().catch(() => { }); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen(); else if (el.mozRequestFullScreen) el.mozRequestFullScreen(); }
    else { if (d.exitFullscreen) d.exitFullscreen(); else if (d.webkitExitFullscreen) d.webkitExitFullscreen(); }
    setTimeout(fitCanvas, 350);
}
let rankingAutoCollapseTimer = null;
function toggleRanking(e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    if (!isMobileDevice()) return;
    const hud = document.getElementById('top3-hud'); if (!hud) return;
    hud.classList.toggle('expanded');
    if (rankingAutoCollapseTimer) clearTimeout(rankingAutoCollapseTimer);
    if (hud.classList.contains('expanded')) rankingAutoCollapseTimer = setTimeout(() => hud.classList.remove('expanded'), 5000);
}
function atualizarBotoesSom() {
    const s = document.getElementById('sound-toggle'), m = document.getElementById('music-toggle');
    if (s) { s.textContent = Audio8Bit.isMuted() ? '🔇' : '🔊'; s.classList.toggle('is-off', Audio8Bit.isMuted()); }
    if (m) m.classList.toggle('is-off', Audio8Bit.isMusicMuted() || Audio8Bit.isMuted());
}
function toggleTelaoQr() { const b = document.getElementById('telao-qrcode-box'); if (b) b.classList.toggle('show'); }
function toggleTelaoRooms() { const p = document.getElementById('telao-room-picker'); if (!p) return; p.classList.toggle('show'); if (p.classList.contains('show')) atualizarSalasTelao(); }

const canvas = document.getElementById('gameCanvas'), ctx = canvas.getContext('2d', { alpha: false }), canvasContainer = document.getElementById('canvas-container');
const W = canvas.width, H = canvas.height;
let isSpectator = false, playerName = '', jogoAtivo = false, jogoInicializado = false;
let meuBoi = null, playersMap = {}, ghostsArena = [];
let obstaculos = [], powerups = [], particulas = [], particulasFogo = [], efeitos = [], chapeusVoando = [];
let frame = 0, eraLider = false, lastDisplayedScore = -1;
const recentlyDestroyed = {};

const VELOCIDADE_BASE = 7.0, CINCO_MINUTOS_MS = 5 * 60 * 1000;
let velocidade = VELOCIDADE_BASE, nivelVelocidade = 0, tempoInicioBatalha = 0;
let worldDistance = 0, targetWorldDistance = 0, proximoSpawnWorldX = 1000, proximoPowerupWorldX = 2200, lastFrameTime = performance.now();

let pendingGhostPunch = 0;
const GhostRecorder = {
    startMs: 0, lastSampleMs: 0, lastAutoSaveMs: 0, frames: [],
    reset() { this.startMs = performance.now(); this.lastSampleMs = 0; this.lastAutoSaveMs = this.startMs; this.frames = []; pendingGhostPunch = 0; },
    sample(boi) {
        if (!boi || !boi.vivo) return;
        const now = performance.now(); if (now - this.lastSampleMs < 125) return; this.lastSampleMs = now;
        this.frames.push([Math.round(now - this.startMs), Math.round(boi.x), Math.round(boi.y), pendingGhostPunch ? 1 : 0, boi.tempoTurbo > 0 ? 1 : 0, boi.temChapeu ? 1 : 0, boi.score]);
        pendingGhostPunch = 0;
        if (this.frames.length > 360) {
            this.frames.shift(); const baseT = this.frames[0][0];
            for (let i = 0; i < this.frames.length; i++) this.frames[i][0] -= baseT;
            this.startMs += baseT;
        }
        // Salva rápido após 8s de corrida (score >= 25) e depois a cada 18s para aparecer logo nas Salas Offline
        if (now - this.lastAutoSaveMs > 8000 && this.frames.length >= 20 && boi.score >= 25) {
            this.lastAutoSaveMs = now + 10000;
            this.flush(boi);
        }
    },
    flush(boi) {
        if (!boi || this.frames.length < 10) return;
        const baseT = this.frames[0][0];
        salvarFantasmaGlobal({ player_name: boi.name, paleta_index: boi.paletaIndex, bull_type: boi.bullType, score: boi.score, frames: this.frames.map(f => [f[0] - baseT, f[1], f[2], f[3], f[4], f[5], f[6]]) });
    }
};

const myPlayerId = 'b_' + Math.random().toString(36).substring(2, 8);
const urlParams = new URLSearchParams(window.location.search), bootData = window.ZEBU_BOOT || {};
let CODIGO_MUNDO = (urlParams.get('sala') || urlParams.get('mundo') || bootData.defaultRoom || 'sertao_oficial').replace(/[^a-zA-Z0-9_-]/g, '') || 'sertao_oficial';
const isQrJoin = (urlParams.get('play') === '1' || urlParams.get('correr') === '1' || window.location.hash.includes('play'));

let selectedSkinIdx = parseInt(localStorage.getItem('zebu_skin') || '0', 10);
if (isNaN(selectedSkinIdx) || selectedSkinIdx < 0 || selectedSkinIdx >= CORES_BOIS.length) selectedSkinIdx = 0;
let selectedBullType = localStorage.getItem('zebu_bull_type') || 'nelore';
if (!TIPOS_BOI.includes(selectedBullType)) selectedBullType = 'nelore';

let bancoTop3 = Array.isArray(bootData.initialRanking) && bootData.initialRanking.length ? bootData.initialRanking : [{ nome: 'Boi Bandido', pontuacao: 1850 }, { nome: 'Nelore Brabo', pontuacao: 1420 }, { nome: 'Caracu Moleza', pontuacao: 980 }];

const botsArena = [
    new BotCompetidor('ia_1', 'Caracu Moleza 💤', 'lazy', 2, 'vaidoso', 160),
    new BotCompetidor('ia_2', 'Nelore Brabo ⚔️', 'fighter', 1, 'rodeio', 310),
    new BotCompetidor('ia_3', 'Boi Bandido 👑', 'greedy', 0, 'bufalo', 420),
    new BotCompetidor('ia_4', 'Zebu Medroso 😱', 'nervous', 4, 'nelore', 110)
];

let previewFrame = 0, previewAnimId = null;
function renderBullPreview() {
    const pCanvas = document.getElementById('bull-preview-canvas'); if (!pCanvas || jogoAtivo) return;
    const pCtx = pCanvas.getContext('2d'); previewFrame++; pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
    pCtx.fillStyle = '#451a03'; pCtx.fillRect(0, 82, pCanvas.width, 24); pCtx.fillStyle = '#f59e0b'; pCtx.fillRect(0, 82, pCanvas.width, 3);
    const ni = document.getElementById('player-name'), pn = (ni && ni.value.trim()) ? ni.value.trim() : 'Seu Boi';
    desenharZebu(pCtx, 92, 54, CORES_BOIS[selectedSkinIdx] || CORES_BOIS[0], false, previewFrame, pn, true, false, true, 0, 0, selectedBullType, false);
    previewAnimId = requestAnimationFrame(renderBullPreview);
}

function inicializarLobby() {
    const savedName = localStorage.getItem('zebu_player_name') || '', ni = document.getElementById('player-name'), ri = document.getElementById('room-code');
    if (ni && savedName) ni.value = savedName; if (ri) ri.value = CODIGO_MUNDO;
    if (isQrJoin) {
        const qb = document.getElementById('qr-sala-banner'), qn = document.getElementById('qr-sala-nome'), rb = document.getElementById('room-config-block'), bt = document.getElementById('btn-modo-telao');
        if (qb) qb.style.display = 'block'; if (qn) qn.innerText = CODIGO_MUNDO; if (rb) rb.style.display = 'none'; if (bt) bt.style.display = 'none';
    }
    document.querySelectorAll('.type-btn').forEach(btn => {
        const tp = btn.getAttribute('data-type'); btn.classList.toggle('active', tp === selectedBullType);
        btn.addEventListener('click', () => { selectedBullType = tp; localStorage.setItem('zebu_bull_type', tp); document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active'); });
    });
    document.querySelectorAll('.skin-btn').forEach(btn => {
        const idx = parseInt(btn.getAttribute('data-pal'), 10); btn.classList.toggle('active', idx === selectedSkinIdx);
        btn.addEventListener('click', () => { selectedSkinIdx = idx; localStorage.setItem('zebu_skin', String(idx)); document.querySelectorAll('.skin-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active'); });
    });
    renderRankingLobby(bancoTop3);
    renderSalasLobby(bootData.activeRooms || [], bootData.offlineRooms || []);
    renderBullPreview();
}

function renderRankingLobby(lista) {
    const el = document.getElementById('lobby-global-ranking'); if (!el) return;
    if (!Array.isArray(lista) || lista.length === 0) { el.innerHTML = '<div class="mini-item"><span>Seja o primeiro a pontuar!</span></div>'; return; }
    const ic = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
    el.innerHTML = lista.slice(0, 5).map((item, i) => `<div class="mini-item"><span>${ic[i] || '•'} ${escapeHtml(item.nome)}</span><b>${item.pontuacao} pts</b></div>`).join('');
}

function renderSalasLobby(rooms, offlineApiRooms = []) {
    const el = document.getElementById('active-rooms-list'); if (!el) return;
    let html = '';

    if (Array.isArray(rooms)) {
        rooms.forEach(r => {
            const code = escapeHtml(r.room_code);
            html += `<div class="mini-item room-chip-btn" onclick="selecionarSalaLobby('${code}')">
                <span>🟢 <b>${code}</b> (${escapeHtml(r.host_name)}) • 👥 ${r.players_count || 0}</span>
                <button type="button" class="btn-watch-mini" onclick="event.stopPropagation(); assistirSalaNoTelao('${code}')">📺 Assistir</button>
            </div>`;
        });
    }

    // Sempre mostra Salas Offline (Arena 7 Fantasmas + corridas gravadas)
    html += `<div class="mini-item offline-chip-btn" onclick="entrarModoLocalFantasmas('')">
        <span>👻 <b>Arena 7 Fantasmas</b> (Offline)</span>
        <button type="button" class="btn-watch-mini" onclick="event.stopPropagation(); assistirOfflineDiretoLobby('')">📺 Assistir</button>
    </div>`;

    const offlines = obterResumoSalasOffline(offlineApiRooms);
    offlines.forEach(off => {
        const fn = escapeHtml(off.player_name);
        html += `<div class="mini-item offline-chip-btn" onclick="entrarModoLocalFantasmas('${fn}')">
            <span>👻 Offline: <b>${fn}</b> (${off.score || 0} pts)</span>
            <button type="button" class="btn-watch-mini" onclick="event.stopPropagation(); assistirOfflineDiretoLobby('${fn}')">📺 Assistir</button>
        </div>`;
    });

    el.innerHTML = html;
}

function selecionarSalaLobby(code) { const ri = document.getElementById('room-code'); if (ri) ri.value = code; CODIGO_MUNDO = code; }
function assistirSalaNoTelao(code) { const ri = document.getElementById('room-code'); if (ri) ri.value = code; CODIGO_MUNDO = code; entrarNaArena(true); }
async function assistirOfflineDiretoLobby(focusName = '') {
    entrarNaArena(true);
    setTimeout(() => assistirSalaOfflineTelao(focusName), 200);
}
async function atualizarSalasLobby() {
    try {
        const res = await apiGet('api/rooms');
        if (res && res.ok) renderSalasLobby(res.rooms || [], res.offline_rooms || []);
    } catch (e) { renderSalasLobby([], []); }
}

function compartilharSala(e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    const ri = document.getElementById('room-code'), sala = (ri && ri.value.trim()) ? ri.value.trim().replace(/[^a-zA-Z0-9_-]/g, '') : CODIGO_MUNDO;
    const urlObj = new URL(window.location.href); urlObj.search = `?sala=${encodeURIComponent(sala)}&play=1`; const link = urlObj.toString();
    if (navigator.share) navigator.share({ title: 'ZebuBattle 🐂 — Bora correr!', text: `Entre na sala "${sala}" no ZebuBattle!`, url: link }).catch(() => { });
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(() => mostrarToast('🔗 Link da sala copiado!')).catch(() => { });
    else prompt('Copie e envie este link aos amigos:', link);
}

function gerenciarSpawnsMundiais() {
    if (!isMaster && !soloFallback && !isLocalGhostsMode) return;
    if (worldDistance + W + 200 >= proximoSpawnWorldX) {
        const spawnX = Math.max(proximoSpawnWorldX, Math.round(worldDistance + W + 120)), tipos = ['cacto', 'feno', 'cerca', 'urubu'], t = tipos[Math.floor(Math.random() * tipos.length)];
        const obs = { oid: 'o_' + Math.random().toString(36).substr(2, 6), tipo: t, worldX: spawnX, y: 310, w: 26, h: 40 };
        if (t === 'feno') { obs.w = 34; obs.h = 32; obs.y = 318; } else if (t === 'cerca') { obs.w = 30; obs.h = 44; obs.y = 306; } else if (t === 'urubu') { obs.w = 32; obs.h = 24; obs.y = 265; }
        obstaculos.push(obs); if (isMaster) publicarMensagem({ t: 'sobs', ...obs });
        proximoSpawnWorldX = spawnX + 640 + Math.min(480, Math.max(0, (contarJogadoresVivos() - 1) * 100)) + Math.floor(Math.random() * 150);
    }
    if (worldDistance + W + 200 >= proximoPowerupWorldX) {
        const pwX = Math.max(Math.round(proximoPowerupWorldX), Math.round(worldDistance + W + 180)), tipoPw = Math.random() < 0.5 ? 'pimenta' : 'chapeu';
        const pw = { pid: 'p_' + Math.random().toString(36).substr(2, 6), tipo: tipoPw, worldX: pwX, y: tipoPw === 'pimenta' ? 260 : 285, w: 32, h: 32 };
        powerups.push(pw); if (isMaster) publicarMensagem({ t: 'spw', ...pw });
        proximoPowerupWorldX = Math.max(pwX, worldDistance + W) + 2100 + Math.floor(Math.random() * 1000);
    }
}

function gerenciarVelocidadeBatalha() {
    if (!isMaster && !isLocalGhostsMode) return;
    const vivos = isLocalGhostsMode ? (ghostsArena.length + (meuBoi ? 1 : 0)) : contarJogadoresVivos();
    if (vivos >= 2) {
        if (tempoInicioBatalha === 0) tempoInicioBatalha = Date.now();
        const nv = Math.floor((Date.now() - tempoInicioBatalha) / CINCO_MINUTOS_MS);
        if (nv > nivelVelocidade) { nivelVelocidade = nv; velocidade = Math.min(13.0, VELOCIDADE_BASE + (nivelVelocidade * 1.3)); if (isMaster) publicarMensagem({ t: 'speed_up', nivel: nivelVelocidade + 1, vel: velocidade }); mostrarAvisoVelocidade(nivelVelocidade + 1, velocidade); }
    } else {
        if (velocidade !== VELOCIDADE_BASE || nivelVelocidade > 0) { velocidade = VELOCIDADE_BASE; nivelVelocidade = 0; tempoInicioBatalha = 0; if (isMaster) publicarMensagem({ t: 'speed_reset', vel: VELOCIDADE_BASE }); }
        else tempoInicioBatalha = 0;
    }
}

function mostrarAvisoVelocidade(nivel, vel) { const a = document.getElementById('aviso-velocidade'); a.innerHTML = `⚡ VELOCIDADE NÍVEL ${nivel} (${vel.toFixed(1)}x) ⚡`; a.classList.add('show'); Audio8Bit.powerupTurbo(); setTimeout(() => a.classList.remove('show'), 2500); }

function desenharPowerup(pw, sx) {
    ctx.save(); const f = Math.sin(frame * 0.1) * 3, px = sx, py = pw.y + f;
    ctx.fillStyle = pw.tipo === 'pimenta' ? 'rgba(255,69,0,0.2)' : 'rgba(251,191,36,0.2)'; ctx.beginPath(); ctx.arc(px + 16, py + 16, 20, 0, Math.PI * 2); ctx.fill();
    if (pw.tipo === 'pimenta') { ctx.translate(px + 16, py + 16); ctx.rotate(-Math.PI / 4); ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.moveTo(-10, -5); ctx.quadraticCurveTo(0, 20, 16, 12); ctx.quadraticCurveTo(5, 5, -6, -8); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#27ae60'; ctx.fillRect(-12, -10, 6, 5); }
    else { ctx.translate(px + 16, py + 16); ctx.fillStyle = '#6e2c00'; ctx.beginPath(); ctx.ellipse(0, 4, 18, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#873600'; drawRoundRect(ctx, -9, -10, 18, 12, [5, 5, 0, 0]); ctx.fill(); ctx.fillStyle = '#d4ac0d'; ctx.fillRect(-9, 0, 18, 3); }
    ctx.restore();
}
function desenharObstaculo(obs, sx) {
    ctx.save();
    if (obs.tipo === 'cacto') { ctx.fillStyle = '#1e8449'; ctx.fillRect(sx + 8, obs.y - 4, 8, obs.h); ctx.fillRect(sx, obs.y + 10, 24, 6); }
    else if (obs.tipo === 'feno') { ctx.fillStyle = '#d4ac0d'; drawRoundRect(ctx, sx, obs.y, obs.w, obs.h, 6); ctx.fill(); }
    else if (obs.tipo === 'cerca') { ctx.fillStyle = '#795548'; ctx.fillRect(sx + 2, obs.y, 6, obs.h); ctx.fillRect(sx + 20, obs.y, 6, obs.h); ctx.fillRect(sx, obs.y + 10, 28, 6); }
    else if (obs.tipo === 'urubu') { ctx.fillStyle = '#17202a'; ctx.beginPath(); ctx.arc(sx + 14, obs.y + 12, 7, 0, Math.PI * 2); ctx.fill(); const asaY = Math.sin(frame * 0.35) * 6; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, obs.y + 12 + asaY); ctx.lineTo(sx + 14, obs.y + 12); ctx.lineTo(sx + 28, obs.y + 12 + asaY); ctx.stroke(); }
    ctx.restore();
}
function desenharCenarioParallax() {
    const grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#1a0b2e'); grad.addColorStop(0.4, '#7c2d12'); grad.addColorStop(0.75, '#d35400'); grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(W - 160, 100, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a1505'; const offM = (worldDistance * 0.15) % 400;
    for (let mx = -400; mx < W + 400; mx += 360) { const px = mx - offM; ctx.beginPath(); ctx.moveTo(px, 345); ctx.quadraticCurveTo(px + 180, 240, px + 360, 345); ctx.fill(); }
    ctx.fillStyle = '#451a03'; ctx.fillRect(0, 345, W, H - 345); ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 345, W, 4);
}
function soltarPoeira(x, y) { particulas.push({ x: x - 10, y: y + 26, vx: -velocidade * 0.4, vy: (Math.random() - 0.7) * 2, r: Math.random() * 3 + 2, alpha: 0.6 }); }
function criarImpactoSoco(x, y) { if (efeitos.length > 6) efeitos.shift(); efeitos.push({ x, y, life: 16 }); }

function carregarRankingCache() { try { const p = JSON.parse(localStorage.getItem('zb_ranking_cache') || '[]'); if (Array.isArray(p) && p.length > 0 && bancoTop3.length === 0) bancoTop3 = p; } catch (e) { } atualizarRankingAoVivo(); }
async function enviarScoreMySQL(nome, pontos, nocautes = 0) {
    if (!nome || pontos <= 0 || navigator.onLine === false) return;
    try { const res = await apiPost('api/ranking_save', { name: nome, score: pontos, room: CODIGO_MUNDO, knockouts: nocautes }, 4000); if (res && Array.isArray(res.ranking)) { bancoTop3 = res.ranking; renderRankingDeathModal(bancoTop3); renderRankingLobby(bancoTop3); } } catch (e) { }
}
function renderRankingDeathModal(lista) { const el = document.getElementById('death-ranking-list'); if (!el || !Array.isArray(lista)) return; const ic = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣']; el.innerHTML = lista.slice(0, 5).map((item, i) => `<div class="mini-item"><span>${ic[i] || '•'} ${escapeHtml(item.nome)}</span><b>${item.pontuacao} pts</b></div>`).join(''); }
function registrarPontuacaoMemoria(nome, pontos, emitirBroadcast = true, nocautes = 0) {
    if (!nome || pontos <= 0) return;
    const ex = bancoTop3.find(i => i.nome === nome); if (ex) { if (pontos > ex.pontuacao) ex.pontuacao = pontos; } else bancoTop3.push({ nome: String(nome).substring(0, 15), pontuacao: pontos });
    bancoTop3.sort((a, b) => b.pontuacao - a.pontuacao); if (bancoTop3.length > 15) bancoTop3 = bancoTop3.slice(0, 15);
    try { localStorage.setItem('zb_ranking_cache', JSON.stringify(bancoTop3)); } catch (e) { }
    atualizarRankingAoVivo();
    if (emitirBroadcast) { if (!isLocalGhostsMode) publicarMensagem({ t: 'rank', n: nome, s: pontos }); enviarScoreMySQL(nome, pontos, nocautes); }
}

function atualizarRankingAoVivo() {
    let lista = (isSpectator && isLocalGhostsMode) ? [] : [...bancoTop3];
    let online = isLocalGhostsMode ? [...ghostsArena] : (soloFallback ? [...botsArena, ...ghostsArena] : Object.values(playersMap));
    if (meuBoi && meuBoi.vivo) online.push(meuBoi);
    online.forEach(p => {
        if (p.vivo && p.score > 0) {
            lista = lista.filter(i => i.nome !== p.name);
            lista.push({ nome: (String(p.id || '').startsWith('ghost_') ? '👻 ' : '') + p.name, pontuacao: p.score, isCurrentPlayer: (meuBoi && p.id === meuBoi.id) });
        }
    });
    lista.sort((a, b) => b.pontuacao - a.pontuacao);
    const top3 = lista.slice(0, 3), ic = ['🥇', '🥈', '🥉']; let html = '';
    const souLider = top3[0] && top3[0].isCurrentPlayer, av = document.getElementById('aviso-lider');
    if (souLider && !eraLider) { av.classList.add('show'); Audio8Bit.overtake(); if (navigator.vibrate) navigator.vibrate([60, 30, 60]); setTimeout(() => av.classList.remove('show'), 2500); }
    eraLider = souLider;
    top3.forEach((item, i) => {
        let cls = 'top3-row'; if (i === 0) cls += ' row-lider'; if (item.isCurrentPlayer) cls += ' row-player';
        const nt = item.nome.length > 11 ? item.nome.substring(0, 10) + '…' : item.nome;
        html += `<div class="${cls}"><span>${ic[i]} ${escapeHtml(nt)} ${i === 0 ? '👑' : ''}</span><span>${item.pontuacao}</span></div>`;
    });
    document.getElementById('top3-list').innerHTML = html;
    if (isSpectator && top3[0]) document.getElementById('score-live').innerText = `${top3[0].nome} (${top3[0].pontuacao})`;
}

function adicionarKillFeed(html) {
    const f = document.getElementById('kill-feed'); if (!f) return;
    const e = document.createElement('div'); e.className = 'kill-entry'; e.innerHTML = html;
    f.appendChild(e); while (f.children.length > 3) f.removeChild(f.firstChild);
    setTimeout(() => { if (e.parentNode) e.parentNode.removeChild(e); }, 3000);
}

function gameLoop(now) {
    if (!jogoAtivo) return;
    frame++; const dt = Math.min(now - lastFrameTime, 100), deltaScale = dt / 16.666; lastFrameTime = now;
    if (isMaster || soloFallback || isLocalGhostsMode) {
        worldDistance += velocidade * deltaScale;
        if (isMaster || soloFallback) {
            const todosMundo = soloFallback ? [] : Object.values(playersMap); if (meuBoi) todosMundo.push(meuBoi);
            botsArena.forEach(bot => {
                bot.updateAI(obstaculos, todosMundo, deltaScale);
                if (bot.vivo && !bot.invulneravel) {
                    for (let b = 0; b < obstaculos.length; b++) {
                        const o = obstaculos[b], sX = o.worldX - worldDistance;
                        if (bot.x + 10 < sX + o.w && bot.x + 40 > sX && bot.y + 6 < o.y + o.h && bot.y + 42 > o.y + 6) {
                            if (bot.tempoTurbo > 0) { recentlyDestroyed[o.oid] = Date.now(); obstaculos.splice(b, 1); criarImpactoSoco(sX + 15, o.y + 10); Audio8Bit.smashObstacle(); if (isMaster) publicarMensagem({ t: 'obsd', oid: o.oid, by: bot.id }); break; }
                            if (bot.temChapeu) { bot.temChapeu = false; bot.invulneravel = true; bot.tempoInvulneravel = 60; chapeusVoando.push({ x: bot.x + 25, y: bot.y - 25, vx: -5, vy: -7, rot: 0 }); Audio8Bit.shieldBlock(); break; }
                            bot.matarBot(); break;
                        }
                    }
                }
                if (bot.vivo) {
                    for (let p = 0; p < powerups.length; p++) {
                        const pw = powerups[p], sX = pw.worldX - worldDistance;
                        if (bot.x + 8 < sX + pw.w && bot.x + 42 > sX && bot.y - 12 < pw.y + pw.h && bot.y + 42 > pw.y) { bot.aplicarPowerup(pw.tipo); recentlyDestroyed[pw.pid] = Date.now(); if (isMaster) publicarMensagem({ t: 'pwp', pid: pw.pid, pId: bot.id, tipo: pw.tipo }); powerups.splice(p, 1); break; }
                    }
                }
            });
        }
    } else {
        worldDistance += velocidade * deltaScale;
        if (targetWorldDistance > 0 && (Date.now() - lastMasterHeartbeat) < 3000) {
            const diff = targetWorldDistance - worldDistance;
            if (Math.abs(diff) > 180) worldDistance = targetWorldDistance;
            else if (Math.abs(diff) > 1.0) worldDistance += Math.max(-1.4, Math.min(1.4, diff * 0.05)) * deltaScale;
        }
    }

    if (frame % 300 === 0) {
        const a = Date.now();
        Object.keys(recentlyDestroyed).forEach(k => { if (a - recentlyDestroyed[k] > 8000) delete recentlyDestroyed[k]; });
        Object.keys(processedRelayEvents).forEach(k => { if (a - processedRelayEvents[k] > 10000) delete processedRelayEvents[k]; });
    }
    Audio8Bit.setTempoFactor((velocidade / VELOCIDADE_BASE) * ((meuBoi && meuBoi.tempoTurbo > 0) ? 1.15 : 1.0));
    desenharCenarioParallax(); gerenciarSpawnsMundiais(); gerenciarVelocidadeBatalha();
    if (frame % 15 === 0) atualizarRankingAoVivo();

    if (isSpectator) {
        const total = isLocalGhostsMode ? ghostsArena.length : contarJogadoresVivos();
        const banner = document.getElementById('telao-waiting-banner'), cntEl = document.getElementById('telao-players-count');
        if (cntEl) cntEl.innerText = isLocalGhostsMode ? `👻 ${total}` : `👥 ${total}`;
        if (total === 0 && !isLocalGhostsMode) banner.classList.add('show'); else banner.classList.remove('show');
    }

    for (let i = particulas.length - 1; i >= 0; i--) { const p = particulas[i]; p.x += p.vx * deltaScale; p.y += p.vy * deltaScale; p.alpha -= 0.03 * deltaScale; ctx.fillStyle = `rgba(230,126,34,${Math.max(0, p.alpha)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); if (p.alpha <= 0) particulas.splice(i, 1); }
    for (let i = particulasFogo.length - 1; i >= 0; i--) { const pf = particulasFogo[i]; pf.x += pf.vx * deltaScale; pf.y += pf.vy * deltaScale; pf.life -= deltaScale; ctx.fillStyle = pf.life > 8 ? 'rgba(255,69,0,0.8)' : 'rgba(255,215,0,0.5)'; ctx.beginPath(); ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2); ctx.fill(); if (pf.life <= 0) particulasFogo.splice(i, 1); }
    for (let i = chapeusVoando.length - 1; i >= 0; i--) { const ch = chapeusVoando[i]; ch.x += ch.vx * deltaScale; ch.y += ch.vy * deltaScale; ch.vy += 0.3 * deltaScale; ch.rot += 0.15 * deltaScale; ctx.save(); ctx.translate(ch.x, ch.y); ctx.rotate(ch.rot); ctx.fillStyle = '#6e2c00'; ctx.beginPath(); ctx.ellipse(0, 4, 16, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#873600'; drawRoundRect(ctx, -8, -8, 16, 10, [4, 4, 0, 0]); ctx.fill(); ctx.restore(); if (ch.y > H + 20) chapeusVoando.splice(i, 1); }
    for (let i = powerups.length - 1; i >= 0; i--) {
        const pw = powerups[i], sX = pw.worldX - worldDistance; desenharPowerup(pw, sX);
        if (meuBoi && meuBoi.vivo && meuBoi.x + 8 < sX + pw.w && meuBoi.x + meuBoi.w - 8 > sX && meuBoi.y - 12 < pw.y + pw.h && meuBoi.y + meuBoi.h > pw.y) { meuBoi.aplicarPowerup(pw.tipo); recentlyDestroyed[pw.pid] = Date.now(); publicarMensagem({ t: 'pwp', pid: pw.pid, pId: meuBoi.id, tipo: pw.tipo }); powerups.splice(i, 1); continue; }
        if (sX < -60) powerups.splice(i, 1);
    }
    for (let i = obstaculos.length - 1; i >= 0; i--) {
        const obs = obstaculos[i], sX = obs.worldX - worldDistance; desenharObstaculo(obs, sX);
        if (meuBoi && meuBoi.vivo && !meuBoi.invulneravel && meuBoi.x + 10 < sX + obs.w && meuBoi.x + meuBoi.w - 10 > sX && meuBoi.y + 6 < obs.y + obs.h && meuBoi.y + meuBoi.h > obs.y + 6) {
            if (meuBoi.tempoTurbo > 0) { recentlyDestroyed[obs.oid] = Date.now(); obstaculos.splice(i, 1); meuBoi.bonusScore += 30; criarImpactoSoco(sX + 15, obs.y + 10); Audio8Bit.smashObstacle(); publicarMensagem({ t: 'obsd', oid: obs.oid, by: meuBoi.id }); continue; }
            if (meuBoi.temChapeu) { meuBoi.temChapeu = false; meuBoi.invulneravel = true; meuBoi.tempoInvulneravel = 60; chapeusVoando.push({ x: meuBoi.x + 25, y: meuBoi.y - 25, vx: -5, vy: -7, rot: 0 }); Audio8Bit.shieldBlock(); adicionarKillFeed(`🤠 Chapéu de <b>${escapeHtml(meuBoi.name)}</b> absorveu impacto!`); continue; }
            meuBoi.vivo = false; publicarMensagem({ t: 'd', id: meuBoi.id, n: meuBoi.name, s: meuBoi.score }); morreu(meuBoi.score, meuBoi.knockouts);
        }
        if (sX < -80) obstaculos.splice(i, 1);
    }

    if (isLocalGhostsMode || soloFallback) ghostsArena.forEach(g => { g.update(deltaScale, meuBoi, ghostsArena); g.draw(); });
    if (isMaster || soloFallback) botsArena.forEach(b => b.draw());
    if (!soloFallback && !isLocalGhostsMode) {
        const agora = Date.now();
        Object.keys(playersMap).forEach(id => { const p = playersMap[id]; if (isMaster && id.startsWith('ia_')) return; if (agora - p.ultimaAtualizacao > 7000) { delete playersMap[id]; return; } p.update(deltaScale); p.draw(); });
    }
    if (meuBoi) {
        meuBoi.update(deltaScale); meuBoi.draw(); GhostRecorder.sample(meuBoi);
        if (meuBoi.score !== lastDisplayedScore) { lastDisplayedScore = meuBoi.score; document.getElementById('score-live').innerText = String(meuBoi.score).padStart(5, '0'); }
        const bT = document.getElementById('badge-turbo'), bC = document.getElementById('badge-chapeu');
        if (meuBoi.tempoTurbo > 0) { bT.classList.add('show'); bC.classList.remove('show'); } else if (meuBoi.temChapeu) { bC.classList.add('show'); bT.classList.remove('show'); } else { bT.classList.remove('show'); bC.classList.remove('show'); }
    }
    for (let i = efeitos.length - 1; i >= 0; i--) { const ef = efeitos[i]; ctx.fillStyle = '#fff'; ctx.font = '900 17px Rubik, sans-serif'; ctx.fillText('🥊 POW!', ef.x, ef.y - (16 - ef.life)); ef.life -= deltaScale; if (ef.life <= 0) efeitos.splice(i, 1); }
    requestAnimationFrame(gameLoop);
}

function morreu(scoreFinal, knockouts = 0) {
    Audio8Bit.death(); if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
    if (meuBoi) GhostRecorder.flush(meuBoi);
    document.getElementById('death-score').innerText = scoreFinal; document.getElementById('death-ko').innerText = `🥊 ${knockouts} nocaute${knockouts === 1 ? '' : 's'}`;
    renderRankingDeathModal(bancoTop3); document.getElementById('modal-death').classList.add('show');
    registrarPontuacaoMemoria(playerName, scoreFinal, true, knockouts); touchState.left = false; touchState.right = false;
}
function respawnPlayer() {
    document.getElementById('modal-death').classList.remove('show'); touchState.left = false; touchState.right = false;
    if (meuBoi) { meuBoi.renascer(); GhostRecorder.reset(); lastDisplayedScore = 0; document.getElementById('score-live').innerText = '00000'; publicarMensagem({ t: 'pos', id: myPlayerId, n: playerName, x: meuBoi.x, y: meuBoi.y, vy: 0, s: 0, v: 1, tr: 0, inv: 1, ch: 1, tb: 0, pal: meuBoi.paletaIndex, bt: meuBoi.bullType }); }
}
function voltarLobby() { window.location.href = `index.php?sala=${encodeURIComponent(CODIGO_MUNDO)}${isQrJoin ? '&play=1' : ''}`; }
function mudarNomeMobile() { const n = prompt('Digite seu apelido:', playerName); if (n && n.trim().length > 0) { playerName = n.trim().substring(0, 12); localStorage.setItem('zebu_player_name', playerName); if (meuBoi) meuBoi.name = playerName; document.getElementById('chip-name').innerText = playerName; } }

const touchState = { left: false, right: false }, keys = {}; let controlsBound = false;
function bindHold(id, onDown, onUp) {
    const b = document.getElementById(id); if (!b) return;
    if (window.PointerEvent) {
        const down = (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (err) { } b.classList.add('pressed'); onDown(); };
        const up = (e) => { e.preventDefault(); e.stopPropagation(); b.classList.remove('pressed'); onUp(); };
        b.addEventListener('pointerdown', down, { passive: false }); b.addEventListener('pointerup', up, { passive: false }); b.addEventListener('pointercancel', up, { passive: false }); b.addEventListener('lostpointercapture', up);
    } else {
        const d = (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } b.classList.add('pressed'); onDown(); };
        const u = (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } b.classList.remove('pressed'); onUp(); };
        b.addEventListener('touchstart', d, { passive: false }); b.addEventListener('touchend', u, { passive: false }); b.addEventListener('touchcancel', u, { passive: false }); b.addEventListener('mousedown', d); b.addEventListener('mouseup', u);
    }
}
function bindTap(id, onTap) { const b = document.getElementById(id); if (!b) return; const h = (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('pressed'); setTimeout(() => b.classList.remove('pressed'), 100); onTap(); }; if (window.PointerEvent) b.addEventListener('pointerdown', h, { passive: false }); else { b.addEventListener('touchstart', h, { passive: false }); b.addEventListener('mousedown', h); } }
function setupTouchControls() {
    if (controlsBound) return; controlsBound = true;
    bindHold('btn-left', () => touchState.left = true, () => touchState.left = false); bindHold('btn-right', () => touchState.right = true, () => touchState.right = false);
    bindTap('btn-jump', () => { if (meuBoi && meuBoi.vivo) meuBoi.pular(); }); bindTap('btn-punch', () => { if (meuBoi && meuBoi.vivo) meuBoi.socar(); });
    setInterval(() => { if (!meuBoi || !meuBoi.vivo) return; const L = touchState.left || keys['ArrowLeft'] || keys['KeyA'], R = touchState.right || keys['ArrowRight'] || keys['KeyD']; if (L && !R) meuBoi.mover(-1); else if (R && !L) meuBoi.mover(1); else meuBoi.pararMover(); }, 1000 / 60);
}
let keyboardBound = false;
function setupKeyboard() {
    if (keyboardBound) return; keyboardBound = true;
    window.addEventListener('keydown', (e) => { if (document.activeElement && document.activeElement.tagName === 'INPUT') return; keys[e.code] = true; if (!meuBoi || !meuBoi.vivo) return; if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); meuBoi.pular(); } if (e.code === 'KeyF' || e.code === 'KeyZ' || e.code === 'KeyE') { e.preventDefault(); meuBoi.socar(); } });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
}

function entrarNaArena(spectator) {
    isSpectator = spectator; isLocalGhostsMode = false;
    const inputName = document.getElementById('player-name').value.trim(), inputRoom = document.getElementById('room-code') ? document.getElementById('room-code').value.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
    if (inputRoom && !isQrJoin) CODIGO_MUNDO = inputRoom;
    playerName = inputName || (isSpectator ? 'Telão' : ('Zebu_' + Math.floor(Math.random() * 90 + 10)));
    if (!isSpectator) localStorage.setItem('zebu_player_name', playerName);
    if (previewAnimId) { cancelAnimationFrame(previewAnimId); previewAnimId = null; }
    document.getElementById('room-pill').innerText = `[${CODIGO_MUNDO}]`;
    const rn = document.getElementById('telao-room-name'); if (rn) rn.innerText = CODIGO_MUNDO;
    document.body.classList.toggle('is-spectator', spectator);
    document.getElementById('modal-start').classList.remove('show');
    document.getElementById('modal-connecting').classList.add('show');
    Audio8Bit.init(); Audio8Bit.startMusic();
    if (isSpectator) {
        const qrBox = document.getElementById('telao-qrcode-box'), qrImg = document.getElementById('qr-image'), urlObj = new URL(window.location.href);
        urlObj.search = `?sala=${encodeURIComponent(CODIGO_MUNDO)}&play=1`;
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&margin=4&data=${encodeURIComponent(urlObj.toString())}`;
        qrBox.classList.add('show'); document.getElementById('score-label-txt').innerText = 'LÍDER'; document.getElementById('score-live').innerText = 'TELÃO';
    }
    iniciarRedeP2P();
}

async function entrarModoLocalFantasmas(focusName = '') {
    isSpectator = false; isLocalGhostsMode = true; isMaster = false; relayMode = false; soloFallback = false;
    limparTimersRede(); fecharConexoesWebRTC();
    const inputName = document.getElementById('player-name').value.trim();
    playerName = inputName || ('Zebu_' + Math.floor(Math.random() * 90 + 10));
    localStorage.setItem('zebu_player_name', playerName);
    if (previewAnimId) { cancelAnimationFrame(previewAnimId); previewAnimId = null; }
    document.body.classList.remove('is-spectator'); document.getElementById('modal-start').classList.remove('show');
    document.getElementById('room-pill').innerText = '[LOCAL 👻]';
    Audio8Bit.init(); Audio8Bit.startMusic();
    ghostsArena = await carregarFantasmasParaArena(playerName, focusName);
    atualizarBadgeRede(`${ghostsArena.length} Fantasmas`, true); atualizarDisplayPing(0, false);
    iniciarJogoLocal();
    adicionarKillFeed(`👻 <b>${ghostsArena.length} jogadores fantasmas</b> carregados na pista!`);
}

function iniciarJogoLocal() {
    if (jogoInicializado) return; jogoInicializado = true; jogoAtivo = true; carregarRankingCache();
    if (!isSpectator) {
        meuBoi = new PlayerBoi(myPlayerId, playerName, true, selectedSkinIdx, selectedBullType);
        GhostRecorder.reset(); setupTouchControls();
document.getElementById('chip-name').innerText = playerName;
        document.getElementById('mobile-name-chip').style.display = 'block';
    }
    setupKeyboard(); fitCanvas(); lastFrameTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function fitCanvas() {
    const vw = window.innerWidth, vh = window.innerHeight, aspect = W / H, isMobile = isMobileDevice();
    const rb = (isMobile && !isSpectator) ? 105 : 16, pad = isMobile ? 6 : 14;
    const aw = vw - pad * 2, ah = vh - rb - pad;
    let w, h; if (aw / ah > aspect) { h = ah; w = h * aspect; } else { w = aw; h = w / aspect; }
    canvasContainer.style.width = w + 'px'; canvasContainer.style.height = h + 'px';
    document.getElementById('game-wrapper').style.paddingBottom = rb + 'px';
    const mc = document.getElementById('mobile-controls');
    if (mc) { if (isMobile && !isSpectator && jogoAtivo) mc.classList.add('active'); else mc.classList.remove('active'); }
}

document.getElementById('sound-toggle').addEventListener('click', (e) => { e.stopPropagation(); Audio8Bit.toggle(); atualizarBotoesSom(); });
document.getElementById('music-toggle').addEventListener('click', (e) => { e.stopPropagation(); Audio8Bit.toggleMusic(); atualizarBotoesSom(); });
const unlockAudio = () => { Audio8Bit.init(); if (jogoAtivo) Audio8Bit.startMusic(); };
document.addEventListener('pointerdown', unlockAudio, { passive: true });
document.addEventListener('touchstart', unlockAudio, { passive: true });
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', () => setTimeout(fitCanvas, 200));
window.addEventListener('beforeunload', () => {
    if (meuBoi && GhostRecorder.frames.length >= 12) GhostRecorder.flush(meuBoi);
    publicarMensagem({ t: 'leave', id: myPlayerId });
    fecharConexoesWebRTC();
});

atualizarBotoesSom();
inicializarLobby();
fitCanvas();
