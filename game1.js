// الجزء 2: متغيرات اللعبة والمنطق
var W = 0, H = 0, S = 1;
var best = 0;
function levelForScore(sc) { var lv = 1, acc = 0, need = 25; while (sc >= acc + need) { acc += need; lv++; need = 25 + 2 * (lv - 1); } return lv; }
function syncHome() {
  var b = document.getElementById('homeBest'), l = document.getElementById('homeLevel');
  if (b) b.textContent = best;
  if (l) l.textContent = levelForScore(best);
}
try {
  if (localStorage.getItem('galaxy_score_v') !== '2') {
    localStorage.removeItem('galaxy_best');
    localStorage.setItem('galaxy_score_v', '2');
  }
  best = parseInt(localStorage.getItem('galaxy_best') || '0', 10) || 0;
} catch (e) {}
bestEl.textContent = 'الأفضل: ' + best; syncHome();

var running = false, paused = false, quitArmed = false, score = 0, lives = 3, spawnT = 0, fireT = 0, last = 0, clock = 0;
var level = 1;
var aliens = [], bullets = [], parts = [], stars = [], ebullets = [], drops = [];
var SHIELD_TIME = 8, MULTI_TIME = 10, POWER_TIME = 12;
var ship = { x: 0, target: 0, y: 0, ty: 0, inv: 0, power: 0, flash: 0, shield: 0, multi: 0 };
var keys = {};
var swarmT = 8, bossQueued = false;
var maxLives = 3;

/* ---------- الكومبو والاهتزاز ---------- */
var combo = 0, comboT = 0, comboBest = 0, shake = 0;
function comboMult() { return Math.min(3, 1 + Math.floor(combo / 8)); }   // كل 8 وحوش متتالية يزيد المضاعف، وأقصاه x3
function addKillScore(al) {
  combo++; comboT = 3.5;
  if (combo > comboBest) comboBest = combo;
  var mul = comboMult();
  score += al.pts * mul;
  scoreEl.textContent = score;
  checkLevel();
  if (combo % 8 === 0) {
    powerToast('كومبو x' + mul + '!');
    tone(660 + Math.min(combo, 40) * 12, 1320, 0.12, 'square', 0.05);
  }
}
function breakCombo() { combo = 0; comboT = 0; }
function addShake(n) {
  shake = Math.min(18, shake + n);
  try {
    if (navigator.vibrate && localStorage.getItem('galaxy_vibe') !== '0') navigator.vibrate(n >= 10 ? 60 : 20);
  } catch (e) {}
}

/* ---------- الصور ---------- */
function loadImg(src) { var im = new Image(); im.src = src; return im; }
function imgReady(im) { return !!im && im.complete && im.naturalWidth > 0; }
var monsterBulletImg = loadImg('monster-bullet.png');
var bossBulletImg = loadImg('boss-bullet.png');
var shipImg = loadImg('1000555847.png');
var shipImages = {
  hunter: loadImg('1000556917.png'),
  spread: loadImg('1000556918.png'),
  destroyer: loadImg('1000556916.png')
};
var weaponImages = {
  laser: loadImg('1000556913.png'),
  fan: loadImg('1000556915.png'),
  pierce: loadImg('1000556914.png')
};
var alienImgs = {
  small: loadImg('1000555846.png'),
  zig: loadImg('1000555848.png'),
  big: loadImg('1000555877.png'),
  boss: loadImg('1000555851.png')
};

