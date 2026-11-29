// ============================================================
// 鹈鹕兄弟 —— 32 关关卡数据
// 主题结构与原版一致：x-1 地面关 / x-2 地下关 / x-3 水域关 / x-4 城堡关
// 1-1、1-2 逐格手敲还原经典点位，其余按原版关卡结构清单生成
// ============================================================
'use strict';

class LevelBuilder {
  constructor(cols, theme) {
    this.cols = cols; this.theme = theme;
    this.grid = [];
    for (let y = 0; y < ROWS; y++) this.grid.push(new Array(cols).fill(T.EMPTY));
    this.spawns = []; this.contents = {}; this.warps = [];
    this.flagX = null; this.castleX = null; this.boss = null; this.axe = null;
    this.swimLevel = false; this.waterLevel = false; this.waterLine = 0;
    this.start = { x: 3, y: GROUND_Y - 1 };
  }
  set(x, y, t) { if (y >= 0 && y < ROWS && x >= 0 && x < this.cols) this.grid[y][x] = t; }
  ground(x1, x2, top = GROUND_Y) { for (let x = x1; x <= x2; x++) for (let y = top; y < ROWS; y++) this.set(x, y, T.GROUND); }
  fill(x1, y1, x2, y2, t) { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) this.set(x, y, t); }
  row(x1, x2, y, t) { for (let x = x1; x <= x2; x++) this.set(x, y, t); }
  brick(x, y, n = 1) { for (let i = 0; i < n; i++) this.set(x + i, y, T.BRICK); }
  q(x, y, content = 'coin') { this.set(x, y, T.Q); this.contents[x + ',' + y] = content; }
  hblock(x, y, content = 'coin') { this.set(x, y, T.HBLOCK); this.contents[x + ',' + y] = content; }
  stone(x, y, n = 1) { for (let i = 0; i < n; i++) this.set(x + i, y, T.STONE); }
  stair(x, n, dir = 1) { // dir=1 向右升高
    for (let i = 0; i < n; i++) {
      const h = dir > 0 ? i + 1 : n - i;
      this.fill(x + i, GROUND_Y - h, x + i, GROUND_Y - 1, T.STONE);
    }
  }
  pipe(x, h, piranha = false) {
    const top = GROUND_Y - h;
    this.set(x, top, T.PIPE_TL); this.set(x + 1, top, T.PIPE_TR);
    for (let y = top + 1; y < GROUND_Y; y++) { this.set(x, y, T.PIPE_BL); this.set(x + 1, y, T.PIPE_BR); }
    if (piranha) this.spawns.push({ type: 'piranha', x, y: top, opts: { phase: (x * 37) % 180 } });
  }
  coin(x, y) { this.set(x, y, T.COIN); }
  coinRow(x1, x2, y) { for (let x = x1; x <= x2; x++) this.coin(x, y); }
  enemy(type, x, y, opts) { this.spawns.push({ type, x, y, opts }); }
  water(x1, y1, x2, y2) { this.fill(x1, y1, x2, y2, T.WATER); this.waterLevel = true; }
  lava(x1, x2, top = 13) { this.fill(x1, top, x2, 14, T.LAVA); }
  bridge(x1, x2, y) { this.row(x1, x2, y, T.BRIDGE); }
  ladder(x, y1, y2) { for (let y = y1; y <= y2; y++) this.set(x, y, T.LADDER); }
  warp(x, y, to) { this.warps.push({ x, y, to }); }
  build() {
    return {
      grid: this.grid, cols: this.cols, theme: this.theme,
      spawns: this.spawns, contents: this.contents, warps: this.warps,
      flagX: this.flagX, castleX: this.castleX, boss: this.boss, axe: this.axe,
      swimLevel: this.swimLevel, waterLevel: this.waterLevel, waterLine: this.waterLine,
      start: this.start, bgm: THEMES[this.theme].bgm,
    };
  }
}

