// ============================================================
// 鹈鹕兄弟 —— 敌人 / 道具 / 弹幕 / 特效
// 敌人行为对应原版：栗子仔->螃蟹、慢慢龟->咬人龟、食人花->食人鱼、
// 飞行龟->飞鱼、锤子兄弟->扔海胆蟹、拉基图->海鸥、尖刺->刺豚、库巴->海龙王
// ============================================================
'use strict';

// 像素坐标 -> 该点瓦片是否实心（tileAt 只接受瓦片坐标）
function solidAtPx(g, px, py) {
  return tileAt(g, Math.floor(px / TILE), Math.floor(py / TILE), SOLID);
}

const EDEF = {
  crab:    { w: 14, h: 12, sprite: 'crab',    swallowable: true,  stompable: true },
  turtle:  { w: 14, h: 22, sprite: 'turtle',  swallowable: true,  stompable: 'shell' },
  shell:   { w: 14, h: 12, sprite: 'shell',   swallowable: true,  stompable: false },
  piranha: { w: 14, h: 24, sprite: 'piranha', swallowable: false, stompable: false, fixed: true },
  fishfly: { w: 16, h: 14, sprite: 'fishfly', swallowable: false, stompable: 'crab' },
  hamcrab: { w: 16, h: 20, sprite: 'hamcrab', swallowable: false, stompable: false },
  gull:    { w: 22, h: 14, sprite: 'gull',    swallowable: false, stompable: 'flee' },
  puffer:  { w: 14, h: 14, sprite: 'puffer',  swallowable: false, stompable: false },
  boss:    { w: 40, h: 36, sprite: 'boss',    swallowable: false, stompable: false },
};

function spawnEnemy(g, type, tx, ty, opts) {
  const d = EDEF[type];
  const e = {
    type, x: tx * TILE + (16 - d.w) / 2, y: ty * TILE + (16 - d.h),
    w: d.w, h: d.h, vx: -0.55, vy: 0, dir: -1,
    dead: false, remove: false, active: false,
    swallowable: d.swallowable, stompable: d.stompable,
    state: 'walk', timer: 0, anim: 0,
    spawnX: tx, spawnY: ty, bounceWall: 1,
  };
  if (type === 'crab') e.vx = -0.55;
  if (type === 'turtle') e.vx = -0.5;
  if (type === 'puffer') e.vx = -0.45;
  if (type === 'piranha') { e.homeY = ty * TILE; e.y = e.homeY; e.timer = (opts && opts.phase) || 0; e.vy = 0; }
  if (type === 'fishfly') { e.fly = opts && opts.fly; e.baseY = e.y; e.vx = -0.7; }
  if (type === 'hamcrab') { e.vx = 0; e.fireT = 60; e.jumpT = 80; }
  if (type === 'gull') { e.vx = 0; e.hookT = 100; e.baseY = e.y; }
  if (type === 'boss') { e.vx = 0.5; e.dir = 1; e.fireT = 90; e.jumpT = 200; e.harmless = false; }
  return e;
}

function updateEntities(g) {
  // 激活出屏敌人
  for (const s of g.level.spawns) {
    if (!s.used && s.x * TILE < g.cam.x + VIEW_W + 48) {
      s.used = true;
      g.entities.push(spawnEnemy(g, s.type, s.x, s.y, s.opts));
    }
  }
  const p = g.player;
  for (const e of g.entities) {
    if (e.dead && !e.remove && e.flip) { // 翻肚下落
      e.vy += 0.3; e.y += e.vy; e.x += e.vx;
      if (e.y > VIEW_H + 40) e.remove = true;
      continue;
    }
    if (e.dead || e.remove) continue;
    e.anim++;
    // 屏幕外远处的敌人不动（省算力，也防提前行动）
    if (e.x > g.cam.x + VIEW_W + 80) continue;
    updateOneEnemy(g, e);
  }
  g.entities = g.entities.filter(e => !e.remove);

  // 玩家与敌人
  handlePlayerEnemies(g);
  // 龟壳杀敌
  for (const s of g.entities) {
    if (s.type === 'shell' && Math.abs(s.vx) > 1 && !s.dead) {
      for (const e of g.entities) {
        if (e === s || e.dead || e.remove || e.type === 'shell') continue;
        if (aabb(s, e)) { g.killEnemy(e, 'shell'); Audio.sfx('stomp'); }
      }
    }
  }
  // 吐弹/水弹
  updateProjectiles(g);
  updateItems(g);
  updateEffects(g);
}

