const CORES_BOIS = Object.freeze([
    { corpo: '#f2f4f4', sombra: '#bdc3c7', chifre: '#fff', rabo: '#555' },
    { corpo: '#2c3e50', sombra: '#1a252f', chifre: '#95a5a6', rabo: '#111' },
    { corpo: '#b9770e', sombra: '#935116', chifre: '#f7dc6f', rabo: '#5a3805' },
    { corpo: '#7f8c8d', sombra: '#566573', chifre: '#2c3e50', rabo: '#333' },
    { corpo: '#f39c12', sombra: '#d68910', chifre: '#fff', rabo: '#784206' },
    { corpo: '#8e24aa', sombra: '#5b1470', chifre: '#f3e5f5', rabo: '#3b0a4a' },
    { corpo: '#c0392b', sombra: '#8e2318', chifre: '#fdebd0', rabo: '#4a0d07' }
]);
const TIPOS_BOI = ['nelore', 'bufalo', 'rodeio', 'vaidoso'];

function drawRoundRect(c, x, y, w, h, r) {
    if (typeof c.roundRect === 'function') { c.beginPath(); c.roundRect(x, y, w, h, r); return; }
    const rad = Array.isArray(r) ? r[0] : (r || 0);
    c.beginPath(); c.moveTo(x + rad, y); c.lineTo(x + w - rad, y); c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad); c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h); c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad); c.quadraticCurveTo(x, y, x + rad, y); c.closePath();
}