// ---------- 1-1：逐格还原经典点位 ----------
function build1_1() {
  const b = new LevelBuilder(212, 'over');
  b.ground(0, 68); b.ground(70, 85); b.ground(87, 152); b.ground(154, 211);
  b.q(16, 9, 'coin');
  b.brick(20, 9); b.q(21, 9, 'fish'); b.brick(22, 9); b.q(23, 9, 'coin'); b.brick(24, 9);
  b.q(22, 5, 'coin');
  b.pipe(28, 2); b.pipe(38, 3); b.pipe(46, 4, true); b.pipe(57, 4);
  b.enemy('crab', 22, 12); b.enemy('crab', 40, 12);
  b.enemy('crab', 51, 12); b.enemy('crab', 52, 12);
  // 沟后砖块群
  b.brick(77, 9, 2); b.q(79, 9, 'coin');
  b.brick(80, 4, 8); b.coinRow(80, 87, 3);
  b.brick(91, 9, 3); b.q(94, 9, 'coin'); b.brick(95, 9);
  b.q(94, 5, 'coin'); b.brick(100, 5, 4); b.q(101, 5, 'coin');
  b.hblock(78, 9, 'egg'); // 隐藏 1-Up
  b.brick(106, 9, 3); b.brick(109, 5, 3); b.brick(112, 9, 2); b.q(112, 9, 'coin');
  b.enemy('crab', 97, 12); b.enemy('crab', 107, 12); b.enemy('crab', 108, 12);
  b.enemy('turtle', 80, 12); b.enemy('turtle', 114, 12);
  b.brick(118, 5, 2); b.brick(121, 9, 3); b.brick(124, 5, 3);
  b.brick(128, 5, 2); b.brick(128, 9, 2);
  b.enemy('turtle', 128, 12); b.enemy('turtle', 130, 12);
  b.enemy('crab', 131, 12); b.enemy('crab', 132, 12);
  // 终点阶梯 + 旗杆
  b.stair(134, 4, 1); b.stair(140, 4, -1);
  b.stair(148, 8, 1);
  b.flagX = 158; b.castleX = 162;
  return b.build();
}

// ---------- 1-2：地下金币房 + 秘密管道 ----------
function build1_2() {
  const b = new LevelBuilder(190, 'under');
  b.fill(0, 0, 189, 1, T.STONE);          // 天花板
  b.ground(0, 189);
  b.brick(16, 9, 4); b.q(20, 9, 'fish');
  b.enemy('crab', 17, 12); b.enemy('crab', 24, 12);
  b.enemy('crab', 30, 12); b.enemy('crab', 31, 12);
  b.brick(42, 9, 6); b.q(44, 5, 'coin'); b.q(46, 5, 'coin');
  b.brick(44, 5, 3);
  // 金币房（上通道）
  b.fill(56, 9, 70, 9, T.BRICK); b.fill(56, 5, 70, 5, T.STONE);
  b.coinRow(57, 69, 8); b.coinRow(57, 69, 6);
  b.fill(55, 6, 55, 8, T.STONE);
  // 下层通道
  b.enemy('turtle', 60, 12); b.enemy('crab', 75, 12);
  b.brick(84, 9, 2); b.brick(87, 9, 2); b.brick(90, 9, 2);
  b.enemy('crab', 92, 12); b.enemy('crab', 93, 12);
  b.coinRow(96, 104, 12);
  b.brick(110, 9, 4); b.q(112, 5, 'gfish');
  b.enemy('turtle', 118, 12);
  b.coinRow(124, 134, 12);
  b.enemy('crab', 128, 12); b.enemy('crab', 129, 12);
  b.stair(142, 4, 1);
  b.coinRow(150, 158, 9);
  b.enemy('turtle', 154, 12);
  // 出口管道 -> 秘密传送区（直达 4-1，同原版）
  b.pipe(164, 3);
  b.warp(164, GROUND_Y - 3, '4-1');
  b.flagX = 176; b.castleX = 180;
  return b.build();
}