/* ---------- المركبات ---------- */
var SHIPS = [
  { id: 'guard', weapon_id: 'balanced', name: 'حارس المجرّة', hue: 0, fire: 0.20, weapon: 'رصاص متوازن',
    desc: 'عدد الرصاصات يزيد من 1 إلى 5 كلما زادت نقاطك.', plus: 'سلاح متوازن لكل الحالات.', minus: 'بدون ميزة خاصة.' },
  { id: 'hunter', weapon_id: 'laser', name: 'المطارد', image: '1000556917.png', hue: 160, fire: 0.10, weapon: 'ليزر سريع',
    desc: 'شعاع رفيع بخط واحد، أسرع إطلاق وأسرع رصاصة.', plus: 'سرعة إطلاق عالية وتصويب دقيق.', minus: 'خط واحد فقط، أصعب مع الأسراب العريضة.' },
  { id: 'spread', weapon_id: 'fan', name: 'المشتّت', image: '1000556918.png', hue: 80, fire: 0.34, weapon: 'مروحة رصاصات',
    desc: 'خمس رصاصات تنتشر بشكل مروحة.', plus: 'تغطي مساحة واسعة وتصيب أكثر من وحش.', minus: 'الرصاص موزّع وإطلاقها أبطأ.' },
  { id: 'destroyer', weapon_id: 'pierce', name: 'المدمّر', image: '1000556916.png', hue: 270, fire: 0.50, weapon: 'رصاصة خارقة',
    desc: 'رصاصة قوية تخترق حتى ثلاثة وحوش مصطفة.', plus: 'ممتازة ضد الأسراب والوحوش المصطفة.', minus: 'رصاصة واحدة وإطلاقها بطيء.' },
  { id: 'falcon', weapon_id: 'homing', name: 'الصقر', hue: 200, fire: 0.38, weapon: 'صواريخ موجّهة',
    desc: 'صاروخان يلاحقان أقرب وحش أمامهما.', plus: 'لا تخطئ الهدف حتى لو تحرّك.', minus: 'بطيئة نسبيًا وضررها عادي.' },
  { id: 'tank', weapon_id: 'heavy', name: 'الدرع الثقيل', hue: 120, fire: 0.50, weapon: 'رصاصتان ثقيلتان',
    desc: 'رصاصتان بضرر مضاعف، وكل واحدة تصدّ رصاصتين من رصاص الأعداء.', plus: 'تقتل الوحوش الكبيرة بسرعة وتحميك.', minus: 'إطلاقها بطيء.' }
];
var FIRE_STEPS = [0, 100, 250, 500, 800];
var PRICES = { guard: 0, hunter: 150, spread: 400, falcon: 700, tank: 1000, destroyer: 1600 };   // لازم تطابق galaxy_ships بالخادم
SHIPS.forEach(function (s) { s.price = PRICES[s.id]; });
var SHIP_STATS = {
  guard: { rate: 65, power: 45, cover: 55 },
  hunter: { rate: 100, power: 30, cover: 15 },
  spread: { rate: 45, power: 40, cover: 95 },
  destroyer: { rate: 25, power: 85, cover: 40 },
  falcon: { rate: 40, power: 50, cover: 75 },
  tank: { rate: 25, power: 90, cover: 35 }
};

var shipId = 'guard', skins = {};
var savedShip = 'guard', owned = ['guard'], wallet = 0, runCoins = 0, cfloats = [], runToken = null, runSeq = 0, pendingClaims = [];
try { var svd = localStorage.getItem('galaxy_ship'); if (svd) savedShip = svd; } catch (e) {}
function saveShop() { savedShip = shipId; try { localStorage.setItem('galaxy_ship', shipId); } catch (e) {} }
function galaxyRpc(name, body) { return supabaseRequest('rpc/' + name, { method: 'POST', body: JSON.stringify(body) }); }
function setWallet(r) {
  wallet = r.coins; owned = r.ships || ['guard'];
  var cb = document.getElementById('coinBarVal'); if (cb) cb.textContent = wallet;
  shipId = owned.indexOf(savedShip) >= 0 ? savedShip : 'guard';
  applyShip();
}
function refreshWallet() {
  if (!leaderboardReady) return Promise.resolve();
  return galaxyRpc('galaxy_get_wallet', { p_player_id: getPlayerId() }).then(setWallet).catch(function (e) { console.warn('wallet load failed', e); });
}
function startRunToken() {
  var seq = ++runSeq; runToken = null;
  if (!leaderboardReady) return;
  galaxyRpc('galaxy_start_run', { p_player_id: getPlayerId() })
    .then(function (t) { if (seq === runSeq && typeof t === 'string') runToken = t; })
    .catch(function (e) { console.warn('start run failed', e); });
}
function flushClaims() {
  if (!pendingClaims.length || !leaderboardReady) return Promise.resolve();
  var pc = pendingClaims[0];
  return galaxyRpc('galaxy_claim_coins', { p_player_id: getPlayerId(), p_token: pc.token, p_score: pc.score, p_coins: pc.coins })
    .then(function (r) { pendingClaims.shift(); setWallet(r); return flushClaims(); })
    .catch(function (e) { console.warn('claim failed', e); });
}
function claimRun() {
  var total = runCoins + Math.floor(score / 15);   // مكافأة نهاية الجولة: كل 15 نقطة = عملة
  if (total && runToken) pendingClaims.push({ token: runToken, score: Math.floor(score), coins: total });
  runCoins = 0; runToken = null;
  flushClaims();
}
function awardCoins(al) {
  var n = al.type === 'boss' ? 20 : al.type === 'big' ? 4 : (Math.random() < (al.type === 'zig' ? 0.5 : 0.3) ? 1 : 0);
  if (!n) return;
  runCoins += n;
  cfloats.push({ x: al.x, y: al.y, n: n, t: 0 });
  tone(988, 1480, 0.07, 'sine', 0.04);
}

