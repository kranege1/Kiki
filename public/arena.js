// ⚔️ Kiki Arena – Native 60 FPS 2.5D Standalone JavaScript Engine
// Features: 2.5D Y-Sorting, Weapon-Specific Projectiles & Lob Arcs, Smoke/Debris Wall Destruction,
// Aiming Cones/Reticles, Hypercharge, Match Timer, Dynamic BGM, and Multi-Touch Dual-Joysticks for Phone/iPad!

import { createAudioEngine } from '/code-audio.js?v=136';

const MAP_W = 20, MAP_H = 12, TILE = 5;
const ZIEL_JUWELEN = 7;
const SAVE_KEY = 'kiki-basic-data:kiki_brawl_v1';

// Background music tracks (MML loops via Kiki Audio Engine)
const BGM_LOBBY = 'T116 L8 O4 E G A B O5 C O4 B A G E G A B A4 G4 F A O5 C D C O4 B A G E G B O5 D C2';
const BGM_MATCH = 'T146 L8 O4 E E G A E E B A E E G A G F# E D C C E G D D F# A E E G B O5 C O4 B A G';

const BRAWLERS = [
  { name: 'BLITZ',    img: '/images/brawl-player.png',  hp: 100, spd: 1.18, dmg: 24, style: 1, gadget: 1, superTxt: '5er-Stern',       col: '#38bdf8', coins: 0,   tr: 0  },
  { name: 'STEIN',    img: '/images/brawl-tank.png',    hp: 155, spd: 0.96, dmg: 17, style: 2, gadget: 2, superTxt: '360°-Schock',     col: '#60a5fa', coins: 60,  tr: 15 },
  { name: 'FUNKE',    img: '/images/brawl-fire.png',    hp: 95,  spd: 1.12, dmg: 34, style: 3, gadget: 3, superTxt: 'Feuersturm',      col: '#ef4444', coins: 120, tr: 35 },
  { name: "KÄPT'N",   img: '/images/brawl-pirate.png',  hp: 130, spd: 1.24, dmg: 22, style: 4, gadget: 2, superTxt: 'Geister-Kugel',   col: '#22d3ee', coins: 80,  tr: 20 },
  { name: 'TENGU',    img: '/images/brawl-tengu.png',   hp: 92,  spd: 1.10, dmg: 24, style: 3, gadget: 3, superTxt: 'Laternen-Bombe',  col: '#fb923c', coins: 100, tr: 25 },
  { name: 'MEISTER',  img: '/images/brawl-master.svg',  hp: 105, spd: 1.14, dmg: 28, style: 3, gadget: 3, superTxt: '5er-Chi-Flut',    col: '#f59e0b', coins: 90,  tr: 22 },
  { name: 'KITSUNE',  img: '/images/brawl-kitsune.png', hp: 100, spd: 1.20, dmg: 15, style: 2, gadget: 1, superTxt: '7er-Fuchs-Salve', col: '#f472b6', coins: 140, tr: 40 },
  { name: 'SCHATTEN', img: '/images/brawl-shadow.png',  hp: 95,  spd: 1.22, dmg: 18, style: 5, gadget: 1, superTxt: '6er-Laser-Salve', col: '#e11d48', coins: 150, tr: 45 },
  { name: 'ONI',      img: '/images/brawl-oni.svg',     hp: 125, spd: 1.08, dmg: 18, style: 2, gadget: 2, superTxt: '8er-Oni-Ring',    col: '#38bdf8', coins: 160, tr: 50 },
  { name: 'BOSS-BOT', img: '/images/brawl-bossbot.svg', hp: 108, spd: 1.16, dmg: 23, style: 6, gadget: 3, superTxt: 'Abprall-Salve',   col: '#06b6d4', coins: 180, tr: 60 },
  { name: 'TIGRO',    img: '/images/brawl-tigro.svg',   hp: 175, spd: 1.04, dmg: 21, style: 4, gadget: 2, superTxt: 'Tiger-Beben',     col: '#fb923c', coins: 130, tr: 35 },
  { name: 'KÜRBIS',   img: '/images/brawl-pumpkin.svg', hp: 135, spd: 1.26, dmg: 32, style: 1, gadget: 1, superTxt: 'Kürbis-Kick',     col: '#f97316', coins: 170, tr: 55 },
];

const MODES = [
  { id: 1, name: '💎 JUWELEN 3v3',   col: '#9333ea' },
  { id: 2, name: '☠️ SHOWDOWN 6er', col: '#16a34a' },
  { id: 3, name: '⚽ BRAWL BALL',   col: '#0284c7' },
  { id: 4, name: '🔥 HOT ZONE',     col: '#dc2626' },
  { id: 5, name: '🏦 HEIST TRESOR', col: '#d97706' },
];

const MAPS = [
  { name: 'Nacht-Arena', theme: 'night', rows: [
    '.BB....~~..K...BB...', '.BB.T..~~..W...BB.K.', '...WW.....WWW.......', '...W..BB...K..BB..~~',
    '.K..J.BB......BB..~~', '....W....GG..W......', '....W....GG..W..K...', '~~..BB...K...BBJ.W..',
    '~~..BB..WWW..BB..WW.', '.....K.......~~.....', '.BB...W......~~T.BB.', '.BB..............BB.',
  ]},
  { name: 'Bazaar-Garten', theme: 'bazaar', rows: [
    '....................', '.BB..T.WWWW...BB.K..', '.BB....W......BB.W..', '....K...BB......WW..',
    '.WWWW...BB...BB..J..', '.........GG..BB...K.', '.K..BB...GG..WW.....', '..J.BB...WW..W..WWWW',
    '..WW..K..WW..BB.....', '..W...BB.....BB..K..', '......BB.....T......', '....................',
  ]},
  { name: 'Turbo-Canyon', theme: 'canyon', rows: [
    'BB.......SS.......BB', 'BB..JW...SS...WJ..BB', 'BB..WW...SS...WW..BB', '.....K..~SS~..K.....',
    '.BB..W...SS...W..BB.', '.BB.T..SSGGSS..T.BB.', '.BB....SSGGSS....BB.', '.BB..W...SS...W..BB.',
    '.....K..~SS~..K.....', 'BB..WW...SS...WW..BB', 'BB..JW........WJ..BB', 'BB................BB',
  ]},
  { name: 'Schatten-Labyrinth', theme: 'night', rows: [
    'BBBB..WW....WW..BBBB', 'BB..T..K....K.....BB', 'B..~~...WWWW...~~..B', '...~~.BB....BB.~~...',
    '.WW..JB..KK..B...WW.', '....K....GG....K....', '....K....GG....K....', '.WW...B..KK..BJ..WW.',
    '...~~.BB....BB.~~...', 'B..~~...WWWW...~~..B', 'BB.............T..BB', 'BBBB..WW....WW..BBBB',
  ]},
  { name: 'Frost-Festung', theme: 'ice', rows: [
    '..WW............WW..', '..W..BB..SS..BB..W..', '..J.KBB..SS..BBK.J..', '.~~..WW..SS..WW..~~.',
    '.~~.T..........T.~~.', '....SSSS.GG.SSSS....', '....SSSS.GG.SSSS....', '.~~..............~~.',
    '.~~..WW..SS..WW..~~.', '..J.KBB..SS..BBK.J..', '..W..BB......BB..W..', '..WW............WW..',
  ]},
];

const BOT_NAMES = ['ANGEL', 'TOM', 'VALE', 'REX', 'NOVA'];
const PINS = ['😀', '😎', '🔥'];

const canvas = document.getElementById('arenaCanvas');
const ctx = canvas.getContext('2d');
const fpsBadge = document.getElementById('fpsBadge');
const audio = createAudioEngine();
audio.setVolume(28);
audio.setSfxVolume(80);
let muted = false;
let bgmTrack = '';
let audioUnlocked = false;

function ensureBgm(track) {
  if (!audioUnlocked || muted) return;
  if (bgmTrack === track) return;
  bgmTrack = track;
  try {
    audio.stop();
    if (track === 'lobby') audio.playMml(BGM_LOBBY, true);
    else if (track === 'match') audio.playMml(BGM_MATCH, true);
  } catch {}
}

document.getElementById('btnMute').addEventListener('click', (e) => {
  muted = !muted;
  audio.setVolume(muted ? 0 : 28);
  audio.setSfxVolume(muted ? 0 : 80);
  if (muted) { audio.stop(); bgmTrack = ''; }
  else { audioUnlocked = true; ensureBgm(screen === 0 ? 'match' : 'lobby'); }
  e.currentTarget.textContent = muted ? '🔇' : '🔊';
});
document.getElementById('btnFs').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

// Touch Controls state (auto-enabled on touch devices, or toggleable via 🎮 button)
let touchMode = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
const btnTouch = document.getElementById('btnTouch');
if (btnTouch) {
  btnTouch.style.background = touchMode ? '#16a34a' : '';
  btnTouch.addEventListener('click', () => {
    touchMode = !touchMode;
    btnTouch.style.background = touchMode ? '#16a34a' : '';
  });
}

// Virtual Touch Joysticks & Buttons (in normalized screen coords 0..100 x 0..62)
const JOY = {
  move:   { cx: 13, cy: 12, r: 7.5, id: null, dx: 0, dy: 0 },
  aim:    { cx: 87, cy: 13, r: 7.5, id: null, dx: 0, dy: 0, active: false, downAt: 0 },
  superJ: { cx: 74, cy: 14, r: 5.2, id: null, dx: 0, dy: 0, active: false },
  gadget: { cx: 84, cy: 48, r: 4.5 },
  hyper:  { cx: 66, cy: 7.5, r: 4.2 },
  pin:    { cx: 94.5, cy: 28, r: 3.4 },
};
let pinCycle = 0;

// Preload all sprites
const sprites = new Map();
function getSprite(url) {
  let img = sprites.get(url);
  if (!img) { img = new Image(); img.src = url; sprites.set(url, img); }
  return img;
}
for (const b of BRAWLERS) getSprite(b.img);
getSprite('/images/brawl-enemy.png');
getSprite('/images/brawl-crate.png');
getSprite('/images/brawl-gem.png');

// Persistent profile state
const prog = {
  trophaeen: 0, muenzen: 45, xpLevel: 1, xpPoints: 0, aktiv: 0,
  upHP: 0, upDmg: 0, upSpd: 0, qKills: 0, qWins: 0, qDmg: 0,
  own: BRAWLERS.map((_, i) => i === 0),
};
function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw || raw.length < 10) return;
    const p = raw.split('|');
    prog.trophaeen = Math.max(0, parseInt(p[0], 10) || 0);
    prog.muenzen = Math.max(0, parseInt(p[1], 10) || 45);
    prog.xpLevel = Math.max(1, parseInt(p[2], 10) || 1);
    prog.xpPoints = Math.max(0, Math.min(99, parseInt(p[3], 10) || 0));
    prog.aktiv = Math.max(0, Math.min(BRAWLERS.length - 1, (parseInt(p[4], 10) || 1) - 1));
    prog.upHP = Math.max(0, Math.min(5, parseInt(p[5], 10) || 0));
    prog.upDmg = Math.max(0, Math.min(5, parseInt(p[6], 10) || 0));
    prog.upSpd = Math.max(0, Math.min(4, parseInt(p[7], 10) || 0));
    prog.qKills = Math.max(0, parseInt(p[8], 10) || 0);
    prog.qWins = Math.max(0, parseInt(p[9], 10) || 0);
    prog.qDmg = Math.max(0, parseInt(p[10], 10) || 0);
    const bits = p[11] || '1';
    for (let i = 0; i < BRAWLERS.length; i++) prog.own[i] = i === 0 || bits[i] === '1';
  } catch {}
}
function saveProgress() {
  try {
    const bits = prog.own.map((v) => (v ? '1' : '0')).join('');
    localStorage.setItem(SAVE_KEY, [
      prog.trophaeen, prog.muenzen, prog.xpLevel, prog.xpPoints, prog.aktiv + 1,
      prog.upHP, prog.upDmg, prog.upSpd, prog.qKills, prog.qWins, prog.qDmg, bits,
    ].join('|'));
  } catch {}
}
loadProgress();

// Map & Editor
let mapId = 0, mapName = MAPS[0].name, mapTheme = MAPS[0].theme;
let mapT = new Array(MAP_W * MAP_H).fill('.');
let origMapT = [...mapT];
let crateHP = new Array(MAP_W * MAP_H).fill(0);
let wellX = 50, wellY = 30;
let edBrush = 'W', edSym = true;

function loadMapPreset(idx) {
  mapId = idx;
  const m = MAPS[idx];
  mapName = m.name; mapTheme = m.theme;
  for (let r = 0; r < MAP_H; r++) {
    const row = m.rows[r] || '';
    for (let c = 0; c < MAP_W; c++) {
      const ch = row[c] || '.';
      const i = r * MAP_W + c;
      mapT[i] = origMapT[i] = ch;
      crateHP[i] = ch === 'K' ? 48 : 0;
    }
  }
  findWell();
}
function restoreMap() {
  for (let i = 0; i < mapT.length; i++) {
    mapT[i] = origMapT[i];
    crateHP[i] = mapT[i] === 'K' ? 48 : 0;
  }
}
function getTile(c, r) {
  if (c < 0 || c >= MAP_W || r < 0 || r >= MAP_H) return 'W';
  return mapT[r * MAP_W + c];
}
function worldTile(px, py) {
  return getTile(Math.floor(px / TILE), MAP_H - 1 - Math.floor(py / TILE));
}
function blocked(px, py) {
  const pts = [[px - 1.4, py - 1.4], [px + 1.4, py - 1.4], [px - 1.4, py + 1.2], [px + 1.4, py + 1.2]];
  for (const [x, y] of pts) {
    const t = worldTile(x, y);
    if (t === 'W' || t === 'K' || t === '~') return true;
  }
  return false;
}
function inBush(px, py) { return worldTile(px, py) === 'B'; }
function findWell() {
  let sx = 0, sy = 0, cnt = 0;
  for (let r = 0; r < MAP_H; r++) {
    for (let c = 0; c < MAP_W; c++) {
      if (getTile(c, r) === 'G') { sx += (c + 0.5) * TILE; sy += (MAP_H - r - 0.5) * TILE; cnt++; }
    }
  }
  wellX = cnt ? sx / cnt : 50;
  wellY = cnt ? sy / cnt : 30;
}
loadMapPreset(0);

// Game state
let screen = 2; // 0=play, 1=result, 2=lobby, 3=brawler, 4=shop, 5=editor
let modeIdx = 0, brPage = 0;
let camZoom = true, camX = 50, camY = 31;
let vx0 = 0, vy0 = 0, vw = 100, vh = 62;
let shake = 0, tick = 0, matchSecs = 180;
let shopMsg = '', shopMsgTick = 0, killMsg = '', killTick = 0;
let endWin = false, endTitle = '', endSub = '', lastDT = 0, lastDC = 0, lastDXP = 0;
let statDmg = 0, statHeal = 0, statTaken = 0, statKills = 0;

let player = {}, bots = [], shots = [], pickups = [], particles = [], dmgNums = [];
let spawnTimer = 0, countdown = 0, holdOwner = 0, storm = 0, stormTick = 0;
let ball = { x: 50, y: 30, vx: 0, vy: 0, hold: 0, cd: 0 };
let scoreBlue = 0, scoreRed = 0, hzBlue = 0, hzRed = 0, safeBlue = 500, safeRed = 500;