// ---------- 模板：地面关（x-1） ----------
function buildOver(w, night) {
  const b = new LevelBuilder(200 + w * 4, night ? 'night' : 'over');
  const seg = 30 + w * 2;
  let x = 0;
  b.ground(0, 40);
  b.q(6, 9, 'coin'); b.brick(10, 9); b.q(11, 9, w === 1 ? 'fish' : 'coin'); b.brick(12, 9);
  b.enemy('crab', 14, 12);
  b.pipe(20, 2); b.pipe(30, 3, true);
  b.enemy('crab', 24, 12);
  // 沟壑群（随世界变宽）
  const gap = 2 + Math.min(2, Math.floor(w / 3));
  b.ground(43, 43 + seg); x = 43 + seg + 1;
  b.ground(x + gap, x + gap + seg); x = x + 2 * gap + seg;
  b.ground(x + gap + 1, x + gap + seg + 20);
  b.enemy('crab', 46, 12); b.enemy('turtle', 50, 12);
  b.brick(48, 9, 3); b.q(49, 9, 'coin'); b.q(49, 5, 'coin');
  b.pipe(58, 4, true); b.pipe(68, 2);
  b.enemy('turtle', 62, 12);
  const mid = 78 + w * 3;
  b.brick(mid, 9, 4); b.q(mid + 1, 9, 'fish'); b.q(mid + 2, 9, 'coin');
  b.brick(mid, 5, 6); b.coinRow(mid + 1, mid + 4, 4);
  b.enemy('crab', mid + 8, 12); b.enemy('crab', mid + 9, 12);
  if (w >= 3) b.enemy('turtle', mid + 14, 12);
  if (w >= 5) b.enemy('gull', mid + 10, 4);
  b.pipe(mid + 18, 3); b.pipe(mid + 26, 4, w >= 2);
  const mid2 = mid + 34;
  b.ground(mid2 - 4, mid2 + seg + 20);
  b.brick(mid2 + 4, 5, 8); b.coinRow(mid2 + 5, mid2 + 10, 4);
  b.enemy('turtle', mid2 + 6, 12); b.enemy('crab', mid2 + 12, 12);
  if (w >= 4) b.enemy('puffer', mid2 + 16, 12);
  if (w >= 6) { b.enemy('hamcrab', mid2 + 8, 4); b.brick(mid2 + 6, 6, 5); }
  const end = 176 + w * 4;
  b.ground(mid2 + seg + 17, end + 24);
  b.enemy('crab', end - 10, 12);
  b.stair(end, 5 + Math.floor(w / 2), 1);
  b.flagX = end + 12 + Math.floor(w / 2); b.castleX = b.flagX + 4;
  return b.build();
}

// ---------- 模板：地下关（x-2） ----------
function buildUnder(w) {
  const b = new LevelBuilder(188 + w * 2, 'under');
  b.fill(0, 0, b.cols - 1, 1, T.STONE);
  b.ground(0, b.cols - 1);
  b.brick(14, 9, 4); b.q(16, 9, w === 1 ? 'fish' : 'coin');
  b.enemy('crab', 18, 12); b.enemy('crab', 22, 12);
  // 金币房
  const r1 = 40 + w * 2;
  b.fill(r1, 9, r1 + 12, 9, T.BRICK); b.fill(r1, 5, r1 + 12, 5, T.STONE);
  b.coinRow(r1 + 1, r1 + 11, 8); b.coinRow(r1 + 1, r1 + 11, 6);
  b.fill(r1 - 1, 6, r1 - 1, 8, T.STONE);
  b.enemy('turtle', r1 + 6, 12);
  // 中层砖道
  const r2 = 70 + w * 3;
  b.brick(r2, 9, 8); b.q(r2 + 2, 9, 'coin'); b.q(r2 + 5, 9, 'gfish');
  b.coinRow(r2 + 1, r2 + 7, 8);
  b.enemy('crab', r2 + 10, 12); b.enemy('crab', r2 + 11, 12);
  if (w >= 3) b.enemy('puffer', r2 + 16, 12);
  // 地下水池
  if (w >= 2) {
    const wp = r2 + 20;
    b.water(wp, 10, wp + 10, 12); b.ground(wp, wp + 10, 13);
    b.coinRow(wp + 2, wp + 8, 11);
  }
  const r3 = 120 + w * 3;
  b.brick(r3, 5, 4); b.hblock(r3 + 2, 9, 'egg');
  b.coinRow(r3 + 6, r3 + 14, 12);
  b.enemy('turtle', r3 + 8, 12);
  if (w >= 4) b.enemy('gull', r3 + 10, 4);
  b.stair(156 + w * 2, 4, 1);
  b.coinRow(164 + w * 2, 170 + w * 2, 9);
  b.flagX = 176 + w * 2; b.castleX = b.flagX + 4;
  return b.build();
}

// ---------- 模板：水域关（x-3，游泳） ----------
function buildWater(w) {
  const b = new LevelBuilder(170 + w * 2, 'water');
  b.swimLevel = true; b.waterLine = 2 * TILE;
  b.water(0, 2, b.cols - 1, 12);
  b.ground(0, 24);
  b.start = { x: 2, y: GROUND_Y - 2 };
  b.enemy('fishfly', 18, 8, { fly: true });
  // 浮台链
  let x = 30;
  const n = 6 + w;
  for (let i = 0; i < n; i++) {
    const len = 3 + (i % 3), yy = 6 + (i % 3) * 2;
    b.stone(x, yy, len);
    if (i % 2 === 0) b.coinRow(x, x + len - 1, yy - 2);
    if (i % 3 === 1) b.enemy('crab', x + 1, yy - 1);
    if (i % 4 === 2) b.enemy('fishfly', x + len + 1, yy, { fly: true });
    x += len + 5 + Math.min(4, 2 + Math.floor(w / 2));
  }
  // 高塔补给
  b.stone(x, 4, 2); b.fill(x, 5, x + 1, 12, T.STONE); b.ground(x - 1, x + 6);
  b.q(x, 3, 'fish'); b.enemy('turtle', x + 3, 12);
  x += 10;
  b.coinRow(x, x + 6, 8);
  b.enemy('fishfly', x + 3, 6, { fly: true });
  b.stone(x + 10, 7, 4); b.stone(x + 18, 5, 4);
  b.enemy('crab', x + 11, 6);
  // 终点岛
  const end = x + 26;
  b.ground(end, b.cols - 1);
  b.water(end + 1, 2, b.cols - 1, 12);
  b.enemy('turtle', end + 6, 12);
  b.flagX = end + 12; b.castleX = b.flagX + 4;
  return b.build();
}

