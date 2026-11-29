// ============================================================
// 鹈鹕兄弟 —— 常量与全局配置
// 参考 NES 超级马里奥兄弟：16px 瓦片、256x240 视口、60fps
// ============================================================
'use strict';

const TILE = 16;          // 瓦片边长（像素）
const VIEW_W = 256;       // 视口宽（NES 原生）
const VIEW_H = 240;       // 视口高
const SCALE = 3;          // 显示放大倍数
const ROWS = 15;          // 关卡行数（0 顶部 .. 14 底部）
const GROUND_Y = 13;      // 地面顶行号（13、14 两行为地）
const FPS = 60;

// ---------- 瓦片类型 ----------
const T = {
  EMPTY: 0,
  GROUND: 1,   // 地面（带草皮/主题顶面）
  BRICK: 2,    // 砖块（可顶碎）
  Q: 3,        // 问号块（可顶出道具）
  USED: 4,     // 已顶过的方块
  STONE: 5,    // 坚硬石块/阶梯
  PIPE_TL: 6, PIPE_TR: 7, PIPE_BL: 8, PIPE_BR: 9,
  WATER: 10,   // 水（非实心，视觉）
  LAVA: 11,    // 岩浆（致命）
  BRIDGE: 12,  // 吊桥木板（实心）
  COIN: 13,    // 珍珠（可拾取，非实心）
  HBLOCK: 14,  // 隐形方块（顶到才现形，之后实心）
  HALF: 16,    // 半砖（城堡装饰用实心小柱）
  CASTLE: 17,  // 城堡墙（实心，视觉）
  LADDER: 18,  // 梯子（非实心，攀爬）
  VINE: 19,    // 藤蔓（攀爬，视觉近似梯子）
};
// 实心瓦片集合
const SOLID = new Set([T.GROUND, T.BRICK, T.Q, T.USED, T.STONE,
  T.PIPE_TL, T.PIPE_TR, T.PIPE_BL, T.PIPE_BR, T.BRIDGE, T.HBLOCK, T.CASTLE, T.HALF]);
// 可被顶碎/顶动的瓦片
const BUMPABLE = new Set([T.BRICK, T.Q, T.HBLOCK]);

// ---------- 主题配色 ----------
const THEMES = {
  over:    { sky: '#5c94fc', ground: '#c84c0c', groundHi: '#fc9838', groundDark: '#7c1800',
             brick: '#c84c0c', brickHi: '#fc9838', brickDark: '#7c1800', stone: '#e8a060',
             stoneDark: '#ac7c00', hill: '#00a800', hillDark: '#007000', bush: '#00c800',
             cloud: '#ffffff', pipe: '#00a800', pipeDark: '#007000', pipeHi: '#58d854',
             bgm: 'over' },
  night:   { sky: '#000000', ground: '#c84c0c', groundHi: '#fc9838', groundDark: '#7c1800',
             brick: '#c84c0c', brickHi: '#fc9838', brickDark: '#7c1800', stone: '#e8a060',
             stoneDark: '#ac7c00', hill: '#006800', hillDark: '#004000', bush: '#008000',
             cloud: '#9d9d9d', pipe: '#00a800', pipeDark: '#007000', pipeHi: '#58d854',
             bgm: 'over', stars: true },
  under:   { sky: '#000000', ground: '#009090', groundHi: '#54e8e8', groundDark: '#005858',
             brick: '#009090', brickHi: '#54e8e8', brickDark: '#005858', stone: '#9090ff',
             stoneDark: '#3030a0', hill: '#006060', hillDark: '#004040', bush: '#007070',
             cloud: '#303030', pipe: '#00a800', pipeDark: '#007000', pipeHi: '#58d854',
             bgm: 'under' },
  water:   { sky: '#0058f8', ground: '#c84c0c', groundHi: '#fc9838', groundDark: '#7c1800',
             brick: '#c84c0c', brickHi: '#fc9838', brickDark: '#7c1800', stone: '#e8a060',
             stoneDark: '#ac7c00', hill: '#00a800', hillDark: '#007000', bush: '#00c800',
             cloud: '#ffffff', pipe: '#00a800', pipeDark: '#007000', pipeHi: '#58d854',
             bgm: 'water', waterTint: true },
  castle:  { sky: '#000000', ground: '#9d9d9d', groundHi: '#e0e0e0', groundDark: '#545454',
             brick: '#9d9d9d', brickHi: '#e0e0e0', brickDark: '#545454', stone: '#c0c0c0',
             stoneDark: '#606060', hill: '#404040', hillDark: '#202020', bush: '#404040',
             cloud: '#202020', pipe: '#00a800', pipeDark: '#007000', pipeHi: '#58d854',
             bgm: 'castle' },
};