// Pointer & keyboard input
let mouseX = 50, mouseY = 31, mouseDown = false, clickOnce = false, prevDown = false;
const keys = new Set();
const justPressed = new Set();

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.max(320, Math.round(r.width * dpr));
  canvas.height = Math.max(200, Math.round(r.height * dpr));
}
window.addEventListener('resize', resize);
resize();

function clientToScreen(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  return {
    sx: ((clientX - r.left) / Math.max(1, r.width)) * 100,
    sy: (1 - (clientY - r.top) / Math.max(1, r.height)) * 62,
  };
}
function screenToWorld(sx, sy) {
  return { wx: vx0 + (sx / 100) * vw, wy: vy0 + (sy / 62) * vh };
}

function findAutoAimTarget() {
  let best = 48, tx = player.mdx || 0, ty = player.mdy || 1, found = false;
  for (const bot of bots) {
    if (bot.alive && bot.resp === 0 && bot.team !== 1) {
      const d = Math.hypot(bot.x - player.x, bot.y - player.y);
      if ((!inBush(bot.x, bot.y) || d < 14 || bot.rev > 0) && d < best) {
        best = d; tx = bot.x - player.x; ty = bot.y - player.y; found = true;
      }
    }
  }
  return { dx: tx, dy: ty, found };
}

canvas.addEventListener('pointerdown', (e) => {
  if (!audioUnlocked) { audioUnlocked = true; ensureBgm(screen === 0 ? 'match' : 'lobby'); }
  if (e.pointerType === 'touch' && !touchMode) {
    touchMode = true;
    if (btnTouch) btnTouch.style.background = '#16a34a';
  }
  const { sx, sy } = clientToScreen(e.clientX, e.clientY);
  const { wx, wy } = screenToWorld(sx, sy);
  mouseX = wx; mouseY = wy;

  if (screen === 0 && touchMode) {
    // Check touch buttons first
    if (Math.hypot(sx - JOY.gadget.cx, sy - JOY.gadget.cy) <= JOY.gadget.r + 1.5) {
      triggerGadget(); return;
    }
    if (Math.hypot(sx - JOY.hyper.cx, sy - JOY.hyper.cy) <= JOY.hyper.r + 1.5) {
      triggerHypercharge(); return;
    }
    if (Math.hypot(sx - JOY.pin.cx, sy - JOY.pin.cy) <= JOY.pin.r + 1.5) {
      player.pin = PINS[pinCycle++ % PINS.length]; player.pinTick = 110; audio.playSfx('click'); return;
    }
    if (Math.hypot(sx - JOY.superJ.cx, sy - JOY.superJ.cy) <= JOY.superJ.r + 2.0 && player.superP >= 100) {
      JOY.superJ.id = e.pointerId; JOY.superJ.active = true; JOY.superJ.dx = 0; JOY.superJ.dy = 0; return;
    }
    if (sx < 48 && JOY.move.id === null) {
      JOY.move.id = e.pointerId;
      const dx = sx - JOY.move.cx, dy = sy - JOY.move.cy, d = Math.hypot(dx, dy);
      const m = Math.min(d, JOY.move.r);
      JOY.move.dx = d > 0.5 ? (dx / d) * (m / JOY.move.r) : 0;
      JOY.move.dy = d > 0.5 ? (dy / d) * (m / JOY.move.r) : 0;
      return;
    }
    if (sx >= 48 && JOY.aim.id === null) {
      JOY.aim.id = e.pointerId; JOY.aim.active = true; JOY.aim.downAt = performance.now();
      JOY.aim.dx = 0; JOY.aim.dy = 0;
      return;
    }
  }
  mouseDown = true;
});

canvas.addEventListener('pointermove', (e) => {
  const { sx, sy } = clientToScreen(e.clientX, e.clientY);
  if (screen === 0 && touchMode) {
    if (e.pointerId === JOY.move.id) {
      const dx = sx - JOY.move.cx, dy = sy - JOY.move.cy, d = Math.hypot(dx, dy);
      const m = Math.min(d, JOY.move.r);
      JOY.move.dx = d > 0.4 ? (dx / d) * (m / JOY.move.r) : 0;
      JOY.move.dy = d > 0.4 ? (dy / d) * (m / JOY.move.r) : 0;
      return;
    }
    if (e.pointerId === JOY.aim.id) {
      const dx = sx - JOY.aim.cx, dy = sy - JOY.aim.cy, d = Math.hypot(dx, dy);
      const m = Math.min(d, JOY.aim.r);
      JOY.aim.dx = d > 0.4 ? (dx / d) * (m / JOY.aim.r) : 0;
      JOY.aim.dy = d > 0.4 ? (dy / d) * (m / JOY.aim.r) : 0;
      return;
    }
    if (e.pointerId === JOY.superJ.id) {
      const dx = sx - JOY.superJ.cx, dy = sy - JOY.superJ.cy, d = Math.hypot(dx, dy);
      const m = Math.min(d, JOY.superJ.r);
      JOY.superJ.dx = d > 0.4 ? (dx / d) * (m / JOY.superJ.r) : 0;
      JOY.superJ.dy = d > 0.4 ? (dy / d) * (m / JOY.superJ.r) : 0;
      return;
    }
  }
  const { wx, wy } = screenToWorld(sx, sy);
  mouseX = wx; mouseY = wy;
});

function releasePointer(e) {
  if (e.pointerId === JOY.move.id) {
    JOY.move.id = null; JOY.move.dx = 0; JOY.move.dy = 0; return;
  }
  if (e.pointerId === JOY.aim.id) {
    const dragLen = Math.hypot(JOY.aim.dx, JOY.aim.dy);
    if (screen === 0 && player.resp === 0) {
      if (dragLen > 0.25) {
        firePlayerPrimary(JOY.aim.dx * 22, JOY.aim.dy * 22);
      } else {
        const auto = findAutoAimTarget();
        firePlayerPrimary(auto.dx, auto.dy);
      }
    }
    JOY.aim.id = null; JOY.aim.active = false; JOY.aim.dx = 0; JOY.aim.dy = 0; return;
  }
  if (e.pointerId === JOY.superJ.id) {
    const dragLen = Math.hypot(JOY.superJ.dx, JOY.superJ.dy);
    if (screen === 0 && player.resp === 0 && player.superP >= 100) {
      if (dragLen > 0.25) firePlayerSuper(JOY.superJ.dx * 22, JOY.superJ.dy * 22);
      else { const auto = findAutoAimTarget(); firePlayerSuper(auto.dx, auto.dy); }
    }
    JOY.superJ.id = null; JOY.superJ.active = false; JOY.superJ.dx = 0; JOY.superJ.dy = 0; return;
  }
  mouseDown = false;
}
window.addEventListener('pointerup', releasePointer);
window.addEventListener('pointercancel', releasePointer);

function normKey(e) {
  const k = String(e.key || '').toLowerCase();
  if (k === 'arrowleft' || k === 'a') return 'left';
  if (k === 'arrowright' || k === 'd') return 'right';
  if (k === 'arrowup' || k === 'w') return 'up';
  if (k === 'arrowdown' || k === 's') return 'down';
  if (k === ' ') return 'space';
  return k;
}
window.addEventListener('keydown', (e) => {
  if (!audioUnlocked) { audioUnlocked = true; ensureBgm(screen === 0 ? 'match' : 'lobby'); }
  const k = normKey(e);
  if (['left', 'right', 'up', 'down', 'space'].includes(k)) e.preventDefault();
  if (!keys.has(k)) justPressed.add(k);
  keys.add(k);
}, { passive: false });
window.addEventListener('keyup', (e) => keys.delete(normKey(e)));

function hitRect(mx, my, rx, ry, rw, rh) {
  return mx >= rx && mx <= rx + rw && my >= ry && my <= ry + rh;
}

// Rich particle system (sparks, dust, billowing white smoke, flying stone debris!)
function addParticles(x, y, col, n = 8, kind = 'spark') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = kind === 'smoke' ? (0.1 + Math.random() * 0.35) : kind === 'debris' ? (0.3 + Math.random() * 0.85) : (0.2 + Math.random() * 0.85);
    const maxL = kind === 'smoke' ? (26 + Math.random() * 18) : kind === 'dust' ? 16 : (16 + Math.random() * 12);
    const r = kind === 'smoke' ? (1.8 + Math.random() * 1.9) : kind === 'debris' ? (0.65 + Math.random() * 0.65) : kind === 'dust' ? (0.6 + Math.random() * 0.5) : (0.55 + Math.random() * 0.8);
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: maxL, max: maxL, col, r, kind });
  }
}
function addWallDestructionFx(x, y) {
  addParticles(x, y, '#f8fafc', 10, 'smoke');
  addParticles(x, y, '#fef08a', 5, 'smoke');
  addParticles(x, y, '#475569', 9, 'debris');
  addParticles(x, y, '#f97316', 8, 'spark');
}
function addDmg(x, y, txtStr, col) {
  dmgNums.push({ x, y, txt: String(txtStr), col, life: 30 });
}

function startMatch() {
  restoreMap();
  const b = BRAWLERS[prog.aktiv];
  const maxHP = b.hp + prog.upHP * 15;
  player = {
    x: 50, y: 5.5, hp: maxHP, maxHP, gems: 0, pow: 0, ammo: 3, superP: 0, hyperP: 0, hyperTick: 0,
    dir: 1, cd: 0, resp: 0, hit: 0, recoil: 0, healTick: 0, moving: false,
    gadget: 3, gadgetCD: 0, jump: 0, jvx: 0, jvy: 0, teleCD: 0,
    pin: '', pinTick: 0, mdx: 0, mdy: 1, ax: 0, ay: 1,
  };
  camX = player.x; camY = player.y; matchSecs = 180;
  statDmg = 0; statHeal = 0; statTaken = 0; statKills = 0;
  killMsg = '⚔️ BRAWL!'; killTick = 75;
  spawnTimer = 50; countdown = 0; holdOwner = 0; storm = 0; stormTick = 0;
  ball = { x: wellX, y: wellY, vx: 0, vy: 0, hold: 0, cd: 0 };
  scoreBlue = 0; scoreRed = 0; hzBlue = 0; hzRed = 0; safeBlue = 500; safeRed = 500;
  shots = []; pickups = []; particles = []; dmgNums = [];

  const mode = MODES[modeIdx].id;
  bots = [];
  for (let i = 1; i <= 5; i++) {
    let x = 50, y = 52, team = 2;
    if (mode === 2) {
      team = 0;
      const sp = [[14, 52], [86, 52], [50, 53], [14, 22], [86, 22]][i - 1];
      x = sp[0]; y = sp[1];
    } else if (i <= 2) {
      team = 1; x = i === 1 ? 26 : 74; y = 7.5;
    } else {
      team = 2; x = i === 3 ? 20 : (i === 4 ? 50 : 80); y = 52.5;
    }
    bots.push({
      id: i, name: BOT_NAMES[i - 1], x, y, hp: 75, maxHP: 75, gems: 0, pow: 0, cd: 25 + i * 8, resp: 0,
      dir: i % 2 === 0 ? -1 : 1, hit: 0, recoil: 0, alive: true, rev: 0, team, moving: false,
    });
  }
  if (mode === 1) {
    pickups.push({ x: wellX, y: wellY, type: 1 }, { x: wellX - 6, y: wellY, type: 1 }, { x: wellX + 6, y: wellY, type: 1 });
  } else if (mode === 2) {
    pickups.push({ x: wellX, y: wellY, type: 2 }, { x: wellX - 8, y: wellY, type: 2 }, { x: wellX + 8, y: wellY, type: 2 });
  }
  screen = 0;
  audio.playSfx('powerup');
  ensureBgm('match');
}

function endMatch(win, title, sub, dT, dC) {
  endWin = win; endTitle = title; endSub = sub; lastDT = dT; lastDC = dC;
  lastDXP = win ? 28 + statKills * 6 : 12 + statKills * 4;
  prog.xpPoints += lastDXP;
  while (prog.xpPoints >= 100) { prog.xpPoints -= 100; prog.xpLevel++; }
  prog.trophaeen = Math.max(0, prog.trophaeen + dT);
  prog.muenzen += dC;

  prog.qKills += statKills; prog.qDmg += statDmg;
  if (win) prog.qWins++;
  let qBonus = 0;
  if (prog.qKills >= 3) { prog.qKills -= 3; qBonus += 35; }
  if (prog.qWins >= 1) { prog.qWins -= 1; qBonus += 40; }
  if (prog.qDmg >= 400) { prog.qDmg -= 400; qBonus += 30; }
  if (qBonus > 0) {
    prog.muenzen += qBonus; lastDC += qBonus;
    shopMsg = `🎯 QUEST ERFÜLLT! +${qBonus} 🪙`; shopMsgTick = 180;
  }
  saveProgress();
  screen = 1;
  audio.playSfx(win ? 'win' : 'error');
  ensureBgm('lobby');
}

// Weapon-specific projectile spawner (laser, pellet, lob-arc over walls, melee slash)
function fireShot(owner, team, sx, sy, dx, dy, isSuper, dmg, rotDeg, splash, bounce, col, kind = 'laser') {
  const rad = (rotDeg * Math.PI) / 180;
  let rx = dx * Math.cos(rad) - dy * Math.sin(rad);
  let ry = dx * Math.sin(rad) + dy * Math.cos(rad);
  let d = Math.hypot(rx, ry);
  if (d < 0.01) { rx = 1; ry = 0; d = 1; }

  if (kind === 'lob') {
    const dist = Math.max(10, Math.min(28, d));
    const tx = Math.max(3, Math.min(97, sx + (rx / d) * dist));
    const ty = Math.max(3, Math.min(57, sy + (ry / d) * dist));
    const dur = 28;
    shots.push({
      owner, team, kind: 'lob', x: sx, y: sy, sx, sy, tx, ty,
      vx: (tx - sx) / dur, vy: (ty - sy) / dur, t: 0, dur,
      isSuper, dmg, splash: true, bounce: 0, life: dur, col,
    });
    return;
  }

  const spd = owner === 2 ? 1.05 : (kind === 'slash' ? 1.35 : isSuper ? 1.85 : 1.55);
  const life = kind === 'slash' ? 18 : (isSuper || bounce > 0 ? 58 : 44);
  shots.push({
    owner, team, kind, x: sx + (rx / d) * 2.5, y: sy + (ry / d) * 2.5,
    vx: (rx / d) * spd, vy: (ry / d) * spd, isSuper, dmg, splash, bounce, life, col,
  });
}

function firePlayerPrimary(dx, dy) {
  const mode = MODES[modeIdx].id;
  if (mode === 3 && ball.hold === -1) {
    const l = Math.max(0.1, Math.hypot(dx, dy));
    ball.hold = 0; ball.cd = 18; ball.vx = (dx / l) * 1.55; ball.vy = (dy / l) * 1.55;
    audio.playSfx('laser'); return;
  }
  if (player.cd > 0 || player.ammo < 1) return;
  const b = BRAWLERS[prog.aktiv];
  const hyperMul = player.hyperTick > 0 ? 1.25 : 1;
  const dmg = Math.round((b.dmg + prog.upDmg * 5 + player.pow * 5) * hyperMul);
  if (b.style === 2) {
    for (const a of [-14, 0, 14]) fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, a, false, 0, b.col, 'pellet');
  } else if (b.style === 4) {
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, -22, false, 0, b.col, 'slash');
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg + 4, 0, false, 0, b.col, 'slash');
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, 22, false, 0, b.col, 'slash');
  } else if (b.style === 5) {
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, -4, false, 0, b.col, 'laser');
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, 4, false, 0, b.col, 'laser');
  } else if (prog.aktiv === 4) {
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, -10, true, 0, b.col, 'lob');
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, 10, true, 0, b.col, 'lob');
  } else if (b.style === 3) {
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, 0, true, 0, b.col, 'lob');
  } else {
    fireShot(1, 1, player.x, player.y, dx, dy, false, dmg, 0, false, b.style === 6 ? 2 : 0, b.col, 'laser');
  }
  player.ammo -= 1;
  player.cd = (b.style === 2 || b.style === 4) ? 13 : 9;
  player.recoil = 6;
  player.healTick = 0;
  audio.playSfx('laser');
}

