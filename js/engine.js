// ============================================================
// 鹈鹕兄弟 —— 引擎：主循环 / 场景 / 摄像机 / HUD / Boss 战
// ============================================================
'use strict';

let canvas, ctx;
const g = {
  scene: 'title', sceneTimer: 0,
  world: 1, num: 1, lives: GAME.START_LIVES, score: 0, pearls: 0,
  time: GAME.LEVEL_TIME, timeTick: 0,
  level: null, player: null, entities: [], projectiles: [], items: [],
  effects: [], firebars: [], cam: { x: 0 }, bridgeGone: false, bossDying: 0,
  frame: 0,
};

// ---------- 启动 ----------
window.addEventListener('load', () => {
  canvas = document.getElementById('game');
  canvas.width = VIEW_W; canvas.height = VIEW_H;
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  Sprites.init();
  if (START_LEVEL && /^\d-\d$/.test(START_LEVEL)) {
    const [w, n] = START_LEVEL.split('-').map(Number);
    g.world = clamp(w, 1, 8); g.num = clamp(n, 1, 4);
    g.scene = 'card';
  }
  // 逻辑用 setInterval 固定步长驱动（后台标签页也不冻结），渲染跟 vsync
  let acc = 0, last = performance.now();
  setInterval(() => {
    const now = performance.now();
    acc += now - last; last = now;
    acc = Math.min(acc, 100);
    while (acc >= 1000 / FPS) { step(); acc -= 1000 / FPS; }
    flushInput();
  }, 1000 / FPS);
  (function draw() { render(); requestAnimationFrame(draw); })();
});

function step() {
  g.frame++;
  switch (g.scene) {
    case 'title':
      if (keysPressed.start) { Audio.unlock(); Audio.sfx('coin'); startGame(); }
      break;
    case 'card':
      g.sceneTimer++;
      if (g.sceneTimer > 110 || keysPressed.start) loadLevel();
      break;
    case 'level': stepLevel(); break;
    case 'clear':
      g.sceneTimer++;
      if (g.sceneTimer > 80) {
        const nxt = nextLevel(g.world, g.num);
        if (!nxt) { g.scene = 'ending'; g.sceneTimer = 0; Audio.stopMusic(); }
        else { const [w, n] = nxt.split('-').map(Number); g.world = w; g.num = n; g.scene = 'card'; g.sceneTimer = 0; }
      }
      break;
    case 'gameover':
      g.sceneTimer++;
      if (g.sceneTimer > 60 && keysPressed.start) { g.scene = 'title'; }
      break;
    case 'ending':
      g.sceneTimer++;
      if (g.sceneTimer > 200 && keysPressed.start) { g.scene = 'title'; }
      break;
  }
}

function startGame() {
  g.lives = GAME.START_LIVES; g.score = 0; g.pearls = 0;
  g.world = 1; g.num = 1; g.scene = 'card'; g.sceneTimer = 0;
}

function loadLevel() {
  g.level = getLevel(g.world, g.num);
  // 拆出火柱
  g.firebars = [];
  g.level.spawns = g.level.spawns.filter(s => {
    if (s.type === 'firebar') { g.firebars.push({ x: s.x * TILE + 8, y: s.y * TILE + 8, ang: Math.random() * 6 }); return false; }
    return true;
  });
  for (const s of g.level.spawns) s.used = false;
  g.player = createPlayer(g.level.start.x, g.level.start.y);
  g.player.isPlayer = true;
  g.entities = []; g.projectiles = []; g.items = []; g.effects = [];
  g.cam.x = 0; g.bridgeGone = false; g.bossDying = 0;
  g.time = GAME.LEVEL_TIME; g.timeTick = 0;
  // 城堡关：生成海龙王
  if (g.level.boss) {
    const bs = spawnEnemy(g, 'boss', g.level.boss.bx0, 9);
    bs.bx0 = g.level.boss.bx0 * TILE; bs.bx1 = g.level.boss.bx1 * TILE;
    bs.active = true;
    g.entities.push(bs);
  }
  g.scene = 'level';
  Audio.unlock(); Audio.playMusic(g.level.bgm);
}