function curShip() { for (var i = 0; i < SHIPS.length; i++) if (SHIPS[i].id === shipId) return SHIPS[i]; return SHIPS[0]; }
function applyShip() {
  var st = curShip();
  ship.st = st; ship.fireInt = st.fire; ship.stepMul = 1; ship.invT = 1.4; ship.shieldMul = 1;
  var hs = document.getElementById('heroShip');
  if (hs) {
    hs.src = st.image || '1000555847.png';
    hs.style.filter = (st.image ? '' : 'hue-rotate(' + st.hue + 'deg) ') + 'drop-shadow(0 6px 14px rgba(40,140,255,.6))';
  }
}
function hueCanvas(src, deg) {
  var w = src.naturalWidth, h = src.naturalHeight, c = document.createElement('canvas');
  c.width = w; c.height = h; c.naturalWidth = w; c.naturalHeight = h; c.complete = true;
  var x = c.getContext('2d'); x.drawImage(src, 0, 0);
  try {
    var d = x.getImageData(0, 0, w, h), p = d.data, a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
    var m = [0.213 + cs * 0.787 - sn * 0.213, 0.715 - cs * 0.715 - sn * 0.715, 0.072 - cs * 0.072 + sn * 0.928,
             0.213 - cs * 0.213 + sn * 0.143, 0.715 + cs * 0.285 + sn * 0.140, 0.072 - cs * 0.072 - sn * 0.283,
             0.213 - cs * 0.213 - sn * 0.787, 0.715 - cs * 0.715 + sn * 0.715, 0.072 + cs * 0.928 + sn * 0.072];
    for (var i = 0; i < p.length; i += 4) {
      var r = p[i], g = p[i + 1], b = p[i + 2];
      p[i] = m[0] * r + m[1] * g + m[2] * b; p[i + 1] = m[3] * r + m[4] * g + m[5] * b; p[i + 2] = m[6] * r + m[7] * g + m[8] * b;
    }
    x.putImageData(d, 0, 0);
  } catch (e) {}
  return c;
}
function skinImg() {
  var custom = shipImages[shipId];
  if (custom && imgReady(custom)) return custom;
  var hu = ship.st ? ship.st.hue : 0;
  if (!hu || !imgReady(shipImg)) return shipImg;
  return skins[hu] || (skins[hu] = hueCanvas(shipImg, hu));
}
applyShip();
refreshWallet();
var powerShipImg = loadImg(typeof POWER_SHIP_SRC === 'string' ? POWER_SHIP_SRC : 'ship2.png');
var powerBulletImg = loadImg('data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==');   // بكسل شفاف: يستخدم الرسم المتجه المدمج للطلقات

function resize() {
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.max(0.6, Math.min(1.3, H / 640));
  if (!ship.x) { ship.x = ship.target = W / 2; }
  if (!ship.y) { ship.y = ship.ty = H - 50 * S; }
  ship.y = Math.max(H * 0.25, Math.min(ship.y, H - 50 * S));
  ship.ty = Math.max(H * 0.25, Math.min(ship.ty, H - 50 * S));
  ship.x = Math.max(18 * S, Math.min(ship.x, W - 18 * S));
  ship.target = Math.max(18 * S, Math.min(ship.target, W - 18 * S));
}
window.addEventListener('resize', function () { resize(); if (!running) render(0.016); });
for (var i = 0; i < 60; i++) stars.push({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.9 });

function hearts() {
  var s = '';
  for (var i = 0; i < maxLives; i++) s += i < lives ? '♥' : '♡';
  livesEl.textContent = s;
}
function showLevelToast() {
  levelToast.textContent = 'LEVEL ' + level + '!';
  levelToast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { levelToast.classList.remove('show'); }, 1300);
}
function powerToast(text) {
  levelToast.textContent = text;
  levelToast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { levelToast.classList.remove('show'); }, 900);
}
function checkLevel() {
  var newLevel = 1, acc = 0, need = 25;
  while (score >= acc + need) { acc += need; newLevel++; need = 25 + 2 * (newLevel - 1); }
  if (newLevel > level) {
    var previousLevel = level;
    level = newLevel;
    levelEl.textContent = 'LEVEL ' + level;
    showLevelToast();
    sfx.level();
    if (Math.floor(level / 5) > Math.floor(previousLevel / 5)) {   // عبرنا مضاعف 5 (حتى لو قفزنا عدة مستويات)
      if (aliens.some(function (q) { return q.type === 'boss'; })) bossQueued = true;   // زعيم حي: ننتظر موته
      else spawnBoss();
    }
  }
}
function difficultyTier() { return Math.floor((level - 1) / 5); }
function speedMul() { return Math.min(2.0, Math.pow(1.03, level - 1)); }