function firePlayerSuper(dx, dy) {
  if (player.superP < 100) return;
  const mode = MODES[modeIdx].id;
  if (mode === 3 && ball.hold === -1) {
    const l = Math.max(0.1, Math.hypot(dx, dy));
    player.superP = 0; ball.hold = 0; ball.cd = 18; ball.vx = (dx / l) * 2.4; ball.vy = (dy / l) * 2.4;
    shake = 1.2; audio.playSfx('powerup'); return;
  }
  const b = BRAWLERS[prog.aktiv];
  const dmg = Math.round((b.dmg + prog.upDmg * 5 + player.pow * 5) * (player.hyperTick > 0 ? 1.25 : 1));
  if (prog.aktiv === 1 || prog.aktiv === 8 || prog.aktiv === 10) {
    for (let k = 0; k < 8; k++) fireShot(1, 1, player.x, player.y, Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4), true, dmg + 10, 0, false, 0, b.col, 'pellet');
  } else if (prog.aktiv === 3 || prog.aktiv === 9) {
    for (const a of [-14, 0, 14]) fireShot(1, 1, player.x, player.y, dx, dy, true, dmg + 12, a, false, 4, b.col, 'laser');
  } else if (prog.aktiv === 6) {
    for (let k = -3; k <= 3; k++) fireShot(1, 1, player.x, player.y, dx, dy, true, dmg + 4, k * 9, false, 0, b.col, 'pellet');
  } else if (prog.aktiv === 7) {
    for (let k = -2; k <= 3; k++) fireShot(1, 1, player.x, player.y, dx, dy, true, dmg + 6, (k - 0.5) * 6, false, 0, b.col, 'laser');
  } else {
    for (let k = -2; k <= 2; k++) fireShot(1, 1, player.x, player.y, dx, dy, true, dmg + (b.style === 3 ? 12 : 8), k * 13, b.style === 3, 0, b.col, b.style === 3 ? 'lob' : 'laser');
  }
  player.superP = 0; player.recoil = 9; shake = 1.3;
  addParticles(player.x, player.y, '#fde047', 18);
  audio.playSfx('powerup');
}

function triggerGadget() {
  if (player.gadget <= 0 || player.gadgetCD > 0) return;
  player.gadget--; player.gadgetCD = 180;
  const g = BRAWLERS[prog.aktiv].gadget;
  if (g === 1) {
    for (let s = 0; s < 5; s++) {
      const nx = Math.max(3, Math.min(97, player.x + player.mdx * 2.1));
      const ny = Math.max(3, Math.min(57, player.y + player.mdy * 2.1));
      if (!blocked(nx, player.y)) player.x = nx;
      if (!blocked(player.x, ny)) player.y = ny;
    }
    addParticles(player.x, player.y, '#38bdf8', 16);
    addDmg(player.x, player.y + 4, '⚡ DASH!', '#38bdf8');
    audio.playSfx('powerup');
  } else if (g === 2) {
    const h = Math.min(40, player.maxHP - player.hp);
    player.hp = Math.min(player.maxHP, player.hp + 40);
    statHeal += Math.max(0, h);
    addParticles(player.x, player.y, '#4ade80', 16);
    addDmg(player.x, player.y + 4, '+40 HP 💚', '#4ade80');
    audio.playSfx('pickup');
  } else {
    addParticles(player.x, player.y, '#f97316', 18);
    addDmg(player.x, player.y + 4, '💥 NOVA!', '#fb923c');
    shake = 1.2;
    for (const bot of bots) {
      if (bot.alive && bot.resp === 0 && bot.team !== 1 && Math.hypot(bot.x - player.x, bot.y - player.y) < 18) {
        bot.hp -= 28; statDmg += 28; bot.hit = 10;
        addDmg(bot.x, bot.y + 4, '-28', '#fb923c');
        if (bot.hp <= 0) botDefeated(bot, 1);
      }
    }
    audio.playSfx('explosion');
  }
}

function triggerHypercharge() {
  if (player.hyperP < 100 || player.hyperTick > 0) return;
  player.hyperP = 0;
  player.hyperTick = 360; // 6 seconds!
  shake = 1.4;
  addParticles(player.x, player.y, '#c084fc', 24);
  addDmg(player.x, player.y + 5, '🔥 HYPERCHARGE!', '#e879f9');
  audio.playSfx('win');
}

function botDefeated(bot, killerOwn) {
  addParticles(bot.x, bot.y, '#e879f9', 18);
  addParticles(bot.x, bot.y, '#f8fafc', 6, 'smoke');
  shake = Math.max(shake, 1.0);
  audio.playSfx('explosion');
  if (ball.hold === bot.id) ball.hold = 0;
  if (killerOwn === 1) {
    statKills++;
    killMsg = `💥 ${BRAWLERS[prog.aktiv].name} hat ${bot.name} besiegt!`;
    killTick = 120;
  }
  const mode = MODES[modeIdx].id;
  if (mode === 2) {
    pickups.push({ x: bot.x, y: bot.y, type: 2 });
    bot.alive = false;
  } else {
    if (mode === 1) {
      for (let k = 0; k < bot.gems; k++) {
        pickups.push({ x: Math.max(6, Math.min(94, bot.x + (Math.random() - 0.5) * 12)), y: Math.max(6, Math.min(54, bot.y + (Math.random() - 0.5) * 8)), type: 1 });
      }
    }
    bot.gems = 0; bot.resp = 140;
  }
}

function splashDmg(ex, ey, dmg, team, isSuper = false) {
  const sp = Math.max(8, Math.floor(dmg * 0.65));
  addParticles(ex, ey, '#f97316', 14);
  addParticles(ex, ey, '#f8fafc', 5, 'smoke');
  if (isSuper) {
    // Destroy adjacent walls on lobbed Super!
    const cc = Math.floor(ex / TILE), rr = MAP_H - 1 - Math.floor(ey / TILE);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nc = cc + dc, nr = rr + dr;
        if (nc > 0 && nc < MAP_W - 1 && nr > 0 && nr < MAP_H - 1 && getTile(nc, nr) === 'W') {
          mapT[nr * MAP_W + nc] = '.';
          addWallDestructionFx((nc + 0.5) * TILE, (MAP_H - nr - 0.5) * TILE);
        }
      }
    }
  }
  const mode = MODES[modeIdx].id;
  for (const bot of bots) {
    if (bot.alive && bot.resp === 0 && (mode === 2 || bot.team !== team)) {
      if (Math.hypot(ex - bot.x, ey - bot.y) < 10.5) {
        bot.hp -= sp; bot.hit = 8; bot.rev = 45;
        if (team === 1) { statDmg += sp; player.superP = Math.min(100, player.superP + 16); player.hyperP = Math.min(100, player.hyperP + 10); }
        addDmg(bot.x, bot.y + 4, `-${sp}`, '#fb923c');
        if (bot.hp <= 0) botDefeated(bot, team === 1 ? 1 : 2);
      }
    }
  }
}