function updateOneEnemy(g, e) {
  const p = g.player;
  switch (e.type) {
    case 'crab': case 'puffer':
      moveEnemy(g, e);
      break;
    case 'turtle':
      if (e.state === 'walk') moveEnemy(g, e);
      else if (e.state === 'shell') {
        moveEnemy(g, e);
        if (Math.abs(e.vx) > 1 && e.anim % 6 === 0) Audio.sfx('shellSlide');
      }
      break;
    case 'shell': moveEnemy(g, e); break;
    case 'piranha': {
      // 周期：缩回 -> 升起 -> 伸出 -> 降回
      e.timer++;
      const cyc = e.timer % 180;
      let off = 0;
      if (cyc < 60) off = 0;              // 藏在管内
      else if (cyc < 90) off = (cyc - 60) / 30 * 24;   // 升起
      else if (cyc < 150) off = 24;       // 伸出
      else off = 24 - (cyc - 150) / 30 * 24; // 缩回
      e.y = e.homeY - off;
      e.harmless = off < 4; // 完全缩回时碰不到
      break;
    }
    case 'fishfly': {
      if (e.fly) {
        e.x += e.vx; e.y = e.baseY + Math.sin(e.anim * 0.05) * 24;
        if (e.x < g.cam.x - 40) e.vx = Math.abs(e.vx);
      } else { // 蹦跳鱼
        e.vy += PHYS.GRAVITY * 0.9;
        if (e.onGround) e.vy = -4.4;
        moveEnemy(g, e);
      }
      break;
    }
    case 'hamcrab': {
      e.vy += PHYS.GRAVITY; moveEnemy(g, e);
      e.jumpT--;
      if (e.jumpT <= 0 && e.onGround) { e.vy = -3.4; e.jumpT = 90 + (e.anim % 40); }
      e.fireT--;
      if (e.fireT <= 0) {
        e.fireT = 90 + (e.anim % 50);
        const dx = p.x - e.x;
        g.spawnProjectile('urchin', e.x + 8, e.y, clamp(dx / 60, -2.2, 2.2), null, -2.6);
        Audio.sfx('throw');
      }
      break;
    }
    case 'gull': {
      if (e.state === 'flee') { e.y -= 2.5; if (e.y < -30) e.remove = true; break; }
      const dx = p.x - e.x;
      e.x += clamp(dx / 80, -0.8, 0.8);
      e.y = e.baseY + Math.sin(e.anim * 0.04) * 10;
      e.hookT--;
      if (e.hookT <= 0) { e.hookT = 140; g.spawnProjectile('hook', e.x + 10, e.y + 14, 0, null, 1.6); }
      break;
    }
    case 'boss': {
      e.vy += PHYS.GRAVITY; moveEnemy(g, e);
      // 在桥上踱步
      if (e.x < e.bx0) { e.dir = 1; } if (e.x > e.bx1) { e.dir = -1; }
      e.vx = 0.55 * e.dir;
      e.jumpT--;
      if (e.jumpT <= 0 && e.onGround) { e.vy = -4.2; e.jumpT = 240; }
      e.fireT--;
      if (e.fireT <= 0 && !g.bossDying) {
        e.fireT = 100;
        const toward = p.x < e.x ? -1 : 1;
        g.spawnProjectile('flame', e.x + (toward > 0 ? e.w : -8), e.y + 14, toward * 3.1, null, 0);
        Audio.sfx('throw');
      }
      break;
    }
  }
}
function moveEnemy(g, e) {
  e.vy = Math.min(e.vy, PHYS.MAX_FALL);
  moveAndCollide(e, g); // 撞墙时 moveAndCollide 已按 bounceWall 反弹
}

