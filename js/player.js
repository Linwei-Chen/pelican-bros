// ============================================================
// 鹈鹕兄弟 —— 主角：物理手感 + 鹈鹕能力
// 形态：0 小鹈鹕 / 1 大鹈鹕(滑翔+吞敌+俯冲) / 2 金喉囊(+无限水弹)
// ============================================================
'use strict';

function createPlayer(tx, ty) {
  const p = {
    x: tx * TILE, y: ty * TILE, w: 10, h: 14,
    vx: 0, vy: 0, facing: 1, onGround: false,
    form: 0,                 // 0 小 / 1 大 / 2 金喉囊
    state: 'normal',         // normal|grow|shrink|dead|flag|walk|door
    timer: 0, pouch: [], pouchPuff: 0,
    star: 0, inv: 0, glide: false, dive: false,
    jumpHeld: false, airTime: 0, anim: 0, spitCd: 0,
    flagScore: 0, underwater: false,
  };
  applyFormSize(p, 0);
  return p;
}
function applyFormSize(p, form) {
  const oldH = p.h;
  p.form = form;
  p.h = form === 0 ? 14 : 26;
  p.y += oldH - p.h;
}
function playerRect(p) { return { x: p.x, y: p.y, w: p.w, h: p.h }; }

function updatePlayer(g) {
  const p = g.player;
  p.anim++;
  if (p.pouchPuff > 0) p.pouchPuff--;
  if (p.spitCd > 0) p.spitCd--;
  if (p.star > 0) p.star--;
  if (p.inv > 0) p.inv--;
  p.underwater = g.level.waterLevel && p.y + p.h > g.level.waterLine;

  // ---------- 特殊状态 ----------
  if (p.state === 'grow' || p.state === 'shrink') {
    p.timer--;
    if (p.timer <= 0) {
      const target = p.state === 'grow' ? Math.max(1, p.pendingForm || 1) : 0;
      applyFormSize(p, target);
      p.pendingForm = null;
      p.state = 'normal';
      if (target === 0) p.inv = GAME.HURT_INV;
    }
    return;
  }
  if (p.state === 'dead') {
    p.timer--;
    if (p.timer === 0) { p.vy = -7.5; }
    if (p.timer < 0) {
      p.vy += PHYS.GRAVITY; p.y += p.vy;
      if (p.y > VIEW_H + 32) g.onPlayerFullyDead();
    }
    return;
  }
  if (p.state === 'flag') {
    // 沿旗杆下滑
    p.vy = 2.2; p.y += p.vy; p.x = g.level.flagX * TILE - 6;
    if (p.y + p.h >= (GROUND_Y - 1) * TILE) {
      p.y = (GROUND_Y - 1) * TILE - p.h;
      const h = clamp(Math.floor(((GROUND_Y - 1) * TILE - p.slideFrom) / 24), 0, 4);
      p.flagScore = GAME.SCORE.FLAG[h] || 100;
      g.addScore(p.flagScore);
      Audio.sfx('flag');
      p.state = 'walk'; p.vx = 1.2;
    }
    return;
  }
  if (p.state === 'walk') {
    // 走向城堡门
    p.vx = 1.2; p.facing = 1;
    moveAndCollide(p, g);
    if (p.x > g.level.castleX * TILE + 20) {
      p.state = 'door'; p.timer = 50; p.vx = 0;
    }
    return;
  }
  if (p.state === 'door') {
    p.timer--;
    if (p.timer <= 0) g.onLevelCleared();
    return;
  }

  // ---------- 正常行动 ----------
  const L = keys.left, R = keys.right, RUN = keys.run, J = keys.jump, D = keys.down, A = keysPressed.attack;
  const maxS = p.star > 0 ? PHYS.STAR_SPEED : (RUN ? PHYS.MAX_RUN : PHYS.MAX_WALK);
  const acc = p.onGround ? (RUN ? PHYS.RUN_ACCEL : PHYS.ACCEL) : PHYS.AIR_ACCEL;
  if (L && !R) { p.vx -= acc; p.facing = -1; }
  else if (R && !L) { p.vx += acc; p.facing = 1; }
  else if (p.onGround) {
    if (p.vx > 0) p.vx = Math.max(0, p.vx - PHYS.FRICTION);
    else if (p.vx < 0) p.vx = Math.min(0, p.vx + PHYS.FRICTION);
  }
  p.vx = clamp(p.vx, -maxS, maxS);

  // 水中：划水游泳
  if (g.level.swimLevel) {
    p.vy += PHYS.SWIM_GRAV;
    if (keysPressed.jump) p.vy = PHYS.SWIM_FLAP;
    if (keys.jump && p.vy > -2 && p.anim % 10 < 5) p.vy -= 0.06;
    p.vy = clamp(p.vy, -3.4, PHYS.SWIM_MAX_FALL);
    p.glide = false; p.dive = false;
    moveAndCollide(p, g);
    checkPlayerHazards(g);
    return;
  }

  // 跳跃（可变跳高）
  if (p.onGround && keysPressed.jump) {
    p.vy = -(p.star > 0 ? 6.0 : (p.form ? PHYS.JUMP_VEL_BIG : PHYS.JUMP_VEL)) - Math.abs(p.vx) * 0.12;
    p.onGround = false; p.airTime = 0; p.glide = false; p.dive = false;
    Audio.sfx('jump');
  }
  const rising = p.vy < 0 && keys.jump;
  p.vy += rising ? PHYS.GRAVITY_HOLD : PHYS.GRAVITY;

  // 俯冲：空中 下+攻击
  if (!p.onGround && D && A && p.form >= 1 && !p.dive) {
    p.dive = true; p.glide = false; p.vy = PHYS.DIVE_VEL; p.vx *= 0.25;
    Audio.sfx('dive');
  }
  // 滑翔：大鹈鹕下落中按住跳键
  p.glide = false;
  if (!p.onGround && !p.dive && p.form >= 1 && keys.jump && p.vy > 0 && p.airTime > 6) {
    p.glide = true;
    p.vy = Math.min(p.vy, PHYS.GLIDE_FALL);
    const dir = p.vx !== 0 ? Math.sign(p.vx) : p.facing;
    p.vx = clamp(p.vx + PHYS.GLIDE_PUSH * dir, -PHYS.GLIDE_MAX_VX, PHYS.GLIDE_MAX_VX);
    if (p.anim % 24 === 0) Audio.sfx('glide');
  }
  if (!p.onGround) p.airTime++; else p.airTime = 0;
  p.vy = Math.min(p.vy, p.dive ? 9 : PHYS.MAX_FALL);

  // 攻击（地面吐弹）
  if (A && p.spitCd === 0 && !p.dive) trySpit(g);

  moveAndCollide(p, g);

  // 俯冲落地：震碎砖块 + 杀伤
  if (p.dive && p.onGround) {
    p.dive = false; p.vy = -2.2; p.onGround = false;
    Audio.sfx('diveLand');
    g.spawnEffect('dust', p.x + p.w / 2, p.y + p.h);
    const cx = Math.floor((p.x + p.w / 2) / TILE), cy = Math.floor((p.y + p.h + 2) / TILE);
    for (let dx = -1; dx <= 1; dx++) g.bumpTile(cx + dx, cy, true);
    for (const e of g.entities) {
      if (e.dead || e.harmless) continue;
      if (Math.abs(e.x + e.w / 2 - (p.x + p.w / 2)) < 28 && Math.abs(e.y - p.y) < 32) {
        g.killEnemy(e, 'dive');
      }
    }
  }

  checkPlayerHazards(g);
}

