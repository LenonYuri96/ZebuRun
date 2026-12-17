let currentHostPeerId = '';
const hostPeers = {};
let clientPc = null, clientDc = null;
let isMaster = false, relayMode = false, soloFallback = false, isLocalGhostsMode = false;
let isSameNetworkHint = false, hasRelayClients = false, lastMasterHeartbeat = Date.now(), initialWorldSynced = false, lastSignalId = 0;
const PING_HIGH_P2P_MS = 450, PING_HIGH_RELAY_MS = 900, PING_LOW_RECOVER_MS = 280;
let pingEma = 0, highPingStreak = 0, lowPingStreak = 0, relayInFlight = false, lastWebRtcUpgradeAttempt = 0;
const outboundRelayEvents = [], processedRelayEvents = {};
let syncIntervalId = null, stateIntervalId = null, hbServerIntervalId = null, pingIntervalId = null, posIntervalId = null, signalPollIntervalId = null, relayLoopTimerId = null, soloProbeTimerId = null, telaoRoomsTimerId = null, rankBroadcastTick = 0;

function limparTimersRede() {
    [syncIntervalId, stateIntervalId, hbServerIntervalId, pingIntervalId, posIntervalId, signalPollIntervalId, relayLoopTimerId, soloProbeTimerId, telaoRoomsTimerId].forEach(id => { if (id) { clearInterval(id); clearTimeout(id); } });
    syncIntervalId = stateIntervalId = hbServerIntervalId = pingIntervalId = posIntervalId = signalPollIntervalId = relayLoopTimerId = soloProbeTimerId = telaoRoomsTimerId = null;
}
function fecharConexoesWebRTC() {
    if (clientDc) { try { clientDc.close(); } catch (e) { } clientDc = null; }
    if (clientPc) { try { clientPc.close(); } catch (e) { } clientPc = null; }
    Object.keys(hostPeers).forEach(cid => { try { if (hostPeers[cid].dc) hostPeers[cid].dc.close(); } catch (e) { } try { if (hostPeers[cid].pc) hostPeers[cid].pc.close(); } catch (e) { } delete hostPeers[cid]; });
}
function getRtcConfig() {
    const servers = (window.ZEBU_BOOT && Array.isArray(window.ZEBU_BOOT.iceServers) && window.ZEBU_BOOT.iceServers.length) ? window.ZEBU_BOOT.iceServers : [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
    return { iceServers: servers, iceTransportPolicy: 'all', iceCandidatePoolSize: 4 };
}
function waitIceGathering(pc, maxMs = 750) {
    return new Promise(resolve => {
        if (!pc || pc.iceGatheringState === 'complete') { resolve(); return; }
        let done = false;
        const finish = () => { if (done) return; done = true; pc.removeEventListener('icegatheringstatechange', onState); resolve(); };
        const onState = () => { if (pc.iceGatheringState === 'complete') finish(); };
        pc.addEventListener('icegatheringstatechange', onState); setTimeout(finish, maxMs);
    });
}
async function apiPost(route, payload, timeoutMs = 2600) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null, tId = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try { return await (await fetch(`index.php?route=${encodeURIComponent(route)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })).json(); } finally { if (tId) clearTimeout(tId); }
}
async function apiGet(route, timeoutMs = 2600) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null, tId = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try { return await (await fetch(`index.php?route=${encodeURIComponent(route)}`, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })).json(); } finally { if (tId) clearTimeout(tId); }
}

function salvarFantasmaLocalCache(ghostObj) {
    try {
        let list = JSON.parse(localStorage.getItem('zb_local_ghosts') || '[]');
        if (!Array.isArray(list)) list = [];
        list = list.filter(g => g && g.player_name !== ghostObj.player_name);
        list.unshift(ghostObj);
        localStorage.setItem('zb_local_ghosts', JSON.stringify(list.slice(0, 7)));
    } catch (e) { }
}
function salvarFantasmaGlobal(ghostObj) {
    if (!ghostObj || !Array.isArray(ghostObj.frames) || ghostObj.frames.length < 8) return;
    salvarFantasmaLocalCache(ghostObj);
    if (navigator.onLine === false) return;
    apiPost('api/ghost_save', { name: ghostObj.player_name, pal: ghostObj.paleta_index, bull_type: ghostObj.bull_type, score: ghostObj.score, frames: ghostObj.frames }, 3500).catch(() => { });
}

function obterResumoSalasOffline(apiOfflineRooms = []) {
    const map = new Map();
    if (Array.isArray(apiOfflineRooms)) apiOfflineRooms.forEach(r => { if (r && r.player_name) map.set(r.player_name, r); });
    try {
        const locais = JSON.parse(localStorage.getItem('zb_local_ghosts') || '[]');
        if (Array.isArray(locais)) locais.forEach(lg => { if (lg && lg.player_name && !map.has(lg.player_name)) map.set(lg.player_name, { player_name: lg.player_name, score: lg.score || 0 }); });
    } catch (e) { }
    return Array.from(map.values()).slice(0, 6);
}

async function carregarFantasmasParaArena(excludeName = '', focusName = '') {
    let pool = [];
    if (window.ZEBU_BOOT && Array.isArray(window.ZEBU_BOOT.initialGhosts)) pool.push(...window.ZEBU_BOOT.initialGhosts);
    if (navigator.onLine !== false) {
        try {
            const res = await apiGet(`api/ghosts&limit=8&exclude=${encodeURIComponent(excludeName)}`, 1800);
            if (res && res.ok && Array.isArray(res.ghosts) && res.ghosts.length > 0) pool = res.ghosts;
        } catch (e) { }
    }
    try {
        const locais = JSON.parse(localStorage.getItem('zb_local_ghosts') || '[]');
        if (Array.isArray(locais)) locais.forEach(lg => { if (lg && lg.player_name && !pool.some(p => p.player_name === lg.player_name)) pool.push(lg); });
    } catch (e) { }
    let filtrados = excludeName ? pool.filter(g => g && g.player_name !== excludeName) : [...pool];
    if (filtrados.length === 0) filtrados = pool;
    if (filtrados.length < 7) {
        const nomesUsados = filtrados.map(g => g.player_name); if (excludeName) nomesUsados.push(excludeName);
        filtrados.push(...gerarFantasmasIniciais(7 - filtrados.length, nomesUsados));
    }
    if (focusName) {
        const idx = filtrados.findIndex(g => g.player_name === focusName);
        if (idx >= 0) {
            const item = { ...filtrados.splice(idx, 1)[0], highlight: true };
            filtrados.unshift(item);
        }
    }
    if (focusName) {
        const idx = filtrados.findIndex(g => g.player_name === focusName);
        if (idx >= 0) {
            const item = { ...filtrados.splice(idx, 1)[0], highlight: true };
            filtrados.unshift(item);
        }
    }
    return filtrados.slice(0, 7).map((g, idx) => new GhostBoi(g, idx));
}

async function verificarTipoRotaWebRTC(pc) {
    if (!pc || typeof pc.getStats !== 'function') return;
    try {
        const stats = await pc.getStats(); let activePair = null; const candidates = {};
        stats.forEach(report => { if (report.type === 'local-candidate' || report.type === 'remote-candidate') candidates[report.id] = report; else if (report.type === 'candidate-pair' && (report.selected || (report.nominated && report.state === 'succeeded'))) activePair = report; });
        if (activePair) {
            const tipo = (candidates[activePair.localCandidateId] && candidates[activePair.localCandidateId].candidateType) || '';
            const rTipo = (candidates[activePair.remoteCandidateId] && candidates[activePair.remoteCandidateId].candidateType) || '';
            const prefix = isSpectator ? '📺 ' : '';
            if (tipo === 'host' && rTipo === 'host') atualizarBadgeRede(`${prefix}🏠 LAN Direta`);
            else if (isSameNetworkHint) atualizarBadgeRede(`${prefix}🏠 Wi-Fi Direto`);
            else if (tipo === 'relay' || rTipo === 'relay') atualizarBadgeRede(`${prefix}🔀 P2P TURN`);
            else atualizarBadgeRede(`${prefix}⚡ P2P Direto`);
        }
    } catch (e) { }
}

function medirPing() {
    if (document.hidden || isLocalGhostsMode) return;
    if (isMaster) atualizarDisplayPing(1, false);
    else if (!soloFallback && !relayMode && clientDc && clientDc.readyState === 'open') { try { clientDc.send(JSON.stringify({ t: 'ping', ts: Math.round(performance.now()) })); } catch (e) { } }
}

function atualizarDisplayPing(ms, avaliarQualidade = true) {
    if (document.hidden) return;
    const mv = document.getElementById('mobile-ping-val'), ht = document.getElementById('hud-ping-text'), dot = document.getElementById('ping-indicator');
    if (isLocalGhostsMode) {
        if (mv) { mv.innerText = 'LOCAL'; mv.style.color = '#d8b4fe'; }
        if (ht) ht.innerText = 'OFFLINE';
        if (dot) dot.style.background = '#a855f7';
        return;
    }
    pingEma = pingEma > 0 ? Math.round(pingEma * 0.55 + ms * 0.45) : ms;
    const shown = isMaster ? ms : pingEma;
    if (mv) mv.innerText = `${shown} ms`; if (ht) ht.innerText = `${shown} ms`;
    let cor = '#10b981'; if (shown > 90 && shown <= 280) cor = '#f59e0b'; else if (shown > 280) cor = '#ef4444';
    if (dot) dot.style.background = cor; if (mv) mv.style.color = cor;
    if (!isMaster && !isSpectator && avaliarQualidade && jogoAtivo && !soloFallback) {
        const limite = relayMode ? PING_HIGH_RELAY_MS : PING_HIGH_P2P_MS;
        if (ms > limite) { highPingStreak++; if (highPingStreak >= 3) entrarModoIndividualPorPing(shown); }
        else highPingStreak = Math.max(0, highPingStreak - 1);
    }
}

function atualizarBadgeRede(txt, isSolo = false) {
    const el = document.getElementById('network-text'), badge = document.getElementById('network-badge');
    if (el) el.innerText = isSolo ? `👻 ${txt}` : txt;
    if (badge) badge.classList.toggle('is-solo', isSolo);
}
function setConnectStatus(txt) { const el = document.getElementById('connect-status'); if (el) el.innerText = txt; }

function alternarModoRedeManual(e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    if (isMaster || isSpectator) return;
    if (isLocalGhostsMode) { isLocalGhostsMode = false; soloFallback = true; voltarModoOnlineAutomatico(); return; }
    if (soloFallback) voltarModoOnlineAutomatico(); else entrarModoIndividualPorPing(pingEma || 500);
}

async function entrarModoIndividualPorPing(pingAtualMs) {
    if (isMaster || soloFallback || isSpectator) return;
    soloFallback = true; relayMode = false; highPingStreak = 0; lowPingStreak = 0;
    limparTimersRede(); fecharConexoesWebRTC(); Object.keys(playersMap).forEach(k => delete playersMap[k]);
    if (ghostsArena.length === 0) ghostsArena = await carregarFantasmasParaArena(playerName);
    atualizarBadgeRede(`Local (${pingAtualMs}ms)`, true);
    mostrarToast('📶 Ping alto! Fantasmas locais ativados');
    adicionarKillFeed('👻 Ping alto — correndo contra <b>7 Fantasmas</b> até a rede estabilizar.');
    agendarSondagemRetornoOnline();
}

function agendarSondagemRetornoOnline() {
    if (!soloFallback || isMaster || isLocalGhostsMode) return;
    soloProbeTimerId = setTimeout(async () => {
        if (!soloFallback || isMaster || isLocalGhostsMode) return;
        const t0 = performance.now();
        try {
            const res = await apiGet('api/ping', 2000), rtt = Math.round(performance.now() - t0);
            atualizarDisplayPing(rtt, false);
            if (res && res.ok && rtt <= PING_LOW_RECOVER_MS) { lowPingStreak++; if (lowPingStreak >= 2) { voltarModoOnlineAutomatico(); return; } }
            else lowPingStreak = 0;
        } catch (e) { lowPingStreak = 0; atualizarDisplayPing(999, false); }
        agendarSondagemRetornoOnline();
    }, 4500);
}

async function voltarModoOnlineAutomatico() {
    if (!soloFallback || isMaster) return;
    soloFallback = false; isLocalGhostsMode = false; lowPingStreak = 0; highPingStreak = 0; pingEma = 0; initialWorldSynced = false;
    mostrarToast('✅ Voltando ao Online...'); atualizarBadgeRede('⚡ Conectando...');
    await descobrirOuAssumirHost();
}

async function iniciarRedeP2P() {
    limparTimersRede(); fecharConexoesWebRTC();
    initialWorldSynced = false; relayMode = false; soloFallback = false; isLocalGhostsMode = false;
    isSameNetworkHint = false; hasRelayClients = false; highPingStreak = 0; lowPingStreak = 0; lastSignalId = 0;
    atualizarBadgeRede('⚡ Conectando...'); setConnectStatus(`Entrando na sala "${CODIGO_MUNDO}"...`);
    await descobrirOuAssumirHost();
}

async function descobrirOuAssumirHost() {
    try {
        const res = await apiPost('api/room_join', { room: CODIGO_MUNDO, peer_id: myPlayerId, name: playerName, is_public: true, prefer_host: false }, 4000);
        if (res && res.ok && res.role === 'host') { isSameNetworkHint = true; ativarModoHost(); }
        else if (res && res.ok && res.host_peer_id) { currentHostPeerId = res.host_peer_id; isSameNetworkHint = !!res.same_network; conectarAoHostWebRTC(res.host_peer_id, false); }
        else ativarModoHost();
    } catch (e) { if (!isSpectator && jogoAtivo) entrarModoIndividualPorPing(999); else ativarModoHost(); }
}

function serializarBoi(b) {
    return { id: b.id, n: b.name, x: Math.round(b.x), y: Math.round(b.y), vy: Math.round(b.vy * 10) / 10, s: b.score, v: b.vivo ? 1 : 0, tr: b.tropecando ? 1 : 0, inv: b.invulneravel ? 1 : 0, ch: b.temChapeu ? 1 : 0, tb: Math.round(b.tempoTurbo), pal: b.paletaIndex, bt: b.bullType || 'nelore' };
}

function ativarModoHost() {
    isMaster = true; relayMode = false; soloFallback = false; isLocalGhostsMode = false;
    currentHostPeerId = myPlayerId; initialWorldSynced = true; limparTimersRede();
    atualizarBadgeRede(isSpectator ? '📺 Telão (Host)' : '⚡ Host da Sala'); atualizarDisplayPing(1, false);
    document.getElementById('modal-connecting').classList.remove('show');
    if (!jogoAtivo) iniciarJogoLocal();

    syncIntervalId = setInterval(() => {
        if (!jogoAtivo) return; rankBroadcastTick++;
        const pkt = { t: 'wsync', d: Math.round(worldDistance), v: velocidade, nv: nivelVelocidade, ts: Date.now(), b: botsArena.map(serializarBoi) };
        if (rankBroadcastTick % 10 === 0) pkt.top = bancoTop3;
        broadcastMensagem(pkt);
        if (meuBoi && meuBoi.vivo) broadcastMensagem({ t: 'pos', ...serializarBoi(meuBoi) });
    }, 50);

    stateIntervalId = setInterval(() => {
        if (!jogoAtivo) return;
        broadcastMensagem({
            t: 'wstate', d: Math.round(worldDistance), v: velocidade, ts: Date.now(),
            obs: obstaculos.filter(o => (o.worldX - worldDistance) > -100 && (o.worldX - worldDistance) < W + 1000).map(o => ({ oid: o.oid, tipo: o.tipo, worldX: o.worldX, y: o.y, w: o.w, h: o.h })),
            pw: powerups.filter(p => (p.worldX - worldDistance) > -100 && (p.worldX - worldDistance) < W + 1000).map(p => ({ pid: p.pid, tipo: p.tipo, worldX: p.worldX, y: p.y, w: p.w, h: p.h }))
        });
    }, 1000);

    signalPollIntervalId = setInterval(pollSinaisHost, 900); pollSinaisHost();
    const enviarHb = () => {
        if (!isMaster) return;
        const count = Object.keys(playersMap).filter(id => !id.startsWith('ia_')).length + (isSpectator ? 0 : 1);
        apiPost('api/room_heartbeat', { room: CODIGO_MUNDO, peer_id: myPlayerId, players_count: count }).catch(() => { });
    };
    enviarHb(); hbServerIntervalId = setInterval(enviarHb, 15000);
    agendarRelayHost();
    if (isSpectator) iniciarMonitorSalasTelao();
}

async function pollSinaisHost() {
    if (!isMaster) return;
    try {
        const res = await apiPost('api/signal_poll', { room: CODIGO_MUNDO, to_id: myPlayerId, after_id: lastSignalId }, 2500);
        if (res && res.ok && Array.isArray(res.signals)) {
            for (const sig of res.signals) {
                lastSignalId = Math.max(lastSignalId, parseInt(sig.id, 10) || 0);
                if (sig.type === 'offer' && sig.from_id && sig.sdp) responderOfertaWebRTC(sig.from_id, sig.sdp);
            }
        }
    } catch (e) { }
}

async function responderOfertaWebRTC(clientId, offerSdpJson) {
    try {
        if (hostPeers[clientId]) { try { if (hostPeers[clientId].dc) hostPeers[clientId].dc.close(); } catch (e) { } try { if (hostPeers[clientId].pc) hostPeers[clientId].pc.close(); } catch (e) { } }
        const pc = new RTCPeerConnection(getRtcConfig()); hostPeers[clientId] = { pc, dc: null };
        pc.ondatachannel = (ev) => {
            const dc = ev.channel; hostPeers[clientId].dc = dc;
            dc.onopen = () => {
                try {
                    dc.send(JSON.stringify({
                        t: 'wstate', d: Math.round(worldDistance), v: velocidade,
                        obs: obstaculos.filter(o => (o.worldX - worldDistance) > -100 && (o.worldX - worldDistance) < W + 1000).map(o => ({ oid: o.oid, tipo: o.tipo, worldX: o.worldX, y: o.y, w: o.w, h: o.h })),
                        pw: powerups.filter(p => (p.worldX - worldDistance) > -100 && (p.worldX - worldDistance) < W + 1000).map(p => ({ pid: p.pid, tipo: p.tipo, worldX: p.worldX, y: p.y, w: p.w, h: p.h }))
                    }));
                    Object.values(playersMap).forEach(pl => { if (!pl.id.startsWith('ia_')) dc.send(JSON.stringify({ t: 'pos', ...serializarBoi(pl) })); });
                    if (meuBoi && meuBoi.vivo) dc.send(JSON.stringify({ t: 'pos', ...serializarBoi(meuBoi) }));
                } catch (e) { }
            };
            dc.onmessage = (msgEv) => {
                try {
                    const data = JSON.parse(msgEv.data); if (!data) return;
                    if (data.t === 'ping') { if (dc.readyState === 'open') dc.send(JSON.stringify({ t: 'pong', ts: data.ts })); return; }
                    processarMensagemArena(data);
                    if (['join', 'pos', 's', 'd', 'pwp', 'obsd', 'rank'].includes(data.t)) broadcastMensagem(data, clientId);
                } catch (e) { }
            };
            dc.onclose = () => {
                if (hostPeers[clientId] && hostPeers[clientId].dc === dc) {
                    delete hostPeers[clientId];
                    if (playersMap[clientId]) { delete playersMap[clientId]; broadcastMensagem({ t: 'leave', id: clientId }); }
                }
            };
        };
        await pc.setRemoteDescription(new RTCSessionDescription(JSON.parse(offerSdpJson)));
        const answer = await pc.createAnswer(); await pc.setLocalDescription(answer); await waitIceGathering(pc, 750);
        await apiPost('api/signal_send', { room: CODIGO_MUNDO, from_id: myPlayerId, to_id: clientId, type: 'answer', sdp: JSON.stringify(pc.localDescription) }, 2500);
    } catch (e) { }
}

async function conectarAoHostWebRTC(hostId, isBackgroundUpgrade = false) {
    if (isMaster || soloFallback || isLocalGhostsMode) return;
    if (!isBackgroundUpgrade) {
        isMaster = false; relayMode = false; limparTimersRede();
        setConnectStatus(isSameNetworkHint ? '🏠 Mesma rede! Conectando ao vivo...' : '⚡ Estabelecendo conexão WebRTC direta...');
    }
    let tempPc = null, tempDc = null, connected = false;
    const failToRelay = () => {
        if (connected) return; try { if (tempDc) tempDc.close(); } catch (e) { } try { if (tempPc) tempPc.close(); } catch (e) { }
        if (!isBackgroundUpgrade && !soloFallback && !isMaster && !isLocalGhostsMode) ativarModoRelayCliente();
    };
    const connectTimer = setTimeout(failToRelay, isSameNetworkHint ? 5500 : 5000);
    try {
        tempPc = new RTCPeerConnection(getRtcConfig()); tempDc = tempPc.createDataChannel('zebu', { ordered: false, maxRetransmits: 0 });
        tempDc.onopen = () => {
            connected = true; clearTimeout(connectTimer);
            if (isBackgroundUpgrade && clientPc && clientPc !== tempPc) { try { if (clientDc) clientDc.close(); } catch (e) { } try { clientPc.close(); } catch (e) { } }
            clientPc = tempPc; clientDc = tempDc; relayMode = false; soloFallback = false; highPingStreak = 0; pingEma = 0; limparTimersRede();
            const prefix = isSpectator ? '📺 ' : '';
            atualizarBadgeRede(isSameNetworkHint ? `${prefix}🏠 Wi-Fi Direto` : `${prefix}⚡ P2P Direto`);
            setTimeout(() => verificarTipoRotaWebRTC(clientPc), 800);
            document.getElementById('modal-connecting').classList.remove('show');
            if (!jogoAtivo) iniciarJogoLocal();
            publicarMensagem({ t: 'join', id: myPlayerId, n: playerName, spec: isSpectator, pal: meuBoi ? meuBoi.paletaIndex : selectedSkinIdx, bt: meuBoi ? meuBoi.bullType : selectedBullType });
            pingIntervalId = setInterval(medirPing, 1400); medirPing();
            if (!isSpectator) {
                posIntervalId = setInterval(() => { if (!jogoAtivo || !meuBoi || !meuBoi.vivo || soloFallback || isLocalGhostsMode) return; publicarMensagem({ t: 'pos', ...serializarBoi(meuBoi) }); }, 45);
            } else iniciarMonitorSalasTelao();
        };
        tempDc.onmessage = (ev) => { try { processarMensagemArena(JSON.parse(ev.data)); } catch (e) { } };
        tempDc.onclose = () => { clearTimeout(connectTimer); if (clientDc === tempDc && !relayMode && !isMaster && !soloFallback && !isLocalGhostsMode) { atualizarBadgeRede('⚡ Reconectando...'); ativarModoRelayCliente(); } };
        const offer = await tempPc.createOffer(); await tempPc.setLocalDescription(offer); await waitIceGathering(tempPc, 750);
        await apiPost('api/signal_send', { room: CODIGO_MUNDO, from_id: myPlayerId, to_id: hostId, type: 'offer', sdp: JSON.stringify(tempPc.localDescription) }, 2500);
        for (let i = 0; i < 8; i++) {
            if (connected || isMaster || soloFallback || isLocalGhostsMode) return;
            await new Promise(r => setTimeout(r, 450));
            const res = await apiPost('api/signal_poll', { room: CODIGO_MUNDO, to_id: myPlayerId, after_id: 0 }, 2200);
            if (res && res.ok && Array.isArray(res.signals)) {
                const ans = res.signals.find(s => s.type === 'answer' && s.from_id === hostId);
                if (ans && ans.sdp) { await tempPc.setRemoteDescription(new RTCSessionDescription(JSON.parse(ans.sdp))); break; }
            }
        }
    } catch (e) { clearTimeout(connectTimer); failToRelay(); }
}

async function agendarRelayHost() {
    if (!isMaster) return;
    if (jogoAtivo) {
        try {
            const remotePlayers = Object.values(playersMap).filter(p => !p.id.startsWith('ia_')).map(serializarBoi);
            if (meuBoi) remotePlayers.push(serializarBoi(meuBoi));
            const hostPayload = {
                wsync: { d: Math.round(worldDistance), v: velocidade, nv: nivelVelocidade, ts: Date.now(), b: botsArena.map(serializarBoi), top: bancoTop3 },
                wstate: {
                    d: Math.round(worldDistance), v: velocidade,
                    obs: obstaculos.filter(o => (o.worldX - worldDistance) > -100 && (o.worldX - worldDistance) < W + 900).map(o => ({ oid: o.oid, tipo: o.tipo, worldX: o.worldX, y: o.y, w: o.w, h: o.h })),
                    pw: powerups.filter(p => (p.worldX - worldDistance) > -100 && (p.worldX - worldDistance) < W + 900).map(p => ({ pid: p.pid, tipo: p.tipo, worldX: p.worldX, y: p.y, w: p.w, h: p.h }))
                },
                players: remotePlayers, events: obterEventosRecentes()
            };
            const res = await apiPost('api/relay_sync', { room: CODIGO_MUNDO, sender_id: myPlayerId, is_host: true, payload: hostPayload });
            if (res && res.ok && Array.isArray(res.messages)) {
                hasRelayClients = res.messages.length > 0;
                res.messages.forEach(msg => {
                    try {
                        const p = JSON.parse(msg.payload);
                        if (p && p.pos && !p.pos.spec) processarMensagemArena({ t: 'pos', ...p.pos });
                        if (p && Array.isArray(p.events)) p.events.forEach(ev => processarEventoRelay(ev));
                    } catch (e) { }
                });
            }
        } catch (e) { }
    }
    relayLoopTimerId = setTimeout(agendarRelayHost, hasRelayClients ? 500 : 1500);
}

function ativarModoRelayCliente() {
    if (isMaster || relayMode || soloFallback || isLocalGhostsMode) return;
    relayMode = true; isMaster = false; limparTimersRede(); lastWebRtcUpgradeAttempt = Date.now();
    atualizarBadgeRede(isSpectator ? '📺 🌐 Telão Relay' : '🌐 Relay Online');
    document.getElementById('modal-connecting').classList.remove('show');
    if (!jogoAtivo) iniciarJogoLocal();
    publicarMensagem({ t: 'join', id: myPlayerId, n: playerName, spec: isSpectator, pal: meuBoi ? meuBoi.paletaIndex : selectedSkinIdx, bt: meuBoi ? meuBoi.bullType : selectedBullType });
    agendarRelayCliente();
    if (isSpectator) iniciarMonitorSalasTelao();
}

async function agendarRelayCliente() {
    if (isMaster || !relayMode || soloFallback || isLocalGhostsMode) return;
    if (currentHostPeerId && (Date.now() - lastWebRtcUpgradeAttempt > (isSameNetworkHint ? 6000 : 20000))) {
        lastWebRtcUpgradeAttempt = Date.now(); conectarAoHostWebRTC(currentHostPeerId, true);
    }
    if (jogoAtivo && !relayInFlight) {
        relayInFlight = true; const tInicio = performance.now();
        try {
            const payload = isSpectator ? { pos: { id: myPlayerId, spec: true }, events: [] } : { pos: (meuBoi && meuBoi.vivo) ? serializarBoi(meuBoi) : { id: myPlayerId, n: playerName, v: 0, s: meuBoi ? meuBoi.score : 0, pal: selectedSkinIdx, bt: selectedBullType }, events: obterEventosRecentes() };
            const res = await apiPost('api/relay_sync', { room: CODIGO_MUNDO, sender_id: myPlayerId, is_host: false, payload: payload }, 2500);
            atualizarDisplayPing(Math.max(15, Math.round(performance.now() - tInicio)), true);
            if (soloFallback || isLocalGhostsMode) { relayInFlight = false; return; }
            if (res && res.ok && Array.isArray(res.messages)) {
                let encontrouHost = false;
                res.messages.forEach(msg => {
                    try {
                        const p = JSON.parse(msg.payload);
                        if (msg.is_host) {
                            encontrouHost = true;
                            if (p.wsync) processarMensagemArena({ t: 'wsync', ...p.wsync });
                            if (p.wstate) processarMensagemArena({ t: 'wstate', ...p.wstate });
                            if (Array.isArray(p.players)) p.players.forEach(pl => processarMensagemArena({ t: 'pos', ...pl }));
                        } else if (p && p.pos && !p.pos.spec) processarMensagemArena({ t: 'pos', ...p.pos });
                        if (p && Array.isArray(p.events)) p.events.forEach(ev => processarEventoRelay(ev));
                    } catch (e) { }
                });
                if (!encontrouHost && (Date.now() - lastMasterHeartbeat > 18000)) { relayInFlight = false; tentarMigrarHost(currentHostPeerId); return; }
            }
        } catch (e) { atualizarDisplayPing(950, true); if (soloFallback || isLocalGhostsMode) { relayInFlight = false; return; } }
        relayInFlight = false;
    }
    if (!soloFallback && !isLocalGhostsMode && relayMode && !isMaster) relayLoopTimerId = setTimeout(agendarRelayCliente, 520);
}

async function tentarMigrarHost(oldHostId) {
    if (isMaster || isLocalGhostsMode) return;
    try {
        const res = await apiPost('api/room_claim_host', { room: CODIGO_MUNDO, old_host_peer_id: oldHostId, new_host_peer_id: myPlayerId, name: playerName });
        if (res && res.ok && res.role === 'host') { ativarModoHost(); adicionarKillFeed('👑 Você assumiu como Host da sala!'); }
        else if (res && res.host_peer_id && res.host_peer_id !== myPlayerId) { currentHostPeerId = res.host_peer_id; isSameNetworkHint = !!res.same_network; conectarAoHostWebRTC(res.host_peer_id, false); }
    } catch (e) { if (!relayMode && !soloFallback && !isSpectator) entrarModoIndividualPorPing(999); }
}

/* ==========================================================================
   MONITOR DE SALAS DO TELÃO (ONLINE + SALAS OFFLINE / FANTASMAS)
   ========================================================================== */
function iniciarMonitorSalasTelao() {
    if (!isSpectator) return;
    if (telaoRoomsTimerId) clearInterval(telaoRoomsTimerId);
    atualizarSalasTelao();
    telaoRoomsTimerId = setInterval(atualizarSalasTelao, 10000);
}

let currentOfflineFocusName = '';
async function atualizarSalasTelao() {
    if (!isSpectator) return;
    let rooms = [], offlineSummaries = [];
    try {
        const res = await apiGet('api/rooms', 2500);
        if (res && res.ok) {
            rooms = res.rooms || [];
            offlineSummaries = res.offline_rooms || [];
        }
    } catch (e) { }

    const offlineList = obterResumoSalasOffline(offlineSummaries);
    const listEl = document.getElementById('telao-rooms-list');
    if (listEl) {
        let html = '';
        rooms.forEach(r => {
            const isAtual = !isLocalGhostsMode && r.room_code === CODIGO_MUNDO;
            const code = escapeHtml(r.room_code);
            html += `<div class="mini-item ${isAtual ? 'row-lider' : 'room-chip-btn'}" onclick="trocarSalaTelao('${code}')">
                <span>${isAtual ? '🔴 ' : '📺 '}<b>${code}</b> (${escapeHtml(r.host_name)})</span>
                <span>👥 ${r.players_count || 0}</span>
            </div>`;
        });

        const isGeralOff = isLocalGhostsMode && !currentOfflineFocusName;
        html += `<div class="mini-item ${isGeralOff ? 'row-lider' : 'offline-chip-btn'}" onclick="assistirSalaOfflineTelao('')">
            <span>👻 <b>Arena 7 Fantasmas</b> (Offline)</span>
            <span>👻 7</span>
        </div>`;
        offlineList.forEach(off => {
            const fn = escapeHtml(off.player_name);
            const isThis = isLocalGhostsMode && currentOfflineFocusName === off.player_name;
            html += `<div class="mini-item ${isThis ? 'row-lider' : 'offline-chip-btn'}" onclick="assistirSalaOfflineTelao('${fn}')">
                <span>👻 Offline: <b>${fn}</b></span>
                <span>${off.score || 0} pts</span>
            </div>`;
        });
        listEl.innerHTML = html;
    }

    if (!isLocalGhostsMode && contarJogadoresVivos() === 0) {
        const outraComGente = rooms.find(r => r.room_code !== CODIGO_MUNDO && (r.players_count || 0) > 0);
        if (outraComGente) {
            adicionarKillFeed(`📡 <b>${escapeHtml(outraComGente.room_code)}</b> tem ${outraComGente.players_count} jogador(es)! Clique em <b>Trocar Sala</b>.`);
        }
    }
}

async function assistirSalaOfflineTelao(focusName = '') {
    if (!isSpectator) return;
    publicarMensagem({ t: 'leave', id: myPlayerId });
    limparTimersRede(); fecharConexoesWebRTC();
    isMaster = false; relayMode = false; soloFallback = false; isLocalGhostsMode = true;
    currentOfflineFocusName = focusName || '';
    playersMap = {}; obstaculos = []; powerups = []; efeitos = []; chapeusVoando = [];

    document.getElementById('room-pill').innerText = '[OFFLINE 👻]';
    const rn = document.getElementById('telao-room-name');
    if (rn) rn.innerText = focusName ? `OFFLINE: ${focusName}` : 'OFFLINE: 7 Fantasmas';
    const picker = document.getElementById('telao-room-picker'); if (picker) picker.classList.remove('show');

    ghostsArena = await carregarFantasmasParaArena('', focusName);
    atualizarBadgeRede(focusName ? `Offline: ${focusName}` : '7 Fantasmas', true);
    atualizarDisplayPing(0, false);
    iniciarMonitorSalasTelao();
    mostrarToast(focusName ? `👻 Assistindo corrida de ${focusName}` : '👻 Assistindo Arena Offline (7 Fantasmas)');
}

function trocarSalaTelao(novaSala) {
    if (!isSpectator || !novaSala) return;
    if (!isLocalGhostsMode && novaSala === CODIGO_MUNDO) return;

    publicarMensagem({ t: 'leave', id: myPlayerId });
    limparTimersRede(); fecharConexoesWebRTC();
    playersMap = {}; ghostsArena = []; obstaculos = []; powerups = []; efeitos = []; chapeusVoando = [];
    worldDistance = 0; targetWorldDistance = 0; initialWorldSynced = false;
    isMaster = false; relayMode = false; isLocalGhostsMode = false; currentOfflineFocusName = '';

    CODIGO_MUNDO = novaSala;
    document.getElementById('room-pill').innerText = `[${CODIGO_MUNDO}]`;
    const rn = document.getElementById('telao-room-name'); if (rn) rn.innerText = CODIGO_MUNDO;
    const qrImg = document.getElementById('qr-image');
    if (qrImg) {
        const urlObj = new URL(window.location.href); urlObj.search = `?sala=${encodeURIComponent(CODIGO_MUNDO)}&play=1`;
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&margin=4&data=${encodeURIComponent(urlObj.toString())}`;
    }
    const picker = document.getElementById('telao-room-picker'); if (picker) picker.classList.remove('show');
    mostrarToast(`📺 Assistindo sala: ${CODIGO_MUNDO}`);
    iniciarRedeP2P();
}

function registrarEventoRelay(obj) {
    const ev = { ...obj, evId: myPlayerId + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 4), evTs: Date.now() };
    outboundRelayEvents.push(ev); if (outboundRelayEvents.length > 20) outboundRelayEvents.shift();
}
function obterEventosRecentes() { const l = Date.now() - 3500; while (outboundRelayEvents.length > 0 && outboundRelayEvents[0].evTs < l) outboundRelayEvents.shift(); return outboundRelayEvents; }
function processarEventoRelay(ev) { if (!ev || !ev.evId || processedRelayEvents[ev.evId]) return; processedRelayEvents[ev.evId] = Date.now(); processarMensagemArena(ev); }
function publicarMensagem(obj) {
    if (soloFallback || isLocalGhostsMode) return;
    if (['join', 's', 'd', 'pwp', 'obsd', 'rank'].includes(obj.t)) registrarEventoRelay(obj);
    if (isMaster) broadcastMensagem(obj);
    else if (!relayMode && clientDc && clientDc.readyState === 'open') { try { clientDc.send(JSON.stringify(obj)); } catch (e) { } }
}
function broadcastMensagem(obj, excetoClientId = null) {
    const json = JSON.stringify(obj);
    Object.keys(hostPeers).forEach(cid => { if (cid !== excetoClientId && hostPeers[cid] && hostPeers[cid].dc && hostPeers[cid].dc.readyState === 'open') { try { hostPeers[cid].dc.send(json); } catch (e) { } } });
}
function contarJogadoresVivos() {
    const remotos = Object.values(playersMap).filter(p => p.vivo && !p.id.startsWith('ia_')).length;
    return remotos + ((meuBoi && meuBoi.vivo) ? 1 : 0);
}

function processarMensagemArena(data) {
    if (!data || soloFallback || isLocalGhostsMode) return;
    if (data.t === 'pong') { atualizarDisplayPing(Math.max(1, Math.round(performance.now() - data.ts)), true); return; }
    if (data.id === myPlayerId) return;

    if (data.t === 'join') {
        if (!data.spec && !playersMap[data.id]) { playersMap[data.id] = new PlayerBoi(data.id, data.n, false, data.pal, data.bt || 'nelore'); adicionarKillFeed(`✨ <b>${escapeHtml(data.n)}</b> entrou na arena!`); Audio8Bit.moo(); }
    } else if (data.t === 'pos') {
        if (data.spec) return;
        let p = playersMap[data.id]; if (!p) { p = new PlayerBoi(data.id, data.n, false, data.pal, data.bt || 'nelore'); playersMap[data.id] = p; }
        p.name = data.n || p.name;
        if (typeof data.pal === 'number' && CORES_BOIS[data.pal]) { p.paletaIndex = data.pal; p.paleta = CORES_BOIS[data.pal]; }
        if (data.bt) p.bullType = data.bt;
        p.alvoX = data.x; p.alvoY = data.y; p.vy = data.vy; p.score = data.s; p.vivo = !!data.v; p.tropecando = !!data.tr; p.invulneravel = !!data.inv; p.temChapeu = !!data.ch; p.tempoTurbo = data.tb || 0; p.ultimaAtualizacao = Date.now();
    } else if (data.t === 'wsync') {
        lastMasterHeartbeat = Date.now();
        if (!isMaster) {
            const t = Math.max(0, (Date.now() - (data.ts || Date.now())) / 1000);
            targetWorldDistance = data.d + (data.v * t * 60);
            if (!initialWorldSynced && targetWorldDistance > 0) {
                worldDistance = targetWorldDistance;
                if (meuBoi) meuBoi.distanciaInicial = worldDistance - (Math.max(0, meuBoi.score - meuBoi.bonusScore) * 10);
                initialWorldSynced = true;
            }
            velocidade = data.v; nivelVelocidade = data.nv || 0;
            if (Array.isArray(data.top) && data.top.length > 0) bancoTop3 = data.top;
            if (Array.isArray(data.b)) {
                data.b.forEach(b => {
                    let botP = playersMap[b.id]; if (!botP) { botP = new PlayerBoi(b.id, b.n, false, b.pal, b.bt || 'nelore'); playersMap[b.id] = botP; }
                    if (b.bt) botP.bullType = b.bt;
                    botP.alvoX = b.x; botP.alvoY = b.y; botP.vy = b.vy; botP.score = b.s; botP.vivo = !!b.v; botP.tropecando = !!b.tr; botP.invulneravel = !!b.inv; botP.temChapeu = !!b.ch; botP.tempoTurbo = b.tb; botP.ultimaAtualizacao = Date.now();
                });
            }
        }
    } else if (data.t === 'wstate') {
        if (isMaster) return;
        targetWorldDistance = data.d;
        if (!initialWorldSynced && targetWorldDistance > 0) { worldDistance = targetWorldDistance; if (meuBoi) meuBoi.distanciaInicial = worldDistance - (Math.max(0, meuBoi.score - meuBoi.bonusScore) * 10); initialWorldSynced = true; }
        velocidade = data.v;
        (data.obs || []).forEach(o => { if (!recentlyDestroyed[o.oid] && !obstaculos.find(x => x.oid === o.oid)) obstaculos.push(o); });
        (data.pw || []).forEach(p => { if (!recentlyDestroyed[p.pid] && !powerups.find(x => x.pid === p.pid)) powerups.push(p); });
    } else if (data.t === 's') {
        const dir = data.dir || 1;
        if (meuBoi && data.al === meuBoi.id) meuBoi.levarSoco(dir);
        else if (playersMap[data.al]) playersMap[data.al].levarSoco(dir);
        else { const b = botsArena.find(x => x.id === data.al); if (b) b.levarSoco(dir); }
        criarImpactoSoco(data.x, data.y); Audio8Bit.punch();
    } else if (data.t === 'pwp') {
        recentlyDestroyed[data.pid] = Date.now(); powerups = powerups.filter(pw => pw.pid !== data.pid);
        const alvo = (meuBoi && meuBoi.id === data.pId) ? meuBoi : playersMap[data.pId]; if (alvo) alvo.aplicarPowerup(data.tipo);
    } else if (data.t === 'obsd') {
        recentlyDestroyed[data.oid] = Date.now();
        const e = obstaculos.find(o => o.oid === data.oid); if (e) criarImpactoSoco(e.worldX - worldDistance + 15, e.y + 10);
        obstaculos = obstaculos.filter(o => o.oid !== data.oid); Audio8Bit.smashObstacle();
    } else if (data.t === 'sobs') {
        if (!recentlyDestroyed[data.oid] && !obstaculos.find(o => o.oid === data.oid)) obstaculos.push({ oid: data.oid, tipo: data.tipo, worldX: data.worldX, y: data.y, w: data.w, h: data.h });
    } else if (data.t === 'spw') {
        if (!recentlyDestroyed[data.pid] && !powerups.find(p => p.pid === data.pid)) powerups.push({ pid: data.pid, tipo: data.tipo, worldX: data.worldX, y: data.y, w: data.w, h: data.h });
    } else if (data.t === 'speed_up') { velocidade = data.vel; nivelVelocidade = data.nivel - 1; mostrarAvisoVelocidade(data.nivel, data.vel); }
    else if (data.t === 'speed_reset') { velocidade = VELOCIDADE_BASE; nivelVelocidade = 0; }
    else if (data.t === 'rank') { registrarPontuacaoMemoria(data.n, data.s, false); }
    else if (data.t === 'd') { if (playersMap[data.id]) playersMap[data.id].vivo = false; adicionarKillFeed(`🥩 <b>${escapeHtml(data.n)}</b> virou churrasco!`); }
    else if (data.t === 'leave') { if (playersMap[data.id]) delete playersMap[data.id]; }
}