// ---------- 玩家 vs 敌人 ----------
function handlePlayerEnemies(g) {
  const p = g.player;
  if (p.state !== 'normal') return;
  for (const e of g.entities) {
    if (e.dead || e.remove || e.harmless) continue;
    if (e.type === 'piranha' && e.harmless) continue;
    if (!aabb(p, e)) continue;
    const feetAbove = p.vy > 0 && (p.y + p.h) - e.y < 10;
    // 无敌星：碰到即杀
    if (p.star > 0) { g.killEnemy(e, 'star'); Audio.sfx('stomp'); continue; }
    // 踩踏
    if (feetAbove && e.stompable) {
      p.vy = keys.jump ? -6.2 : -4.2; p.onGround = false;
      stompEnemy(g, e);
      continue;
    }
    // 侧碰龟壳 -> 踢
    if (e.type === 'shell' || (e.type === 'turtle' && e.state === 'shell')) {
      if (Math.abs(e.vx) < 0.5) {
        e.vx = (p.x < e.x ? 4 : -4); e.dir = Math.sign(e.vx);
        Audio.sfx('kick'); g.addScore(100);
      } else hurtPlayer(g);
      continue;
    }
    // 吞敌
    if (trySwallow(g, e)) continue;
    // 其余接触 -> 受伤
    hurtPlayer(g);
  }
}
function stompEnemy(g, e) {
  Audio.sfx('stomp');
  if (e.type === 'crab') {
    e.state = 'squash'; e.dead = true; e.timer = 20;
    g.addScore(GAME.SCORE.STOMP);
  } else if (e.type === 'turtle') {
    e.state = 'shell'; e.type = 'shell'; e.h = 12; e.y += 10; e.vx = 0; e.swallowable = true;
    g.addScore(GAME.SCORE.STOMP);
  } else if (e.type === 'fishfly') {
    e.dead = true; e.remove = true;
    const c = spawnEnemy(g, 'crab', 0, 0);
    c.x = e.x; c.y = e.y; c.active = true;
    g.entities.push(c);
    g.addScore(GAME.SCORE.STOMP);
  } else if (e.type === 'gull') {
    e.state = 'flee'; g.addScore(GAME.SCORE.STOMP);
  }
}

// ---------- 弹幕 ----------
function updateProjectiles(g) {
  const p = g.player;
  for (const pr of g.projectiles) {
    pr.anim++;
    if (pr.kind === 'spit') {
      pr.x += pr.vx;
      if (solidAtPx(g, pr.x + 4, pr.y + 4)) pr.remove = true;
      for (const e of g.entities) {
        if (e.dead || e.remove || e === pr) continue;
        if (aabb({ x: pr.x, y: pr.y, w: 8, h: 8 }, e)) {
          g.killEnemy(e, 'spit'); pr.remove = true; break;
        }
      }
    } else if (pr.kind === 'bullet') {
      pr.vy += 0.25; pr.x += pr.vx; pr.y += pr.vy;
      const below = solidAtPx(g, pr.x + 4, pr.y + 8);
      if (below && pr.vy > 0) { pr.vy = -3.4; pr.y = Math.floor((pr.y + 8) / TILE) * TILE - 8; }
      if (solidAtPx(g, pr.x + (pr.vx > 0 ? 8 : 0), pr.y + 4)) pr.remove = true;
      for (const e of g.entities) {
        if (e.dead || e.remove) continue;
        if (aabb({ x: pr.x, y: pr.y, w: 8, h: 8 }, e)) { g.killEnemy(e, 'spit'); pr.remove = true; break; }
      }
    } else if (pr.kind === 'urchin' || pr.kind === 'hook') {
      if (pr.kind === 'urchin') { pr.vy += 0.16; }
      pr.x += pr.vx; pr.y += pr.vy;
      if (p.state === 'normal' && p.star === 0 && p.inv === 0 &&
          aabb({ x: pr.x, y: pr.y, w: pr.kind === 'hook' ? 6 : 8, h: pr.kind === 'hook' ? 14 : 8 }, p)) {
        hurtPlayer(g); pr.remove = true;
      }
      if (pr.y > VIEW_H + 20 || pr.x < g.cam.x - 40 || pr.x > g.cam.x + VIEW_W + 60) pr.remove = true;
    } else if (pr.kind === 'flame') {
      pr.x += pr.vx; pr.y += pr.vy;
      if (p.state === 'normal' && p.star === 0 &&
          aabb({ x: pr.x, y: pr.y, w: 8, h: 8 }, p)) { hurtPlayer(g); }
      if (pr.x < g.cam.x - 30 || pr.x > g.cam.x + VIEW_W + 40) pr.remove = true;
    }
    if (pr.anim > 300) pr.remove = true;
  }
  g.projectiles = g.projectiles.filter(pr => !pr.remove);
}