function alienDef(type) {
  return {
    small: { r: 20, hp: 1, v: 85, c: '#7cfc9a', pts: 1 },
    zig: { r: 19, hp: 1, v: 80, c: '#ff7ad9', pts: 2 },
    big: { r: 28, hp: 4 + Math.floor(level / 2), v: 55, c: '#ffb347', pts: 5 }
  }[type];
}
function makeAlien(type, x, y, extra) {
  var d = alienDef(type);
  var al = { type: type, r: d.r * S, hp: d.hp, max: d.hp, c: d.c, pts: d.pts,
             x: x, x0: x, y: y, v: d.v * S * speedMul(), ph: Math.random() * 6, flash: 0 };
  for (var key in extra) al[key] = extra[key];
  aliens.push(al);
  return al;
}
function spawn() {
  var r = Math.random();
  var type = r < 0.18 + Math.min(score, 150) * 0.001 ? 'big' : (r < 0.55 ? 'zig' : 'small');
  var rad = alienDef(type).r * S;
  makeAlien(type, rad + Math.random() * Math.max(0, W - rad * 2), -rad);
}
function spawnSwarm() {
  var kind = ['v', 'snake', 'ring', 'grid'][Math.floor(Math.random() * 4)];
  var cx = W * (0.25 + Math.random() * 0.5), gap = 46 * S, i;
  if (kind === 'v') {
    for (i = 0; i < 5; i++) {
      var off = i - 2;
      makeAlien('small', Math.max(24 * S, Math.min(W - 24 * S, cx + off * gap)), -30 * S - Math.abs(off) * 34 * S);
    }
  } else if (kind === 'snake') {
    for (i = 0; i < 4; i++) makeAlien('zig', cx, -30 * S - i * 52 * S, { sway: 70 * S });
  } else if (kind === 'ring') {
    for (i = 0; i < 6; i++) {
      var a = i / 6 * 6.283;
      makeAlien('small', Math.max(24 * S, Math.min(W - 24 * S, cx + Math.cos(a) * 70 * S)), -90 * S + Math.sin(a) * 55 * S);
    }
  } else {
    for (i = 0; i < 6; i++) {
      var col = i % 3, row = Math.floor(i / 3);
      makeAlien('small', Math.max(24 * S, Math.min(W - 24 * S, cx + (col - 1) * gap)), -30 * S - row * 48 * S);
    }
  }
}
function spawnBoss() {
  var tier = difficultyTier();
  var rad = 50 * S;
  var hp = Math.min(400, 30 + level * 4);
  aliens.push({
    type: 'boss', r: rad, hp: hp, max: hp, c: '#bd75ff', pts: 25,
    x: W / 2, x0: W / 2, y: -rad - 8 * S, v: (38 + tier * 4) * S,
    ph: Math.random() * 6, flash: 0, ft: 1.6, fe: 2.4
  });
  levelToast.textContent = 'زعيم المجرّة!';
  levelToast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { levelToast.classList.remove('show'); }, 1800);
  tone(220, 660, 0.45, 'sawtooth', 0.07);
  addShake(8);
}