// 吐弹：优先吐喉囊里的敌人，金喉囊形态空囊也能吐水弹
function trySpit(g) {
  const p = g.player;
  if (p.pouch.length > 0) {
    const type = p.pouch.shift();
    g.spawnProjectile('spit', p.x + (p.facing > 0 ? p.w : 0), p.y + (p.form ? 6 : 3), p.facing * 4.2, type);
    p.spitCd = 14; p.pouchPuff = 8;
    Audio.sfx('spit');
  } else if (p.form >= 2) {
    g.spawnProjectile('bullet', p.x + (p.facing > 0 ? p.w : 0), p.y + 8, p.facing * 4, null);
    p.spitCd = 16;
    Audio.sfx('spit');
  }
}

// 吞敌判定：大鹈鹕侧碰可吞敌人 -> 吸入喉囊
function trySwallow(g, e) {
  const p = g.player;
  if (p.form < 1 || p.pouch.length >= GAME.POUCH_MAX) return false;
  if (!e.swallowable || e.dead || e.harmless) return false;
  // 踩踏优先（脚在敌人上方下落）
  if (p.vy > 0 && p.y + p.h - e.y < 8) return false;
  e.dead = true; e.remove = true;
  p.pouch.push(e.type);
  p.pouchPuff = 12;
  g.addScore(50);
  Audio.sfx('swallow');
  return true;
}

function hurtPlayer(g) {
  const p = g.player;
  if (p.inv > 0 || p.star > 0 || p.state !== 'normal') return;
  if (p.form > 0) {
    p.pendingForm = 0; p.state = 'shrink'; p.timer = 32;
    Audio.sfx('shrink');
  } else killPlayer(g);
}
function killPlayer(g) {
  const p = g.player;
  if (p.state !== 'normal') return;
  p.state = 'dead'; p.timer = 36; p.vx = 0; p.vy = 0;
  p.pouch = [];
  Audio.stopMusic(); Audio.sfx('die');
}
// 顶到危险/掉坑统一入口
function checkPlayerHazards(g) {
  const p = g.player;
  if (p.state !== 'normal') return;
  if (p.y > VIEW_H + 16) killPlayer(g);
}