// ---------- 关卡内逻辑 ----------
function stepLevel() {
  updatePlayer(g);
  updateEntities(g);
  // 火柱
  for (const fb of g.firebars) {
    fb.ang += 0.028;
    if (g.player.state === 'normal' && g.player.star === 0 && g.player.inv === 0) {
      for (let i = 1; i <= 4; i++) {
        const fx = fb.x + Math.cos(fb.ang) * i * 13, fy = fb.y + Math.sin(fb.ang) * i * 13;
        if (fx > g.cam.x - 20 && fx < g.cam.x + VIEW_W + 20 &&
            fx > g.player.x - 4 && fx < g.player.x + g.player.w + 4 &&
            fy > g.player.y - 4 && fy < g.player.y + g.player.h + 4) { hurtPlayer(g); break; }
      }
    }
  }
  // 珍珠瓦片拾取
  const p = g.player;
  if (p.state === 'normal') {
    const c0 = Math.floor(p.x / TILE), c1 = Math.floor((p.x + p.w) / TILE);
    const r0 = Math.floor(p.y / TILE), r1 = Math.floor((p.y + p.h) / TILE);
    for (let ty = r0; ty <= r1; ty++) for (let tx = c0; tx <= c1; tx++) {
      if (tileAt(g, tx, ty, t => t === T.COIN)) {
        g.level.grid[ty][tx] = T.EMPTY;
        addPearl(g, tx * TILE + 2, ty * TILE);
      }
      if (tileAt(g, tx, ty, t => t === T.LAVA)) killPlayer(g);
    }
  }
  // 秘密管道
  for (const wp of g.level.warps) {
    if (p.state === 'normal' && keys.down &&
        Math.abs(p.x + p.w / 2 - (wp.x + 1) * TILE) < 16 && Math.abs(p.y + p.h - wp.y * TILE) < 8) {
      const [w, n] = wp.to.split('-').map(Number);
      g.world = w; g.num = n; g.scene = 'card'; g.sceneTimer = 0;
      Audio.sfx('pipe');
      return;
    }
  }
  // 旗杆
  if (g.level.flagX && p.state === 'normal' && p.x + p.w >= g.level.flagX * TILE + 6) {
    p.state = 'flag'; p.slideFrom = p.y; p.vx = 0; p.vy = 0;
    Audio.stopMusic();
  }
  // 斧头（城堡 Boss）
  if (g.level.axe && !g.bridgeGone && p.state === 'normal' &&
      aabb(p, { x: g.level.axe.x * TILE, y: g.level.axe.y * TILE, w: 16, h: 16 })) {
    g.bridgeGone = true;
    g.addScore(GAME.SCORE.BOSS);
    Audio.sfx('bridge');
    for (const e of g.entities) if (e.type === 'boss') {
      e.dead = true; e.flip = true; e.vy = -3; e.vx = 1;
    }
    g.bossDying = 90;
  }
  if (g.bossDying > 0) {
    g.bossDying--;
    if (g.bossDying === 0) g.onLevelCleared(); // 海龙王落败直接过关（同原版，无需穿过岩浆）
  }
  // 计时
  if (g.player.state === 'normal') {
    g.timeTick++;
    if (g.timeTick >= GAME.TIME_TICK) {
      g.timeTick = 0; g.time--;
      if (g.time === 100) Audio.sfx('hurry');
      if (g.time <= 0) killPlayer(g);
    }
  }
  // 摄像机（不回头）
  const target = clamp(p.x + p.w / 2 - 96, 0, g.level.cols * TILE - VIEW_W);
  if (target > g.cam.x) g.cam.x = target;
  // 水面上升（水关时间到前的窒息简化为计时死亡）
}

function addPearl(g, x, y) {
  g.pearls++; g.addScore(GAME.SCORE.COIN);
  g.effects.push({ kind: 'coinPop', x: x + 6, y, anim: 0 });
  Audio.sfx('coin');
  if (g.pearls >= GAME.PEARL_1UP) { g.pearls = 0; g.lives++; Audio.sfx('life'); }
}
g.addScore = function (n) { g.score += n; };

// 顶砖块 / 顶问号块
g.bumpTile = function (tx, ty, fromDive) {
  if (tx < 0 || tx >= g.level.cols || ty < 0 || ty >= ROWS) return;
  const t = g.level.grid[ty][tx];
  const key = tx + ',' + ty;
  if (t === T.Q || t === T.HBLOCK) {
    g.level.grid[ty][tx] = T.USED;
    const content = g.level.contents[key] || 'coin';
    Audio.sfx('bump');
    if (content === 'coin') addPearl(g, tx * TILE + 2, ty * TILE - 4);
    else {
      const kindMap = { fish: 'fish', gfish: 'gfish', feather: 'feather', egg: 'egg' };
      const it = { kind: kindMap[content] || 'fish', x: tx * TILE + 1, y: ty * TILE, w: 14, h: 14, vx: 1, vy: 0, rise: 24, anim: 0 };
      g.items.push(it);
    }
  } else if (t === T.BRICK) {
    if (fromDive || g.player.form >= 1) {
      g.level.grid[ty][tx] = T.EMPTY;
      Audio.sfx('brick');
      for (let i = 0; i < 4; i++) {
        g.effects.push({ kind: 'frag', x: tx * TILE + (i % 2) * 8, y: ty * TILE + Math.floor(i / 2) * 8,
          vx: (i % 2 ? 1.4 : -1.4), vy: i < 2 ? -4.5 : -2.5, rot: 0, anim: 0, ttl: 60 });
      }
      g.addScore(50);
      // 碎砖杀头顶敌
      for (const e of g.entities) {
        if (!e.dead && Math.abs(e.y + e.h - ty * TILE) < 6 && e.x + e.w > tx * TILE && e.x < (tx + 1) * TILE) g.killEnemy(e, 'spit');
      }
    } else Audio.sfx('bump');
  }
};