// ---------- 物理参数（像素/帧，60fps） ----------
const PHYS = {
  ACCEL: 0.115,          // 地面加速度
  RUN_ACCEL: 0.16,       // 跑动加速度
  FRICTION: 0.16,        // 松键摩擦减速度
  MAX_WALK: 1.75,        // 走最大速度
  MAX_RUN: 3.05,         // 跑最大速度
  AIR_ACCEL: 0.11,       // 空中加速度
  GRAVITY: 0.36,         // 常规重力
  GRAVITY_HOLD: 0.155,   // 按住跳键时的上升重力（可变跳高）
  JUMP_VEL: 6.6,         // 起跳初速（小，player.js 中取负）
  JUMP_VEL_BIG: 7.0,     // 起跳初速（大）
  JUMP_VX_KEEP: 0.92,    // 起跳保留水平速度系数（弹坑跳感）
  MAX_FALL: 6.2,         // 最大下落速度
  GLIDE_FALL: 0.85,      // 滑翔下落速度
  GLIDE_PUSH: 0.06,      // 滑翔前推加速度
  GLIDE_MAX_VX: 3.6,     // 滑翔最大水平速度
  DIVE_VEL: 6.8,         // 俯冲速度
  SWIM_GRAV: 0.14,       // 水中重力
  SWIM_FLAP: -3.1,       // 划水升速
  SWIM_MAX_FALL: 2.2,    // 水中最大下沉
  STAR_SPEED: 3.9,       // 无敌冲刺最大速度
};

// ---------- 游戏数值 ----------
const GAME = {
  START_LIVES: 3,
  LEVEL_TIME: 400,
  TIME_TICK: 24,         // 每 24 帧减 1 秒
  PEARL_1UP: 100,
  POUCH_MAX: 3,          // 喉囊容量
  STAR_TIME: 620,        // 无敌帧数
  HURT_INV: 120,         // 受伤后无敌帧
  SCORE: { STOMP: 100, SHELL_KILL: 200, SPIT_KILL: 200, DIVE_KILL: 300,
           COIN: 200, FISH: 1000, GOLDEN: 1000, FEATHER: 1000, EGG: 1000,
           FLAG: [100, 200, 400, 500, 800], BOSS: 5000 },
};

// ---------- 调色板（NES 风格） ----------
const PAL = {
  '.': null, // 透明
  'w': '#ffffff', 'W': '#e0e0e0', 'g': '#9d9d9d', 'G': '#545454',
  'k': '#000000', 'o': '#f89800', 'O': '#b8560f', 'r': '#d82800', 'R': '#8c1000',
  'y': '#f8d878', 'Y': '#ac7c00', 'b': '#0058f8', 'B': '#0000a8',
  'c': '#20c8f8', 'C': '#0078f8', 'n': '#8c4a00', 'N': '#502800',
  'm': '#00a844', 'M': '#005000', 'p': '#fc9838', 's': '#e85820',
  'e': '#f8b800', // 眼睛高光/喙亮
};

// ---------- 输入 ----------
const keys = {};           // 当前按住
const keysPressed = {};    // 本帧刚按下
window.addEventListener('keydown', (e) => {
  const k = normKey(e);
  if (k) {
    if (!keys[k]) keysPressed[k] = true;
    keys[k] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => {
  const k = normKey(e);
  if (k) keys[k] = false;
});
function normKey(e) {
  switch (e.code) {
    case 'ArrowLeft': case 'KeyA': return 'left';
    case 'ArrowRight': case 'KeyD': return 'right';
    case 'ArrowDown': case 'KeyS': return 'down';
    case 'ArrowUp': case 'KeyW': return 'up';
    case 'Space': return 'jump';
    case 'KeyX': case 'KeyJ': return 'attack';
    case 'KeyZ': case 'ShiftLeft': case 'ShiftRight': case 'KeyK': return 'run';
    case 'Enter': case 'KeyP': return 'start';
    case 'KeyM': return 'mute';
    default: return null;
  }
}
function flushInput() { for (const k in keysPressed) delete keysPressed[k]; }
// 窗口失焦时清空按键，防止切窗口丢 keyup 导致方向键"卡住"
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// ---------- 调试参数：?level=1-1 跳关，?debug=1 显示信息 ----------
const QS = new URLSearchParams(location.search);
const DEBUG = QS.get('debug') === '1';
const START_LEVEL = QS.get('level'); // 如 "5-2"

// ---------- 工具 ----------
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