// ---------- 道具 ----------
function updateItems(g) {
  const p = g.player;
  for (const it of g.items) {
    it.anim++;
    if (it.rise > 0) { it.rise--; it.y -= 1; continue; } // 从方块升起
    if (it.kind === 'fish' || it.kind === 'egg') {
      it.vy += PHYS.GRAVITY; it.x += it.vx; it.y += it.vy;
      // 简单水平碰撞（像素坐标须经 solidAtPx 转瓦片）
      const ahead = solidAtPx(g, it.x + (it.vx > 0 ? it.w : 0), it.y + it.h / 2);
      if (ahead) it.vx = -it.vx;
      const below = solidAtPx(g, it.x + it.w / 2, it.y + it.h);
      if (below && it.vy > 0) { it.y = Math.floor((it.y + it.h) / TILE) * TILE - it.h; it.vy = 0; }
      if (it.y > VIEW_H + 32) it.remove = true;
    }
    if (p.state === 'normal' && aabb(p, it)) {
      it.remove = true;
      if (it.kind === 'fish') { collectFish(g); }
      else if (it.kind === 'gfish') {
        if (p.form < 2) { p.form = 2; p.state = 'grow'; p.timer = 30; p.pendingForm = 2; }
        g.addScore(GAME.SCORE.GOLDEN); Audio.sfx('powerup');
      }
      else if (it.kind === 'feather') { p.star = GAME.STAR_TIME; g.addScore(GAME.SCORE.FEATHER); Audio.sfx('star'); }
      else if (it.kind === 'egg') { g.lives++; g.addScore(GAME.SCORE.EGG); Audio.sfx('life'); }
    }
  }
  g.items = g.items.filter(it => !it.remove);
}
function collectFish(g) {
  const p = g.player;
  g.addScore(GAME.SCORE.FISH);
  if (p.form === 0) { p.state = 'grow'; p.timer = 32; p.pendingForm = 1; Audio.sfx('powerup'); }
  else { g.addScore(200); Audio.sfx('coin'); }
}

// ---------- 特效 ----------
function updateEffects(g) {
  for (const fx of g.effects) {
    fx.anim++;
    if (fx.kind === 'frag') { fx.vy += 0.3; fx.x += fx.vx; fx.y += fx.vy; fx.rot += 0.2; }
    if (fx.kind === 'coinPop') { fx.y -= 3.2; if (fx.anim > 12) fx.vy = 4, fx.kind = 'coinFall'; }
    if (fx.kind === 'coinFall') { fx.y += fx.vy; }
    if (fx.kind === 'score') { fx.y -= 0.6; }
    if (fx.kind === 'dust') { fx.x += fx.vx; }
    if (fx.anim > (fx.ttl || 40)) fx.remove = true;
  }
  g.effects = g.effects.filter(fx => !fx.remove);
}