function reset() {
  applyShip(); score = 0; lives = maxLives; level = 1; cfloats = []; runCoins = 0; bossQueued = false; startRunToken();
  combo = 0; comboT = 0; comboBest = 0; shake = 0;
  aliens = []; bullets = []; parts = []; ebullets = []; drops = [];
  spawnT = 0.5; fireT = 0; clock = 0;
  scoreEl.textContent = '0';
  levelEl.textContent = 'LEVEL 1';
  levelToast.classList.remove('show');
  hearts();
  ship.x = ship.target = W / 2; ship.y = ship.ty = H - 50 * S; swarmT = 8;
  ship.inv = 0; ship.shield = 0; ship.multi = 0; ship.power = 0; ship.flash = 0;
}
function start() {
  reset();
  overlay.classList.add('hidden'); overlay.classList.remove('over');
  document.getElementById('hud').style.visibility = 'visible';
  ensureAudio();
  running = true; paused = false;
  pauseModal.classList.add('hidden');
  pauseBtn.classList.remove('is-paused');
  pauseBtn.classList.add('on');
  sfx.start();
  if (!musicMuted && !muted) startMusic();
  last = performance.now();
  requestAnimationFrame(loop);
}
function end(withdrew) {
  running = false; paused = false;
  pauseModal.classList.add('hidden');
  pauseBtn.classList.remove('on');
  resetQuit();
  stopMusic();
  var isRecord = score > best;
  if (isRecord) {
    best = score;
    try { localStorage.setItem('galaxy_best', String(best)); } catch (e) {}
    bestEl.textContent = 'الأفضل: ' + best; syncHome();
    ovText.textContent = 'رقم قياسي جديد! حققت ' + score + ' نقطة ووصلت إلى المستوى ' + level + '.';
  } else {
    ovText.textContent = 'حققت ' + score + ' نقطة ووصلت إلى المستوى ' + level + '. أفضل نتيجة لك ' + best + '.';
  }
  ovTitle.textContent = withdrew === true ? 'انسحبت من المعركة' : 'سقطت المركبة';
  sfx.over();
  startBtn.textContent = 'قاتل من جديد';
  var rc = document.getElementById('resultCard');
  if (rc) {
    rc.hidden = false;
    document.getElementById('rsScore').textContent = Math.floor(score);
    document.getElementById('rsLevel').textContent = level;
    document.getElementById('rsBest').textContent = best;
    document.getElementById('rsCoins').textContent = '+' + (runToken ? (runCoins + Math.floor(score / 15)) : 0);
    document.getElementById('rsRecord').hidden = !isRecord;
  }
  claimRun();
  document.getElementById('hud').style.visibility = 'hidden';
  overlay.classList.remove('hidden'); overlay.classList.add('over');
  startBtn.focus();
  submitLeaderboardScore(score, level);
}
function burst(x, y, color, n) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * 6.283, v = (40 + Math.random() * 160) * S;
    parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.4 + Math.random() * 0.4, c: color });
  }
}

/* ---------- المكافآت ---------- */
function maybeDrop(al) {
  var chance = { small: 0.04, zig: 0.06, big: 0.15, boss: 1 }[al.type] || 0.04;
  var n = al.type === 'boss' ? 2 : 1;
  for (var i = 0; i < n; i++) {
    if (Math.random() < chance && drops.length < 3) {
      var rnd = Math.random();
      var kind = rnd < 0.40 ? 'shield' : (rnd < 0.80 ? 'multi' : 'heart');
      if (al.type === 'boss' && i === 0) kind = 'power';
      if (kind === 'heart' && lives >= maxLives) kind = 'shield';
      drops.push({ kind: kind, x: al.x + (i - 0.5 * (n - 1)) * 44 * S, y: al.y, ph: Math.random() * 6, vx: (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 55) * S });
    }
  }
}
function collectDrop(dp) {
  var colors = { shield: '#5ee7ff', multi: '#fff27a', heart: '#ff5c7a', power: '#ffd166' };
  burst(dp.x, dp.y, colors[dp.kind], 14);
  if (dp.kind === 'shield') {
    ship.shield = SHIELD_TIME * ship.shieldMul;
    powerToast('درع!');
    tone(520, 880, 0.18, 'sine', 0.06); tone(880, 1320, 0.18, 'sine', 0.05, 0.1);
  } else if (dp.kind === 'power') {
    ship.power = POWER_TIME; ship.flash = 0.6;
    burst(ship.x, ship.y - 2 * S, '#ffd166', 26);
    powerToast('مركبة قوية!');
    tone(392, 392, 0.09, 'square', 0.05); tone(523, 523, 0.09, 'square', 0.05, 0.09);
    tone(659, 659, 0.09, 'square', 0.05, 0.18); tone(784, 1047, 0.22, 'square', 0.05, 0.27);
  } else if (dp.kind === 'multi') {
    ship.multi = MULTI_TIME;
    powerToast('طلقات إضافية!');
    tone(440, 880, 0.12, 'square', 0.04); tone(660, 1320, 0.16, 'square', 0.04, 0.1);
  } else {
    if (lives < maxLives) { lives++; hearts(); powerToast('قلب إضافي!'); }
    else { score += 5; scoreEl.textContent = score; checkLevel(); powerToast('+5'); }
    tone(660, 990, 0.2, 'triangle', 0.06); tone(990, 1320, 0.2, 'triangle', 0.05, 0.12);
  }
}
function hurt(passed) {
  if (ship.shield > 0 && !passed) {
    tone(700, 300, 0.12, 'triangle', 0.06);
    burst(ship.x, ship.y, '#5ee7ff', 10);
    return;
  }
  lives--; hearts(); breakCombo(); addShake(9);
  ship.inv = ship.invT;
  sfx.hurt();
  burst(ship.x, ship.y, '#ff5c7a', 22);
  if (lives <= 0) end();
}