function updateGame() {
  const mode = MODES[modeIdx].id;
  matchSecs = Math.max(0, matchSecs - 1 / 60);
  if (justPressed.has('m')) { screen = 2; audio.playSfx('click'); ensureBgm('lobby'); return; }
  if (justPressed.has('v')) {
    camZoom = !camZoom;
    killMsg = camZoom ? '🎥 Brawl-Kamera: ZOOM' : '🗺 Brawl-Kamera: GESAMT';
    killTick = 75; audio.playSfx('click');
  }
  if (justPressed.has('g') && player.resp === 0) triggerGadget();
  if (justPressed.has('h') && player.resp === 0) triggerHypercharge();
  if (justPressed.has('1')) { player.pin = '😀'; player.pinTick = 110; }
  if (justPressed.has('2')) { player.pin = '😎'; player.pinTick = 110; }
  if (justPressed.has('3')) { player.pin = '🔥'; player.pinTick = 110; }

  // Player update
  if (player.resp > 0) {
    player.resp--;
    if (player.resp === 0) { player.x = 50; player.y = 5.5; player.hp = player.maxHP; player.ammo = 3; player.jump = 0; }
  } else {
    if (player.hit > 0) player.hit--;
    if (player.recoil > 0) player.recoil--;
    if (player.cd > 0) player.cd--;
    if (player.gadgetCD > 0) player.gadgetCD--;
    if (player.teleCD > 0) player.teleCD--;
    if (player.pinTick > 0) player.pinTick--;
    if (player.hyperTick > 0) {
      player.hyperTick--;
      if (tick % 4 === 0) addParticles(player.x, player.y - 1.5, '#c084fc', 1, 'spark');
    }
    if (player.ammo < 3) player.ammo = Math.min(3, player.ammo + 0.026);

    if (player.jump > 0) {
      player.jump--;
      player.x = Math.max(3.5, Math.min(96.5, player.x + player.jvx));
      player.y = Math.max(3.5, Math.min(56.5, player.y + player.jvy));
      if (player.jump === 0) { addParticles(player.x, player.y, '#facc15', 10); audio.playSfx('hit'); }
    } else {
      const b = BRAWLERS[prog.aktiv];
      let spd = (b.spd + prog.upSpd * 0.12) * 0.56 * (player.hyperTick > 0 ? 1.25 : 1);
      if (worldTile(player.x, player.y) === 'S') spd *= 1.38;
      let dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      let dy = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
      if (JOY.move.id !== null) { dx = JOY.move.dx; dy = JOY.move.dy; }
      player.moving = Math.hypot(dx, dy) > 0.12;
      if (player.moving) {
        const l = Math.max(0.01, Math.hypot(dx, dy));
        const mag = Math.min(1, l);
        player.mdx = dx / l; player.mdy = dy / l;
        const nx = Math.max(2.8, Math.min(97.2, player.x + player.mdx * spd * mag));
        const ny = Math.max(2.8, Math.min(56.5, player.y + player.mdy * spd * mag));
        if (!blocked(nx, player.y)) player.x = nx;
        if (!blocked(player.x, ny)) player.y = ny;
        if (dx < -0.1) player.dir = -1;
        if (dx > 0.1) player.dir = 1;
        player.healTick = 0;
        if (tick % 8 === 0) addParticles(player.x, player.y - 2.3, inBush(player.x, player.y) ? '#38bdf8' : '#cbd5e1', 1, 'dust');
      } else {
        player.healTick++;
        if (player.healTick > 90 && player.hp < player.maxHP && player.healTick % 3 === 0) {
          const inc = inBush(player.x, player.y) ? 2 : 1;
          player.hp = Math.min(player.maxHP, player.hp + inc);
          statHeal += inc;
        }
      }

      const curTile = worldTile(player.x, player.y);
      if (curTile === 'J') {
        const jdx = wellX - player.x, jdy = wellY - player.y, jd = Math.max(1, Math.hypot(jdx, jdy));
        player.jump = 24; player.jvx = (jdx / jd) * 1.05; player.jvy = (jdy / jd) * 1.05;
        addParticles(player.x, player.y, '#facc15', 12); audio.playSfx('powerup');
      } else if (curTile === 'T' && player.teleCD === 0) {
        for (let r = 0; r < MAP_H; r++) {
          for (let c = 0; c < MAP_W; c++) {
            if (getTile(c, r) === 'T') {
              const tx = (c + 0.5) * TILE, ty = (MAP_H - r - 0.5) * TILE;
              if (Math.hypot(tx - player.x, ty - player.y) > 8) {
                addParticles(player.x, player.y, '#22d3ee', 12);
                player.x = tx; player.y = ty; player.teleCD = 85;
                addParticles(player.x, player.y, '#a855f7', 12); audio.playSfx('powerup');
                r = MAP_H; break;
              }
            }
          }
        }
      }

      if (JOY.superJ.active && Math.hypot(JOY.superJ.dx, JOY.superJ.dy) > 0.15) {
        player.ax = JOY.superJ.dx * 22; player.ay = JOY.superJ.dy * 22;
      } else if (JOY.aim.active && Math.hypot(JOY.aim.dx, JOY.aim.dy) > 0.15) {
        player.ax = JOY.aim.dx * 22; player.ay = JOY.aim.dy * 22;
      } else if (!touchMode) {
        player.ax = mouseX - player.x; player.ay = mouseY - player.y;
      } else {
        player.ax = player.mdx * 16; player.ay = player.mdy * 16;
      }
      if (player.ax < -0.5) player.dir = -1;
      if (player.ax > 0.5) player.dir = 1;

      if (!touchMode && (mouseDown || (keys.has('space') && player.superP < 100))) {
        firePlayerPrimary(player.ax, player.ay);
      }
      if (keys.has('space') && player.superP >= 100) {
        firePlayerSuper(player.ax, player.ay);
      }
    }
  }

  // Bots AI
  for (const bot of bots) {
    if (!bot.alive) continue;
    if (bot.resp > 0) {
      bot.resp--;
      if (bot.resp === 0) {
        bot.x = bot.team === 1 ? (bot.id === 1 ? 26 : 74) : (bot.id === 3 ? 20 : bot.id === 4 ? 50 : 80);
        bot.y = bot.team === 1 ? 7.5 : 52.5;
        bot.hp = bot.maxHP;
      }
      continue;
    }
    if (bot.hit > 0) bot.hit--;
    if (bot.recoil > 0) bot.recoil--;
    if (bot.cd > 0) bot.cd--;
    if (bot.rev > 0) bot.rev--;

    let aimBest = 999, aimX = player.x, aimY = player.y;
    if (bot.team !== 1 && player.resp === 0) {
      const d = Math.hypot(player.x - bot.x, player.y - bot.y);
      if (!inBush(player.x, player.y) || d < 13) { aimBest = d; aimX = player.x; aimY = player.y; }
    }
    for (const o of bots) {
      if (o !== bot && o.alive && o.resp === 0 && (mode === 2 || o.team !== bot.team)) {
        const d = Math.hypot(o.x - bot.x, o.y - bot.y);
        if (d < aimBest) { aimBest = d; aimX = o.x; aimY = o.y; }
      }
    }

    let tx = aimX, ty = aimY, hasGoal = false;
    if (bot.hp < bot.maxHP * 0.28 && mode !== 2) {
      tx = bot.team === 1 ? 30 + bot.id * 14 : 20 + bot.id * 12;
      ty = bot.team === 1 ? 8 : 52; hasGoal = true;
    } else if (mode === 1) {
      let bestD = 999;
      for (const p of pickups) {
        const d = Math.hypot(p.x - bot.x, p.y - bot.y);
        if (d < bestD) { bestD = d; tx = p.x; ty = p.y; hasGoal = true; }
      }
      if (bot.gems >= 4) { tx = 50 + Math.sin(tick * 0.03 + bot.id) * 14; ty = bot.team === 1 ? 10 : 50; hasGoal = true; }
    } else if (mode === 3) {
      if (ball.hold === bot.id) {
        tx = 50; ty = bot.team === 1 ? 56 : 4; hasGoal = true;
        if ((bot.team === 1 && bot.y > 38) || (bot.team === 2 && bot.y < 22)) {
          ball.hold = 0; ball.cd = 18;
          const gdx = 50 - bot.x, gdy = (bot.team === 1 ? 58 : 2) - bot.y, gl = Math.max(0.1, Math.hypot(gdx, gdy));
          ball.vx = (gdx / gl) * 1.5; ball.vy = (gdy / gl) * 1.5; audio.playSfx('laser');
        }
      } else { tx = ball.x; ty = ball.y; hasGoal = true; }
    } else if (mode === 4) {
      tx = wellX + Math.sin(tick * 0.025 + bot.id * 1.9) * 7;
      ty = wellY + Math.cos(tick * 0.025 + bot.id * 1.9) * 6; hasGoal = true;
    } else if (mode === 5) {
      tx = 50 + Math.sin(tick * 0.025 + bot.id * 2.1) * 14;
      ty = bot.team === 1 ? 44 : 16; hasGoal = true;
    } else {
      let bestD = 32;
      for (const p of pickups) {
        const d = Math.hypot(p.x - bot.x, p.y - bot.y);
        if (d < bestD) { bestD = d; tx = p.x; ty = p.y; hasGoal = true; }
      }
    }
    if (!hasGoal) {
      tx = aimX + Math.sin(tick * 0.03 + bot.id * 2.1) * 16;
      ty = aimY + Math.cos(tick * 0.025 + bot.id * 2.1) * 13;
    }
    tx = Math.max(6 + storm, Math.min(94 - storm, tx));
    ty = Math.max(6 + storm * 0.55, Math.min(54 - storm * 0.55, ty));

    const bSpd = 0.36 * (worldTile(bot.x, bot.y) === 'S' ? 1.35 : 1);
    const dxB = tx - bot.x, dyB = ty - bot.y, dist = Math.hypot(dxB, dyB);
    bot.moving = dist > 1.5;
    if (bot.moving) {
      const nx = Math.max(3.5, Math.min(96.5, bot.x + (dxB / dist) * bSpd));
      const ny = Math.max(3.5, Math.min(55.5, bot.y + (dyB / dist) * bSpd));
      if (!blocked(nx, bot.y)) bot.x = nx;
      else if (!blocked(bot.x, bot.y + (dyB >= 0 ? bSpd : -bSpd))) bot.y += dyB >= 0 ? bSpd : -bSpd;
      if (!blocked(bot.x, ny)) bot.y = ny;
      else if (!blocked(bot.x + (dxB >= 0 ? bSpd : -bSpd), bot.y)) bot.x += dxB >= 0 ? bSpd : -bSpd;
      if (tx < bot.x - 0.5) bot.dir = -1;
      if (tx > bot.x + 0.5) bot.dir = 1;
      if (tick % 12 === 0) addParticles(bot.x, bot.y - 2.3, '#cbd5e1', 1, 'dust');
    }

    if (bot.cd === 0) {
      if (mode === 5) {
        const sy = bot.team === 1 ? 52.5 : 7.5;
        if (Math.hypot(50 - bot.x, sy - bot.y) < 28) {
          fireShot(2, bot.team, bot.x, bot.y, 50 - bot.x, sy - bot.y, false, 14, 0, false, 0, bot.team === 1 ? '#38bdf8' : '#ef4444', 'laser');
          bot.cd = 65; bot.rev = 35; bot.recoil = 5;
        }
      }
      if (bot.cd === 0 && aimBest < 40) {
        fireShot(2, bot.team, bot.x, bot.y, aimX - bot.x + (Math.random() - 0.5) * 5, aimY - bot.y + (Math.random() - 0.5) * 5, false, 14 + bot.pow * 3, 0, false, 0, bot.team === 1 ? '#38bdf8' : '#ef4444', 'laser');
        bot.cd = 65 + Math.floor(Math.random() * 35); bot.rev = 35; bot.recoil = 5;
      }
    }
  }

  // Projectiles update (including parabolic Lob throws over walls!)
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    if (s.kind === 'lob') {
      s.t++;
      s.x += s.vx; s.y += s.vy;
      if (s.t >= s.dur) {
        splashDmg(s.tx, s.ty, s.dmg, s.team, s.isSuper);
        audio.playSfx('explosion');
        shots.splice(i, 1);
      }
      continue;
    }
    s.life--;
    let alive = s.life > 0;
    if (tick % 2 === 0 && s.kind === 'laser') addParticles(s.x, s.y, s.col, 1, 'spark');
    for (let step = 0; step < 2 && alive; step++) {
      s.x += s.vx * 0.5; s.y += s.vy * 0.5;
      const c = Math.floor(s.x / TILE), r = MAP_H - 1 - Math.floor(s.y / TILE);
      const t = getTile(c, r);
      if (t === 'W' && s.isSuper && c > 0 && c < MAP_W - 1 && r > 0 && r < MAP_H - 1) {
        mapT[r * MAP_W + c] = '.';
        addWallDestructionFx(s.x, s.y);
        shake = Math.max(shake, 0.9);
        audio.playSfx('explosion');
        alive = false;
      } else if ((t === 'W' || s.x < 1 || s.x > 99 || s.y < 1 || s.y > 59) && s.bounce > 0) {
        s.bounce--; s.x -= s.vx * 0.5; s.y -= s.vy * 0.5;
        if (s.x < 2 || s.x > 98 || worldTile(s.x + s.vx * 0.6, s.y) === 'W') s.vx = -s.vx;
        else s.vy = -s.vy;
        addParticles(s.x, s.y, '#22d3ee', 6); audio.playSfx('click');
      } else if (t === 'W' || s.x < 1 || s.x > 99 || s.y < 1 || s.y > 59) {
        addParticles(s.x, s.y, '#ffd166', 6); alive = false;
      } else if (t === 'K') {
        const idx = r * MAP_W + c;
        if (mode === 2 || s.isSuper) {
          crateHP[idx] -= s.dmg;
          addDmg(s.x, s.y + 2, `-${s.dmg}`, '#fde047');
          if (crateHP[idx] <= 0) {
            mapT[idx] = '.';
            if (mode === 2) pickups.push({ x: (c + 0.5) * TILE, y: (MAP_H - r - 0.5) * TILE, type: 2 });
            addWallDestructionFx(s.x, s.y); audio.playSfx('explosion');
          }
        }
        alive = false;
      } else {
        if (mode === 5) {
          if (s.team === 1 && Math.hypot(s.x - 50, s.y - 52.5) < 5.2) {
            safeRed = Math.max(0, safeRed - s.dmg);
            if (s.owner === 1) { statDmg += s.dmg; if (!s.isSuper) { player.superP = Math.min(100, player.superP + 18); player.hyperP = Math.min(100, player.hyperP + 10); } }
            addParticles(50, 52.5, '#f97316', 8); addDmg(50, 56, `-${s.dmg}`, '#fde047');
            audio.playSfx('hit'); alive = false;
          } else if (s.team === 2 && Math.hypot(s.x - 50, s.y - 7.5) < 5.2) {
            safeBlue = Math.max(0, safeBlue - s.dmg);
            addParticles(50, 7.5, '#ef4444', 8); addDmg(50, 11, `-${s.dmg}`, '#f87171');
            audio.playSfx('hit'); alive = false;
          }
        }
        if (alive) {
          for (const bot of bots) {
            if (bot.alive && bot.resp === 0 && (mode === 2 || bot.team !== s.team)) {
              if (Math.hypot(s.x - bot.x, s.y - bot.y) < 5.0) {
                bot.hp -= s.dmg; bot.hit = 8; bot.rev = 50;
                if (s.owner === 1) {
                  statDmg += s.dmg;
                  if (!s.isSuper) { player.superP = Math.min(100, player.superP + 24); player.hyperP = Math.min(100, player.hyperP + 14); }
                }
                const vl = Math.max(0.1, Math.hypot(s.vx, s.vy));
                const kx = Math.max(3.5, Math.min(96.5, bot.x + (s.vx / vl) * 1.4));
                const ky = Math.max(3.5, Math.min(55.5, bot.y + (s.vy / vl) * 1.4));
                if (!blocked(kx, bot.y)) bot.x = kx;
                if (!blocked(bot.x, ky)) bot.y = ky;
                addParticles(bot.x, bot.y, '#ff8a3d', 8);
                addDmg(bot.x, bot.y + 4, `-${s.dmg}`, '#fef08a');
                audio.playSfx('hit'); alive = false;
                if (bot.hp <= 0) botDefeated(bot, s.owner);
                break;
              }
            }
          }
        }
        if (alive && s.owner === 2 && s.team !== 1 && player.resp === 0 && player.jump === 0) {
          if (Math.hypot(s.x - player.x, s.y - player.y) < 4.6) {
            const actualDmg = Math.round(s.dmg * (player.hyperTick > 0 ? 0.75 : 1));
            player.hp -= actualDmg; statTaken += actualDmg; player.hit = 8; player.healTick = 0;
            addParticles(player.x, player.y, '#60a5fa', 8);
            addDmg(player.x, player.y + 4, `-${actualDmg}`, '#f87171');
            audio.playSfx('hit'); alive = false;
            if (player.hp <= 0) {
              if (ball.hold === -1) ball.hold = 0;
              if (mode === 2) {
                const rem = bots.filter((b) => b.alive).length;
                endMatch(rem <= 1, rem <= 1 ? '🥈 PLATZ 2!' : `💥 PLATZ ${rem + 1}`, 'Showdown beendet!', rem <= 1 ? 5 : -2, rem <= 1 ? 22 : 12);
                return;
              }
              if (mode === 1) {
                for (let k = 0; k < player.gems; k++) pickups.push({ x: Math.max(6, Math.min(94, player.x + (Math.random() - 0.5) * 12)), y: Math.max(6, Math.min(54, player.y + (Math.random() - 0.5) * 8)), type: 1 });
              }
              player.gems = 0; player.resp = 135; audio.playSfx('error');
            }
          }
        }
      }
    }
    if (!alive) shots.splice(i, 1);
  }

  // Mode objectives
  if (mode === 1 || mode === 2) {
    if (mode === 1) {
      spawnTimer++;
      if (spawnTimer > 190 && pickups.length < 14) {
        spawnTimer = 0;
        pickups.push({ x: wellX + (Math.random() - 0.5) * 6, y: wellY + (Math.random() - 0.5) * 6, type: 1 });
        addParticles(wellX, wellY, '#e879f9', 8);
      }
    }
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      let taken = false;
      if (player.resp === 0 && Math.hypot(player.x - p.x, player.y - p.y) < 5.2) {
        if (p.type === 1) player.gems++;
        else { player.pow++; player.maxHP += 15; player.hp = Math.min(player.maxHP, player.hp + 15); addDmg(player.x, player.y + 4, '+15 HP', '#4ade80'); }
        addParticles(p.x, p.y, p.type === 1 ? '#e879f9' : '#4ade80', 10);
        audio.playSfx('pickup'); taken = true;
      } else {
        for (const bot of bots) {
          if (bot.alive && bot.resp === 0 && Math.hypot(bot.x - p.x, bot.y - p.y) < 5.0) {
            if (p.type === 1) bot.gems++;
            else { bot.pow++; bot.maxHP += 12; bot.hp = Math.min(bot.maxHP, bot.hp + 12); }
            taken = true; break;
          }
        }
      }
      if (taken) pickups.splice(i, 1);
    }
  } else if (mode === 3) {
    if (ball.cd > 0) ball.cd--;
    if (ball.hold === -1) { ball.x = player.x + player.mdx * 2.4; ball.y = player.y + player.mdy * 2.4; }
    else if (ball.hold > 0) {
      const hb = bots[ball.hold - 1];
      if (hb && hb.alive && hb.resp === 0) { ball.x = hb.x; ball.y = hb.y - 1.5; }
      else ball.hold = 0;
    } else {
      const nbx = ball.x + ball.vx, nby = ball.y + ball.vy;
      if (nbx < 3 || nbx > 97 || worldTile(nbx, ball.y) === 'W') ball.vx = -ball.vx * 0.75; else ball.x = nbx;
      if (nby < 2 || nby > 58 || worldTile(ball.x, nby) === 'W') ball.vy = -ball.vy * 0.75; else ball.y = nby;
      ball.vx *= 0.94; ball.vy *= 0.94;
      if (ball.cd === 0) {
        if (player.resp === 0 && Math.hypot(player.x - ball.x, player.y - ball.y) < 4.5) { ball.hold = -1; audio.playSfx('pickup'); }
        else {
          for (const bot of bots) {
            if (bot.alive && bot.resp === 0 && Math.hypot(bot.x - ball.x, bot.y - ball.y) < 4.4) { ball.hold = bot.id; break; }
          }
        }
      }
    }
    if (ball.x >= 35 && ball.x <= 65 && ball.y >= 55.5) {
      scoreBlue++; ball = { x: wellX, y: wellY, vx: 0, vy: 0, hold: 0, cd: 20 };
      killMsg = `⚽ TOR FÜR BLAU! (${scoreBlue}:${scoreRed})`; killTick = 140; shake = 1.4;
      player.pin = '🔥'; player.pinTick = 100; audio.playSfx('win');
    } else if (ball.x >= 35 && ball.x <= 65 && ball.y <= 4.5) {
      scoreRed++; ball = { x: wellX, y: wellY, vx: 0, vy: 0, hold: 0, cd: 20 };
      killMsg = `⚽ TOR FÜR ROT! (${scoreBlue}:${scoreRed})`; killTick = 140; shake = 1.4;
      audio.playSfx('error');
    }
  } else if (mode === 4) {
    let bIn = player.resp === 0 && Math.hypot(player.x - wellX, player.y - wellY) < 11.5;
    let rIn = false;
    for (const bot of bots) {
      if (bot.alive && bot.resp === 0 && Math.hypot(bot.x - wellX, bot.y - wellY) < 11.5) {
        if (bot.team === 1) bIn = true;
        if (bot.team === 2) rIn = true;
      }
    }
    if (bIn) hzBlue = Math.min(100, hzBlue + 0.14);
    if (rIn) hzRed = Math.min(100, hzRed + 0.11);
  }

  if (mode === 2) {
    if (storm < 32) storm += 0.0045;
    stormTick++;
    if (stormTick >= 45) {
      stormTick = 0;
      if (player.x < 4 + storm || player.x > 96 - storm || player.y < 3 + storm * 0.55 || player.y > 57 - storm * 0.55) {
        player.hp -= 6; statTaken += 6; player.hit = 6;
        addDmg(player.x, player.y + 3.5, '-6', '#4ade80'); audio.playSfx('hit');
        if (player.hp <= 0) { endMatch(false, '☠️ GIFT-STURM!', 'Bleib in der Mitte!', -2, 12); return; }
      }
      for (const bot of bots) {
        if (bot.alive && (bot.x < 4 + storm || bot.x > 96 - storm || bot.y < 3 + storm * 0.55 || bot.y > 57 - storm * 0.55)) {
          bot.hp -= 6;
          if (bot.hp <= 0) { bot.alive = false; addParticles(bot.x, bot.y, '#4ade80', 12); }
        }
      }
    }
  }

  // Win conditions
  if (mode === 2 && bots.every((b) => !b.alive)) return endMatch(true, '🏆 #1 SHOWDOWN-SIEG!', 'Alle 5 Rivalen besiegt!', 10, 45);
  if (mode === 3 && scoreBlue >= 2) return endMatch(true, '⚽ BRAWL BALL SIEG!', `Endstand ${scoreBlue}:${scoreRed}`, 8, 35);
  if (mode === 3 && scoreRed >= 2) return endMatch(false, '⚽ NIEDERLAGE!', `Endstand ${scoreBlue}:${scoreRed}`, -2, 12);
  if (mode === 4 && hzBlue >= 100) return endMatch(true, '🔥 HOT ZONE SIEG!', 'Zone 100% erobert!', 8, 35);
  if (mode === 4 && hzRed >= 100) return endMatch(false, '🔥 ZONE VERLOREN!', 'Rot war schneller!', -2, 12);
  if (mode === 5 && safeRed <= 0) return endMatch(true, '🏦 HEIST SIEG!', 'Roter Tresor geknackt!', 9, 40);
  if (mode === 5 && safeBlue <= 0) return endMatch(false, '🏦 TRESOR ZERSTÖRT!', 'Schütze deinen Tresor!', -2, 12);
  if (mode === 1) {
    const bGems = player.gems + bots[0].gems + bots[1].gems;
    const rGems = bots[2].gems + bots[3].gems + bots[4].gems;
    if (bGems >= ZIEL_JUWELEN && bGems > rGems) {
      if (holdOwner !== 1) { holdOwner = 1; countdown = 8; }
      else { countdown -= 1 / 60; if (countdown <= 0) return endMatch(true, '🏆 3v3 SIEG!', 'Team Blau gewinnt!', 8, 35); }
    } else if (rGems >= ZIEL_JUWELEN && rGems > bGems) {
      if (holdOwner !== 2) { holdOwner = 2; countdown = 8; }
      else { countdown -= 1 / 60; if (countdown <= 0) return endMatch(false, '💥 NIEDERLAGE!', 'Team Rot hatte mehr Juwelen!', -2, 12); }
    } else { holdOwner = 0; countdown = 0; }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy;
    p.vx *= p.kind === 'smoke' ? 0.96 : 0.92;
    p.vy *= p.kind === 'smoke' ? 0.96 : 0.92;
    if (p.kind === 'smoke') p.r += 0.03;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = dmgNums.length - 1; i >= 0; i--) {
    dmgNums[i].y += 0.14; dmgNums[i].life--;
    if (dmgNums[i].life <= 0) dmgNums.splice(i, 1);
  }
  if (killTick > 0) killTick--;
  if (shake > 0) shake = Math.max(0, shake - 0.08);
}

