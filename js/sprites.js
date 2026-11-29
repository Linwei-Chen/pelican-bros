// ============================================================
// 鹈鹕兄弟 —— 程序化像素画
// 所有角色/敌人用点阵字符串定义，瓦片用 Canvas 指令绘制，
// 全部预渲染到离屏画布缓存，运行时只 drawImage。
// ============================================================
'use strict';

const Sprites = (() => {
  const cache = {};        // name -> canvas
  const themeTiles = {};   // themeName -> { tileId -> canvas }

  // 用点阵字符串生成画布
  function make(name, rows, map) {
    const w = rows[0].length, h = rows.length;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const c = (map || PAL)[rows[y][x]];
        if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
      }
    }
    cache[name] = cv;
    return cv;
  }
  // 复制并换色（金喉囊/受伤等形态复用同一张点阵）
  function recolor(name, newName, swaps) {
    const src = cache[name];
    const cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, cv.width, cv.height);
    const d = img.data;
    for (const [from, to] of swaps) {
      const fc = hexRGB(from), tc = hexRGB(to);
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] && d[i] === fc[0] && d[i + 1] === fc[1] && d[i + 2] === fc[2]) {
          d[i] = tc[0]; d[i + 1] = tc[1]; d[i + 2] = tc[2];
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    cache[newName] = cv;
  }
  function hexRGB(hex) {
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  }

  // ---------- 鹈鹕主角 ----------
  // 小鹈鹕 14x14（朝右）：白羽 + 大橙喉囊
  const SMALL_IDLE = [
    '....kkkk......',
    '..kkwwwwkk....',
    '.kwwwwwwwwk...',
    '.kwwkwwwwwooo.',
    '.kwwwwwwwoOOO.',
    '.kwwwwwwwoOOO.',
    '..kwwwwwwoOO..',
    '..kwwwwwwwoo..',
    '...kwwwwwwk...',
    '...kwkwwkwk...',
    '....kwwwwk....',
    '.....kkkk.....',
    '....oo..oo....',
    '...ooo..ooo...',
  ];
  const SMALL_RUN1 = SMALL_IDLE.slice(0, 12).concat([
    '...oo....oo...',
    '..ooo....ooo..',
  ]);
  const SMALL_RUN2 = SMALL_IDLE.slice(0, 12).concat([
    '.....oooooo...',
    '....oooooooo..',
  ]);
  const SMALL_JUMP = [
    '....kkkk......',
    '..kkwwwwkk....',
    '.kwwwwwwwwk...',
    '.kwwkwwwwwooo.',
    '.kwwwwwwwoOOO.',
    '.kwwwwwwwoOOO.',
    '..kwwwwwwoOO..',
    '.kwkwwwwwwoo.k',
    'kwwkwwwwwwkwwk',
    '.kwkwwwwwwk.wk',
    '....kwwwwk....',
    '.....kkkk.....',
    '....oo..oo....',
    '............oo',
  ];

  // 大鹈鹕 14x26
  const BIG_IDLE = [
    '....kkkk......',
    '..kkwwwwkk....',
    '.kwwwwwwwwk...',
    '.kwwkwwwwwwooo',
    '.kwwwwwwwooooO',
    '.kwwwwwwwoOOOO',
    '..kwwwwwwoOOO.',
    '..kwwwwwwwoo..',
    '...kwwwwwwk...',
    '...kwwwwwwk...',
    '..kwwwwwwwwk..',
    '.kwwwwwwwwwwk.',
    '.kwwkwwwwwkwk.',
    '.kwkwwwwwwkwk.',
    '.kwwkwwwwwkwk.',
    '.kwkwwwwwwkwk.',
    '.kwwkwwwwwkwk.',
    '.kwkwwwwwwkwk.',
    '.kwwkwwwwwkwk.',
    '.kwwwwwwwwwwk.',
    '.kwwwwwwwwwwk.',
    '..kwwwwwwwwk..',
    '...kwwwwwwk...',
    '....kkkkkk....',
    '....oo..oo....',
    '...ooo..ooo...',
  ];
  const BIG_RUN1 = BIG_IDLE.slice(0, 24).concat([
    '...oo....oo...',
    '..ooo....ooo..',
  ]);
  const BIG_RUN2 = BIG_IDLE.slice(0, 24).concat([
    '.....oooooo...',
    '....oooooooo..',
  ]);
  const BIG_JUMP = BIG_IDLE.slice(0, 12).concat([
    'kwwkwwwwwkwwk.',
    'kwwkwwwwwkwwk.',
    'kw.kwwwwwk.kwk',
    '...kwwwwwk....',
    '...kwwwwwk....',
    '...kwwwwwk....',
    '...kwwwwwk....',
    '...kwwwwwk....',
    '...kwwwwwk....',
    '....kkkkkk....',
    '....oo..oo....',
    '...........oo.',
  ]);
  // 滑翔：展翅 24x26（身体居中偏右，左翼展开）
  const BIG_GLIDE = [
    '..........kkkk......',
    '........kkwwwwkk....',
    '.......kwwwwwwwwk...',
    '...kk..kwwkwwwwwwooo',
    '.kwwwwkwkwwwwwooooO.',
    'kwwwwwwwkwwwwwoOOOO.',
    'kwwwwwwwkwwwwwwoOOO.',
    '.kwwwwkwkwwwwwwoo...',
    '...kk...kwwwwwwk....',
    '..........kwwwwk....',
    '.........kwwwwwwk...',
    '........kwwwwwwwwk..',
    '.......kwwwwwwwwwwk.',
    '......kwwkwwwwwkwk..',
    '.....kwwkwwwwwwwkwk.',
    '....kwwkwwwwwwwwwk..',
    '...kwwkwwwwwwwwwk...',
    '...kwkwwwwwwwwwwk...',
    '...kwwkwwwwwwwwwk...',
    '...kwwwwwwwwwwwwk...',
    '...kwwwwwwwwwwwwk...',
    '....kwwwwwwwwwwwk...',
    '.....kwwwwwwwwwwk...',
    '......kkkkkkkkkk....',
    '.......oo....oo.....',
    '......ooo....ooo....',
  ];
  // 俯冲：头朝下 14x24
  const BIG_DIVE = [
    '...kwwwwwwk...',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwkwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '..kwwwwwwwwk..',
    '...kwwwwwwk...',
    '...kwwwwwwk...',
    '...kwwwwwwk...',
    '...kwwwwwwk...',
    '....kwwwwk....',
    '....kwwwwk....',
    '.....kook.....',
    '.....kOOk.....',
    '......kOo.....',
  ];
  // 游泳：身体贴水、双翅上举
  const SWIM = [
    '...k....k.....',
    '...kw..kw.....',
    '..kwkkkwk.....',
    '.kwkwwwwkwk...',
    '.kwwkwwwwwooo.',
    '.kwwwwwwwoOOO.',
    '..kwwwwwwoOO..',
    '..kwwwwwwwoo..',
    '...kwwwwwwk...',
    '...kwkwwkwk...',
    '....kwwwwk....',
    '.....kkkk.....',
    '................',
    '................',
  ];

  // ---------- 敌人 ----------
  // 愤怒小螃蟹 14x12（对应栗子仔）
  const CRAB = [
    '..k......k....',
    '..kw....kw....',
    '.kkrk..krkk...',
    'kkrrrkkrrrkk..',
    'krrrrrrrrrrk..',
    'rRrrrrrrrrRr..',
    'rRrrrrrrrrRr..',
    'kkRrrrrrRkkk..',
    '.kkrkkkkrrk...',
    '..kk.kk.kk....',
    '.ok..ok..ok...',
    '.oo..oo..oo...',
  ];
  const CRAB_SQUASH = [
    '..............',
    '..............',
    '..............',
    '..kkkkkkkkkk..',
    '.krrrrrrrrrrk.',
    'kRrrrrrrrrrrRk',
    'kkrrrrrrrrrrkk',
    '.kkkkkkkkkkkk.',
  ];
  // 咬人龟 14x22（对应慢慢龟）：绿头 + 褐壳
  const TURTLE = [
    '....kkkk......',
    '...kmmmmk.....',
    '..kmwmwmmk....',
    '..kmmmmmmk....',
    '..kmmmmmmko...',
    '..kmMmmMmko...',
    '...kmmmmko....',
    '..kkkkkko.....',
    '.kkNNkkkk.....',
    'kNnnNnnNk.....',
    'NnnnnnnnNk....',
    'NnnnnnnnnNk...',
    'NnnnnnnnnnNk..',
    'NnnnnnnnnnNk..',
    'NnnnnnnnnnNk..',
    'NnnnnnnnnnNk..',
    'kNnnnnnnnNk...',
    '.kknnnnkk.....',
    '..kknnkk......',
    '..kkkkkk......',
    '..oo..oo......',
    '.ooo..ooo.....',
  ];
  // 龟壳 14x12
  const SHELL = [
    '....kkkk......',
    '..kkNNNNkk....',
    '.kNnnnnnnNk...',
    'kNnnNnnNnnNk..',
    'NnnnNnnNnnnN..',
    'NnnNnnnnnNnn..',
    'NnnnNnnNnnnN..',
    'NnnNnnnnnNnn..',
    'kNnnNnnNnnNk..',
    '.kNnnnnnnNk...',
    '..kkkkkkkk....',
    '..............',
  ];
  // 水管食人鱼 14x24（朝上，对应食人花）
  const PIRANHA = [
    '..kkkk..kkkk..',
    '.krrrrkkrrrrk.',
    'krrrrrrrrrrrrk',
    'krwrrrrrrrrwrk',
    'krwrwrrrwrrwrk',
    'kwkwkwkwkwkwkw',
    'krwrwrrrwrrwrk',
    'krrrrrrrrrrrrk',
    '.krrrrrrrrrrk.',
    '..krrrrrrrrk..',
    '...krrrrrrk...',
    '....krrrrk....',
    '....krrrrk....',
    '.....krrk.....',
    '.....krrk.....',
    '.....krrk.....',
    '.....krrk.....',
    '.....krrk.....',
    '.....krrk.....',
    '.....krrk.....',
    '.....krrk.....',
    '.....krrk.....',
    '.....krrk.....',
    '.....kkkk.....',
  ];
  // 飞鱼 16x14（对应飞行龟）
  const FISHFLY = [
    '.....kkkk.....',
    '...kkcccckk...',
    '..kcccccwcck..',
    '.kcccccwwcckk.',
    'kwccckcwcwcccO',
    'kwwcccccwcccOO',
    'kwcccccccccOO.',
    '.kcccccccccO..',
    '..kcccccccck..',
    '...kkcccckk...',
    '.....kkkk.....',
    '..............',
    '..............',
    '..............',
  ];
  // 扔海胆蟹兄弟 16x20（对应锤子兄弟）
  const HAMCRAB = [
    '..k........k..',
    '..kw......kw..',
    '..krk....krk..',
    '..krrk..krrk..',
    '.kkrrrkkrrrkk.',
    'krrrrrrrrrrrrk',
    'kRsrrrrrrrrsRk',
    'krrrrrrrrrrrrk',
    '.krrrrrrrrrrk.',
    '..kkrrrrrrkk..',
    '..krrrrrrrrk..',
    '..krrrrrrrrk..',
    '..krrrrrrrrk..',
    '..kkrrrrrrkk..',
    '...kkrrrrkk...',
    '....kkkkkk....',
    '...oo....oo...',
    '..ooo....ooo..',
    '..............',
    '..............',
  ];
  // 海胆 8x8
  const URCHIN = [
    '..k..k..',
    '..kkkk..',
    '.kkkkkk.',
    'kkkgkgkk',
    'kkkgkgkk',
    '.kkkkkk.',
    '..kkkk..',
    '..k..k..',
  ];
  // 海鸥 22x14（对应拉基图云，叼着鱼钩）
  const GULL = [
    '..........kkk.........',
    '........kkwwwkk.......',
    '.......kwwwkwwwk......',
    '......kwwwwwwwwwkkk...',
    '.....kwwwwwwwwwwwwwoo.',
    '....kwwwwwwwwwwwwwwoO.',
    '....kwwwwwwwwwwwwwk...',
    '...kwwwwwwwwwwwwwk....',
    '..kwwkwwwwwwwwwwwk....',
    '.kwwwwkwwwwwwwwk......',
    'kwwwwwwkwwwwwwk.......',
    '.kwwwwwkkwwwwk........',
    '..kkkkkkkkkk..........',
    '......................',
  ];
  const HOOK = [
    '..kk..',
    '..k...',
    '..k...',
    '..k...',
    '..k...',
    '..k...',
    '..k...',
    '..k...',
    '..k...',
    '..k...',
    '.kkk..',
    '.k.k..',
    'kk.k..',
    'k.kk..',
    '..kk..',
  ];
  // 刺豚 14x14（对应尖刺，不可踩）
  const PUFFER = [
    '..k..k..k..k..',
    '...k.kk.k.k...',
    '..kknnnnnnkk..',
    '.knnnnnnnnnnk.',
    'knnwnnnnnnwnnk',
    'knnwnnnnnnwnnk',
    'knnnnnnnnnnnnk',
    'knnnnnnnnnnnnk',
    'knnnnnnnnnnnnk',
    'knnnnnnnnnnnnk',
    '.knnnnnnnnnnk.',
    '..kknnnnnnkk..',
    '...k.kk.k.k...',
    '..k..k..k..k..',
  ];
  // 海龙王 40x36（对应库巴）
  const BOSS = [
    '................mmmmmm................',
    '..............mmMMMMMMmm..............',
    '.............mMMMMMMMMMMm.............',
    '............mMMwwwkMMMMMMm............',
    '...........mMwwwwwkMMMMMMMm...........',
    '...........mMwwwwwkMMMMMMMMm..........',
    '..........mMwwkwwwwkMMMMMMMMm.........',
    '..........mMwwwwwwwwkMMMMMMMMm........',
    '.........mMwwwwwwwwwwkMMMMMMMMm.......',
    '.........mMwwwwwwwwwwkMMMMMMMMMm......',
    '........mMwwwwwwwwwwwwkMMMMMMMMMMm....',
    '.......mMwwwwwyyyyyyyykMMMMMMMMMMMMm..',
    '......mMwwwwyyyyyyyyyykMMMMMMMMMMMMMm.',
    '.....mMwwwwyyyyyyyyyyykMMMMMMMMMMMMMm.',
    '....mMwwwwwyyyyyyyyyyyykMMMMMMMMMMMMm.',
    '...mMwwwwwyyyyyyyyyyyyykMMMMMMMMMMMm..',
    '..mMwwwwwyyyyyyyyyyyyyykMMMMMMMMMMm...',
    '..mMwwwwwyyyyyyyyyyyyyykMMMMMMMMMm....',
    '..mMwwwwwyyyyyyyyyyyyykMMMMMMMMMm.....',
    '..mMwwwwwyyyyyyyyyyyykMMMMMMMMMMm.....',
    '..mMwwwwwyyyyyyyyyykMMMMMMMMMMMMm.....',
    '..mMwwwwwyyyyyyyykMMMMMMMMMMMMMMm.....',
    '..mMwwwwwyyyyyykMMMMMMMMMMMMMMMMm.....',
    '..mMwwwwwyyyykMMMMMMMMMMMMMMMMMMm.....',
    '..mMwwwwwyykMMMMMMMMMMMMMMMMMMMMm.....',
    '..mMwwwwwkMMMMMMMMMMMMMMMMMMMMMMm.....',
    '..mMwwwwkMMMMMMMMMMMMMMMMMMMMMMMm.....',
    '..mMwwwkMMMMMMMMMMMMMMMMMMMMMMMMm.....',
    '..mMwwkMMMMMMMMMMMMMMMMMMMMMMMMMm.....',
    '..mMwkMMMMMMMMMMMMMMMMMMMMMMMMMMm.....',
    '..mMkMMMMMMMMMMMMMMMMMMMMMMMMMMMm.....',
    '..mmMMMMMMMMMMMMMMMMMMMMMMMMMMMMm.....',
    '..mmMMMMMMMMMMMMMMMMMMMMMMMMMMMMm.....',
    '...mmMMMMMMMMMMMMMMMMMMMMMMMMMMm......',
    '....oooooooooooooooooooooooooo........',
    '....oooooooooooooooooooooooooo........',
  ];
  // 火球 8x8
  const FIREBALL = [
    '..oooo..',
    '.ooyyyo.',
    'ooyyyyyo',
    'ooyyyyyo',
    'ooyyyyyo',
    'ooyyyyyo',
    '.ooyyyo.',
    '..oooo..',
  ];
  // 鹈鹕公主 14x26（白羽+粉冠+裙）
  const PRINCESS = [
    '....rrrr......',
    '....ryry......',
    '....rrrr......',
    '..kkwwwwkk....',
    '.kwwkwwwwwk...',
    '.kwwwwwwwwwk..',
    '.kwwwwwwwwwwk.',
    '..kwwwwwwwwwk.',
    '...kwwwwwwwk..',
    '...kwwwwwwwk..',
    '..kppppppppk..',
    '.kppppppppppk.',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    'kppppppppppppk',
    '.kkkkkkkkkkkk.',
  ];

  // ---------- 道具 ----------
  const FISH = [   // 小鱼（长大）14x10
    '..............',
    '..kk....kk....',
    '.kcccc..cck...',
    'kcwccccccckk..',
    'kccccccccwccO.',
    'kkcccccccccck.',
    '.kcccccccccck.',
    '..kkccccccck..',
    '....kkkkkkk...',
    '..............',
  ];
  const GFISH = FISH; // 同形状换色
  const FEATHER = [  // 白羽毛 12x16
    '..........k.',
    '.........kwk',
    '........kwkk',
    '.......kwkwk',
    '......kwkwkk',
    '.....kwkwkwk',
    '....kwkwkwkk',
    '...kwkwkwkwk',
    '..kwkwkwkwkk',
    '.kwkwkwkwkwk',
    'kwkwkwkwkwkk',
    'kwkwkwkwkwk.',
    '.kwkwkwkwkk.',
    '..kwkwkwkk..',
    '...kwkwkk...',
    '....kkkk....',
  ];
  const EGG = [    // 鹈鹕蛋 12x14
    '....kkkk....',
    '..kkwwwwkk..',
    '.kwwwwwwwwk.',
    'kwwwgwwwwwwk',
    'kwwwwwwwgwwk',
    'kwwgwwwwwwwk',
    'kwwwwwgwwwwk',
    'kwwwwwwwgwwk',
    'kwwgwwwwwwwk',
    'kwwwwwgwwwwk',
    'kwwwwwwwgwwk',
    '.kwwwwwwwwk.',
    '..kkwwwwkk..',
    '...kkkkkk...',
  ];
  const PEARL = [  // 珍珠 12x14
    '....kkkk....',
    '..kkcccckk..',
    '.kccccccwck.',
    '.kccccwccck.',
    'kcwcccccccck',
    'kcwwccccccck',
    'kcwwccccccck',
    'kcwcccccccck',
    '.kccccwccck.',
    '.kccccccwck.',
    '..kkcccckk..',
    '....kkkk....',
    '............',
    '............',
  ];

  function init() {
    make('p_small_idle', SMALL_IDLE);
    make('p_small_run1', SMALL_RUN1);
    make('p_small_run2', SMALL_RUN2);
    make('p_small_jump', SMALL_JUMP);
    make('p_big_idle', BIG_IDLE);
    make('p_big_run1', BIG_RUN1);
    make('p_big_run2', BIG_RUN2);
    make('p_big_jump', BIG_JUMP);
    make('p_big_glide', BIG_GLIDE);
    make('p_big_dive', BIG_DIVE);
    make('p_swim', SWIM);
    // 金喉囊形态：橙喉囊 -> 金
    for (const n of ['p_small_idle', 'p_small_run1', 'p_small_run2', 'p_small_jump',
      'p_big_idle', 'p_big_run1', 'p_big_run2', 'p_big_jump', 'p_big_glide', 'p_big_dive', 'p_swim']) {
      recolor(n, n + '_gold', [['#f89800', '#f8d878'], ['#b8560f', '#ac7c00']]);
    }

    make('crab', CRAB);
    make('crab_squash', CRAB_SQUASH);
    make('turtle', TURTLE);
    make('shell', SHELL);
    make('piranha', PIRANHA);
    make('fishfly', FISHFLY);
    make('hamcrab', HAMCRAB);
    make('urchin', URCHIN);
    make('gull', GULL);
    make('hook', HOOK);
    make('puffer', PUFFER);
    make('boss', BOSS);
    make('fireball', FIREBALL);
    make('princess', PRINCESS);
    make('fish', FISH);
    make('gfish', GFISH, { '.': null, 'k': '#000000', 'c': '#f8d878', 'w': '#ffffff', 'O': '#ac7c00' });
    make('feather', FEATHER);
    make('egg', EGG);
    make('pearl', PEARL);
    // 珍珠旋转帧（压扁）
    for (const [n, f] of [['pearl2', 0.7], ['pearl3', 0.4], ['pearl4', 0.7]]) {
      const src = cache.pearl, cv = document.createElement('canvas');
      cv.width = 12; cv.height = 14;
      cv.getContext('2d').drawImage(src, 0, 0, 12, 14, (12 - 12 * f) / 2, 0, 12 * f, 14);
      cache[n] = cv;
    }
    buildAllThemes();
  }

  // ---------- 瓦片（按主题预渲染） ----------
  function newTile() {
    const cv = document.createElement('canvas');
    cv.width = TILE; cv.height = TILE;
    return [cv, cv.getContext('2d')];
  }
  function buildAllThemes() {
    for (const th in THEMES) themeTiles[th] = buildTheme(THEMES[th]);
  }
  function buildTheme(t) {
    const m = {};
    // 地面
    {
      const [cv, c] = newTile();
      c.fillStyle = t.ground; c.fillRect(0, 0, 16, 16);
      c.fillStyle = t.groundHi;
      c.fillRect(0, 0, 16, 3);
      for (let x = 0; x < 16; x += 4) c.fillRect(x, 0, 2, 1);
      c.fillStyle = t.groundDark;
      c.fillRect(0, 3, 16, 1);
      c.fillRect(0, 8, 16, 1); c.fillRect(8, 3, 1, 5); c.fillRect(0, 13, 16, 1);
      c.fillRect(4, 9, 1, 4); c.fillRect(12, 9, 1, 4);
      m[T.GROUND] = cv;
    }
    // 砖块
    {
      const [cv, c] = newTile();
      c.fillStyle = t.brick; c.fillRect(0, 0, 16, 16);
      c.fillStyle = t.brickDark;
      c.fillRect(0, 0, 16, 1); c.fillRect(0, 7, 16, 1); c.fillRect(0, 15, 16, 1);
      c.fillRect(3, 1, 1, 6); c.fillRect(11, 1, 1, 6);
      c.fillRect(7, 8, 1, 7); c.fillRect(15, 8, 1, 7);
      c.fillStyle = t.brickHi;
      c.fillRect(0, 1, 16, 1); c.fillRect(0, 8, 16, 1);
      m[T.BRICK] = cv;
    }
    // 问号块
    {
      const [cv, c] = newTile();
      c.fillStyle = '#e8a060'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#ac7c00';
      c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16);
      c.fillRect(2, 2, 1, 1); c.fillRect(13, 2, 1, 1); c.fillRect(2, 13, 1, 1); c.fillRect(13, 13, 1, 1);
      c.fillStyle = '#f8d878'; c.fillRect(1, 1, 14, 1); c.fillRect(1, 1, 1, 14);
      c.fillStyle = '#000000';
      c.fillRect(6, 4, 4, 1); c.fillRect(9, 5, 1, 2); c.fillRect(7, 7, 2, 2); c.fillRect(7, 9, 2, 1);
      c.fillRect(7, 12, 2, 2);
      m[T.Q] = cv;
    }
    // 已用方块
    {
      const [cv, c] = newTile();
      c.fillStyle = t.stoneDark; c.fillRect(0, 0, 16, 16);
      c.fillStyle = t.stone; c.fillRect(1, 1, 14, 14);
      c.fillStyle = t.stoneDark;
      c.fillRect(2, 2, 1, 1); c.fillRect(13, 2, 1, 1); c.fillRect(2, 13, 1, 1); c.fillRect(13, 13, 1, 1);
      m[T.USED] = cv;
    }
    // 石砖
    {
      const [cv, c] = newTile();
      c.fillStyle = t.stone; c.fillRect(0, 0, 16, 16);
      c.fillStyle = t.stoneDark;
      c.fillRect(0, 0, 16, 1); c.fillRect(0, 7, 16, 1); c.fillRect(0, 15, 16, 1);
      c.fillRect(7, 1, 1, 6); c.fillRect(3, 8, 1, 7); c.fillRect(11, 8, 1, 7);
      c.fillStyle = t.groundHi; c.fillRect(0, 1, 16, 1); c.fillRect(0, 8, 16, 1);
      m[T.STONE] = cv;
    }
    // 水管四块
    {
      const [cv, c] = newTile(); // TL
      c.fillStyle = t.pipe; c.fillRect(0, 0, 16, 16);
      c.fillStyle = t.pipeDark; c.fillRect(0, 0, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(0, 15, 16, 1);
      c.fillStyle = t.pipeHi; c.fillRect(3, 1, 4, 14); c.fillRect(0, 1, 16, 3);
      c.fillStyle = t.pipeDark; c.fillRect(0, 4, 16, 1);
      m[T.PIPE_TL] = cv;
      const [cv2, c2] = newTile(); // TR
      c2.fillStyle = t.pipe; c2.fillRect(0, 0, 16, 16);
      c2.fillStyle = t.pipeDark; c2.fillRect(0, 0, 16, 1); c2.fillRect(15, 0, 1, 16); c2.fillRect(0, 15, 16, 1);
      c2.fillStyle = t.pipeHi; c2.fillRect(0, 1, 16, 3);
      c2.fillStyle = t.pipeDark; c2.fillRect(0, 4, 16, 1);
      m[T.PIPE_TR] = cv2;
      const [cv3, c3] = newTile(); // BL
      c3.fillStyle = t.pipe; c3.fillRect(0, 0, 16, 16);
      c3.fillStyle = t.pipeDark; c3.fillRect(0, 0, 1, 16);
      c3.fillStyle = t.pipeHi; c3.fillRect(3, 0, 4, 16);
      m[T.PIPE_BL] = cv3;
      const [cv4, c4] = newTile(); // BR
      c4.fillStyle = t.pipe; c4.fillRect(0, 0, 16, 16);
      c4.fillStyle = t.pipeDark; c4.fillRect(15, 0, 1, 16);
      m[T.PIPE_BR] = cv4;
    }
    // 水（半透明波）
    {
      const [cv, c] = newTile();
      c.fillStyle = 'rgba(20,80,220,0.5)'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = 'rgba(140,210,255,0.35)';
      c.fillRect(1, 3, 6, 1); c.fillRect(9, 9, 6, 1);
      m[T.WATER] = cv;
    }
    // 岩浆（动画两帧在外层处理，这里静态）
    {
      const [cv, c] = newTile();
      c.fillStyle = '#f83800'; c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#f8b800';
      c.fillRect(0, 0, 16, 2); c.fillRect(3, 2, 2, 2); c.fillRect(11, 2, 2, 2);
      c.fillStyle = '#d82800'; c.fillRect(0, 8, 16, 1);
      m[T.LAVA] = cv;
    }
    // 吊桥木板
    {
      const [cv, c] = newTile();
      c.fillStyle = '#ac7c00'; c.fillRect(0, 0, 16, 6);
      c.fillStyle = '#502800'; c.fillRect(0, 6, 16, 1); c.fillRect(7, 0, 1, 6);
      c.fillStyle = '#e8a060'; c.fillRect(0, 0, 16, 1);
      m[T.BRIDGE] = cv;
    }
    // 半砖柱
    {
      const [cv, c] = newTile();
      c.fillStyle = t.stone; c.fillRect(0, 8, 16, 8);
      c.fillStyle = t.stoneDark; c.fillRect(0, 8, 16, 1); c.fillRect(0, 15, 16, 1);
      m[T.HALF] = cv;
    }
    // 城堡墙
    {
      const [cv, c] = newTile();
      c.fillStyle = t.stone; c.fillRect(0, 0, 16, 16);
      c.fillStyle = t.stoneDark;
      c.fillRect(0, 0, 16, 1); c.fillRect(0, 8, 16, 1); c.fillRect(0, 15, 16, 1);
      c.fillRect(7, 1, 1, 7); c.fillRect(3, 9, 1, 6); c.fillRect(11, 9, 1, 6);
      m[T.CASTLE] = cv;
    }
    // 梯子
    {
      const [cv, c] = newTile();
      c.fillStyle = '#ac7c00';
      c.fillRect(2, 0, 2, 16); c.fillRect(12, 0, 2, 16);
      c.fillRect(2, 3, 12, 2); c.fillRect(2, 11, 12, 2);
      m[T.LADDER] = cv;
      m[T.VINE] = cv;
    }
    return m;
  }

  // ---------- 绘制辅助 ----------
  function draw(ctx, name, x, y, flip) {
    const cv = cache[name];
    if (!cv) return;
    x = Math.round(x); y = Math.round(y);
    if (flip) {
      ctx.save(); ctx.translate(x + cv.width, y); ctx.scale(-1, 1);
      ctx.drawImage(cv, 0, 0); ctx.restore();
    } else ctx.drawImage(cv, x, y);
  }
  function size(name) { const cv = cache[name]; return cv ? [cv.width, cv.height] : [0, 0]; }
  function drawTile(ctx, theme, id, x, y) {
    const cv = themeTiles[theme][id];
    if (cv) ctx.drawImage(cv, x, y);
  }
  // 城堡装饰（程序绘制，宽 5 瓦高 5 瓦）
  function drawCastle(ctx, theme, x, y) {
    const t = THEMES[theme];
    const c = ctx;
    c.fillStyle = t.stone;
    c.fillRect(x, y + 16, 80, 64);
    c.fillStyle = t.stoneDark;
    for (let i = 0; i < 5; i++) c.fillRect(x + i * 16 + 4, y + 8, 8, 8);
    c.fillRect(x + 24, y, 32, 16);
    for (let i = 0; i < 2; i++) c.fillRect(x + 28 + i * 16, y - 8, 8, 8);
    c.fillStyle = '#000000';
    c.fillRect(x + 32, y + 48, 16, 32);
    c.fillRect(x + 12, y + 28, 8, 8); c.fillRect(x + 60, y + 28, 8, 8);
    c.fillRect(x + 36, y + 24, 8, 8);
  }
  // 旗杆 + 鹈鹕旗
  function drawFlagpole(ctx, theme, px, topY, botY, flagY) {
    ctx.fillStyle = '#888888';
    ctx.fillRect(px, topY, 2, botY - topY);
    ctx.fillStyle = '#00a844';
    ctx.fillRect(px - 2, topY - 2, 6, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 14, flagY, 12, 9);
    ctx.fillStyle = '#f89800';
    ctx.fillRect(px - 11, flagY + 2, 6, 5);
    ctx.fillStyle = '#000000';
    ctx.fillRect(px - 9, flagY + 4, 1, 1);
  }
  // 背景山丘/灌木/云（程序生成，按种子）
  function drawHill(ctx, theme, x, y, big) {
    const t = THEMES[theme];
    const h = big ? 48 : 24, w = big ? 80 : 48;
    ctx.fillStyle = t.hill;
    for (let i = 0; i < h; i++) { // 顶尖底宽的三角形山丘（i=0 为顶行）
      const hw = Math.max(1, Math.floor(w / 2 * (i + 1) / h));
      ctx.fillRect(x + w / 2 - hw, y + i, hw * 2, 1);
    }
    ctx.fillStyle = t.hillDark; // 山脚下的"脸"
    ctx.fillRect(x + w / 2 - 2, y + h - 6, 1, 3); ctx.fillRect(x + w / 2 + 1, y + h - 6, 1, 3);
    ctx.fillRect(x + w / 2 - 3, y + h - 3, 7, 1);
  }
  function drawBush(ctx, theme, x, y) {
    ctx.fillStyle = THEMES[theme].bush;
    ctx.fillRect(x + 2, y + 4, 40, 8);
    ctx.fillRect(x + 8, y, 10, 6); ctx.fillRect(x + 22, y - 2, 10, 8);
  }
  function drawCloud(ctx, theme, x, y) {
    ctx.fillStyle = THEMES[theme].cloud;
    ctx.fillRect(x, y + 4, 32, 8);
    ctx.fillRect(x + 6, y, 8, 6); ctx.fillRect(x + 16, y + 2, 8, 4);
  }

  return { init, draw, size, drawTile, drawCastle, drawFlagpole, drawHill, drawBush, drawCloud, cache };
})();