/* ---------- إطلاق النار ---------- */
function guardCount() {
  var n = 1;
  for (var i = 1; i < FIRE_STEPS.length; i++) if (score >= FIRE_STEPS[i]) n = i + 1;
  return n;
}
function pushBullet(o) { bullets.push(o); }
function fire() {
  var wid = ship.st.weapon_id, dmg = ship.power > 0 ? 2 : 1;
  var x = ship.x, y = ship.y - 26 * S;
  if (wid === 'balanced') {
    var n = guardCount(), span = 16 * S;
    for (var i = 0; i < n; i++) {
      var off = (i - (n - 1) / 2) * span;
      pushBullet({ x: x + off, y: y, vx: 0, v: 520 * S, dmg: dmg });
    }
  } else if (wid === 'laser') {
    pushBullet({ x: x, y: y, vx: 0, v: 760 * S, dmg: dmg, kind: 'laser' });
  } else if (wid === 'fan') {
    for (var f = -2; f <= 2; f++) {
      var a = f * 0.21, sp = 430 * S;
      pushBullet({ x: x, y: y, vx: Math.sin(a) * sp, v: Math.cos(a) * sp, dmg: dmg, kind: 'fan' });
    }
  } else if (wid === 'pierce') {
    pushBullet({ x: x, y: y, vx: 0, v: 380 * S, dmg: dmg + 1, kind: 'pierce', hitsLeft: 3, hitList: [] });
  } else if (wid === 'homing') {
    pushBullet({ x: x - 12 * S, y: y, vx: -60 * S, v: 300 * S, dmg: dmg, kind: 'missile', home: true });
    pushBullet({ x: x + 12 * S, y: y, vx: 60 * S, v: 300 * S, dmg: dmg, kind: 'missile', home: true });
  } else if (wid === 'heavy') {
    pushBullet({ x: x - 11 * S, y: y, vx: 0, v: 360 * S, dmg: dmg + 1, kind: 'heavy', block: 2 });
    pushBullet({ x: x + 11 * S, y: y, vx: 0, v: 360 * S, dmg: dmg + 1, kind: 'heavy', block: 2 });
  }
  if (ship.multi > 0) {
    pushBullet({ x: x - 14 * S, y: y + 6 * S, vx: -110 * S, v: 470 * S, dmg: dmg });
    pushBullet({ x: x + 14 * S, y: y + 6 * S, vx: 110 * S, v: 470 * S, dmg: dmg });
  }
  sfx.shoot();
}

/* ---------- منطق الإطار ---------- */
function nearestAlienAhead(x, y) {
  var bestA = null, bd = 1e9;
  for (var i = 0; i < aliens.length; i++) {
    var al = aliens[i];
    if (al.y > y) continue;
    var d = (al.x - x) * (al.x - x) + (al.y - y) * (al.y - y);
    if (d < bd) { bd = d; bestA = al; }
  }
  return bestA;
}
function killAlien(idx) {
  var al = aliens[idx];
  aliens.splice(idx, 1);
  if (al.type === 'boss' && bossQueued) { bossQueued = false; setTimeout(function () { if (running) spawnBoss(); }, 2500); }
  addKillScore(al);
  awardCoins(al);
  maybeDrop(al);
  burst(al.x, al.y, al.c, al.type === 'boss' ? 46 : al.type === 'big' ? 24 : 12);
  sfx.boom(al.type === 'big', al.type === 'boss');
  addShake(al.type === 'boss' ? 14 : al.type === 'big' ? 7 : 3);
}