// Drawing helpers (World coords & Screen coords)
function cx(x) { return ((x - vx0) / vw) * canvas.width; }
function cy(y) { return (1 - (y - vy0) / vh) * canvas.height; }
function sw(w) { return (w / vw) * canvas.width; }
function sh(h) { return (h / vh) * canvas.height; }
function scx(x) { return (x / 100) * canvas.width; }
function scy(y) { return (1 - y / 62) * canvas.height; }
function ssw(w) { return (w / 100) * canvas.width; }
function ssh(h) { return (h / 62) * canvas.height; }

function rect(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(cx(x), cy(y + h), sw(w), sh(h)); }
function ellipse(x, y, rx, ry, col, strokeOnly = false, lw = 2) {
  ctx.beginPath();
  ctx.ellipse(cx(x), cy(y), Math.abs(sw(rx)), Math.abs(sh(ry)), 0, 0, Math.PI * 2);
  if (strokeOnly) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); }
  else { ctx.fillStyle = col; ctx.fill(); }
}
function txt(str, x, y, col, scale = 1, align = 'left') {
  const px = Math.max(11, Math.round(Math.min(canvas.width / 54, canvas.height / 32) * scale));
  ctx.font = `800 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  const tx = cx(x), ty = cy(y);
  if (col !== '#09142b' && col !== '#1c1917') {
    ctx.lineWidth = Math.max(3, Math.round(px * 0.22));
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(9, 20, 43, 0.94)';
    ctx.strokeText(str, tx, ty);
  }
  ctx.fillStyle = col;
  ctx.fillText(str, tx, ty);
  ctx.textAlign = 'left';
}
function drawImg(url, x, y, size, angle = 0, alpha = 1, scaleY = 1) {
  const img = getSprite(url);
  if (!img || !img.complete || !img.naturalWidth) return;
  const sc = Math.min(Math.abs(sw(1)), Math.abs(sh(1)));
  const hPx = Math.max(4, Math.abs(size) * sc);
  const wPx = hPx * (img.naturalWidth / Math.max(1, img.naturalHeight));
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.translate(cx(x), cy(y));
  if (angle) ctx.rotate((angle * Math.PI) / 180);
  ctx.scale(size < 0 ? -1 : 1, scaleY);
  ctx.drawImage(img, -wPx / 2, -hPx / 2, wPx, hPx);
  ctx.restore();
}
function drawBrawlBg() {
  vx0 = 0; vy0 = 0; vw = 100; vh = 62;
  rect(0, 0, 100, 62, '#0b4fd6');
  for (let bx = 0; bx < 10; bx++) {
    for (let by = 0; by < 6; by++) {
      if ((bx + by) % 2 === 0) rect(bx * 10, by * 10.5, 10, 10.5, '#135ce8');
    }
  }
  rect(0, 54, 100, 8, '#09142b');
  rect(0, 53.4, 100, 0.7, '#1e3a8a');
}
function drawBtn(rx, ry, rw, rh, bg, hi, fg, label, txOff) {
  const hov = hitRect(mouseX, mouseY, rx, ry, rw, rh);
  rect(rx - 0.5, ry - 0.9, rw + 1, rh + 1.4, '#09142b');
  rect(rx, ry, rw, rh, hov ? hi : bg);
  rect(rx + 0.5, ry + rh - 0.9, rw - 1, 0.55, 'rgba(255,255,255,0.45)');
  txt(label, rx + txOff, ry + rh * 0.52, fg);
}

// 2.5D Floor Layer (Ground, Glowing Acid/Water Lakes, Open Gem Mine, Pads & Teleporters)
function drawFloorLayer() {
  const isNight = mapTheme === 'night', isIce = mapTheme === 'ice', isCanyon = mapTheme === 'canyon';
  rect(0, 0, 100, 62, isNight ? '#261e42' : isIce ? '#cbd5e1' : isCanyon ? '#e29d63' : '#f0a968');
  for (let r = 0; r < MAP_H; r++) {
    for (let c = 0; c < MAP_W; c++) {
      const x = c * TILE, y = (MAP_H - 1 - r) * TILE, t = getTile(c, r);
      if ((r + c) % 2 === 0) rect(x, y, TILE, TILE, isNight ? '#2c234c' : isIce ? '#dbeafe' : isCanyon ? '#d99054' : '#e99e5b');
      if (t === '~') {
        // Glowing rounded acid/water pool with neon rim!
        rect(x - 0.2, y - 0.2, TILE + 0.4, TILE + 0.4, isNight ? 'rgba(74,222,128,0.45)' : 'rgba(56,189,248,0.45)');
        rect(x, y, TILE, TILE, isNight ? '#16a34a' : '#0284c7');
        rect(x + 0.35, y + 0.35, TILE - 0.7, TILE - 0.7, isNight ? '#22c55e' : '#38bdf8');
        ellipse(x + 1.6, y + 3.4, 0.8, 0.35, 'rgba(255,255,255,0.28)');
      } else if (t === 'G') {
        // Open Gem Mine shaft with metallic rim!
        ellipse(x + 2.5, y + 2.5, 2.5, 2.3, '#3b82f6');
        ellipse(x + 2.5, y + 2.5, 1.9, 1.75, '#090d1a');
        ellipse(x + 2.5, y + 2.5, 1.2 + Math.sin(tick * 0.1) * 0.2, 1.1, 'rgba(168,85,247,0.45)');
      } else if (t === 'S') {
        rect(x, y, TILE, TILE, '#15803d'); rect(x + 0.4, y + 0.4, TILE - 0.8, TILE - 0.8, '#22c55e');
        rect(x + 1.5, y + 1.8, 2, 1.4, '#bbf7d0');
      } else if (t === 'J') {
        rect(x + 0.3, y + 0.3, TILE - 0.6, TILE - 0.6, '#b45309'); rect(x + 0.7, y + 0.7, TILE - 1.4, TILE - 1.4, '#facc15');
        ellipse(x + 2.5, y + 2.5, 1.1, 1.1, '#ea580c');
      } else if (t === 'T') {
        ellipse(x + 2.5, y + 2.5, 2.3, 2.3, '#0e7490');
        ellipse(x + 2.5, y + 2.5, 1.5 + Math.sin(tick * 0.12) * 0.25, 1.5 + Math.sin(tick * 0.12) * 0.25, '#22d3ee');
        ellipse(x + 2.5, y + 2.5, 0.85, 0.85, '#a855f7');
      }
    }
  }
}

// Weapon-specific Aiming Reticle on the Arena Floor!
function drawAimReticle() {
  if (player.resp > 0) return;
  const showAim = !touchMode || JOY.aim.active || JOY.superJ.active;
  if (!showAim) return;
  const al = Math.hypot(player.ax, player.ay);
  if (al < 0.2) return;

  const isSup = JOY.superJ.active || (player.superP >= 100 && keys.has('space'));
  const b = BRAWLERS[prog.aktiv];
  const baseCol = isSup ? 'rgba(250, 204, 21, 0.34)' : player.hyperTick > 0 ? 'rgba(192, 132, 252, 0.34)' : 'rgba(255, 255, 255, 0.26)';
  const strokeCol = isSup ? '#fde047' : player.hyperTick > 0 ? '#e879f9' : '#38bdf8';
  const ang = Math.atan2(-player.ay, player.ax); // screen-space angle (y flipped)

  ctx.save();
  if (b.style === 2 || b.style === 4) {
    // Shotgun / Melee Aim Cone!
    const spread = (b.style === 4 ? 26 : 18) * (Math.PI / 180);
    const rangePx = sw(b.style === 4 ? 16 : 22);
    ctx.beginPath();
    ctx.moveTo(cx(player.x), cy(player.y));
    ctx.arc(cx(player.x), cy(player.y), rangePx, ang - spread, ang + spread);
    ctx.closePath();
    ctx.fillStyle = baseCol; ctx.fill();
    ctx.strokeStyle = strokeCol; ctx.lineWidth = 2; ctx.stroke();
  } else if (b.style === 3) {
    // Lobber: Landing circle + dashed arc!
    const dist = Math.max(10, Math.min(28, al));
    const tx = player.x + (player.ax / al) * dist;
    const ty = player.y + (player.ay / al) * dist;
    ctx.setLineDash([7, 6]); ctx.strokeStyle = strokeCol; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx(player.x), cy(player.y)); ctx.lineTo(cx(tx), cy(ty)); ctx.stroke();
    ctx.setLineDash([]);
    ellipse(tx, ty, 5.2, 4.4, baseCol);
    ellipse(tx, ty, 5.2, 4.4, strokeCol, true, 2.5);
  } else {
    // Linear aim lane (with bounce preview for Boss-Bot!)
    const ux = player.ax / al, uy = player.ay / al;
    let ex = player.x, ey = player.y, bx = 0, by = 0, bounced = false;
    for (let st = 1; st <= 24; st++) {
      const nx = player.x + ux * st, ny = player.y + uy * st;
      if (worldTile(nx, ny) === 'W' || nx < 2 || nx > 98 || ny < 2 || ny > 58) {
        if (b.style === 6) {
          bounced = true;
          const rvx = (worldTile(ex + ux, ey) === 'W' || nx < 2 || nx > 98) ? -ux : ux;
          const rvy = rvx === ux ? -uy : uy;
          bx = ex + rvx * 12; by = ey + rvy * 12;
        }
        break;
      }
      ex = nx; ey = ny;
    }
    ctx.strokeStyle = baseCol; ctx.lineWidth = sw(2.6); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx(player.x), cy(player.y)); ctx.lineTo(cx(ex), cy(ey)); ctx.stroke();
    ctx.strokeStyle = strokeCol; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(cx(player.x), cy(player.y)); ctx.lineTo(cx(ex), cy(ey));
    if (bounced) ctx.lineTo(cx(bx), cy(by));
    ctx.stroke();
  }
  ctx.restore();
}

// Dual-Joystick Touch HUD Overlay (Phone & iPad!)
function drawTouchControls() {
  if (!touchMode) return;
  ctx.save();
  // 1. Left Blue Movement Joystick
  const jm = JOY.move;
  ctx.beginPath(); ctx.arc(scx(jm.cx), scy(jm.cy), ssw(jm.r), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(37, 99, 235, 0.25)'; ctx.fill();
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.85)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(scx(jm.cx + jm.dx * jm.r * 0.65), scy(jm.cy + jm.dy * jm.r * 0.65), ssw(3.4), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(37, 99, 235, 0.85)'; ctx.fill();
  ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2.5; ctx.stroke();

  // 2. Right Red Aim & Shoot Joystick
  const ja = JOY.aim;
  ctx.beginPath(); ctx.arc(scx(ja.cx), scy(ja.cy), ssw(ja.r), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.24)'; ctx.fill();
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(scx(ja.cx + ja.dx * ja.r * 0.65), scy(ja.cy + ja.dy * ja.r * 0.65), ssw(3.6), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.88)'; ctx.fill();
  ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 2.5; ctx.stroke();

  // 3. Super Joystick (Dark Navy -> Glowing Gold at 100%!)
  const js = JOY.superJ, supReady = player.superP >= 100;
  ctx.beginPath(); ctx.arc(scx(js.cx), scy(js.cy), ssw(js.r), 0, Math.PI * 2);
  ctx.fillStyle = supReady ? 'rgba(250, 204, 21, 0.35)' : 'rgba(15, 23, 42, 0.65)'; ctx.fill();
  ctx.strokeStyle = supReady ? '#fde047' : '#64748b'; ctx.lineWidth = supReady ? 3.5 : 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(scx(js.cx + js.dx * js.r * 0.55), scy(js.cy + js.dy * js.r * 0.55), ssw(3.1), 0, Math.PI * 2);
  ctx.fillStyle = supReady ? '#f59e0b' : '#1e3a8a'; ctx.fill();
  ctx.font = `800 ${Math.round(ssw(2.6))}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.fillText(supReady ? '⚡' : `${Math.floor(player.superP)}`, scx(js.cx), scy(js.cy));

  // 4. Green Gadget Button (Top-Right, with Cooldown Timer!)
  const jg = JOY.gadget, gReady = player.gadget > 0 && player.gadgetCD === 0;
  ctx.beginPath(); ctx.arc(scx(jg.cx), scy(jg.cy), ssw(jg.r), 0, Math.PI * 2);
  ctx.fillStyle = gReady ? '#16a34a' : 'rgba(30, 41, 59, 0.78)'; ctx.fill();
  ctx.strokeStyle = gReady ? '#86efac' : '#64748b'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.round(ssw(2.1))}px system-ui`;
  ctx.fillText(player.gadgetCD > 0 ? `${Math.ceil(player.gadgetCD / 60)}` : `G ${player.gadget}`, scx(jg.cx), scy(jg.cy));

  // 5. Purple Hypercharge Button
  const jh = JOY.hyper, hReady = player.hyperP >= 100;
  ctx.beginPath(); ctx.arc(scx(jh.cx), scy(jh.cy), ssw(jh.r), 0, Math.PI * 2);
  ctx.fillStyle = hReady ? '#9333ea' : 'rgba(30, 27, 75, 0.75)'; ctx.fill();
  ctx.strokeStyle = hReady ? '#e879f9' : '#6b21a8'; ctx.lineWidth = hReady ? 3.5 : 2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.round(ssw(2.0))}px system-ui`;
  ctx.fillText(hReady ? '🔥' : `${Math.floor(player.hyperP)}%`, scx(jh.cx), scy(jh.cy));

  // 6. Emote Pin Speech Bubble Button
  const jp = JOY.pin;
  ctx.beginPath(); ctx.arc(scx(jp.cx), scy(jp.cy), ssw(jp.r), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#09142b'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#09142b'; ctx.font = `800 ${Math.round(ssw(2.0))}px system-ui`;
  ctx.fillText('•••', scx(jp.cx), scy(jp.cy));
  ctx.restore();
}