// ---------- 模板：城堡关（x-4） ----------
function buildCastle(w) {
  // 宽度按内容动态计算：起点32 + 岩浆坑群 + 火柱区28 + 吊桥与城堡段42
  const pits = 3 + Math.floor(w / 2);
  const b = new LevelBuilder(102 + pits * 20, 'castle');
  b.ground(0, 30);
  b.start = { x: 2, y: GROUND_Y - 2 };
  // 岩浆坑 + 石台（段落无缝衔接）
  let x = 32;
  for (let i = 0; i < 3 + Math.floor(w / 2); i++) {
    const e = (i % 2) * 2;
    b.lava(x, x + 3 + e);
    b.stone(x + 5 + e, 12, 3);
    b.ground(x + 8 + e, x + 15 + e);
    x += 16 + e;
  }
  // 火柱区
  b.ground(x, x + 26);
  for (let i = 0; i < 2 + Math.floor(w / 3); i++) {
    b.spawns.push({ type: 'firebar', x: x + 6 + i * 9, y: 9 });
  }
  b.enemy('puffer', x + 4, 12);
  if (w >= 4) b.enemy('hamcrab', x + 14, 10);
  b.coinRow(x + 2, x + 6, 11);
  x += 27;
  // 吊桥与海龙王（石阶上桥）
  b.ground(x - 1, x + 1);
  b.fill(x + 2, 12, x + 2, 12, T.STONE);
  b.fill(x + 3, 11, x + 3, 11, T.STONE);
  b.lava(x + 4, x + 30);
  b.bridge(x + 4, x + 30, 10);
  b.ground(x + 31, b.cols - 1);
  b.lava(x + 31, x + 34);
  b.boss = { bx0: x + 8, bx1: x + 22 };
  b.axe = { x: x + 30, y: 9 };
  b.castleX = x + 36;
  return b.build();
}

// ---------- 32 关总表 ----------
const LEVEL_BUILDERS = {
  '1-1': build1_1, '1-2': build1_2,
  '1-3': () => buildWater(1), '1-4': () => buildCastle(1),
  '2-1': () => buildOver(2, false), '2-2': () => buildUnder(2),
  '2-3': () => buildWater(2), '2-4': () => buildCastle(2),
  '3-1': () => buildOver(3, true), '3-2': () => buildUnder(3),
  '3-3': () => buildWater(3), '3-4': () => buildCastle(3),
  '4-1': () => buildOver(4, false), '4-2': () => buildUnder(4),
  '4-3': () => buildWater(4), '4-4': () => buildCastle(4),
  '5-1': () => buildOver(5, true), '5-2': () => buildUnder(5),
  '5-3': () => buildWater(5), '5-4': () => buildCastle(5),
  '6-1': () => buildOver(6, false), '6-2': () => buildUnder(6),
  '6-3': () => buildWater(6), '6-4': () => buildCastle(6),
  '7-1': () => buildOver(7, true), '7-2': () => buildUnder(7),
  '7-3': () => buildWater(7), '7-4': () => buildCastle(7),
  '8-1': () => buildOver(8, false), '8-2': () => buildUnder(8),
  '8-3': () => buildWater(8), '8-4': () => buildCastle(8),
};
const levelCache = {};
function getLevel(world, num) {
  const key = world + '-' + num;
  if (!levelCache[key]) levelCache[key] = LEVEL_BUILDERS[key]();
  return levelCache[key];
}
// 下一关（城堡通关后进入下一世界；8-4 通关进结局）
function nextLevel(world, num) {
  if (world === 8 && num === 4) return null;
  return num < 4 ? world + '-' + (num + 1) : (world + 1) + '-1';
}