// ---------- 绘制 ----------
function drawEntities(g, ctx, camx) {
  // 敌人
  for (const e of g.entities) {
    if (e.remove || e.x > camx + VIEW_W + 80) continue;
    const x = e.x - camx, y = e.y;
    if (e.dead && e.state === 'squash') { Sprites.draw(ctx, 'crab_squash', x, y + e.h - 8, false); continue; }
    if (e.dead && e.flip) {
      ctx.save(); ctx.translate(x + e.w / 2, y + e.h / 2); ctx.scale(1, -1);
      Sprites.draw(ctx, EDEF[e.spriteType || e.type].sprite, -e.w / 2, -e.h / 2, false);
      ctx.restore(); continue;
    }
    if (e.dead) continue;
    if (e.type === 'shell' || (e.type === 'turtle' && e.state === 'shell')) {
      Sprites.draw(ctx, 'shell', x, y, false); continue;
    }
    if (e.type === 'piranha') {
      // 只画水管口以上的部分，缩回时藏在管内
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, VIEW_W, e.homeY); ctx.clip();
      Sprites.draw(ctx, 'piranha', x, y, false);
      ctx.restore();
      continue;
    }
    const flip = e.dir > 0;
    Sprites.draw(ctx, EDEF[e.type].sprite, x, y, flip);
  }
  // 弹幕
  for (const pr of g.projectiles) {
    const x = pr.x - camx, y = pr.y;
    if (pr.kind === 'spit') {
      ctx.fillStyle = pr.enemy === 'turtle' || pr.enemy === 'shell' ? '#8c4a00' : '#d82800';
      ctx.beginPath(); ctx.arc(x + 4, y + 4, 4 + Math.sin(pr.anim * 0.5), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 2, 1, 1);
    } else if (pr.kind === 'bullet') {
      ctx.fillStyle = '#20c8f8'; ctx.beginPath(); ctx.arc(x + 4, y + 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y + 2, 2, 2);
    } else if (pr.kind === 'urchin') Sprites.draw(ctx, 'urchin', x, y, false);
    else if (pr.kind === 'hook') Sprites.draw(ctx, 'hook', x, y, false);
    else if (pr.kind === 'flame') {
      ctx.fillStyle = (pr.anim >> 1) % 2 ? '#f83800' : '#f8b800';
      ctx.beginPath(); ctx.arc(x + 4, y + 4, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 道具
  for (const it of g.items) {
    const x = it.x - camx, y = it.y;
    if (it.kind === 'fish') Sprites.draw(ctx, 'fish', x, y, false);
    else if (it.kind === 'gfish') Sprites.draw(ctx, 'gfish', x, y, false);
    else if (it.kind === 'feather') Sprites.draw(ctx, 'feather', x, y, false);
    else if (it.kind === 'egg') Sprites.draw(ctx, 'egg', x, y, false);
  }
  // 特效
  for (const fx of g.effects) {
    const x = fx.x - camx, y = fx.y;
    if (fx.kind === 'frag') {
      ctx.save(); ctx.translate(x + 4, y + 4); ctx.rotate(fx.rot);
      ctx.fillStyle = THEMES[g.level.theme].brick; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    } else if (fx.kind === 'coinPop' || fx.kind === 'coinFall') {
      Sprites.draw(ctx, 'pearl', x - 6, y - 14, false);
    } else if (fx.kind === 'score') {
      ctx.fillStyle = '#ffffff'; ctx.font = '8px monospace';
      ctx.fillText(fx.text, x - 8, y);
    } else if (fx.kind === 'dust') {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(x + fx.vx * fx.anim, y - 2, 3, 2);
      ctx.fillRect(x - fx.vx * fx.anim, y - 3, 3, 2);
    }
  }
}