function drawGame() {
  if (camZoom) {
    camX += (player.x - camX) * 0.12;
    camY += (player.y - camY) * 0.12;
    vw = 70; vh = 43.4;
    vx0 = Math.max(0, Math.min(100 - vw, camX - vw / 2)) + (Math.random() - 0.5) * shake;
    vy0 = Math.max(0, Math.min(62 - vh, camY - vh / 2)) + (Math.random() - 0.5) * shake;
  } else {
    vx0 = (Math.random() - 0.5) * shake; vy0 = (Math.random() - 0.5) * shake; vw = 100; vh = 62;
  }

  drawFloorLayer();
  const mode = MODES[modeIdx].id;

  // Mode floor markings (Brawl Ball goals, Hot Zone circle)
  if (mode === 3) {
    rect(35, 0, 30, 4.2, '#1e3a8a'); rect(36, 0.5, 28, 3, '#3b82f6');
    rect(35, 55.8, 30, 4.2, '#7f1d1d'); rect(36, 56.3, 28, 3, '#ef4444');
  } else if (mode === 4) {
    ellipse(wellX, wellY, 11.5, 11.5, 'rgba(250,204,21,0.12)');
    ellipse(wellX, wellY, 11.5, 11.5, '#facc15', true, 4);
    ellipse(wellX, wellY, 11.2 * (hzBlue / 100), 11.2 * (hzBlue / 100), '#3b82f6', true, 5);
  }

  // Ground Aim Reticle
  drawAimReticle();

  // Build 2.5D Y-Sorted Render List (higher Y = further back, drawn first!)
  const isNight = mapTheme === 'night', isIce = mapTheme === 'ice', isCanyon = mapTheme === 'canyon';
  const items = [];
  for (let r = 0; r < MAP_H; r++) {
    for (let c = 0; c < MAP_W; c++) {
      const t = getTile(c, r);
      if (t === 'W' || t === 'B' || t === 'K') {
        const x = c * TILE, y = (MAP_H - 1 - r) * TILE;
        items.push({ sortY: y, draw: () => {
          if (t === 'W') {
            // Soft 2.5D ground drop shadow + vertical front face + bevelled top cap!
            rect(x + 0.6, y - 0.7, TILE, TILE, 'rgba(0,0,0,0.28)');
            rect(x, y, TILE, TILE, isNight ? '#3b2f66' : isIce ? '#0369a1' : isCanyon ? '#7c2d12' : '#92400e');
            rect(x, y + 1.8, TILE, TILE - 1.2, isNight ? '#6d5ca8' : isIce ? '#38bdf8' : isCanyon ? '#c2410c' : '#0d9488');
            rect(x + 0.4, y + 2.3, TILE - 0.8, TILE - 2.2, isNight ? '#8b78cc' : isIce ? '#bae6fd' : isCanyon ? '#ea580c' : '#2dd4bf');
          } else if (t === 'B') {
            ellipse(x + 2.5, y + 0.6, 2.5, 1.0, 'rgba(0,0,0,0.24)');
            rect(x, y + 0.3, TILE, TILE - 0.3, isNight ? '#0369a1' : isIce ? '#0284c7' : isCanyon ? '#15803d' : '#be185d');
            const col = isNight ? '#22d3ee' : isIce ? '#7dd3fc' : isCanyon ? '#22c55e' : '#f472b6';
            const hi = isNight ? '#67e8f9' : isIce ? '#e0f2fe' : isCanyon ? '#86efac' : '#fbcfe8';
            ellipse(x + 1.5, y + 3.2, 1.8, 1.8, col); ellipse(x + 3.5, y + 3.0, 1.8, 1.8, col); ellipse(x + 2.5, y + 2.0, 2.1, 1.8, col);
            ellipse(x + 2.1, y + 3.8, 0.9, 0.6, hi);
          } else {
            ellipse(x + 2.5, y + 0.5, 2.4, 0.9, 'rgba(0,0,0,0.28)');
            drawImg('/images/brawl-crate.png', x + 2.5, y + 2.7, 6.2);
            const ci = r * MAP_W + c;
            if (crateHP[ci] < 48) { rect(x + 0.4, y + 5.1, 4.2, 0.9, '#111827'); rect(x + 0.6, y + 5.25, 3.8 * Math.max(0, crateHP[ci] / 48), 0.6, '#facc15'); }
          }
        }});
      }
    }
  }

  if (mode === 5) {
    items.push({ sortY: 7.5, draw: () => {
      ellipse(50, 3.8, 4.8, 1.6, 'rgba(0,0,0,0.32)');
      rect(45.5, 4, 9, 7, '#1e3a8a'); rect(46.3, 4.8, 7.4, 5.4, '#3b82f6'); txt('🏦', 48.2, 7.5, '#fde047');
      rect(44, 11.6, 12, 1.6, '#111827'); rect(44.3, 11.85, 11.4 * (safeBlue / 500), 1.1, '#38bdf8');
    }});
    items.push({ sortY: 52.5, draw: () => {
      ellipse(50, 48.8, 4.8, 1.6, 'rgba(0,0,0,0.32)');
      rect(45.5, 49, 9, 7, '#7f1d1d'); rect(46.3, 49.8, 7.4, 5.4, '#ef4444'); txt('🏦', 48.2, 52.5, '#fde047');
      rect(44, 56.6, 12, 1.6, '#111827'); rect(44.3, 56.85, 11.4 * (safeRed / 500), 1.1, '#f87171');
    }});
  }

  if (mode === 3) {
    items.push({ sortY: ball.y, draw: () => {
      ellipse(ball.x, ball.y - 1.2, 2.0, 0.8, 'rgba(0,0,0,0.3)');
      ellipse(ball.x, ball.y, 2.3, 2.3, '#09142b'); ellipse(ball.x, ball.y, 1.8, 1.8, '#ffffff'); ellipse(ball.x, ball.y, 0.7, 0.7, '#1e293b');
    }});
  }

  for (const p of pickups) {
    items.push({ sortY: p.y, draw: () => {
      if (p.type === 1) {
        ellipse(p.x, p.y - 1.8, 2.0, 0.8, 'rgba(134,25,143,0.65)');
        drawImg('/images/brawl-gem.png', p.x, p.y + Math.sin(tick * 0.1 + p.x) * 0.45, 5.2 + Math.sin(tick * 0.12) * 0.5);
      } else {
        rect(p.x - 2, p.y - 2, 4, 4, '#14532d'); rect(p.x - 1.4, p.y - 1.4, 2.8, 2.8, '#4ade80'); txt('⚡', p.x - 1.1, p.y, '#fff');
      }
    }});
  }

  for (const bot of bots) {
    if (!bot.alive || bot.resp > 0) continue;
    const vis = bot.team === 1 || !inBush(bot.x, bot.y) || Math.hypot(bot.x - player.x, bot.y - player.y) < 14 || bot.rev > 0;
    if (!vis) continue;
    items.push({ sortY: bot.y, draw: () => {
      ellipse(bot.x, bot.y - 2.9, 4.1, 1.6, 'rgba(0,0,0,0.34)');
      ellipse(bot.x, bot.y - 2.6, 3.8, 1.5, bot.team === 1 ? '#38bdf8' : '#ef4444');
      ellipse(bot.x, bot.y - 2.6, 2.8, 1.1, '#1c1917');
      const tilt = bot.moving ? Math.sin(tick * 0.25 + bot.id) * 6 : 0;
      const breath = 1 + Math.sin(tick * 0.08 + bot.id) * 0.035;
      const img = bot.team === 1 ? BRAWLERS[bot.id === 1 ? 3 : 6].img : '/images/brawl-enemy.png';
      drawImg(img, bot.x, bot.y + 0.5 + (bot.moving ? Math.abs(Math.sin(tick * 0.25 + bot.id)) * 0.55 : 0), (9.6 - bot.recoil * 0.12) * bot.dir, tilt, bot.hit > 0 ? 0.55 : inBush(bot.x, bot.y) ? 0.72 : 1, breath);
      txt(bot.name, bot.x, bot.y + 8.6, bot.team === 1 ? '#7dd3fc' : '#fca5a5', 0.65, 'center');
      txt(`${Math.max(0, Math.round(bot.hp * 60))}`, bot.x, bot.y + 7.1, '#fff', 0.62, 'center');
      rect(bot.x - 4.4, bot.y + 5.2, 8.8, 1.4, '#111827');
      rect(bot.x - 4.1, bot.y + 5.4, 8.2 * Math.max(0, bot.hp / bot.maxHP), 1.0, bot.team === 1 ? '#38bdf8' : '#ef4444');
      if (mode === 1 && bot.gems > 0) txt(`💎${bot.gems}`, bot.x, bot.y + 10.6, '#f0abfc', 0.75, 'center');
      if (mode === 2 && bot.pow > 0) txt(`⚡${bot.pow}`, bot.x, bot.y + 10.6, '#4ade80', 0.75, 'center');
    }});
  }

  if (player.resp === 0) {
    items.push({ sortY: player.y, draw: () => {
      const arc = player.jump > 0 ? Math.sin((player.jump / 24) * Math.PI) * 5.0 : 0;
      ellipse(player.x, player.y - 2.9, 4.4, 1.7, 'rgba(0,0,0,0.36)');
      if (player.hyperTick > 0) ellipse(player.x, player.y - 2.5, 5.2 + Math.sin(tick * 0.3) * 0.4, 2.2, 'rgba(192,132,252,0.55)');
      if (player.superP >= 100) ellipse(player.x, player.y - 2.6, 4.8 + Math.sin(tick * 0.2) * 0.35, 2.0, '#fde047', true, 3);
      ellipse(player.x, player.y - 2.6, 4.0, 1.55, '#22c55e');
      ellipse(player.x, player.y - 2.6, 2.9, 1.1, '#0f172a');
      const tilt = player.moving ? Math.sin(tick * 0.28) * 7 : 0;
      const breath = 1 + Math.sin(tick * 0.08) * 0.035;
      drawImg(BRAWLERS[prog.aktiv].img, player.x, player.y + 0.5 + arc + (player.moving ? Math.abs(Math.sin(tick * 0.28)) * 0.55 : 0), (10.2 + arc * 0.9 - player.recoil * 0.14) * player.dir, tilt, player.hit > 0 ? 0.55 : inBush(player.x, player.y) ? 0.68 : 1, breath);
      txt(BRAWLERS[prog.aktiv].name, player.x, player.y + 9.0 + arc, '#4ade80', 0.7, 'center');
      txt(`${Math.max(0, Math.round(player.hp * 60))}`, player.x, player.y + 7.4 + arc, '#fff', 0.65, 'center');
      rect(player.x - 4.7, player.y + 5.5 + arc, 9.4, 1.5, '#111827');
      rect(player.x - 4.4, player.y + 5.7 + arc, 8.8 * Math.max(0, player.hp / player.maxHP), 1.1, '#22c55e');
      for (let j = 0; j < 3; j++) {
        rect(player.x - 4.6 + j * 3.2, player.y + 4.1 + arc, 2.8, 0.95, '#334155');
        const fill = Math.max(0, Math.min(1, player.ammo - j));
        if (fill > 0) rect(player.x - 4.6 + j * 3.2, player.y + 4.1 + arc, 2.8 * fill, 0.95, fill >= 1 ? '#f59e0b' : '#fbbf24');
      }
      if (player.pinTick > 0) {
        ellipse(player.x + 4.6, player.y + 8.8 + arc, 2.8, 2.4, '#ffffff');
        txt(player.pin, player.x + 4.6, player.y + 8.8 + arc, '#09142b', 0.95, 'center');
      }
      if (mode === 1 && player.gems > 0) txt(`💎${player.gems}`, player.x, player.y + 11.1 + arc, '#f0abfc', 0.8, 'center');
      if (mode === 2 && player.pow > 0) txt(`⚡${player.pow}`, player.x, player.y + 11.1 + arc, '#4ade80', 0.8, 'center');
    }});
  }

  items.sort((a, b) => b.sortY - a.sortY);
  for (const it of items) it.draw();

  // Weapon-specific Projectiles!
  for (const s of shots) {
    if (s.kind === 'lob') {
      const p = s.t / s.dur;
      const arcH = Math.sin(p * Math.PI) * 9.5;
      ellipse(s.tx, s.ty, 3.8 * (0.4 + p * 0.6), 3.0 * (0.4 + p * 0.6), 'rgba(249,115,22,0.28)');
      ellipse(s.tx, s.ty, 3.8, 3.0, '#fb923c', true, 2);
      ellipse(s.x, s.y - 0.8, 1.3, 0.6, 'rgba(0,0,0,0.3)');
      ellipse(s.x, s.y + arcH, s.isSuper ? 2.2 : 1.6, s.isSuper ? 2.2 : 1.6, s.col);
      ellipse(s.x, s.y + arcH, 0.8, 0.8, '#fef08a');
    } else if (s.kind === 'slash') {
      const ang = Math.atan2(-s.vy, s.vx);
      ctx.save(); ctx.translate(cx(s.x), cy(s.y)); ctx.rotate(ang);
      ctx.beginPath(); ctx.arc(0, 0, sw(2.6), -0.9, 0.9);
      ctx.strokeStyle = s.isSuper ? '#fde047' : s.col; ctx.lineWidth = sw(1.2); ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
    } else if (s.kind === 'laser') {
      const ang = Math.atan2(-s.vy, s.vx);
      ctx.save(); ctx.translate(cx(s.x), cy(s.y)); ctx.rotate(ang);
      ctx.fillStyle = s.isSuper ? '#fde047' : s.col;
      ctx.beginPath(); ctx.roundRect?.(-sw(2.2), -sh(0.9), sw(4.4), sh(1.8), 6) ?? ctx.rect(-sw(2.2), -sh(0.9), sw(4.4), sh(1.8));
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-sw(1.2), -sh(0.4), sw(2.4), sh(0.8));
      ctx.restore();
    } else {
      ellipse(s.x, s.y, s.isSuper ? 2.0 : 1.3, s.isSuper ? 2.0 : 1.3, s.isSuper ? '#fde047' : s.col);
      ellipse(s.x, s.y, 0.6, 0.6, '#fff7ed');
    }
  }

  // Particles (Smoke clouds, Stone debris, Sparks, Dust!)
  for (const p of particles) {
    ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.max);
    if (p.kind === 'debris') rect(p.x - p.r * 0.5, p.y - p.r * 0.5, p.r, p.r, p.col);
    else ellipse(p.x, p.y, p.r, p.r, p.col);
    ctx.restore();
  }

  // Showdown toxic clouds
  if (mode === 2 && storm > 0.1) {
    const ex = 4 + storm, ey = 3 + storm * 0.55;
    for (let wc = 0; wc < 8; wc++) {
      const bob = Math.sin(tick * 0.04 + wc * 1.3) * 1.4;
      ellipse(ex * 0.55 + bob * 0.4, wc * 8.5 + 2, Math.max(3.5, ex * 0.68), 6.2, 'rgba(22,101,52,0.78)');
      ellipse(100 - ex * 0.55 - bob * 0.4, wc * 8.5 + 4, Math.max(3.5, ex * 0.68), 6.2, 'rgba(22,101,52,0.78)');
    }
    for (let wc = 0; wc < 11; wc++) {
      ellipse(wc * 10 + 2, ey * 0.45, 7.6, Math.max(2.8, ey * 0.68), 'rgba(22,101,52,0.78)');
      ellipse(wc * 10 + 5, 62 - ey * 0.45, 7.6, Math.max(2.8, ey * 0.68), 'rgba(22,101,52,0.78)');
    }
  }

  for (const d of dmgNums) txt(d.txt, d.x, d.y, d.col, 0.9, 'center');
  if (!touchMode) ellipse(mouseX, mouseY, 1.5, 1.5, '#fde047', true, 2);

  // Top HUD: Team Bars + Center Match Timer (like Screenshot 1 & 2!)
  const hY = vy0 + vh - 4.2, bY = vy0 + 0.8;
  if (killTick > 0) { rect(vx0 + vw * 0.28, hY - 4.6, vw * 0.44, 3.6, '#09142b'); txt(killMsg, vx0 + vw * 0.5, hY - 2.8, '#fde047', 0.9, 'center'); }

  // Match Timer Pill in Top Center
  const mins = Math.floor(matchSecs / 60), secs = String(Math.floor(matchSecs % 60)).padStart(2, '0');
  rect(vx0 + vw * 0.44, hY + 0.2, vw * 0.12, 3.2, '#09142b');
  txt(`${mins}:${secs}`, vx0 + vw * 0.5, hY + 1.8, '#ffffff', 0.95, 'center');

  rect(vx0 + vw * 0.02, hY, vw * 0.28, 3.6, '#09142b');
  rect(vx0 + vw * 0.70, hY, vw * 0.28, 3.6, '#09142b');
  if (mode === 1) {
    const bG = player.gems + bots[0].gems + bots[1].gems, rG = bots[2].gems + bots[3].gems + bots[4].gems;
    rect(vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8, '#1e3a8a'); rect(vx0 + vw * 0.025, hY + 0.4, vw * 0.27 * Math.min(1, bG / ZIEL_JUWELEN), 2.8, '#3b82f6');
    rect(vx0 + vw * 0.705, hY + 0.4, vw * 0.27, 2.8, '#7f1d1d'); rect(vx0 + vw * 0.705, hY + 0.4, vw * 0.27 * Math.min(1, rG / ZIEL_JUWELEN), 2.8, '#ef4444');
    txt(`💎 ${bG}/${ZIEL_JUWELEN}`, vx0 + vw * 0.04, hY + 1.8, '#fff');
    txt(`💎 ${rG}/${ZIEL_JUWELEN}`, vx0 + vw * 0.73, hY + 1.8, '#fff');
  } else if (mode === 2) {
    const alive = 1 + bots.filter((b) => b.alive).length;
    rect(vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8, '#15803d');
    txt(`LEBEND: ${alive}/6`, vx0 + vw * 0.04, hY + 1.8, '#fff');
    txt('[V] Zoom · [M] Menü', vx0 + vw * 0.72, hY + 1.8, '#fde047');
  } else if (mode === 3) {
    rect(vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8, '#2563eb'); rect(vx0 + vw * 0.705, hY + 0.4, vw * 0.27, 2.8, '#dc2626');
    txt(`⚽ BLAU: ${scoreBlue}/2`, vx0 + vw * 0.04, hY + 1.8, '#fff'); txt(`⚽ ROT: ${scoreRed}/2`, vx0 + vw * 0.73, hY + 1.8, '#fff');
  } else if (mode === 4) {
    rect(vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8, '#1e3a8a'); rect(vx0 + vw * 0.025, hY + 0.4, vw * 0.27 * (hzBlue / 100), 2.8, '#3b82f6');
    rect(vx0 + vw * 0.705, hY + 0.4, vw * 0.27, 2.8, '#7f1d1d'); rect(vx0 + vw * 0.705, hY + 0.4, vw * 0.27 * (hzRed / 100), 2.8, '#ef4444');
    txt(`🔥 ${Math.floor(hzBlue)}%`, vx0 + vw * 0.04, hY + 1.8, '#fff'); txt(`🔥 ${Math.floor(hzRed)}%`, vx0 + vw * 0.73, hY + 1.8, '#fff');
  } else {
    rect(vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8, '#1e3a8a'); rect(vx0 + vw * 0.025, hY + 0.4, vw * 0.27 * (safeBlue / 500), 2.8, '#3b82f6');
    rect(vx0 + vw * 0.705, hY + 0.4, vw * 0.27, 2.8, '#7f1d1d'); rect(vx0 + vw * 0.705, hY + 0.4, vw * 0.27 * (safeRed / 500), 2.8, '#ef4444');
    txt(`🏦 ${safeBlue}`, vx0 + vw * 0.04, hY + 1.8, '#fff'); txt(`🏦 ${safeRed}`, vx0 + vw * 0.73, hY + 1.8, '#fff');
  }

  // Bottom desktop bars (hidden when touch joysticks are shown!)
  if (!touchMode) {
    rect(vx0 + vw * 0.04, bY, vw * 0.26, 3.2, '#09142b');
    rect(vx0 + vw * 0.045, bY + 0.4, vw * 0.25 * (player.hyperP / 100), 2.4, player.hyperP >= 100 ? '#e879f9' : '#9333ea');
    txt(player.hyperP >= 100 ? '🔥 [H] HYPER!' : `HYPER ${Math.floor(player.hyperP)}%`, vx0 + vw * 0.17, bY + 1.6, '#fff', 0.85, 'center');

    rect(vx0 + vw * 0.33, bY, vw * 0.34, 3.2, '#09142b');
    rect(vx0 + vw * 0.335, bY + 0.4, vw * 0.33 * (player.superP / 100), 2.4, player.superP >= 100 ? '#fde047' : '#eab308');
    txt(player.superP >= 100 ? '⚡ SUPER! [SPACE]' : `SUPER ${Math.floor(player.superP)}%`, vx0 + vw * 0.5, bY + 1.6, player.superP >= 100 ? '#09142b' : '#fef3c7', 0.85, 'center');

    rect(vx0 + vw * 0.70, bY, vw * 0.26, 3.2, '#09142b');
    rect(vx0 + vw * 0.705, bY + 0.4, vw * 0.25, 2.4, player.gadget > 0 && player.gadgetCD === 0 ? '#16a34a' : '#475569');
    txt(player.gadgetCD > 0 ? `🟢 [G] ${Math.ceil(player.gadgetCD / 60)}s` : `🟢 [G] GADGET ${player.gadget}/3`, vx0 + vw * 0.83, bY + 1.6, '#fff', 0.85, 'center');
  }

  if (holdOwner > 0) txt(holdOwner === 1 ? `HALTEN! ${Math.ceil(countdown)}s` : `ACHTUNG! ${Math.ceil(countdown)}s`, vx0 + vw * 0.5, hY - 1.5, holdOwner === 1 ? '#22c55e' : '#ef4444', 1.0, 'center');
  if (player.resp > 0) txt(`WIEDER DA IN ${Math.ceil(player.resp / 60)}s...`, vx0 + vw * 0.5, vy0 + vh * 0.5, '#fef08a', 1.1, 'center');

  drawTouchControls();
}