function desenharZebu(c, x, y, paleta, tropecando, f, name, isLocal, invuln, temChapeu, tempoTurbo, score, bullType = 'nelore', hideLabel = false, alphaOverride = 1, labelPrefix = '') {
    if (!paleta) paleta = CORES_BOIS[0];
    const tipo = TIPOS_BOI.includes(bullType) ? bullType : 'nelore';
    c.save(); c.translate(x, y);
    let alpha = alphaOverride; if (invuln) alpha = Math.min(alpha, 0.45 + Math.sin(f * 0.35) * 0.35);
    c.globalAlpha = Math.max(0.15, Math.min(1, alpha));
    if (tropecando) c.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
    if (tempoTurbo > 0) { c.strokeStyle = f % 4 === 0 ? '#ff4500' : '#ffd700'; c.lineWidth = 2.5; c.beginPath(); c.arc(15, -2, 42, 0, Math.PI * 2); c.stroke(); }

    const corCorpo = tropecando ? '#e74c3c' : (tempoTurbo > 0 ? '#ff7f50' : paleta.corpo);
    const corSombra = tropecando ? '#c0392b' : paleta.sombra;
    const animVel = tempoTurbo > 0 ? 0.6 : 0.3;

    c.strokeStyle = paleta.rabo || '#555'; c.lineWidth = 3; c.beginPath(); c.moveTo(-16, -10); c.quadraticCurveTo(-26, -5 + Math.sin(f * animVel) * 5, -22, 6); c.stroke();
    c.fillStyle = '#222'; c.fillRect(-10 + Math.sin(f * animVel) * 8, 14, 6, 16); c.fillRect(-2 - Math.sin(f * animVel) * 8, 14, 6, 16);
    c.fillStyle = corCorpo;
    if (tipo === 'bufalo') { drawRoundRect(c, -18, -20, 54, 34, 10); c.fill(); } else { drawRoundRect(c, -16, -18, 50, 32, 9); c.fill(); }
    if (tipo === 'vaidoso') { c.fillStyle = corSombra; c.beginPath(); c.arc(-3, -6, 7, 0, Math.PI * 2); c.arc(14, 3, 5, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = corSombra; c.beginPath();
    if (tipo === 'bufalo') c.ellipse(12, -21, 15, 11, 0, 0, Math.PI * 2);
    else if (tipo === 'nelore') c.ellipse(10, -24, 10, 16, Math.PI / 14, 0, Math.PI * 2);
    else c.ellipse(10, -21, 11, 14, Math.PI / 12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#111'; c.fillRect(15 - Math.sin(f * animVel) * 8, 14, 6, 16); c.fillRect(24 + Math.sin(f * animVel) * 8, 14, 6, 16);
    c.fillStyle = corCorpo; c.beginPath(); c.moveTo(25, -16); c.lineTo(50, -8); c.lineTo(48, 6); c.lineTo(25, 2); c.closePath(); c.fill();
    c.fillStyle = '#111'; c.beginPath(); c.arc(46, -1, 3.5, 0, Math.PI * 2); c.fill();
    if (tipo === 'rodeio') { c.strokeStyle = '#fbbf24'; c.lineWidth = 2; c.beginPath(); c.arc(47, 4, 4, 0, Math.PI * 2); c.stroke(); }
    c.fillStyle = tropecando ? '#e74c3c' : '#000'; c.beginPath(); c.arc(34, -9, 2.6, 0, Math.PI * 2); c.fill();
    if (tipo === 'rodeio') { c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, -13); c.lineTo(38, -11); c.stroke(); }
    c.fillStyle = corSombra; c.beginPath(); c.ellipse(25, -5, 4, 10, Math.PI / 4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = paleta.chifre; c.lineWidth = tipo === 'bufalo' ? 5 : 4; c.beginPath();
    if (tipo === 'bufalo') { c.moveTo(27, -14); c.quadraticCurveTo(13, -24, 21, -35); }
    else if (tipo === 'rodeio') { c.moveTo(28, -15); c.quadraticCurveTo(38, -28, 49, -25); }
    else if (tipo === 'vaidoso') { c.moveTo(27, -15); c.quadraticCurveTo(26, -30, 32, -32); c.stroke(); c.fillStyle = corSombra; c.beginPath(); c.arc(32, -16, 4.5, 0, Math.PI * 2); c.fill(); }
    else { c.moveTo(27, -15); c.quadraticCurveTo(24, -33, 34, -34); }
    if (tipo !== 'vaidoso') c.stroke();
    if (temChapeu) {
        c.save(); c.translate(28, -26); c.fillStyle = '#6e2c00'; c.beginPath(); c.ellipse(0, 4, 20, 5, -0.1, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#873600'; drawRoundRect(c, -10, -11, 20, 13, [6, 6, 0, 0]); c.fill();
        c.fillStyle = '#d4ac0d'; c.fillRect(-10, 0, 20, 3); c.restore();
    }
    if (tropecando) { c.fillStyle = '#f1c40f'; c.font = '14px sans-serif'; c.fillText('💫', 12, -38); }
    if (!hideLabel) {
        c.fillStyle = isLocal ? '#fbbf24' : (alphaOverride < 1 ? '#d8b4fe' : '#fff');
        c.font = 'bold 11px Rubik, sans-serif'; c.textAlign = 'center';
        c.fillText(`${labelPrefix}${name} (${score})`, 15, -42);
    }
    c.restore();
}

class GhostBoi {
    constructor(data, slotIdx = 0) {
        this.id = 'ghost_' + slotIdx + '_' + Math.random().toString(36).substr(2, 4);
        this.name = data.player_name || ('Fantasma_' + (slotIdx + 1));
        this.paletaIndex = typeof data.paleta_index === 'number' ? data.paleta_index : (slotIdx % CORES_BOIS.length);
        this.paleta = CORES_BOIS[this.paletaIndex] || CORES_BOIS[0];
        this.bullType = TIPOS_BOI.includes(data.bull_type) ? data.bull_type : TIPOS_BOI[slotIdx % TIPOS_BOI.length];
        this.alpha = data.highlight ? 0.85 : 0.46;
        this.frames = Array.isArray(data.frames) && data.frames.length >= 2 ? data.frames : [[0, 120, 310, 0, 0, 1, 0], [1000, 180, 310, 0, 0, 1, 10]];
        this.totalDuration = Math.max(1200, this.frames[this.frames.length - 1][0] || 4000);
        this.playTimeMs = data.highlight ? 0 : ((slotIdx * 1730) % this.totalDuration);
        this.lastFrameIdx = -1; this.loopCount = 0;
        this.x = this.frames[0][1] || 120; this.y = this.frames[0][2] || 310;
        this.vivo = true; this.tropecando = false; this.tempoTropeco = 0; this.invulneravel = false;
        this.temChapeu = !!this.frames[0][5]; this.tempoTurbo = this.frames[0][4] ? 100 : 0; this.score = this.frames[0][6] || 0;
    }

    update(deltaScale, alvoPlayer, outrosFantasmas = []) {
        const dtMs = deltaScale * 16.666, prevTime = this.playTimeMs;
        this.playTimeMs = (this.playTimeMs + dtMs) % this.totalDuration;
        if (this.playTimeMs < prevTime) { this.lastFrameIdx = -1; this.loopCount++; }
        if (this.tropecando) { this.tempoTropeco -= deltaScale; if (this.tempoTropeco <= 0) this.tropecando = false; }
        let idx = 0;
        for (let i = 0; i < this.frames.length - 1; i++) { if (this.frames[i][0] <= this.playTimeMs) idx = i; else break; }
        const f0 = this.frames[idx], f1 = this.frames[Math.min(this.frames.length - 1, idx + 1)];
        const alpha = Math.max(0, Math.min(1, (this.playTimeMs - f0[0]) / Math.max(1, f1[0] - f0[0])));
        if (!this.tropecando) {
            this.x += ((f0[1] + (f1[1] - f0[1]) * alpha) - this.x) * Math.min(1, 0.45 * deltaScale);
            this.y += ((f0[2] + (f1[2] - f0[2]) * alpha) - this.y) * Math.min(1, 0.55 * deltaScale);
        }
        this.tempoTurbo = f0[4] ? 100 : 0; this.temChapeu = !!f0[5];
        this.score = (f0[6] || 0) + (this.loopCount * Math.max(60, this.frames[this.frames.length - 1][6] || 80));

        if (f0[3] === 1 && this.lastFrameIdx !== idx) {
            this.lastFrameIdx = idx;
            if (!this.tropecando) {
                criarImpactoSoco(this.x + 42, this.y - 10); Audio8Bit.punch();
                if (alvoPlayer && alvoPlayer.vivo && !alvoPlayer.invulneravel && Math.abs(alvoPlayer.x - this.x) < 92 && Math.abs(alvoPlayer.y - this.y) < 52) {
                    alvoPlayer.levarSoco(alvoPlayer.x >= this.x ? 1 : -1);
                    adicionarKillFeed(`👻 Fantasma de <b>${escapeHtml(this.name)}</b> acertou você!`);
                } else if (Array.isArray(outrosFantasmas)) {
                    for (let k = 0; k < outrosFantasmas.length; k++) {
                        const og = outrosFantasmas[k];
                        if (og && og.id !== this.id && !og.tropecando && Math.abs(og.x - this.x) < 88 && Math.abs(og.y - this.y) < 48) {
                            og.levarSoco(og.x >= this.x ? 1 : -1); break;
                        }
                    }
                }
            }
        }
    }

    levarSoco(dir = 1) {
        if (this.temChapeu) { this.temChapeu = false; chapeusVoando.push({ x: this.x + 25, y: this.y - 25, vx: -4, vy: -6, rot: 0 }); Audio8Bit.shieldBlock(); return; }
        this.tropecando = true; this.tempoTropeco = 65; this.x = Math.max(40, Math.min(W - 200, this.x + dir * 28)); Audio8Bit.moo();
    }

    draw() {
        desenharZebu(ctx, this.x, this.y, this.paleta, this.tropecando, frame, this.name, false, false, this.temChapeu, this.tempoTurbo, this.score, this.bullType, false, this.alpha, '👻 ');
    }
}

function gerarFantasmasIniciais(qtdNeeded, existingNames = []) {
    const presets = [
        { name: 'Zé do Laço', pal: 2, bt: 'nelore', baseX: 140, ampX: 70, jumpEvery: 2200, punchEvery: 3400 },
        { name: 'Maria Bonita', pal: 5, bt: 'vaidoso', baseX: 240, ampX: 90, jumpEvery: 1850, punchEvery: 4100 },
        { name: 'Chico Boiadeiro', pal: 1, bt: 'bufalo', baseX: 330, ampX: 85, jumpEvery: 2500, punchEvery: 2900 },
        { name: 'Lampião Turbo', pal: 6, bt: 'rodeio', baseX: 410, ampX: 110, jumpEvery: 1700, punchEvery: 2600 },
        { name: 'Touro Ventania', pal: 4, bt: 'nelore', baseX: 190, ampX: 100, jumpEvery: 2100, punchEvery: 3700 },
        { name: 'Vaquinha Braba', pal: 0, bt: 'vaidoso', baseX: 290, ampX: 75, jumpEvery: 2300, punchEvery: 3100 },
        { name: 'Coronel Zebu', pal: 3, bt: 'bufalo', baseX: 380, ampX: 65, jumpEvery: 2600, punchEvery: 3900 }
    ];
    const out = [];
    for (let i = 0; i < presets.length && out.length < qtdNeeded; i++) {
        const pr = presets[i]; if (existingNames.includes(pr.name)) continue;
        const frames = [], duration = 12000; let lastJump = -9999, lastPunch = -9999;
        for (let t = 0; t <= duration; t += 125) {
            const x = Math.round(pr.baseX + Math.sin((t / 1300) + i) * pr.ampX);
            if (t - lastJump >= pr.jumpEvery) lastJump = t;
            const dtJump = t - lastJump, y = (dtJump >= 0 && dtJump < 640) ? Math.round(310 - Math.sin((dtJump / 640) * Math.PI) * 115) : 310;
            let punch = 0; if (t > 1000 && (t - lastPunch >= pr.punchEvery)) { lastPunch = t; punch = 1; }
            frames.push([t, Math.max(50, Math.min(680, x)), y, punch, (t > 7000 && t < 9500) ? 1 : 0, t < 5000 ? 1 : 0, Math.floor(t / 35)]);
        }
        out.push({ player_name: pr.name, paleta_index: pr.pal, bull_type: pr.bt, score: 340, frames });
    }
    return out;
}

class BotCompetidor {
    constructor(id, name, personality, paletaIdx, bullType, startX) {
        this.id = id; this.name = name; this.personality = personality; this.paletaIndex = paletaIdx;
        this.paleta = CORES_BOIS[paletaIdx] || CORES_BOIS[0]; this.bullType = bullType || 'nelore';
        this.x = startX; this.y = 310; this.vy = 0; this.vx = 0; this.vivo = true; this.score = 0; this.bonusScore = 0;
        this.distanciaInicial = worldDistance; this.tropecando = false; this.tempoTropeco = 0; this.invulneravel = false;
        this.tempoInvulneravel = 0; this.temChapeu = false; this.tempoTurbo = 0; this.respawnTimer = 0; this.gravidade = 0.65;
        this._wanderDir = (Math.random() - 0.5) * 2; this._decidedObs = {};
        if (personality === 'lazy') { this.detectionRange = 112; this.jumpAccuracy = 0.62; this.earlyPanicChance = 0.05; this.puloForca = -12.6; this.punchRange = 55; this.punchChance = 0.25; this.cooldownMax = 210; this.homeMinX = 75; this.homeMaxX = 240; }
        else if (personality === 'fighter') { this.detectionRange = 148; this.jumpAccuracy = 0.76; this.earlyPanicChance = 0.04; this.puloForca = -13.5; this.punchRange = 105; this.punchChance = 0.90; this.cooldownMax = 80; this.homeMinX = 120; this.homeMaxX = 380; }
        else if (personality === 'greedy') { this.detectionRange = 168; this.jumpAccuracy = 0.84; this.earlyPanicChance = 0.03; this.puloForca = -13.7; this.punchRange = 85; this.punchChance = 0.65; this.cooldownMax = 95; this.homeMinX = 220; this.homeMaxX = 440; }
        else { this.detectionRange = 185; this.jumpAccuracy = 0.72; this.earlyPanicChance = 0.26; this.puloForca = -13.2; this.punchRange = 0; this.punchChance = 0; this.cooldownMax = 240; this.homeMinX = 55; this.homeMaxX = 180; }
        this.cooldownAtual = this.cooldownMax;
    }
    updateAI(obstaculosMundo, todosBois, deltaScale) {
        if (!this.vivo) { this.respawnTimer -= deltaScale; if (this.respawnTimer <= 0) this.renascerBot(); return; }
        this.score = Math.max(0, Math.floor((worldDistance - this.distanciaInicial) / 10) + this.bonusScore);
        if (this.tempoTurbo > 0) this.tempoTurbo -= deltaScale;
        if (this.invulneravel) { this.tempoInvulneravel -= deltaScale; if (this.tempoInvulneravel <= 0) this.invulneravel = false; }
        if (this.cooldownAtual < this.cooldownMax) this.cooldownAtual += deltaScale;
        if (this.tropecando) { this.tempoTropeco -= deltaScale; if (this.tempoTropeco <= 0) this.tropecando = false; }
        if (this.y >= 310 && !this.tropecando) {
            let obsProx = null, menorDist = Infinity;
            for (let i = 0; i < obstaculosMundo.length; i++) {
                const dist = (obstaculosMundo[i].worldX - worldDistance) - this.x;
                if (dist > 0 && dist < this.detectionRange && dist < menorDist) { menorDist = dist; obsProx = obstaculosMundo[i]; }
            }
            if (obsProx) {
                if (this.personality === 'nervous' && menorDist > 125 && !this._decidedObs[obsProx.oid] && Math.random() < this.earlyPanicChance) { this._decidedObs[obsProx.oid] = 'panicked'; this.vy = this.puloForca; Audio8Bit.jump(); }
                if (menorDist < 120 && !this._decidedObs[obsProx.oid]) {
                    const acertou = Math.random() < Math.max(0.45, this.jumpAccuracy - Math.max(0, (velocidade - VELOCIDADE_BASE) * 0.035));
                    this._decidedObs[obsProx.oid] = acertou ? 'jumped' : 'missed';
                    if (acertou) { this.vy = this.puloForca; Audio8Bit.jump(); }
                }
            }
        }
        if (frame % 120 === 0) this._decidedObs = {};
        let alvoProximo = null, distAlvo = Infinity;
        for (let j = 0; j < todosBois.length; j++) {
            const outro = todosBois[j];
            if (outro && outro.id !== this.id && outro.vivo && !outro.invulneravel) { const d = Math.abs(outro.x - this.x); if (d < distAlvo) { distAlvo = d; alvoProximo = outro; } }
        }
        if (this.punchRange > 0 && this.cooldownAtual >= this.cooldownMax && !this.tropecando && alvoProximo && distAlvo < this.punchRange && Math.abs(alvoProximo.y - this.y) < 48 && Math.random() < this.punchChance) {
            this.cooldownAtual = 0;
            if (this.personality === 'fighter' && Math.random() < 0.25) { criarImpactoSoco(this.x + 42, this.y - 10); Audio8Bit.punch(); }
            else {
                const gx = alvoProximo.x + 20, gy = alvoProximo.y - 10, dir = alvoProximo.x >= this.x ? 1 : -1;
                criarImpactoSoco(gx, gy); Audio8Bit.punch();
                if (!soloFallback && !isLocalGhostsMode) publicarMensagem({ t: 's', at: this.id, al: alvoProximo.id, x: gx, y: gy, dir });
                alvoProximo.levarSoco(dir); this.bonusScore += 30;
            }
        }
        if (!this.tropecando) {
            let moveX = this._wanderDir * 0.55;
            if (this.personality === 'fighter' && alvoProximo && distAlvo < 180) moveX = alvoProximo.x > this.x ? 1.5 : -1.5;
            else if (this.personality === 'nervous' && alvoProximo && distAlvo < 110) moveX = alvoProximo.x > this.x ? -1.6 : 1.3;
            else if (this.personality === 'greedy' && powerups.length > 0) { const pwSx = powerups[0].worldX - worldDistance; if (pwSx > this.x && pwSx - this.x < 90 && this.y >= 310 && Math.random() < 0.08) this.vy = this.puloForca; }
            this.x += moveX * deltaScale;
            if (this.x < this.homeMinX) { this.x = this.homeMinX; this._wanderDir = Math.abs(this._wanderDir); }
            if (this.x > this.homeMaxX) { this.x = this.homeMaxX; this._wanderDir = -Math.abs(this._wanderDir); }
            if (Math.random() < 0.015) this._wanderDir = (Math.random() - 0.5) * 2;
        }
        this.y += this.vy * deltaScale;
        if (this.y < 310) this.vy += this.gravidade * deltaScale; else { this.y = 310; this.vy = 0; }
    }
    levarSoco(dir = 1) {
        if (this.invulneravel) return;
        if (this.temChapeu) { this.temChapeu = false; chapeusVoando.push({ x: this.x + 25, y: this.y - 25, vx: -4, vy: -6, rot: 0 }); Audio8Bit.shieldBlock(); return; }
        this.tropecando = true; this.tempoTropeco = 55; this.x = Math.max(45, Math.min(W - 220, this.x + dir * 24)); Audio8Bit.moo();
    }
    aplicarPowerup(tipo) {
        if (tipo === 'pimenta') { if (this.temChapeu) { this.temChapeu = false; chapeusVoando.push({ x: this.x + 25, y: this.y - 25, vx: -4, vy: -6, rot: 0 }); } this.tempoTurbo = 260; Audio8Bit.powerupTurbo(); }
        else if (tipo === 'chapeu') { this.tempoTurbo = 0; this.temChapeu = true; Audio8Bit.powerupHat(); }
    }
    matarBot() { this.vivo = false; Audio8Bit.death(); if (!soloFallback && !isLocalGhostsMode) publicarMensagem({ t: 'd', id: this.id, n: this.name, s: this.score }); adicionarKillFeed(`🥩 <b>${escapeHtml(this.name)}</b> tropeçou e virou churrasco!`); this.respawnTimer = (this.personality === 'lazy') ? 240 : 170; }
    renascerBot() { this.vivo = true; this.score = 0; this.bonusScore = 0; this.distanciaInicial = worldDistance; this.y = 310; this.vy = 0; this.tropecando = false; this.invulneravel = true; this.tempoInvulneravel = 150; this.temChapeu = false; this.tempoTurbo = 0; this._decidedObs = {}; }
    draw() { if (!this.vivo) return; desenharZebu(ctx, this.x, this.y, this.paleta, this.tropecando, frame, this.name, false, this.invulneravel, this.temChapeu, this.tempoTurbo, this.score, this.bullType); }
}

class PlayerBoi {
    constructor(id, name, isLocal = false, paletaIdx = null, bullType = 'nelore') {
        this.id = id; this.name = name; this.isLocal = isLocal; this.bullType = TIPOS_BOI.includes(bullType) ? bullType : 'nelore';
        this.x = 90 + Math.random() * 40; this.y = 310; this.alvoX = this.x; this.alvoY = this.y; this.w = 50; this.h = 42;
        this.vy = 0; this.vx = 0; this.gravidade = 0.65; this.puloForca = -13.5; this.noChao = true; this.vivo = true;
        this.score = 0; this.bonusScore = 0; this.knockouts = 0; this.distanciaInicial = worldDistance;
        this.tropecando = false; this.tempoTropeco = 0; this.invulneravel = isLocal; this.tempoInvulneravel = isLocal ? 90 : 0;
        const pIdx = (typeof paletaIdx === 'number' && paletaIdx >= 0 && paletaIdx < CORES_BOIS.length) ? paletaIdx : Math.floor(Math.random() * CORES_BOIS.length);
        this.paletaIndex = pIdx; this.paleta = CORES_BOIS[pIdx] || CORES_BOIS[0];
        this.cooldownMax = 80; this.cooldownAtual = 80; this.temChapeu = true; this.tempoTurbo = 0; this.ultimaAtualizacao = Date.now();
    }
    pular() { if (this.noChao && this.vivo && !this.tropecando) { this.vy = this.puloForca; this.noChao = false; if (this.isLocal) { Audio8Bit.jump(); if (navigator.vibrate) navigator.vibrate(20); soltarPoeira(this.x, this.y); } } }
    mover(dir) { if (!this.vivo || this.tropecando) return; this.vx = dir * 4.9 * (this.tempoTurbo > 0 ? 1.45 : 1); }
    pararMover() { this.vx = 0; }
    socar() {
        if (!this.vivo || this.tropecando || this.cooldownAtual < this.cooldownMax) return;
        this.cooldownAtual = 0;
        if (this.isLocal) { pendingGhostPunch = 1; Audio8Bit.punch(); if (navigator.vibrate) navigator.vibrate(30); const b = document.getElementById('btn-punch'); if (b) b.classList.add('btn-cooldown'); }
        let alvo = null, mD = Infinity;
        const candidatos = [...Object.values(playersMap)];
        if (isMaster || soloFallback) candidatos.push(...botsArena);
        if (isLocalGhostsMode || soloFallback) candidatos.push(...ghostsArena);
        candidatos.forEach(o => { if (o && o.id !== this.id && o.vivo && !o.invulneravel) { const dx = Math.abs(this.x - o.x), dy = Math.abs(this.y - o.y); if (dx < 95 && dy < 52 && dx < mD) { mD = dx; alvo = o; } } });
        if (alvo) {
            const gx = alvo.x + 20, gy = alvo.y - 10, dir = alvo.x >= this.x ? 1 : -1; criarImpactoSoco(gx, gy);
            const isGhostTarget = String(alvo.id || '').startsWith('ghost_');
            if (!soloFallback && !isLocalGhostsMode && !isGhostTarget) publicarMensagem({ t: 's', at: this.id, al: alvo.id, x: gx, y: gy, dir });
            alvo.levarSoco(dir);
            if (this.isLocal) { const pts = isGhostTarget ? 35 : 50; this.bonusScore += pts; this.knockouts += 1; adicionarKillFeed(`🥊 <b>${escapeHtml(this.name)}</b> acertou ${isGhostTarget ? '👻 ' : ''}<b>${escapeHtml(alvo.name)}</b> (+${pts} pts)!`); }
        } else criarImpactoSoco(this.x + 45, this.y - 10);
    }
    levarSoco(dir = 1) {
        if (this.invulneravel) return;
        if (this.temChapeu) { this.temChapeu = false; chapeusVoando.push({ x: this.x + 25, y: this.y - 25, vx: -4, vy: -6, rot: 0 }); Audio8Bit.shieldBlock(); adicionarKillFeed(`🤠 Chapéu de <b>${escapeHtml(this.name)}</b> bloqueou o soco!`); return; }
        this.tropecando = true; this.tempoTropeco = 55; if (this.isLocal) { this.x = Math.max(40, Math.min(W - 220, this.x + dir * 24)); if (navigator.vibrate) navigator.vibrate([60, 30, 60]); }
        Audio8Bit.moo();
    }
    aplicarPowerup(tipo) {
        if (tipo === 'pimenta') { if (this.temChapeu) { this.temChapeu = false; chapeusVoando.push({ x: this.x + 25, y: this.y - 25, vx: -4, vy: -6, rot: 0 }); } this.tempoTurbo = 260; Audio8Bit.powerupTurbo(); adicionarKillFeed(`🌶️ <b>${escapeHtml(this.name)}</b> ativou TURBO!`); }
        else if (tipo === 'chapeu') { this.tempoTurbo = 0; this.temChapeu = true; Audio8Bit.powerupHat(); adicionarKillFeed(`🤠 <b>${escapeHtml(this.name)}</b> pegou Chapéu!`); }
    }
    renascer() {
        this.vivo = true; this.x = 100; this.y = 310; this.alvoX = 100; this.alvoY = 310; this.vy = 0; this.vx = 0;
        this.tropecando = false; this.cooldownAtual = this.cooldownMax; this.invulneravel = true; this.tempoInvulneravel = 180;
        this.temChapeu = true; this.tempoTurbo = 0; this.score = 0; this.bonusScore = 0; this.knockouts = 0; this.distanciaInicial = worldDistance;
        const b = document.getElementById('btn-punch'); if (b) b.classList.remove('btn-cooldown');
    }
    update(deltaScale) {
        if (this.isLocal) {
            if (!this.vivo) return;
            this.score = Math.max(0, Math.floor((worldDistance - this.distanciaInicial) / 10) + this.bonusScore);
            if (this.tempoTurbo > 0) { this.tempoTurbo -= deltaScale; if (frame % 3 === 0 && particulasFogo.length < 25) particulasFogo.push({ x: this.x - 5 + Math.random() * 8, y: this.y + 12 + Math.random() * 15, vx: -velocidade * 0.8, vy: (Math.random() - 0.5) * 1.5, r: Math.random() * 5 + 2, life: 18 }); }
            if (this.cooldownAtual < this.cooldownMax) { this.cooldownAtual += deltaScale; if (this.cooldownAtual >= this.cooldownMax) { const b = document.getElementById('btn-punch'); if (b) b.classList.remove('btn-cooldown'); } }
            if (this.invulneravel) { this.tempoInvulneravel -= deltaScale; if (this.tempoInvulneravel <= 0) this.invulneravel = false; }
            this.x += this.vx * deltaScale; if (this.x < 40) this.x = 40; if (this.x > W - 220) this.x = W - 220;
            this.y += this.vy * deltaScale;
            if (this.y < 310) this.vy += this.gravidade * deltaScale; else { if (!this.noChao && particulas.length < 25) soltarPoeira(this.x, this.y); this.y = 310; this.vy = 0; this.noChao = true; }
            if (this.noChao && frame % 8 === 0 && particulas.length < 25) soltarPoeira(this.x, this.y);
            if (this.tropecando) { this.tempoTropeco -= deltaScale; if (this.tempoTropeco <= 0) this.tropecando = false; }
        } else {
            if (this.alvoY < 310 || this.vy < 0) { this.alvoY += this.vy * deltaScale; this.vy += this.gravidade * deltaScale; if (this.alvoY >= 310) { this.alvoY = 310; this.vy = 0; } }
            this.x += (this.alvoX - this.x) * Math.min(1, 0.32 * deltaScale); this.y += (this.alvoY - this.y) * Math.min(1, 0.45 * deltaScale);
            if (this.tempoTurbo > 0 && frame % 4 === 0 && particulasFogo.length < 25) particulasFogo.push({ x: this.x - 5, y: this.y + 15, vx: -velocidade * 0.8, vy: (Math.random() - 0.5) * 2, r: 4, life: 14 });
        }
    }
    draw() { if (!this.vivo) return; desenharZebu(ctx, this.x, this.y, this.paleta, this.tropecando, frame, this.name, this.isLocal, this.invulneravel, this.temChapeu, this.tempoTurbo, this.score, this.bullType); }
}