// 击杀敌人（统一入口）
g.killEnemy = function (e, method) {
  if (e.dead) return;
  const sc = { stomp: 100, shell: 200, spit: 200, dive: 300, star: 200 }[method] || 100;
  g.addScore(sc);
  g.effects.push({ kind: 'score', x: e.x + 8, y: e.y, text: '' + sc, anim: 0, ttl: 40 });
  if (e.type === 'crab' && method === 'stomp') { e.state = 'squash'; e.dead = true; e.timer = 20; return; }
  e.dead = true; e.flip = true; e.vy = -4; e.vx = e.vx ? e.vx : 0.5;
};

g.spawnProjectile = function (kind, x, y, vx, enemy, vy) {
  g.projectiles.push({ kind, x, y, vx, vy: vy || 0, enemy: enemy || null, anim: 0 });
};
g.spawnEffect = function (kind, x, y) {
  g.effects.push({ kind, x, y, vx: 1.2, anim: 0, ttl: 24 });
};

g.onPlayerFullyDead = function () {
  g.lives--;
  Audio.stopMusic();
  if (g.lives < 0) { g.scene = 'gameover'; g.sceneTimer = 0; }
  else { g.scene = 'card'; g.sceneTimer = 0; }
};
g.onLevelCleared = function () {
  Audio.stopMusic(); Audio.sfx('clear');
  g.addScore(g.time * 50);
  g.scene = 'clear'; g.sceneTimer = 0;
};

// ---------- 渲染 ----------
function render() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  switch (g.scene) {
    case 'title': renderTitle(); break;
    case 'card': renderCard(); break;
    case 'level': renderLevel(); break;
    case 'clear': renderLevel(); renderClear(); break;
    case 'gameover': renderGameOver(); break;
    case 'ending': renderEnding(); break;
  }
  if (DEBUG && g.scene === 'level') {
    ctx.fillStyle = '#0f0'; ctx.font = '8px monospace';
    ctx.fillText(`x:${g.player.x | 0} y:${g.player.y | 0} vy:${g.player.vy.toFixed(1)} form:${g.player.form} pouch:${g.player.pouch.length} state:${g.player.state}`, 4, 108);
  }
}

function renderTitle() {
  ctx.fillStyle = '#5c94fc'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#00a800'; ctx.fillRect(0, 200, VIEW_W, 40);
  ctx.fillStyle = '#c84c0c'; ctx.fillRect(0, 216, VIEW_W, 24);
  for (let x = 0; x < VIEW_W; x += 64) Sprites.drawHill(ctx, 'over', x, 152, x % 128 === 0);
  Sprites.drawCloud(ctx, 'over', 30, 40); Sprites.drawCloud(ctx, 'over', 160, 24);
  // 大鹈鹕
  const bob = Math.sin(g.frame * 0.06) * 3;
  ctx.save(); ctx.translate(VIEW_W / 2 - 21, 120 + bob); ctx.scale(3, 3);
  ctx.drawImage(Sprites.cache['p_big_idle'], 0, 0); ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px monospace';
  ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
  ctx.strokeText('鹈鹕兄弟', VIEW_W / 2, 60);
  ctx.fillText('鹈鹕兄弟', VIEW_W / 2, 60);
  ctx.font = '10px monospace'; ctx.fillStyle = '#f8d878';
  ctx.fillText('PELICAN BROS.', VIEW_W / 2, 78);
  if ((g.frame >> 4) % 2) {
    ctx.fillStyle = '#ffffff'; ctx.font = '12px monospace';
    ctx.fillText('按 回车 开始', VIEW_W / 2, 190);
  }
  ctx.fillStyle = '#000000'; ctx.font = '8px monospace';
  ctx.fillText('←→移动  Shift跑  空格跳(按住滑翔)  X吐弹  ↓+X俯冲', VIEW_W / 2, 232);
  ctx.textAlign = 'left';
}