// Menu screens (Lobby, Brawler, Shop, Result, Map Editor)
function updateAndDrawLobby() {
  if (clickOnce) {
    if (hitRect(mouseX, mouseY, 66, 3, 30, 9.2)) startMatch();
    else if (hitRect(mouseX, mouseY, 4, 3, 28, 8.6)) { screen = 3; shopMsg = ''; audio.playSfx('click'); }
    else if (hitRect(mouseX, mouseY, 35, 3, 28, 8.6)) { screen = 4; shopMsg = ''; audio.playSfx('click'); }
    else if (hitRect(mouseX, mouseY, 4, 15.2, 32, 7.6)) { modeIdx = (modeIdx + 1) % MODES.length; audio.playSfx('click'); }
    else if (hitRect(mouseX, mouseY, 38, 15.2, 24, 7.6)) { loadMapPreset((mapId + 1) % MAPS.length); audio.playSfx('click'); }
    else if (hitRect(mouseX, mouseY, 64, 15.2, 15, 7.6)) { camZoom = !camZoom; audio.playSfx('click'); }
    else if (hitRect(mouseX, mouseY, 81, 15.2, 15, 7.6)) { screen = 5; audio.playSfx('click'); }
  }
  if (justPressed.has('enter') || justPressed.has('space')) startMatch();

  drawBrawlBg();
  const b = BRAWLERS[prog.aktiv], m = MODES[modeIdx];
  txt('⚔️ KIKI ARENA 2.5D', 3, 58, '#facc15');
  txt(`⭐ LVL ${prog.xpLevel}`, 35, 58, '#38bdf8');
  txt(`🏆 ${prog.trophaeen}`, 50, 58, '#fde047');
  txt(`🪙 ${prog.muenzen}`, 64, 58, '#fbbf24');

  rect(3.4, 25.4, 29.2, 26.2, '#09142b'); rect(4, 26, 28, 25, '#0e317a'); rect(4, 45.2, 28, 5.8, '#1565d8');
  txt('HERO & GADGET [G]', 6.2, 48.1, '#fff');
  rect(5.5, 39.4, 25, 4.4, '#0c265c'); txt(`❤ ${b.hp + prog.upHP * 15} · ⚔ ${b.dmg + prog.upDmg * 5}`, 7, 41.6, '#4ade80');
  rect(5.5, 33.8, 25, 4.4, '#0c265c'); txt(`⚡ ${b.superTxt}`, 7, 36, '#fde047');
  rect(5.5, 28.2, 25, 4.4, '#0c265c'); txt(`🟢 ${b.gadget === 1 ? 'Turbo-Dash' : b.gadget === 2 ? 'Heil-Schild' : 'Nova-Stoß'}`, 7, 30.4, '#38bdf8');

  rect(34.4, 25.4, 31.2, 26.2, '#09142b'); rect(35, 26, 30, 25, '#1565d8'); rect(35.6, 26.6, 28.8, 6.2, '#0e317a');
  ellipse(50, 34, 7.6, 2.3, '#38bdf8'); ellipse(50, 34, 6, 1.7, '#09142b');
  drawImg(b.img, 50, 41 + Math.sin(tick * 0.06) * 0.8, 16.5, 0, 1, 1 + Math.sin(tick * 0.08) * 0.03);
  txt(b.name, 50, 29.7, '#fff', 1, 'center');

  rect(67.4, 25.4, 29.2, 26.2, '#09142b'); rect(68, 26, 28, 25, '#0e317a'); rect(68, 45.2, 28, 5.8, m.col);
  txt('🎯 QUESTS (+🪙)', 72, 48.1, '#fff');
  txt(`⚔ Kills: ${prog.qKills}/3 (+35🪙)`, 69.5, 41.6, '#fde047');
  txt(`🏆 Siege: ${prog.qWins}/1 (+40🪙)`, 69.5, 37.2, '#4ade80');
  txt(`💥 DMG: ${prog.qDmg}/400 (+30🪙)`, 69.5, 32.8, '#f472b6');
  txt(`🗺 ${mapName}`, 69.5, 28.4, '#93c5fd');

  drawBtn(4, 15.2, 32, 7.6, m.col, '#a855f7', '#fff', `${m.name} ▸`, 2.5);
  drawBtn(38, 15.2, 24, 7.6, '#0284c7', '#38bdf8', '#fff', `🗺 MAP ${mapId + 1}/${MAPS.length}`, 4);
  drawBtn(64, 15.2, 15, 7.6, camZoom ? '#16a34a' : '#475569', '#22c55e', '#fff', camZoom ? '🎥 ZOOM' : '🗺 VOLL', 1.8);
  drawBtn(81, 15.2, 15, 7.6, '#ea580c', '#fb923c', '#fff', '🛠 MAP', 2.4);

  drawBtn(4, 3, 28, 8.6, '#2563eb', '#3b82f6', '#fff', '🦸 BRAWLER (12)', 3.5);
  drawBtn(35, 3, 28, 8.6, '#dc2626', '#ef4444', '#fff', '🛒 SHOP', 8);
  drawBtn(66, 3, 30, 9.2, '#facc15', '#fde047', '#09142b', '▶ SPIELEN', 7.8);
}

function updateAndDrawBrawlerMenu() {
  const maxPages = Math.ceil(BRAWLERS.length / 3);
  if (clickOnce) {
    if (hitRect(mouseX, mouseY, 2, 54.4, 16, 6.2)) { screen = 2; audio.playSfx('click'); return; }
    if (hitRect(mouseX, mouseY, 20, 54.4, 7.5, 6.2)) { brPage = (brPage - 1 + maxPages) % maxPages; audio.playSfx('click'); }
    if (hitRect(mouseX, mouseY, 53.5, 54.4, 7.5, 6.2)) { brPage = (brPage + 1) % maxPages; audio.playSfx('click'); }
    for (let slot = 0; slot < 3; slot++) {
      const bi = brPage * 3 + slot;
      if (bi >= BRAWLERS.length) continue;
      const bx = 5 + slot * 31;
      if (hitRect(mouseX, mouseY, bx + 2.5, 9.6, 22, 7.8)) {
        const b = BRAWLERS[bi];
        if (prog.own[bi]) { prog.aktiv = bi; shopMsg = `${b.name} gewählt!`; shopMsgTick = 90; audio.playSfx('click'); saveProgress(); }
        else if (prog.trophaeen >= b.tr) { prog.own[bi] = true; prog.aktiv = bi; shopMsg = `🎉 ${b.name} freigeschaltet!`; shopMsgTick = 120; audio.playSfx('win'); saveProgress(); }
        else if (prog.muenzen >= b.coins) { prog.muenzen -= b.coins; prog.own[bi] = true; prog.aktiv = bi; shopMsg = `🎉 ${b.name} gekauft!`; shopMsgTick = 120; audio.playSfx('win'); saveProgress(); }
        else { shopMsg = `Braucht ${b.coins}🪙 oder ${b.tr}🏆!`; shopMsgTick = 90; audio.playSfx('error'); }
      }
    }
  }
  if (justPressed.has('m')) screen = 2;
  drawBrawlBg();
  drawBtn(2, 55, 16, 5.8, '#334155', '#475569', '#fff', '◀ ZURÜCK', 2);
  drawBtn(20, 55, 7.5, 5.8, '#2563eb', '#3b82f6', '#fff', '◀', 2.6);
  txt(`🦸 BRAWLER ${brPage + 1}/${maxPages}`, 29, 58, '#fff');
  drawBtn(53.5, 55, 7.5, 5.8, '#2563eb', '#3b82f6', '#fff', '▶', 2.6);
  txt(`🏆 ${prog.trophaeen}  🪙 ${prog.muenzen}`, 64.5, 58, '#fde047');

  for (let slot = 0; slot < 3; slot++) {
    const bi = brPage * 3 + slot;
    if (bi >= BRAWLERS.length) continue;
    const b = BRAWLERS[bi], bx = 5 + slot * 31;
    rect(bx - 0.7, 7.4, 28.4, 44, prog.aktiv === bi ? '#facc15' : '#09142b');
    rect(bx, 8, 27, 42.8, '#0e317a'); rect(bx, 31.2, 27, 19.6, '#1565d8');
    drawImg(b.img, bx + 13.5, 41.2, 15.2);
    txt(b.name, bx + 13.5, 29, '#fff', 1, 'center');
    rect(bx + 1.4, 23.6, 11.6, 3.6, '#0c265c'); txt(`❤${b.hp + prog.upHP * 15}`, bx + 2.4, 25.4, '#4ade80');
    rect(bx + 14, 23.6, 11.6, 3.6, '#0c265c'); txt(`⚔${b.dmg + prog.upDmg * 5}`, bx + 15, 25.4, '#f472b6');
    rect(bx + 1.4, 19, 24.2, 3.6, '#0c265c'); txt(`⚡ ${b.superTxt}`, bx + 2.6, 20.8, '#fde047');
    const lbl = prog.aktiv === bi ? '✓ AKTIV' : prog.own[bi] ? 'WÄHLEN' : `${b.coins}🪙 / ${b.tr}🏆`;
    drawBtn(bx + 2.5, 9.6, 22, 7.6, prog.aktiv === bi ? '#16a34a' : prog.own[bi] ? '#2563eb' : '#facc15', '#38bdf8', prog.own[bi] ? '#fff' : '#09142b', lbl, prog.own[bi] ? 5.2 : 2);
  }
  if (shopMsgTick > 0) { rect(22, 1, 56, 5.2, '#09142b'); txt(shopMsg, 50, 3.6, '#fde047', 1, 'center'); }
}

