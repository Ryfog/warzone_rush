// ============================================================
//  WARZONE RUSH — game.js (réécriture complète v3)
// ============================================================

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');
const W = 800, H = 520;
const GY = 380; // sol (pieds des soldats)

function nuiFetch(ep, data) {
    try {
        const n = typeof GetParentResourceName==='function' ? GetParentResourceName() : 'warzone_rush';
        fetch(`https://${n}/${ep}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data||{}) }).catch(()=>{});
    } catch(e) {}
}

// ── State ─────────────────────────────────────────────────────
const ST = { INTRO:0, PLAY:1, OVER:2 };
let state = ST.INTRO;
let score = 0, frame = 0, dist = 0, spd = 3.5;
let leaderboard = [], replayBtn = null, exitBtn = null;

// ── Horde ─────────────────────────────────────────────────────
const GRAV = 0.6, JF = -14;
const HEAD_X = 160;
let horde = [];

function mkSoldier() {
    return { alive: true, y: GY, vy: 0, onGround: true, af: 0, deathAf: 0 };
}

function resetHorde() {
    horde = [];
    for (let i = 0; i < 5; i++) horde.push(mkSoldier());
}

function aliveCount() { return horde.filter(s=>s.alive).length; }

function doJump() {
    horde.forEach(s => {
        if (s.alive && s.onGround) { s.vy = JF; s.onGround = false; }
    });
}

// Calcule la position X de chaque soldat (espacement dynamique)
function soldierX(idx) {
    const alive = aliveCount();
    const gap = alive <= 1 ? 26 : Math.max(10, Math.min(26, (HEAD_X - 10) / alive));
    return HEAD_X - idx * gap;
}

function updateHorde() {
    let aliveIdx = 0;
    horde.forEach(s => {
        if (!s.alive) { s.deathAf++; return; }
        s.af++;
        s.vy += GRAV;
        s.y  += s.vy;
        if (s.y >= GY) { s.y = GY; s.vy = 0; s.onGround = true; }
        else            { s.onGround = false; }
        s.screenX = soldierX(aliveIdx);
        aliveIdx++;
    });
    // Soldats morts : continuer à décrémenter
    horde.forEach(s => { if (!s.alive && s.deathAf > 30) s.remove = true; });
}

// ── Obstacles ─────────────────────────────────────────────────
let obstacles = [];
let nextObs = 90;

const OBS_TYPES = [
    { t:'barricade', w:64,  h:56,  pts:-50 },
    { t:'tank',      w:90,  h:52,  pts:-50 },
    { t:'bombe',     w:34,  h:42,  pts:-50 },
    { t:'missile',   w:74,  h:28,  pts:-50 },
];

function spawnObs() {
    const def = OBS_TYPES[Math.floor(Math.random()*OBS_TYPES.length)];
    obstacles.push({
        t: def.t, w: def.w, h: def.h,
        x: W + 20,
        y: GY + 2 - def.h,  // posé sur le sol
        af: 0
    });
}

// ── Alliés ────────────────────────────────────────────────────
let allies = [];
let nextAlly = 200;

function spawnAlly() {
    allies.push({ x: W + 20, y: GY - 36, w: 24, h: 36, af: 0 });
}

// ── Effets ────────────────────────────────────────────────────
let parts = [], pops = [];

function boom(x, y) {
    for (let i = 0; i < 12; i++) {
        const a = Math.random()*Math.PI*2, s = 2+Math.random()*5;
        parts.push({ x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s-3, l: 30+Math.random()*15 });
    }
}

function popup(x, y, txt, col) {
    pops.push({ x, y, txt, col: col||'#FFD700', l: 65, vy: -1.8 });
}

// ── Stars BG ──────────────────────────────────────────────────
const STARS = Array.from({length:55}, () => ({
    x: Math.random()*W, y: Math.random()*160, s: Math.random()>.7?2:1, ph: Math.random()*Math.PI*2
}));

// ================================================================
//  DESSIN
// ================================================================
function drawBG() {
    // Ciel
    const sky = ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#080818'); sky.addColorStop(.5,'#180820'); sky.addColorStop(1,'#200800');
    ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
    // Étoiles
    STARS.forEach(s=>{
        const a=.4+.6*Math.abs(Math.sin(frame*.02+s.ph));
        ctx.fillStyle=`rgba(255,255,200,${a})`; ctx.fillRect(s.x,s.y,s.s,s.s);
    });
    // Lune
    ctx.fillStyle='#FFFDE0'; ctx.beginPath(); ctx.arc(700,50,28,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#080818';  ctx.beginPath(); ctx.arc(712,43,22,0,Math.PI*2); ctx.fill();
    // Éclair de guerre
    if (frame%80<3) { ctx.fillStyle=`rgba(255,200,50,${.25*(3-frame%80)/3})`; ctx.fillRect(0,0,W,H); }
    // Collines
    const p=dist*.28%W;
    for (let i=-1;i<3;i++) {
        const bx=i*W-p;
        ctx.fillStyle='#180800';
        ctx.beginPath();ctx.moveTo(bx,330);ctx.lineTo(bx+80,210);ctx.lineTo(bx+160,330);ctx.fill();
        ctx.beginPath();ctx.moveTo(bx+330,330);ctx.lineTo(bx+410,190);ctx.lineTo(bx+490,330);ctx.fill();
        ctx.fillStyle='#220E00'; ctx.fillRect(bx+200,270,36,65); ctx.fillRect(bx+205,256,10,17);
    }
    // Sol
    const grd=ctx.createLinearGradient(0,GY+2,0,H);
    grd.addColorStop(0,'#3C2000');grd.addColorStop(.5,'#281200');grd.addColorStop(1,'#180800');
    ctx.fillStyle=grd; ctx.fillRect(0,GY+2,W,H-GY-2);
    ctx.fillStyle='#583000'; ctx.fillRect(0,GY,W,4);
    // Texture sol
    const gp=dist*.7%100;
    ctx.fillStyle='rgba(0,0,0,.4)';
    for (let i=-1;i<9;i++) { ctx.beginPath();ctx.ellipse(i*100-gp+40,GY+16,16,7,0,0,Math.PI*2);ctx.fill(); }
}

function drawSoldier(s, sx) {
    const x=sx, y=s.y;
    if (!s.alive) {
        if (s.deathAf<28) {
            ctx.save();ctx.globalAlpha=(28-s.deathAf)/28;
            ctx.fillStyle='#FF4500';ctx.beginPath();ctx.arc(x+10,y+14,14,0,Math.PI*2);ctx.fill();
            ctx.restore();
        }
        return;
    }
    s.af++;
    const run = s.onGround ? Math.floor(s.af/5)%4 : 2;
    const la = [0,-6,0,6][run], aa = [4,-4,4,-4][run];

    // Ombre
    ctx.fillStyle='rgba(0,0,0,.3)'; ctx.beginPath();ctx.ellipse(x+10,y+42,11,4,0,0,Math.PI*2);ctx.fill();
    // Jambes
    ctx.fillStyle='#3E6600'; ctx.fillRect(x+4,y+28,7,14+la); ctx.fillRect(x+13,y+28,7,14-la);
    // Bottes
    ctx.fillStyle='#1A1000'; ctx.fillRect(x+3,y+40+la,9,5); ctx.fillRect(x+12,y+40-la,9,5);
    // Corps
    ctx.fillStyle='#4A7A00'; ctx.fillRect(x+2,y+14,18,16);
    ctx.fillStyle='#3A5A00'; ctx.fillRect(x+4,y+15,14,13);
    ctx.fillStyle='#5A8A00'; ctx.fillRect(x+5,y+17,4,9); ctx.fillRect(x+13,y+17,4,9);
    // Bras G (avec fusil)
    ctx.fillStyle='#4A7A00'; ctx.fillRect(x-3,y+15+aa,7,12);
    ctx.fillStyle='#1A1000'; ctx.fillRect(x-7,y+18+aa,15,4); ctx.fillRect(x+3,y+14+aa,3,8);
    // Bras D
    ctx.fillStyle='#4A7A00'; ctx.fillRect(x+18,y+15-aa,7,12);
    // Tête
    ctx.fillStyle='#C8A070'; ctx.fillRect(x+4,y+4,14,12);
    // Casque
    ctx.fillStyle='#3E6600'; ctx.fillRect(x+2,y,18,9); ctx.fillRect(x+1,y+7,20,4);
    ctx.fillStyle='#2A4A00'; ctx.fillRect(x+3,y+2,16,5);
    // Yeux
    ctx.fillStyle='#1A0A00'; ctx.fillRect(x+6,y+8,3,3); ctx.fillRect(x+13,y+8,3,3);
}

function drawObs(o) {
    const x=o.x, y=o.y; o.af++;
    if (o.t==='barricade') {
        for(let r=0;r<3;r++) for(let c2=0;c2<3;c2++) {
            const bx=x+c2*20+(r%2)*10, by=y+r*16;
            ctx.fillStyle=r%2?'#8B7355':'#A08060'; ctx.fillRect(bx,by,22,18);
        }
        ctx.fillStyle='#CC0000'; ctx.fillRect(x+18,y-22,24,20);
        ctx.fillStyle='#FFF'; ctx.font='bold 11px sans-serif'; ctx.textAlign='center'; ctx.fillText('🛑',x+30,y-6); ctx.textAlign='left';
    }
    else if (o.t==='tank') {
        ctx.fillStyle='#1A1000'; ctx.fillRect(x,y+36,90,14);
        for(let i=0;i<6;i++){ctx.fillStyle=i%2?'#222':'#444';ctx.fillRect(x+i*15,y+36,15,14);}
        ctx.fillStyle='#3E4A00'; ctx.fillRect(x+5,y+16,80,22); ctx.fillRect(x+10,y+6,65,14);
        ctx.fillStyle='#4A5800'; ctx.beginPath();ctx.ellipse(x+42,y+12,28,14,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#2A3000'; ctx.fillRect(x+55,y+8,35,7);
        ctx.fillStyle='#FFD700'; ctx.font='bold 18px sans-serif'; ctx.textAlign='center'; ctx.fillText('★',x+28,y+28); ctx.textAlign='left';
    }
    else if (o.t==='bombe') {
        const p=.7+.3*Math.sin(o.af*.25);
        ctx.fillStyle=`rgba(255,50,0,${p*.4})`; ctx.beginPath();ctx.arc(x+17,y+22,22,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#222'; ctx.beginPath();ctx.arc(x+17,y+22,15,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#FF0000'; ctx.beginPath();ctx.arc(x+17,y+22,5,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#FFD700';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+17,y+10);ctx.lineTo(x+24,y+2);ctx.stroke();ctx.lineWidth=1;
        if(o.af%8<4){ctx.fillStyle='#FFFF00';ctx.beginPath();ctx.arc(x+24,y+2,4,0,Math.PI*2);ctx.fill();}
        ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillStyle='#FFD700';ctx.fillText('💀',x+17,y+26);ctx.textAlign='left';
    }
    else if (o.t==='missile') {
        const fl=8+Math.sin(o.af*.4)*4;
        ctx.fillStyle='#FF6600'; ctx.beginPath();ctx.moveTo(x,y+14);ctx.lineTo(x-fl,y+10);ctx.lineTo(x-fl,y+18);ctx.fill();
        ctx.fillStyle='#8B8B00'; ctx.fillRect(x,y+10,60,8);
        ctx.fillStyle='#AAAA00'; ctx.fillRect(x,y+11,60,3);
        ctx.fillStyle='#CC0000'; ctx.beginPath();ctx.moveTo(x+60,y+14);ctx.lineTo(x+75,y+10);ctx.lineTo(x+75,y+18);ctx.fill();
        ctx.fillStyle='#6B6B00'; ctx.fillRect(x+5,y+6,15,6); ctx.fillRect(x+5,y+16,15,6);
    }
}

function drawAlly(a) {
    a.af++;
    const bob=Math.sin(a.af*.15)*4, x=a.x, y=a.y+bob;
    ctx.fillStyle='rgba(0,255,100,.18)'; ctx.beginPath();ctx.arc(x+12,y+18,20,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#DEB887'; ctx.fillRect(x+4,y+12,14,10);
    ctx.fillStyle='#C8A070'; ctx.beginPath();ctx.arc(x+11,y+8,8,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#4A3000'; ctx.fillRect(x+3,y+2,16,8);
    ctx.fillStyle='#336600'; ctx.fillRect(x+4,y+22,6,10); ctx.fillRect(x+12,y+22,6,10);
    ctx.fillStyle='#00FF88'; ctx.font='bold 14px monospace'; ctx.textAlign='center'; ctx.fillText('!',x+11,y-1); ctx.textAlign='left';
}

function drawHUD() {
    ctx.fillStyle='rgba(0,0,0,.82)'; ctx.fillRect(0,0,W,26);
    ctx.strokeStyle='#FFD700'; ctx.lineWidth=1; ctx.strokeRect(0,0,W,26); ctx.lineWidth=1;
    ctx.fillStyle='#FFD700'; ctx.font='bold 10px monospace'; ctx.fillText('SCORE',10,16);
    ctx.fillStyle='#FFF'; ctx.font='bold 14px monospace'; ctx.fillText(String(score).padStart(8,'0'),60,16);
    const ac=aliveCount();
    ctx.textAlign='center'; ctx.fillStyle=ac<=2?'#FF4444':ac<=4?'#FFAA00':'#00FF88';
    ctx.font='bold 10px monospace'; ctx.fillText('SOLDATS: '+ac,W/2,16); ctx.textAlign='left';
    ctx.fillStyle='#FFD700'; ctx.textAlign='right'; ctx.fillText(Math.round(dist*60)+'m',W-10,16); ctx.textAlign='left';
    ctx.fillStyle='rgba(80,40,0,.9)'; ctx.font='bold 8px monospace'; ctx.textAlign='center';
    ctx.fillText('© DEGENATRON — WARZONE RUSH',W/2,H-4); ctx.textAlign='left';
}

function drawIntro() {
    ctx.fillStyle='rgba(0,0,0,.88)'; ctx.fillRect(0,0,W,H); ctx.textAlign='center';
    ctx.font='bold 56px monospace'; ctx.lineWidth=5; ctx.strokeStyle='#000';
    ctx.fillStyle='#3E2200'; ctx.fillText('WARZONE',W/2+3,H/2-65+3); ctx.fillText('RUSH',W/2+3,H/2-2+3);
    ctx.fillStyle='#FFD700'; ctx.strokeText('WARZONE',W/2,H/2-65); ctx.fillText('WARZONE',W/2,H/2-65);
    ctx.fillStyle='#FF4500'; ctx.strokeText('RUSH',W/2,H/2-2); ctx.fillText('RUSH',W/2,H/2-2);
    ctx.lineWidth=1; ctx.fillStyle='#AA7700'; ctx.font='bold 12px monospace'; ctx.fillText('DEGENATRON ★ 1994',W/2,H/2+20);
    if(Math.floor(Date.now()/430)%2===0){ctx.fillStyle='#FFF';ctx.font='bold 16px monospace';ctx.fillText('CLIQUEZ POUR JOUER',W/2,H/2+50);}
    ctx.fillStyle='rgba(255,180,0,.1)'; ctx.strokeStyle='rgba(255,180,0,.3)'; ctx.lineWidth=1;
    ctx.fillRect(W/2-215,H/2+65,430,112); ctx.strokeRect(W/2-215,H/2+65,430,112);
    ctx.fillStyle='#FFD700'; ctx.font='bold 11px monospace'; ctx.fillText('COMMENT JOUER',W/2,H/2+84);
    ctx.fillStyle='#EEE'; ctx.font='11px monospace';
    ctx.fillText('CLIC / ESPACE — toute la horde saute',W/2,H/2+102);
    ctx.fillText('Recrutez les soldats verts  →  +1 soldat',W/2,H/2+118);
    ctx.fillText('Obstacles = perte d\'un soldat (sautez dessus !)',W/2,H/2+134);
    ctx.fillText('Horde vide = GAME OVER',W/2,H/2+150);
    ctx.textAlign='left';
}

function drawOver() {
    ctx.fillStyle='rgba(0,0,0,.92)'; ctx.fillRect(0,0,W,H); ctx.textAlign='center';
    ctx.font='bold 56px monospace'; ctx.lineWidth=5; ctx.strokeStyle='#000';
    ctx.fillStyle='#3E2200'; ctx.fillText('GAME OVER',W/2+3,85+3);
    ctx.fillStyle='#FF4500'; ctx.strokeText('GAME OVER',W/2,85); ctx.fillText('GAME OVER',W/2,85); ctx.lineWidth=1;
    ctx.fillStyle='#FFD700'; ctx.font='bold 13px monospace'; ctx.fillText('SCORE FINAL',W/2,126);
    ctx.fillStyle='#FFF'; ctx.font='bold 40px monospace'; ctx.fillText(String(score).padStart(8,'0'),W/2,168);
    ctx.fillStyle='#FF4500'; ctx.fillRect(W/2-200,183,400,2);
    ctx.fillStyle='#FFD700'; ctx.font='bold 12px monospace'; ctx.fillText('🏆 MEILLEURS SCORES — SERVEUR',W/2,206);
    const medals=['🥇','🥈','🥉','4.','5.','6.'];
    leaderboard.slice(0,6).forEach((e,i)=>{
        ctx.fillStyle=i===0?'#FFD700':i===1?'#CCC':i===2?'#CD7F32':'#888';
        ctx.font=`${i<3?'bold ':''}12px monospace`;
        ctx.fillText(`${medals[i]}  ${(e.name||'?').substring(0,14).padEnd(14,' ')}  ${String(e.score).padStart(8,'0')}`,W/2,230+i*22);
    });
    if(!leaderboard.length){ctx.fillStyle='#555';ctx.font='12px monospace';ctx.fillText('Aucun score — soyez le premier !',W/2,244);}
    const bY=H-74;
    ctx.fillStyle='#FFD700'; ctx.fillRect(W/2-215,bY,190,45);
    ctx.fillStyle='#000'; ctx.font='bold 15px monospace'; ctx.fillText('REJOUER',W/2-120,bY+30);
    replayBtn={x:W/2-215,y:bY,w:190,h:45};
    ctx.fillStyle='#CC0000'; ctx.fillRect(W/2+25,bY,190,45);
    ctx.fillStyle='#FFF'; ctx.fillText('QUITTER',W/2+120,bY+30);
    exitBtn={x:W/2+25,y:bY,w:190,h:45};
    ctx.textAlign='left'; ctx.lineWidth=1;
}

// ================================================================
//  COLLISIONS
// ================================================================
function overlap(ax,ay,aw,ah,bx,by,bw,bh){
    return ax<bx+bw && ax+aw>bx && ay<by+bh && ay+ah>by;
}

function doCollisions() {
    const alives = horde.filter(s=>s.alive);

    // ── Obstacles ───────────────────────────────────────────
    for (const o of obstacles) {
        let killed = false;
        for (const s of alives) {
            if (!s.alive || killed) continue;
            const sx = s.screenX || HEAD_X;
            const sy = s.y;
            // Saut au-dessus : pieds du soldat au-dessus du haut de l'obstacle
            if (sy + 38 < o.y + 4) continue;
            // Hitbox soldat : torse central
            if (overlap(sx+2, sy+6, 18, 30, o.x, o.y, o.w, o.h)) {
                s.alive = false;
                s.deathAf = 0;
                boom(sx+10, sy+20);
                popup(o.x+o.w/2, o.y-18, '-50', '#FF4444');
                score = Math.max(0, score-50);
                o.done = true;
                killed = true;
                break;
            }
        }
    }
    obstacles = obstacles.filter(o=>!o.done && o.x>-160);

    // ── Alliés ──────────────────────────────────────────────
    for (const a of allies) {
        if (a.done) continue;
        for (const s of alives) {
            if (!s.alive) continue;
            const sx = s.screenX || HEAD_X;
            if (overlap(sx, s.y, 22, 42, a.x, a.y, a.w, a.h)) {
                a.done = true;
                horde.push(mkSoldier());
                score += 100;
                popup(a.x+12, a.y-18, '+1 SOLDAT !', '#00FF88');
                break;
            }
        }
    }
    allies = allies.filter(a=>!a.done && a.x>-60);

    // ── Game over ────────────────────────────────────────────
    if (alives.length === 0 && state === ST.PLAY) {
        state = ST.OVER;
        nuiFetch('submitScore', { score });
    }
}

// ================================================================
//  UPDATE
// ================================================================
function update() {
    frame++;
    dist += spd/60;
    score += Math.round(spd*.2)|0;
    spd = Math.min(11, 3.5 + dist*.0015);

    updateHorde();

    // Spawn
    if (frame >= nextObs) {
        spawnObs();
        const gap = Math.max(55, 145 - Math.floor(dist/400)*4);
        nextObs = frame + gap + (Math.random()*50|0);
    }
    if (frame >= nextAlly) {
        spawnAlly();
        nextAlly = frame + 180 + (Math.random()*260|0);
    }

    // Déplacer
    obstacles.forEach(o=>{ o.x -= spd + (o.t==='missile'?1.5:0); });
    allies.forEach(a=>{ a.x -= spd; });

    // Collisions
    doCollisions();

    // Particules
    parts = parts.filter(p=>p.l>0);
    parts.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.vy+=.32; p.l--; });
    pops = pops.filter(p=>p.l>0);
    pops.forEach(p=>{ p.y+=p.vy; p.vy*=.92; p.l--; });
}

// ================================================================
//  LOOP
// ================================================================
function loop() {
    ctx.clearRect(0,0,W,H);
    drawBG();

    if (state===ST.INTRO) { frame++; drawIntro(); }
    else if (state===ST.PLAY) {
        update();
        // Alliés
        allies.forEach(a=>drawAlly(a));
        // Obstacles
        obstacles.forEach(o=>drawObs(o));
        // Horde (queue → tête)
        let ai=0;
        const aliveIdxMap = [];
        horde.forEach((s,i)=>{ if(s.alive){aliveIdxMap.push({s,i,ai:ai++});} });
        // Dessin queue en premier
        for(let k=aliveIdxMap.length-1;k>=0;k--){
            const {s} = aliveIdxMap[k];
            drawSoldier(s, s.screenX||HEAD_X);
        }
        // Soldats morts
        horde.forEach(s=>{ if(!s.alive) drawSoldier(s, s.screenX||HEAD_X); });
        // Particules
        parts.forEach(p=>{
            ctx.fillStyle='#FF6600'; ctx.globalAlpha=Math.max(0,p.l/45);
            ctx.fillRect(p.x-3,p.y-3,6,6);
        }); ctx.globalAlpha=1;
        // Popups
        pops.forEach(p=>{
            const a=Math.min(1,p.l/40);
            ctx.save(); ctx.globalAlpha=a; ctx.font='bold 15px monospace'; ctx.textAlign='center';
            ctx.strokeStyle='#000'; ctx.lineWidth=3; ctx.fillStyle=p.col;
            ctx.strokeText(p.txt,p.x,p.y); ctx.fillText(p.txt,p.x,p.y);
            ctx.restore(); ctx.textAlign='left'; ctx.lineWidth=1;
        });
        drawHUD();
    }
    else if (state===ST.OVER) { drawOver(); frame++; }

    requestAnimationFrame(loop);
}

// ================================================================
//  INPUT
// ================================================================
function startGame() {
    score=0; frame=0; dist=0; spd=3.5;
    obstacles=[]; allies=[]; parts=[]; pops=[];
    nextObs=90; nextAlly=200;
    resetHorde();
    state=ST.PLAY;
    canvas.focus();
}

function onJump() {
    if(state===ST.INTRO){ startGame(); return; }
    if(state===ST.PLAY)  doJump();
}

document.addEventListener('keydown',e=>{
    if(['Space','ArrowUp','KeyZ','KeyW'].includes(e.code)){ e.preventDefault(); onJump(); }
    if(e.code==='Escape'){ if(state===ST.PLAY) nuiFetch('submitScore',{score}); nuiFetch('exitGame',{}); }
});

canvas.addEventListener('click',e=>{
    canvas.focus();
    const r=canvas.getBoundingClientRect();
    const mx=(e.clientX-r.left)*(W/r.width), my=(e.clientY-r.top)*(H/r.height);
    if(state===ST.INTRO){ startGame(); return; }
    if(state===ST.PLAY){ doJump(); return; }
    if(state===ST.OVER){
        if(replayBtn&&mx>=replayBtn.x&&mx<=replayBtn.x+replayBtn.w&&my>=replayBtn.y&&my<=replayBtn.y+replayBtn.h){startGame();return;}
        if(exitBtn&&mx>=exitBtn.x&&mx<=exitBtn.x+exitBtn.w&&my>=exitBtn.y&&my<=exitBtn.y+exitBtn.h) nuiFetch('exitGame',{});
    }
});

window.addEventListener('message',e=>{
    if(e.data.type==='openGame'){document.getElementById('container').style.display='flex';state=ST.INTRO;frame=0;}
    if(e.data.type==='closeGame'){document.getElementById('container').style.display='none';}
    if(e.data.type==='updateLeaderboard'){leaderboard=e.data.leaderboard||[];}
});

canvas.focus();
loop();