// ---------- 碰撞移动（瓦片 AABB，逐轴推进） ----------
function moveAndCollide(e, g) {
  e.onGround = false;
  // X 轴
  e.x += e.vx;
  let r = entityBox(e);
  let c0 = Math.floor(r.x / TILE), c1 = Math.floor((r.x + r.w - 0.01) / TILE);
  let r0 = Math.floor(r.y / TILE), r1 = Math.floor((r.y + r.h - 0.01) / TILE);
  for (let ty = r0; ty <= r1; ty++) for (let tx = c0; tx <= c1; tx++) {
    if (isSolidTile(g, tx, ty)) {
      if (e.vx > 0) { e.x = tx * TILE - e.w - 0.01; e.vx = e.isPlayer ? 0 : -e.vx * (e.bounceWall || 1); }
      else if (e.vx < 0) { e.x = (tx + 1) * TILE + 0.01; e.vx = e.isPlayer ? 0 : -e.vx * (e.bounceWall || 1); }
    }
  }
  // Y 轴
  e.y += e.vy;
  r = entityBox(e);
  c0 = Math.floor(r.x / TILE); c1 = Math.floor((r.x + r.w - 0.01) / TILE);
  r0 = Math.floor(r.y / TILE); r1 = Math.floor((r.y + r.h - 0.01) / TILE);
  for (let ty = r0; ty <= r1; ty++) for (let tx = c0; tx <= c1; tx++) {
    if (isSolidTile(g, tx, ty)) {
      if (e.vy > 0) { e.y = ty * TILE - e.h - 0.01; e.vy = 0; e.onGround = true; }
      else if (e.vy < 0) {
        e.y = (ty + 1) * TILE + 0.01; e.vy = 0;
        if (e.isPlayer) g.bumpTile(tx, ty, false);
      }
    }
  }
  // 左边界不能退出屏幕
  if (e.isPlayer && e.x < g.cam.x + 1) { e.x = g.cam.x + 1; e.vx = Math.max(0, e.vx); }
}
function entityBox(e) { return { x: e.x, y: e.y, w: e.w, h: e.h }; }
function isSolidTile(g, tx, ty) {
  if (ty < 0) return false;
  if (ty >= ROWS || tx < 0 || tx >= g.level.cols) return true; // 关卡外：左右当墙（上放行）
  const t = g.level.grid[ty][tx];
  if (t === T.BRIDGE && g.bridgeGone) return false;
  return SOLID.has(t);
}

// ---------- 绘制 ----------
function drawPlayer(ctx, p, camx, g) {
  if (p.state === 'grow' || p.state === 'shrink') {
    // 变身闪烁：小/大帧交替
    const big = (p.anim >> 2) % 2 === 0 && p.state === 'grow' || (p.anim >> 2) % 2 === 1 && p.state === 'shrink';
    const nm = (big ? 'p_big_idle' : 'p_small_idle') + (p.form >= 2 || p.pendingForm === 2 ? '_gold' : '');
    const [sw, sh] = Sprites.size(nm);
    Sprites.draw(ctx, nm, p.x + p.w / 2 - sw / 2 - camx, p.y + p.h - sh, p.facing < 0);
    return;
  }
  if (p.state === 'door') return; // 进城堡门后隐藏

  // 无敌星星：彩虹闪烁（金/白/普通切换）
  let suffix = '';
  if (p.star > 0) suffix = (p.anim >> 2) % 2 ? '_gold' : '';
  else if (p.form >= 2) suffix = '_gold';
  // 受伤无敌：隔帧隐藏
  if (p.inv > 0 && (p.anim >> 1) % 2 === 1 && p.state === 'normal') return;

  let nm;
  if (g.level.swimLevel) nm = 'p_swim';
  else if (p.dive) nm = 'p_big_dive';
  else if (p.glide) nm = 'p_big_glide';
  else if (!p.onGround) nm = (p.form ? 'p_big_jump' : 'p_small_jump');
  else if (Math.abs(p.vx) > 0.3) nm = (p.form ? 'p_big_' : 'p_small_') + ((p.anim >> 3) % 2 ? 'run1' : 'run2');
  else nm = p.form ? 'p_big_idle' : 'p_small_idle';
  nm += suffix;

  const [sw, sh] = Sprites.size(nm);
  let dx = p.x + p.w / 2 - sw / 2;
  if (p.glide) dx = p.x + p.w / 2 - 15; // 展翅帧身体偏右
  const dy = p.y + p.h - sh;
  Sprites.draw(ctx, nm, dx - camx, dy, p.facing < 0);

  // 喉囊鼓包：吞了东西在嘴边画小圆
  if (p.pouch.length > 0 && !p.dive) {
    const mx = p.x + (p.facing > 0 ? p.w + 1 : -3) - camx;
    const my = p.y + (p.form ? 10 : 6);
    ctx.fillStyle = p.form >= 2 ? '#f8d878' : '#f89800';
    for (let i = 0; i < p.pouch.length; i++) {
      ctx.beginPath();
      ctx.arc(mx + (p.facing > 0 ? 0 : 2), my + i * 3, 2.5 + (p.pouchPuff > 0 ? 1 : 0), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