function renderCard() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '16px monospace';
  ctx.fillText(`世界  ${g.world}-${g.num}`, VIEW_W / 2, 100);
  ctx.save(); ctx.translate(VIEW_W / 2 - 21, 124); ctx.scale(3, 3);
  ctx.drawImage(Sprites.cache['p_small_idle'], 0, 0); ctx.restore();
  ctx.font = '12px monospace';
  ctx.fillText(`×  ${g.lives}`, VIEW_W / 2 + 40, 142);
  ctx.textAlign = 'left';
}

function renderLevel() {
  const th = THEMES[g.level.theme], camx = Math.floor(g.cam.x);
  ctx.fillStyle = th.sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // 背景装饰
  if (g.level.theme === 'night') {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) {
      const sx = ((i * 137 + 40) % (VIEW_W + 200)) - (camx * 0.2) % (VIEW_W + 200);
      ctx.fillRect(((sx % (VIEW_W + 200)) + VIEW_W + 200) % (VIEW_W + 200) - 100, (i * 61) % 120 + 8, 1, 1);
    }
  }
  if (g.level.theme === 'over' || g.level.theme === 'night' || g.level.theme === 'water') {
    const par = camx * 0.5;
    for (let i = 0; i < 40; i++) {
      const wx = i * 160 - par;
      if (wx > -100 && wx < VIEW_W + 100) {
        Sprites.drawHill(ctx, g.level.theme, wx, GROUND_Y * TILE - (i % 2 ? 24 : 48), i % 2 === 0);
        Sprites.drawBush(ctx, g.level.theme, wx + 90, GROUND_Y * TILE - 12);
      }
    }
    const par2 = camx * 0.3;
    for (let i = 0; i < 30; i++) {
      const cx = i * 190 - par2 + 60;
      if (cx > -60 && cx < VIEW_W + 60) Sprites.drawCloud(ctx, g.level.theme, cx, 24 + (i % 3) * 18);
    }
  }
  // 瓦片
  const c0 = Math.floor(camx / TILE), c1 = Math.min(g.level.cols - 1, c0 + Math.ceil(VIEW_W / TILE) + 1);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = c0; tx <= c1; tx++) {
    const t = g.level.grid[ty][tx];
    if (t === T.EMPTY) continue;
    if (t === T.COIN) {
      const fr = ['pearl', 'pearl2', 'pearl3', 'pearl4'][(g.frame >> 3) % 4];
      Sprites.draw(ctx, fr, tx * TILE + 2 - camx, ty * TILE + 1, false);
      continue;
    }
    if (t === T.LAVA) { // 岩浆波动
      Sprites.drawTile(ctx, g.level.theme, t, tx * TILE - camx, ty * TILE);
      if (ty === 13) {
        ctx.fillStyle = '#f8b800';
        const wob = Math.sin(g.frame * 0.1 + tx) > 0 ? 1 : 0;
        ctx.fillRect(tx * TILE - camx + wob * 4, ty * TILE - 1, 6, 1);
      }
      continue;
    }
    Sprites.drawTile(ctx, g.level.theme, t, tx * TILE - camx, ty * TILE);
  }
  // 水面高光
  if (g.level.waterLevel && !g.level.swimLevel) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let tx = c0; tx <= c1; tx++) {
      if (g.level.grid[2] && g.level.grid[2][tx] === T.WATER && g.level.grid[1][tx] !== T.WATER) {
        ctx.fillRect(tx * TILE + ((g.frame >> 2 + tx) % 8), 2 * TILE, 8, 1);
      }
    }
  }
  // 旗杆与城堡
  if (g.level.flagX) {
    Sprites.drawCastle(ctx, g.level.theme, g.level.castleX * TILE - camx, (GROUND_Y - 5) * TILE);
    const flagY = g.player.state === 'flag' || g.player.state === 'walk' || g.player.state === 'door'
      ? (GROUND_Y - 2) * TILE : g.player.slideFrom || 3 * TILE;
    Sprites.drawFlagpole(ctx, g.level.theme, g.level.flagX * TILE - camx, 3 * TILE, GROUND_Y * TILE, flagY + 4);
  }
  // 斧头
  if (g.level.axe && !g.bridgeGone) {
    const ax = g.level.axe.x * TILE - camx, ay = g.level.axe.y * TILE;
    ctx.fillStyle = '#502800'; ctx.fillRect(ax + 7, ay + 4, 2, 10);
    ctx.fillStyle = '#e0e0e0'; ctx.fillRect(ax + 3, ay + 2, 8, 5);
  }
  // 火柱
  for (const fb of g.firebars) {
    ctx.fillStyle = '#8c1000';
    ctx.beginPath(); ctx.arc(fb.x - camx, fb.y, 4, 0, Math.PI * 2); ctx.fill();
    for (let i = 1; i <= 4; i++) {
      ctx.fillStyle = (g.frame >> 2) % 2 ? '#f83800' : '#f8b800';
      ctx.beginPath();
      ctx.arc(fb.x - camx + Math.cos(fb.ang) * i * 13, fb.y + Math.sin(fb.ang) * i * 13, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawEntities(g, ctx, camx);
  drawPlayer(ctx, g.player, camx, g);
  renderHUD();
}

function renderHUD() {
  ctx.font = '10px monospace';
  const txt = (s, x, y) => {
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(s, x, y);
    ctx.fillStyle = '#ffffff'; ctx.fillText(s, x, y);
  };
  txt('得分', 16, 14);
  txt(('' + g.score).padStart(6, '0'), 16, 26);
  txt('鹈鹕', 90, 14);
  txt('×' + g.lives, 90, 26);
  txt('珍珠', 130, 14);
  txt('×' + ('' + g.pearls).padStart(2, '0'), 130, 26);
  txt(`世界 ${g.world}-${g.num}`, 180, 14);
  txt('时间', 180, 26);
  txt(('' + Math.max(0, g.time)).padStart(3, '0'), 216, 26);
}

function renderClear() {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 90, VIEW_W, 60);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f8d878'; ctx.font = '14px monospace';
  ctx.fillText(`世界 ${g.world}-${g.num} 通过！`, VIEW_W / 2, 115);
  ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
  ctx.fillText(`剩余时间奖励 ${Math.max(0, g.time) * 50}`, VIEW_W / 2, 135);
  ctx.textAlign = 'left';
}

function renderGameOver() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '18px monospace';
  ctx.fillText('游戏结束', VIEW_W / 2, 110);
  ctx.font = '10px monospace';
  ctx.fillText(`最终得分 ${g.score}`, VIEW_W / 2, 135);
  if ((g.frame >> 4) % 2) ctx.fillText('按 回车 返回标题', VIEW_W / 2, 160);
  ctx.textAlign = 'left';
}