function updateAndDrawShop() {
  if (clickOnce) {
    if (hitRect(mouseX, mouseY, 4, 54.5, 18, 6.4)) { screen = 2; audio.playSfx('click'); return; }
    if (hitRect(mouseX, mouseY, 6.5, 21, 17, 8) && prog.upHP < 5 && prog.muenzen >= 35) { prog.muenzen -= 35; prog.upHP++; shopMsg = '❤ +15 HP gekauft!'; shopMsgTick = 100; audio.playSfx('powerup'); saveProgress(); }
    if (hitRect(mouseX, mouseY, 29.5, 21, 17, 8) && prog.upDmg < 5 && prog.muenzen >= 45) { prog.muenzen -= 45; prog.upDmg++; shopMsg = '⚔ +5 DMG gekauft!'; shopMsgTick = 100; audio.playSfx('powerup'); saveProgress(); }
    if (hitRect(mouseX, mouseY, 52.5, 21, 17, 8) && prog.upSpd < 4 && prog.muenzen >= 40) { prog.muenzen -= 40; prog.upSpd++; shopMsg = '👟 Turbo gekauft!'; shopMsgTick = 100; audio.playSfx('powerup'); saveProgress(); }
    if (hitRect(mouseX, mouseY, 75.5, 21, 17, 8) && prog.muenzen >= 50) {
      prog.muenzen -= 50;
      const bonus = 60 + Math.floor(Math.random() * 45);
      prog.muenzen += bonus; shopMsg = `🎁 MEGA-KISTE: +${bonus} 🪙!`; shopMsgTick = 120; audio.playSfx('win'); saveProgress();
    }
  }
  if (justPressed.has('m')) screen = 2;
  drawBrawlBg();
  drawBtn(4, 55, 18, 5.8, '#334155', '#475569', '#fff', '◀ ZURÜCK', 3);
  txt('🛒 SHOP', 38, 58, '#fff'); txt(`🏆 ${prog.trophaeen}   🪙 ${prog.muenzen}`, 66, 58, '#fde047');
  for (let s = 0; s < 4; s++) { rect(4.4 + s * 23, 17.4, 21.2, 32.6, '#09142b'); rect(5 + s * 23, 18, 20, 31.4, '#0e317a'); rect(5 + s * 23, 42.6, 20, 6.8, '#1565d8'); }
  txt('❤ +15 HP', 8.2, 46, '#4ade80'); txt(`Stufe ${prog.upHP}/5`, 9.8, 36.5, '#e5e7eb'); drawBtn(6.5, 21, 17, 8, prog.upHP >= 5 ? '#4b5563' : '#16a34a', '#22c55e', '#fff', prog.upHP >= 5 ? 'MAX' : '35 🪙', 4.5);
  txt('⚔ +5 DMG', 30.8, 46, '#f472b6'); txt(`Stufe ${prog.upDmg}/5`, 32.8, 36.5, '#e5e7eb'); drawBtn(29.5, 21, 17, 8, prog.upDmg >= 5 ? '#4b5563' : '#16a34a', '#22c55e', '#fff', prog.upDmg >= 5 ? 'MAX' : '45 🪙', 4.5);
  txt('👟 TURBO', 54, 46, '#38bdf8'); txt(`Stufe ${prog.upSpd}/4`, 55.8, 36.5, '#e5e7eb'); drawBtn(52.5, 21, 17, 8, prog.upSpd >= 4 ? '#4b5563' : '#16a34a', '#22c55e', '#fff', prog.upSpd >= 4 ? 'MAX' : '40 🪙', 4.5);
  txt('🎁 KISTE', 77.2, 46, '#fde047'); drawImg('/images/brawl-crate.png', 84, 35.8, 9.8); drawBtn(75.5, 21, 17, 8, '#facc15', '#fde047', '#09142b', '50 🪙', 4.5);
  if (shopMsgTick > 0) { rect(18, 5.5, 64, 7, '#09142b'); txt(shopMsg, 50, 9, '#fde047', 1, 'center'); }
}

function updateAndDrawResult() {
  if (clickOnce) {
    if (hitRect(mouseX, mouseY, 38, 3, 28, 8.8)) startMatch();
    else if (hitRect(mouseX, mouseY, 69, 3, 27, 8.8)) { screen = 2; audio.playSfx('click'); }
  }
  if (justPressed.has('enter') || justPressed.has('r')) startMatch();
  if (justPressed.has('m')) screen = 2;
  drawBrawlBg();
  txt(endTitle, 4, 58, endWin ? '#fde047' : '#f87171');
  txt(`🏆 ${lastDT >= 0 ? '+' + lastDT : lastDT}   (Gesamt: ${prog.trophaeen})`, 56, 58, '#fde047');
  rect(3.4, 3, 31.6, 48.6, '#09142b'); rect(4, 3.6, 30.4, 47.4, '#1565d8'); rect(4, 3.6, 30.4, 13, '#0e317a');
  drawImg(BRAWLERS[prog.aktiv].img, 19.2, 33.5, 19.5);
  txt(BRAWLERS[prog.aktiv].name, 19.2, 13.2, '#fff', 1, 'center');
  rect(6.5, 6.4, 25.4, 3.8, '#09142b'); rect(7, 6.9, 24.4 * Math.min(1, (prog.trophaeen % 100) / 100 + 0.1), 2.8, '#facc15');
  txt(`RANG ${Math.floor(prog.trophaeen / 25) + 1} · 🏆 ${prog.trophaeen}`, 19.2, 8.3, '#09142b', 0.9, 'center');

  rect(37.4, 34.4, 29.2, 17.2, '#09142b'); rect(38, 35, 28, 16, '#0e317a'); rect(38, 45.6, 28, 5.4, '#1565d8');
  txt('EXPERIENCE', 52, 48.3, '#fff', 1, 'center'); txt(`⭐ LVL ${prog.xpLevel} (+${lastDXP} XP)`, 52, 42, '#38bdf8', 0.95, 'center');
  rect(40, 37, 24, 3.2, '#09142b'); rect(40.4, 37.4, 23.2 * (prog.xpPoints / 100), 2.4, '#38bdf8');

  rect(37.4, 14.4, 29.2, 17.6, '#09142b'); rect(38, 15, 28, 16.4, '#0e317a'); rect(38, 26, 28, 5.4, '#1565d8');
  txt('BELOHNUNG', 52, 28.7, '#fff', 1, 'center'); txt(`+${lastDC} 🪙 Münzen`, 52, 22, '#fde047', 1, 'center'); txt(`Gesamt: ${prog.muenzen} 🪙`, 52, 17.6, '#93c5fd', 0.9, 'center');

  rect(68.4, 14.4, 28.2, 37.2, '#09142b'); rect(69, 15, 27, 36, '#0e317a'); rect(69, 45.6, 27, 5.4, '#1565d8');
  txt('📊 STATS', 82.5, 48.3, '#fff', 1, 'center');
  txt(`SCHADEN: ${statDmg * 60}`, 71.2, 40.5, '#93c5fd');
  txt(`HEILUNG: ${statHeal * 60}`, 71.2, 34.5, '#4ade80');
  txt(`ERLITTEN: ${statTaken * 60}`, 71.2, 28.5, '#f87171');
  txt(`KILLS: ${statKills}`, 71.2, 22.5, '#fde047');
  txt(endSub, 70.5, 17, '#cbd5e1', 0.85);

  drawBtn(38, 3, 28, 8.8, '#facc15', '#fde047', '#09142b', '▶ NOCHMAL', 6.2);
  drawBtn(69, 3, 27, 8.8, '#2563eb', '#3b82f6', '#fff', '🏠 MENÜ', 6.5);
  if (shopMsgTick > 0) { rect(37.4, 52, 59.2, 4, '#09142b'); txt(shopMsg, 67, 54, '#fde047', 0.95, 'center'); }
}

const BRUSHES = [
  { ch: '.', lbl: '⬜ LEER', col: '#1e3a8a' }, { ch: 'W', lbl: '🧱 WAND', col: '#0d9488' },
  { ch: 'B', lbl: '🌿 BUSCH', col: '#db2777' }, { ch: 'K', lbl: '📦 KISTE', col: '#b45309' },
  { ch: '~', lbl: '💧 SEE', col: '#0284c7' }, { ch: 'G', lbl: '💎 GEM', col: '#7e22ce' },
  { ch: 'S', lbl: '⚡ SPEED', col: '#16a34a' }, { ch: 'J', lbl: '🦘 PAD', col: '#ea580c' },
  { ch: 'T', lbl: '🌀 PORT', col: '#0891b2' },
];
const THEMES = ['night', 'bazaar', 'canyon', 'ice'];

function updateAndDrawEditor() {
  if (clickOnce) {
    if (hitRect(mouseX, mouseY, 1.5, 55.2, 13.5, 5.6)) { screen = 2; audio.playSfx('click'); return; }
    if (hitRect(mouseX, mouseY, 16, 55.2, 16.5, 5.6)) { mapTheme = THEMES[(THEMES.indexOf(mapTheme) + 1) % THEMES.length]; audio.playSfx('click'); }
    if (hitRect(mouseX, mouseY, 33.5, 55.2, 14.5, 5.6)) { edSym = !edSym; audio.playSfx('click'); }
    if (hitRect(mouseX, mouseY, 49, 55.2, 11.5, 5.6)) { mapT.fill('.'); origMapT.fill('.'); crateHP.fill(0); mapName = 'Eigene Arena'; audio.playSfx('click'); }
    if (hitRect(mouseX, mouseY, 80.5, 55.2, 18, 5.6)) { findWell(); startMatch(); return; }
    for (let i = 0; i < BRUSHES.length; i++) {
      if (hitRect(mouseX, mouseY, 1.2 + i * 10.9, 1.2, 10.2, 5.8)) { edBrush = BRUSHES[i].ch; audio.playSfx('click'); }
    }
  }
  if (mouseDown && hitRect(mouseX, mouseY, 5, 8.5, 90, 45)) {
    const c = Math.max(0, Math.min(MAP_W - 1, Math.floor((mouseX - 5) / 4.5)));
    const r = Math.max(0, Math.min(MAP_H - 1, MAP_H - 1 - Math.floor((mouseY - 8.5) / 3.75)));
    const i = r * MAP_W + c;
    mapT[i] = origMapT[i] = edBrush; crateHP[i] = edBrush === 'K' ? 48 : 0;
    if (edSym) {
      const si = (MAP_H - 1 - r) * MAP_W + (MAP_W - 1 - c);
      mapT[si] = origMapT[si] = edBrush; crateHP[si] = edBrush === 'K' ? 48 : 0;
    }
    mapName = 'Eigene Arena';
  }
  if (justPressed.has('m')) screen = 2;

  drawBrawlBg();
  drawBtn(1.5, 55.2, 13.5, 5.6, '#334155', '#475569', '#fff', '◀ MENÜ', 1.8);
  drawBtn(16, 55.2, 16.5, 5.6, '#0284c7', '#38bdf8', '#fff', `🎨 ${mapTheme.toUpperCase()}`, 2);
  drawBtn(33.5, 55.2, 14.5, 5.6, edSym ? '#16a34a' : '#475569', '#22c55e', '#fff', edSym ? '⚖ SYM: AN' : '⚖ SYM: AUS', 1.5);
  drawBtn(49, 55.2, 11.5, 5.6, '#dc2626', '#ef4444', '#fff', '🧹 LEER', 1.5);
  drawBtn(80.5, 55.2, 18, 5.6, '#facc15', '#fde047', '#09142b', '▶ TESTEN', 3.5);

  rect(4.4, 8, 91.2, 46, '#09142b');
  const fA = mapTheme === 'night' ? '#261e42' : mapTheme === 'ice' ? '#cbd5e1' : mapTheme === 'canyon' ? '#e29d63' : '#f0a968';
  const fB = mapTheme === 'night' ? '#2c234c' : mapTheme === 'ice' ? '#dbeafe' : mapTheme === 'canyon' ? '#d99054' : '#e99e5b';
  for (let r = 0; r < MAP_H; r++) {
    for (let c = 0; c < MAP_W; c++) {
      const tx = 5 + c * 4.5, ty = 8.5 + (MAP_H - 1 - r) * 3.75, ch = getTile(c, r);
      rect(tx, ty, 4.5, 3.75, (r + c) % 2 === 0 ? fA : fB);
      if (ch === 'W') rect(tx + 0.25, ty + 0.25, 4, 3.25, '#6d5ca8');
      else if (ch === 'B') rect(tx + 0.3, ty + 0.3, 3.9, 3.15, '#22d3ee');
      else if (ch === 'K') rect(tx + 0.4, ty + 0.4, 3.7, 2.95, '#d97706');
      else if (ch === '~') rect(tx + 0.2, ty + 0.2, 4.1, 3.35, '#22c55e');
      else if (ch === 'G') ellipse(tx + 2.25, ty + 1.88, 1.6, 1.4, '#9333ea');
      else if (ch === 'S') rect(tx + 0.25, ty + 0.25, 4, 3.25, '#22c55e');
      else if (ch === 'J') rect(tx + 0.35, ty + 0.35, 3.8, 3.05, '#facc15');
      else if (ch === 'T') ellipse(tx + 2.25, ty + 1.88, 1.7, 1.45, '#06b6d4');
    }
  }
  rect(0, 0, 100, 8, '#09142b');
  for (let i = 0; i < BRUSHES.length; i++) {
    const b = BRUSHES[i], act = edBrush === b.ch;
    drawBtn(1.2 + i * 10.9, 1.2, 10.2, 5.8, act ? '#facc15' : b.col, '#38bdf8', act ? '#09142b' : '#fff', b.lbl, 0.6);
  }
}

// Main 60 FPS loop
let fpsFrames = 0, fpsLast = performance.now();
function loop(now) {
  tick++;
  clickOnce = mouseDown && !prevDown;
  prevDown = mouseDown;
  if (shopMsgTick > 0) shopMsgTick--;

  if (screen === 0) { updateGame(); drawGame(); }
  else if (screen === 2) updateAndDrawLobby();
  else if (screen === 3) updateAndDrawBrawlerMenu();
  else if (screen === 4) updateAndDrawShop();
  else if (screen === 5) updateAndDrawEditor();
  else if (screen === 1) updateAndDrawResult();

  justPressed.clear();
  fpsFrames++;
  if (now - fpsLast >= 500) {
    fpsBadge.textContent = `${Math.round((fpsFrames * 1000) / (now - fpsLast))} FPS`;
    fpsFrames = 0; fpsLast = now;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