function update(dt) {
  clock += dt;
  if (comboT > 0) { comboT -= dt; if (comboT <= 0) breakCombo(); }

  // حركة المركبة
  var sp = 560 * S * dt;
  if (keys.ArrowLeft) ship.target -= sp;
  if (keys.ArrowRight) ship.target += sp;
  ship.target = Math.max(18 * S, Math.min(W - 18 * S, ship.target));
  if (keys.ArrowUp) ship.ty -= sp;
  if (keys.ArrowDown) ship.ty += sp;
  ship.ty = Math.max(H * 0.25, Math.min(H - 50 * S, ship.ty));
  var maxStep = 900 * S * ship.stepMul * dt;
  ship.x += Math.max(-maxStep, Math.min(maxStep, (ship.target - ship.x) * Math.min(1, dt * 18)));
  ship.y += Math.max(-maxStep, Math.min(maxStep, (ship.ty - ship.y) * Math.min(1, dt * 18)));

  // مؤقتات
  if (ship.inv > 0) ship.inv -= dt;
  if (ship.shield > 0) ship.shield -= dt;
  if (ship.multi > 0) ship.multi -= dt;
  if (ship.power > 0) ship.power -= dt;
  if (ship.flash > 0) ship.flash -= dt;
  fireT -= dt;
  if (fireT <= 0) { fire(); fireT = ship.fireInt; }
  spawnT -= dt;
  if (spawnT <= 0) {                 // ظهور منضبط: سقف لعدد الوحوش الحيّة على الشاشة
    var live = 0, hasBoss = false;
    for (var _si = 0; _si < aliens.length; _si++) { if (aliens[_si].type === 'boss') hasBoss = true; else live++; }
    var cap = hasBoss ? 3 : Math.min(7, 3 + Math.floor(level / 3));   // المستوى 1: 3 وحوش، ثم يزيد واحد كل 3 مستويات (حتى 7)
    if (live < cap) { spawn(); spawnT = (0.7 + Math.random() * 0.5) * Math.max(0.8, 1.5 - level * 0.04); }
    else spawnT = 0.25;
  }
  if (level >= 2 && !aliens.some(function (q) { return q.type === 'boss'; })) {
    swarmT -= dt;
    if (swarmT <= 0 && aliens.length <= 1) { spawnSwarm(); swarmT = 14 + Math.random() * 6; }   // السرب فقط عندما تكون الشاشة شبه فارغة
  }

  // رصاص اللاعب
  for (var bi = bullets.length - 1; bi >= 0; bi--) {
    var bl = bullets[bi];
    if (bl.home) {
      var tg = nearestAlienAhead(bl.x, bl.y);
      if (tg) {
        var dx = tg.x - bl.x, dy = tg.y - bl.y, dd = Math.max(1, Math.hypot(dx, dy));
        var sp2 = 340 * S, k = Math.min(1, dt * 5);
        bl.vx += ((dx / dd) * sp2 - bl.vx) * k;
        bl.v += ((-dy / dd) * sp2 - bl.v) * k;
      }
    }
    bl.x += (bl.vx || 0) * dt;
    bl.y -= bl.v * dt;
    if (bl.y < -40 * S || bl.x < -40 * S || bl.x > W + 40 * S) { bullets.splice(bi, 1); continue; }
    // اعتراض رصاص الأعداء بالرصاص الثقيل
    if (bl.block) {
      for (var ei2 = ebullets.length - 1; ei2 >= 0; ei2--) {
        var eb2 = ebullets[ei2];
        if (Math.abs(eb2.x - bl.x) < 14 * S && Math.abs(eb2.y - bl.y) < 16 * S) {
          ebullets.splice(ei2, 1);
          burst(eb2.x, eb2.y, '#ffb347', 6);
          sfx.hit();
          bl.block--;
          if (bl.block <= 0) { bullets.splice(bi, 1); break; }
        }
      }
      if (!bullets[bi] || bullets[bi] !== bl) continue;
    }
    // إصابة الوحوش
    for (var ai = aliens.length - 1; ai >= 0; ai--) {
      var al = aliens[ai];
      var rr = al.r + 6 * S;
      if ((bl.x - al.x) * (bl.x - al.x) + (bl.y - al.y) * (bl.y - al.y) < rr * rr) {
        if (bl.kind === 'pierce') {
          if (bl.hitList.indexOf(al) >= 0) continue;
          bl.hitList.push(al);
        }
        al.hp -= bl.dmg; al.flash = 0.12;
        sfx.hit();
        burst(bl.x, bl.y, '#fff27a', 4);
        if (al.hp <= 0) killAlien(ai);
        if (bl.kind === 'pierce') {
          bl.hitsLeft--;
          if (bl.hitsLeft <= 0) { bullets.splice(bi, 1); }
        } else {
          bullets.splice(bi, 1);
        }
        break;
      }
    }
  }

  // الوحوش
  for (var ai2 = aliens.length - 1; ai2 >= 0; ai2--) {
    var a2 = aliens[ai2];
    if (a2.flash > 0) a2.flash -= dt;
    if (a2.type === 'boss') {
      var ty = H * 0.16;
      if (a2.y < ty) a2.y += a2.v * dt;
      else {
        a2.x = W / 2 + Math.sin(clock * 0.5 + a2.ph) * W * 0.28;
        a2.y = ty + Math.sin(clock * 1.3 + a2.ph) * 8 * S;
      }
      var enraged = a2.hp < a2.max / 2, rate = enraged ? 0.65 : 1;
      a2.ft -= dt; a2.fe -= dt;
      if (a2.y > 0 && a2.ft <= 0) {
        a2.ft = (2.3 - difficultyTier() * 0.15) * rate;
        var n = 8 + difficultyTier() * 2;
        for (var k2 = 0; k2 < n; k2++) {
          var ang = k2 / n * 6.283 + clock;
          ebullets.push({ x: a2.x, y: a2.y + a2.r * 0.4, vx: Math.cos(ang) * 150 * S, vy: Math.sin(ang) * 150 * S, b: false });
        }
        tone(180, 90, 0.2, 'sawtooth', 0.05);
      }
      if (a2.y > 0 && a2.fe <= 0) {
        a2.fe = 1.7 * rate;
        var dxe = ship.x - a2.x, dye = ship.y - a2.y, de = Math.max(1, Math.hypot(dxe, dye));
        ebullets.push({ x: a2.x, y: a2.y + a2.r * 0.5, vx: dxe / de * 200 * S, vy: dye / de * 200 * S, b: true, h: true });
        tone(520, 260, 0.15, 'square', 0.04);
      }
    } else {
      a2.y += a2.v * dt;
      if (a2.type === 'zig') {
        if (a2.dodgeT > 0) {
          a2.dodgeT -= dt;
          a2.x += (a2.dodgeDir || 1) * 170 * S * dt;
        } else {
          a2.x += Math.max(-1, Math.min(1, (ship.x - a2.x) / (W * 0.5))) * 40 * S * dt + Math.sin(clock * 3 + a2.ph) * 30 * S * dt;
          for (var bi3 = 0; bi3 < bullets.length; bi3++) {
            var bl3 = bullets[bi3];
            if (bl3.y > a2.y && bl3.y - a2.y < 140 * S && Math.abs(bl3.x - a2.x) < 26 * S) {
              a2.dodgeT = 0.35;
              a2.dodgeDir = a2.x > W / 2 ? -1 : 1;
              if (Math.abs(bl3.x - a2.x) > 4 * S) a2.dodgeDir = a2.x > bl3.x ? 1 : -1;
              break;
            }
          }
        }
        if (a2.sway) a2.x = a2.x0 + Math.sin(clock * 2 + a2.ph) * a2.sway;
      } else {
        a2.x = a2.x0 + Math.sin(clock * 1.6 + a2.ph) * 18 * S;
      }
      a2.x = Math.max(a2.r, Math.min(W - a2.r, a2.x));
      if (a2.y > H + a2.r) { aliens.splice(ai2, 1); hurt(true); continue; }
    }
    // اصطدام بالمركبة
    if (ship.inv <= 0) {
      var rc2 = a2.r + 15 * S;
      if ((a2.x - ship.x) * (a2.x - ship.x) + (a2.y - ship.y) * (a2.y - ship.y) < rc2 * rc2) {
        if (a2.type !== 'boss') { burst(a2.x, a2.y, a2.c, 14); aliens.splice(ai2, 1); }
        hurt(false);
        continue;
      }
    }
  }

  // رصاص الأعداء
  for (var ei = ebullets.length - 1; ei >= 0; ei--) {
    var eb = ebullets[ei];
    if (eb.h) {
      var dxb = ship.x - eb.x, dyb = ship.y - eb.y, db = Math.max(1, Math.hypot(dxb, dyb));
      var kb = Math.min(1, dt * 1.6), sb = 210 * S;
      eb.vx += (dxb / db * sb - eb.vx) * kb;
      eb.vy += (dyb / db * sb - eb.vy) * kb;
    }
    eb.x += eb.vx * dt; eb.y += eb.vy * dt;
    if (eb.y > H + 40 * S || eb.y < -60 * S || eb.x < -60 * S || eb.x > W + 60 * S) { ebullets.splice(ei, 1); continue; }
    if (ship.inv <= 0 && Math.abs(eb.x - ship.x) < 15 * S && Math.abs(eb.y - ship.y) < 17 * S) {
      ebullets.splice(ei, 1);
      hurt(false);
    }
  }

  // المكافآت المتساقطة
  for (var di = drops.length - 1; di >= 0; di--) {
    var dp = drops[di];
    dp.y += 70 * S * dt;
    dp.x += dp.vx * dt;
    if (dp.x < 16 * S || dp.x > W - 16 * S) dp.vx *= -1;
    if (dp.y > H + 24 * S) { drops.splice(di, 1); continue; }
    if (Math.abs(dp.x - ship.x) < 28 * S && Math.abs(dp.y - ship.y) < 30 * S) {
      drops.splice(di, 1);
      collectDrop(dp);
    }
  }

  // جسيمات وأرقام العملات
  for (var pi = parts.length - 1; pi >= 0; pi--) {
    var q = parts[pi];
    q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.t >= q.life) parts.splice(pi, 1);
  }
  for (var ci = cfloats.length - 1; ci >= 0; ci--) {
    cfloats[ci].t += dt; cfloats[ci].y -= 34 * S * dt;
    if (cfloats[ci].t > 0.9) cfloats.splice(ci, 1);
  }
}