function renderEnding() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#f8d878'; ctx.font = '10px monospace'; ctx.textAlign = 'center';
  ctx.fillText('海龙王被打败了——', VIEW_W / 2, 40);
  ctx.fillText('鹈鹕公主得救了！', VIEW_W / 2, 58);
  // 公主与主角
  const bob = Math.sin(g.frame * 0.05) * 2;
  ctx.save(); ctx.translate(VIEW_W / 2 + 20, 90 + bob); ctx.scale(2, 2);
  ctx.drawImage(Sprites.cache['princess'], 0, 0); ctx.restore();
  ctx.save(); ctx.translate(VIEW_W / 2 - 52, 106); ctx.scale(2, 2);
  ctx.drawImage(Sprites.cache['p_big_idle'], 0, 0); ctx.restore();
  // 爱心
  ctx.fillStyle = '#f83800';
  const hx = VIEW_W / 2 - 2, hy = 78 + Math.sin(g.frame * 0.08) * 3;
  ctx.fillRect(hx - 4, hy, 3, 3); ctx.fillRect(hx + 1, hy, 3, 3); ctx.fillRect(hx - 4, hy + 2, 8, 3); ctx.fillRect(hx - 2, hy + 5, 4, 2);
  ctx.fillStyle = '#ffffff'; ctx.font = '12px monospace';
  ctx.fillText('恭喜你通关全部 32 关！', VIEW_W / 2, 180);
  ctx.fillStyle = '#f8d878';
  ctx.fillText(`总分 ${g.score}`, VIEW_W / 2, 200);
  if ((g.frame >> 4) % 2) ctx.fillText('按 回车 返回标题', VIEW_W / 2, 222);
  ctx.textAlign = 'left';
}

// ---------- 瓦片查询 ----------
function tileAt(g, tx, ty, test) {
  if (typeof test === 'function') {
    if (ty < 0 || ty >= ROWS || tx < 0 || tx >= g.level.cols) return false;
    return test(g.level.grid[ty][tx]);
  }
  if (ty < 0) return false;
  if (ty >= ROWS || tx < 0 || tx >= g.level.cols) return true;
  return test.has(g.level.grid[ty][tx]);
}
