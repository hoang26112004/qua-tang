/* banh.js — Banh Sinh Nhat Neon canvas renderer (window.CakeFX) */
(function (global) {
  'use strict';

  /* ---- Constants, Palettes & Quality Levels ---- */
  var TWO_PI = Math.PI * 2, HALF_PI = Math.PI * 0.5, K_FLAT = 0.26, SEED = 20251225;
  var MAX_SPARKS = 512, MAX_SMOKE = 128, MAX_CONFETTI = 170, MAX_ROCKETS = 8;

  var PALETTES = {
    hong: { bgTop: '#07040f', bgMid: '#140a26', glow: '255,95,210', c1: '#ff5fd2', c2: '#b38bff', c3: '#7ae8ff', c4: '#ffd36e', rim: '#ff9be6', body: '255,95,210', frost: '#ffd9f3', flame: '#ffcf7a' },
    xanh: { bgTop: '#020a12', bgMid: '#071a2c', glow: '90,200,255', c1: '#5ee6ff', c2: '#7d9bff', c3: '#b6fff1', c4: '#ffe08a', rim: '#a6f1ff', body: '80,210,255', frost: '#e2fbff', flame: '#ffd88a' },
    vang: { bgTop: '#0d0703', bgMid: '#201006', glow: '255,170,80', c1: '#ffb347', c2: '#ff7a59', c3: '#fff0b3', c4: '#ff9ad5', rim: '#ffd59a', body: '255,170,70', frost: '#fff1d6', flame: '#ffd27a' }
  };

  var LEVELS = {
    high: { name: 'high', dprMax: 2,   glitter: 1300, stars: 200, bokeh: 24, balloons: 7, motes: 60, confetti: 170, sparks: 90, fireworks: 4, ref: 2, glowPasses: 3, swPlate: 260, swCandle: 240, swDust: 360, swTrail: 1, inSparks: 12 },
    mid:  { name: 'mid',  dprMax: 1.5, glitter: 800,  stars: 140, bokeh: 16, balloons: 5, motes: 40, confetti: 110, sparks: 60, fireworks: 3, ref: 3, glowPasses: 3, swPlate: 170, swCandle: 160, swDust: 220, swTrail: 1, inSparks: 8 },
    low:  { name: 'low',  dprMax: 1,   glitter: 380,  stars: 80,  bokeh: 9,  balloons: 3, motes: 20, confetti: 60,  sparks: 36, fireworks: 2, ref: 0, glowPasses: 2, swPlate: 80,  swCandle: 90,  swDust: 90,  swTrail: 0, inSparks: 5 }
  };

  // Màn mở đầu "hạt sáng hội tụ" (giây, tính từ lúc bấm Mở quà): hạt sáng rải khắp màn hình, bị hút vào
  // thành cơn lốc quanh chỗ đặt bánh, rồi từng nhóm hạt xoắn ốc đáp xuống ghép thành đĩa, 3 tầng bánh và số tuổi.
  var PHASES = [
    { name: 'swirl', t0: 0.30 }, { name: 'plate', t0: 1.55 }, { name: 'tier1', t0: 2.25 },
    { name: 'tier2', t0: 2.95 }, { name: 'tier3', t0: 3.60 }, { name: 'frosting', t0: 5.20 },
    { name: 'decor', t0: 5.50 }, { name: 'candles', t0: 5.55 }, { name: 'flames', t0: 7.30 }
  ];
  var CONV_SPAN = 0.60, CONV_DC0 = 0.75, CONV_DC1 = 0.95; // hạt bắt đầu đáp trong c0..c0+SPAN, mỗi hạt bay DC0..DC1 giây
  var FROST_T0 = 5.20, DECOR_T0 = 5.50, CANDLE_C0 = 5.55, FLAME_T0 = 7.30, FLAME_STEP = 0.22;
  var RELIGHT_LEAD = 0.40, RELIGHT_STEP = 0.18;          // thắp lại: tia sáng bay vào bấc trước rồi lửa mới bùng
  var CANDLE_LOCK = CANDLE_C0 + CONV_SPAN + CONV_DC1;   // lúc số tuổi ghép xong (7.10)
  var SW_END = CANDLE_LOCK + 0.55;                      // sau mốc này không còn hạt nào bay

  var PLATE_DEF = { R: 1.22, y0: 0.02, y1: 0.07, c0: 1.55, beads: 14 };
  var FLAME_H = 0.155; // chiều cao ngọn lửa (đơn vị bánh)
  var TIER_DEFS = [
    { R: 1.00, y0: 0.07, y1: 0.51, c0: 2.25, pearls: 18, sprinkles: 28, ledN: 3.0, bulbs: 16, drips: 11, dripScale: 1.00 },
    { R: 0.74, y0: 0.51, y1: 0.89, c0: 2.95, pearls: 14, sprinkles: 20, ledN: 2.5, bulbs: 12, drips: 9,  dripScale: 0.85 },
    { R: 0.50, y0: 0.89, y1: 1.21, c0: 3.60, pearls: 10, sprinkles: 14, ledN: 2.0, bulbs: 9,  drips: 7,  dripScale: 0.70 }
  ];
  // lock = lúc phần đó ghép xong (hạt cuối cùng đáp xuống): viền lóe sáng và một vòng sáng lan ra
  PLATE_DEF.lock = PLATE_DEF.c0 + CONV_SPAN + CONV_DC1;
  for (var tdI = 0; tdI < TIER_DEFS.length; tdI++) TIER_DEFS[tdI].lock = TIER_DEFS[tdI].c0 + CONV_SPAN + CONV_DC1;

  /* ---- Math, Seeded PRNG & Color Helpers ---- */
  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smoothstep(e0, e1, x) { var t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }
  function easeOutCubic(x) { var t = 1 - clamp01(x); return 1 - t * t * t; }
  function easeOutBack(x) { var t = clamp01(x) - 1; return 1 + 2.70158 * t * t * t + 1.70158 * t * t; }
  function easeInOutCubic(x) { var t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) * 0.5; }
  function hexToRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function hexRgba(h, a) { var c = hexToRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mixWhite(h, m) {
    var c = hexToRgb(h);
    return 'rgb(' + Math.round(c[0] + (255 - c[0]) * m) + ',' + Math.round(c[1] + (255 - c[1]) * m) + ',' + Math.round(c[2] + (255 - c[2]) * m) + ')';
  }
  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  /* ---- Runtime State & Reusable Buffers ---- */
  var canvas = null, ctx = null, initialized = false, calm = false;
  var palName = 'hong', pal = PALETTES.hong;
  var palColors = [pal.c1, pal.c2, pal.c3, pal.c4, '#ffffff'];
  var rimCore = mixWhite(pal.rim, 0.35), c2Core = mixWhite(pal.c2, 0.35);
  var level = LEVELS.high, qualityLocked = false, ageDigits = '';

  var state = 'idle', Tg = 0, T = 0, lastTime = 0, rafId = 0, resizeRaf = 0, frameNo = 0;
  var phaseEmittedIdx = 0, ema = 16.67, graceElapsed = 0, perfFrames = 0, badCount = 0;
  var W = 1, H = 1, dpr = 1, portrait = false, cx = 0, floorY = 0, S = 100, u = 60;
  var bottomReserve = 0;
  var cakeTopY = 0, flameTopY = 0, cakeLeft = 0, cakeRight = 0;

  var wind = 0, windTarget = 0, blowElapsed = 0, blowOrder = [];
  var relighting = false, relightElapsed = 0;
  var inSparksDone = false, shockAt = -1, shockBig = false; // tia sáng bay vào bấc; vòng sáng khi bánh hoàn thành
  var celebDelayTimer = -1, celebActive = false, celebT = 0, celebBlinkLeft = 0, celebConfettiSpawned = 0;
  var calmSmoke = false, calmCeleb = false, calmTimers = [];

  var listeners = {};
  function emit(name, arg) {
    var list = listeners[name];
    if (!list) return;
    for (var i = 0; i < list.length; i++) { try { list[i](arg); } catch (e) {} }
  }

  var bufX = new Float32Array(256), bufY = new Float32Array(256);
  var projOut = { x: 0, y: 0 };
  function proj(R, th, y) {
    projOut.x = cx + R * u * Math.cos(th);
    projOut.y = floorY - y * u + R * u * K_FLAT * Math.sin(th);
    return projOut;
  }

  /* ---- Cached Offscreen Canvases, Gradients & Sprites ---- */
  var bgCanvas = null, refCanvas = null, refCtx = null, refMaskGrad = null, refReady = false, refW = 1, refH = 1, refCapH = 1;
  var floorLineGrad = null, plateBodyGrad = null, tierBodyGrads = [null, null, null], tierFrostGrads = [null, null, null];
  var sprStar = null, sprSmoke = null, sprFloorGlow = null, sprWarmGlow = null, sprFlameGlow = null, sprFlameBody = null;
  var sprBokeh = [null, null, null], sprGlow32 = [null, null, null, null, null], sprGlow64 = [null, null, null, null, null];
  var sprBalloons = [null, null, null, null], sprSprinkles = [null, null, null, null], sprPlainCandles = [null, null];
  var spriteDpr = 0, spritePal = '';

  /* ---- Static Scene Data (Allocated Once for High) ---- */
  var NS = LEVELS.high.stars, NBK = LEVELS.high.bokeh, NBL = LEVELS.high.balloons, NM = LEVELS.high.motes;
  var starNx = new Float32Array(NS), starNy = new Float32Array(NS), starSize = new Float32Array(NS);
  var starAlpha = new Float32Array(NS), starSpeed = new Float32Array(NS), starPhase = new Float32Array(NS);

  var bokehNx = new Float32Array(NBK), bokehNy = new Float32Array(NBK), bokehR = new Float32Array(NBK);
  var bokehAlpha = new Float32Array(NBK), bokehVx = new Float32Array(NBK), bokehVy = new Float32Array(NBK);
  var bokehCol = new Uint8Array(NBK);

  var balNx = new Float32Array(NBL), balNy = new Float32Array(NBL), balVy = new Float32Array(NBL);
  var balScale = new Float32Array(NBL), balPhase = new Float32Array(NBL), balCol = new Uint8Array(NBL);

  var moteOx = new Float32Array(NM), moteOy = new Float32Array(NM), moteVy = new Float32Array(NM);
  var moteSize = new Float32Array(NM), moteSpeed = new Float32Array(NM), motePhase = new Float32Array(NM);
  var moteCol = new Uint8Array(NM);

  var tierGlitter = [null, null, null], tierSprinkles = [null, null, null], tierDrips = [null, null, null];
  var tierGlitterCount = [0, 0, 0];
  var candles = [];

  /* ---- Dynamic Particle Pools (Zero Per-Frame Alloc) ---- */
  var spActive = new Uint8Array(MAX_SPARKS), spCol = new Uint8Array(MAX_SPARKS), spTrail = new Uint8Array(MAX_SPARKS);
  var spX = new Float32Array(MAX_SPARKS), spY = new Float32Array(MAX_SPARKS), spPx = new Float32Array(MAX_SPARKS), spPy = new Float32Array(MAX_SPARKS);
  var spVx = new Float32Array(MAX_SPARKS), spVy = new Float32Array(MAX_SPARKS), spLife = new Float32Array(MAX_SPARKS), spMaxLife = new Float32Array(MAX_SPARKS);
  var spSize = new Float32Array(MAX_SPARKS), spGrav = new Float32Array(MAX_SPARKS), spDrag = new Float32Array(MAX_SPARKS);
  var spIn = new Uint8Array(MAX_SPARKS); // 1 = tia sáng bay vào bấc nến (càng tới gần càng sáng)
  var spCursor = 0;

  var smActive = new Uint8Array(MAX_SMOKE), smX = new Float32Array(MAX_SMOKE), smY = new Float32Array(MAX_SMOKE);
  var smVy = new Float32Array(MAX_SMOKE), smAge = new Float32Array(MAX_SMOKE), smDelay = new Float32Array(MAX_SMOKE);
  var smPhase = new Float32Array(MAX_SMOKE), smAmp = new Float32Array(MAX_SMOKE), smCursor = 0;

  var cfActive = new Uint8Array(MAX_CONFETTI), cfCol = new Uint8Array(MAX_CONFETTI);
  var cfX = new Float32Array(MAX_CONFETTI), cfY = new Float32Array(MAX_CONFETTI), cfVy = new Float32Array(MAX_CONFETTI);
  var cfSwayAmp = new Float32Array(MAX_CONFETTI), cfSwayFreq = new Float32Array(MAX_CONFETTI), cfPhase = new Float32Array(MAX_CONFETTI);
  var cfAngle = new Float32Array(MAX_CONFETTI), cfSpin = new Float32Array(MAX_CONFETTI), cfSpin2 = new Float32Array(MAX_CONFETTI), cfSpin2Rate = new Float32Array(MAX_CONFETTI);

  var rockets = [];
  for (var ri = 0; ri < MAX_ROCKETS; ri++) {
    rockets.push({ active: false, delay: 0, t: 0, sx: 0, sy: 0, bx: 0, by: 0, x: 0, y: 0, px: 0, py: 0, col: 0 });
  }

  /* ---- Seeded Scene Data Generation ---- */
  function pickBalloonNx(rng) {
    var leftMax = Math.max(0.05, (cx - 1.45 * u) / Math.max(1, W));
    var rightMin = Math.min(0.95, (cx + 1.45 * u) / Math.max(1, W));
    var leftW = Math.max(0, leftMax - 0.04), rightW = Math.max(0, 0.96 - rightMin);
    if (leftW + rightW < 0.04) return rng() < 0.5 ? 0.05 + rng() * 0.06 : 0.89 + rng() * 0.06;
    var r = rng() * (leftW + rightW);
    return r < leftW ? 0.04 + r : rightMin + (r - leftW);
  }

  function initStaticData() {
    var rng = mulberry32(SEED), i, tIdx;
    for (i = 0; i < NS; i++) {
      starNx[i] = rng(); starNy[i] = rng(); starSize[i] = 0.6 + rng() * 1.6;
      starAlpha[i] = 0.35 + rng() * 0.65; starSpeed[i] = 1.2 + rng() * 2.8; starPhase[i] = rng() * TWO_PI;
    }
    for (i = 0; i < NBK; i++) {
      bokehNx[i] = rng(); bokehNy[i] = rng(); bokehR[i] = 18 + rng() * 52;
      bokehAlpha[i] = 0.03 + rng() * 0.05; bokehVx[i] = (rng() - 0.5) * 10; bokehVy[i] = -(3 + rng() * 6);
      bokehCol[i] = i % 3;
    }
    for (i = 0; i < NBL; i++) {
      balNx[i] = i % 2 === 0 ? 0.06 + rng() * 0.14 : 0.78 + rng() * 0.16;
      balNy[i] = rng(); balVy[i] = -(12 + rng() * 12);
      balScale[i] = 0.55 + rng() * 0.45; balPhase[i] = rng() * TWO_PI; balCol[i] = i % 4;
    }
    for (i = 0; i < NM; i++) {
      moteOx[i] = (rng() - 0.5) * 3.2; moteOy[i] = rng() * 1.9; moteVy[i] = 8 + rng() * 12;
      moteSize[i] = 0.8 + rng() * 1.6; moteSpeed[i] = 1.8 + rng() * 2.6; motePhase[i] = rng() * TWO_PI;
      moteCol[i] = i % 5;
    }

    // Glitter split proportionally to R * height across tiers
    var weights = [], wSum = 0;
    for (tIdx = 0; tIdx < 3; tIdx++) {
      var w = TIER_DEFS[tIdx].R * (TIER_DEFS[tIdx].y1 - TIER_DEFS[tIdx].y0);
      weights.push(w); wSum += w;
    }
    var caps = [Math.round(LEVELS.high.glitter * weights[0] / wSum), Math.round(LEVELS.high.glitter * weights[1] / wSum), 0];
    caps[2] = LEVELS.high.glitter - caps[0] - caps[1];

    for (tIdx = 0; tIdx < 3; tIdx++) {
      var td = TIER_DEFS[tIdx], cap = caps[tIdx], hgt = td.y1 - td.y0;
      var g = {
        cap: cap, th0: new Float32Array(cap), y: new Float32Array(cap), r: new Float32Array(cap),
        size: new Float32Array(cap), alpha: new Float32Array(cap), speed: new Float32Array(cap),
        phase: new Float32Array(cap), arrive: new Float32Array(cap), // arrive: lúc hạt bay tới chỗ (đặt trong initSwarm)
        col: new Uint8Array(cap), isTop: new Uint8Array(cap)
      };
      for (i = 0; i < cap; i++) {
        var onTop = (i % 20) < 3 ? 1 : 0; // exact 15% top-surface share for any quality prefix
        g.isTop[i] = onTop;
        g.th0[i] = rng() * TWO_PI;
        if (onTop) { g.r[i] = td.R * Math.sqrt(rng()) * 0.96; g.y[i] = td.y1; }
        else { g.r[i] = td.R; g.y[i] = td.y0 + rng() * hgt; }
        g.size[i] = 0.6 + rng() * 1.4; g.alpha[i] = 0.35 + rng() * 0.60;
        g.speed[i] = 1.5 + rng() * 2.5; g.phase[i] = rng() * TWO_PI;
        var cr = rng();
        g.col[i] = cr < 0.40 ? 0 : cr < 0.70 ? 1 : cr < 0.85 ? 2 : 4;
      }
      tierGlitter[tIdx] = g;

      var sc = td.sprinkles;
      var sp = { count: sc, th0: new Float32Array(sc), y: new Float32Array(sc), rot: new Float32Array(sc), phase: new Float32Array(sc), delay: new Float32Array(sc), col: new Uint8Array(sc) };
      for (i = 0; i < sc; i++) {
        sp.th0[i] = rng() * TWO_PI; sp.y[i] = td.y0 + hgt * (0.08 + rng() * 0.67);
        sp.rot[i] = rng() * Math.PI; sp.phase[i] = rng() * TWO_PI;
        sp.delay[i] = rng() * 0.55; sp.col[i] = Math.floor(rng() * 4);
      }
      tierSprinkles[tIdx] = sp;

      var dc = td.drips;
      var dr = { count: dc, th0: new Float32Array(dc), len: new Float32Array(dc), w: new Float32Array(dc), delay: new Float32Array(dc) };
      for (i = 0; i < dc; i++) {
        dr.th0[i] = (i + 0.15 + rng() * 0.7) * (TWO_PI / dc);
        dr.len[i] = (0.05 + rng() * 0.10) * td.dripScale;
        dr.w[i] = 0.10 + rng() * 0.10;
        dr.delay[i] = (i / dc) * 0.45 + rng() * 0.12;
      }
      tierDrips[tIdx] = dr;
    }
    updateTierGlitterCounts();
    initSwarm();
  }

  function updateTierGlitterCounts() {
    var ratio = level.glitter / LEVELS.high.glitter;
    var n0 = Math.round(tierGlitter[0].cap * ratio), n1 = Math.round(tierGlitter[1].cap * ratio);
    tierGlitterCount[0] = Math.min(tierGlitter[0].cap, n0);
    tierGlitterCount[1] = Math.min(tierGlitter[1].cap, n1);
    tierGlitterCount[2] = Math.max(0, Math.min(tierGlitter[2].cap, level.glitter - tierGlitterCount[0] - tierGlitterCount[1]));
  }

  /* ---- Bầy hạt sáng cho màn mở đầu "hạt sáng hội tụ" ----
     Mỗi hạt: nằm rải ở một chỗ trên màn hình -> bị hút vào cơn lốc (quay quanh trục bánh, có xa gần)
     -> tới lượt nhóm của mình thì xoắn ốc đáp xuống đúng một điểm trên đĩa / tầng bánh / số tuổi.
     Vị trí tính thẳng từ thời gian T (không cộng dồn) nên đổi khổ màn hình giữa chừng vẫn đúng.
     Hạt của các tầng trùng 1-1 với hạt lấp lánh của tầng: đáp xong thì drawTierGlitter vẽ tiếp. */
  var SW_N = 0, swPlate0 = 0, swTier0 = [0, 0, 0], swCandle0 = 0, swDust0 = 0;
  var swKind = null, swRef = null, swCol = null, swNx = null, swNy = null, swA0 = null, swTj = null, swDj = null;
  var swVr = null, swVh = null, swPhi = null, swW = null, swBob = null, swTc = null, swDc = null;
  var swTh = null, swR = null, swY = null, swSize = null, swAlpha = null, swTwS = null, swTwP = null;
  var soX = null, soY = null, soGX = null, soGY = null, soA = null, soS = null, soCol = null, soFront = null, soN = 0;
  var swRmax = 1.5, evX = 0, evY = 0, evS = 0;

  function initSwarm() {
    var rng = mulberry32(SEED + 4242), hi = LEVELS.high, i, k, t, c0, normH;
    swTier0[0] = hi.swPlate;
    swTier0[1] = swTier0[0] + tierGlitter[0].cap;
    swTier0[2] = swTier0[1] + tierGlitter[1].cap;
    swCandle0 = swTier0[2] + tierGlitter[2].cap;
    swDust0 = swCandle0 + hi.swCandle;
    SW_N = swDust0 + hi.swDust;
    function F() { return new Float32Array(SW_N); }
    swKind = new Uint8Array(SW_N); swRef = new Uint16Array(SW_N); swCol = new Uint8Array(SW_N);
    swNx = F(); swNy = F(); swA0 = F(); swTj = F(); swDj = F(); swVr = F(); swVh = F(); swPhi = F(); swW = F(); swBob = F();
    swTc = F(); swDc = F(); swTh = F(); swR = F(); swY = F(); swSize = F(); swAlpha = F(); swTwS = F(); swTwP = F();
    soX = F(); soY = F(); soGX = F(); soGY = F(); soA = F(); soS = F(); soCol = new Uint8Array(SW_N); soFront = new Uint8Array(SW_N);

    for (i = 0; i < SW_N; i++) {
      var kind = i < swTier0[0] ? 0 : i < swTier0[1] ? 1 : i < swTier0[2] ? 2 : i < swCandle0 ? 3 : i < swDust0 ? 4 : 5;
      swKind[i] = kind;
      swNx[i] = 0.02 + rng() * 0.96; swNy[i] = 0.03 + rng() * 0.92;
      swA0[i] = rng() * 0.45;
      swBob[i] = rng() * TWO_PI; swTwS[i] = 1.5 + rng() * 3.0; swTwP[i] = rng() * TWO_PI;
      swVr[i] = 0.55 + 0.45 * Math.sqrt(rng());
      swW[i] = (2.0 + rng() * 1.2) * (1.25 - 0.3 * swVr[i]);   // vòng trong quay nhanh hơn, như lốc thật
      swTj[i] = 0.5 + rng() * 0.9; swDj[i] = 0.85 + rng() * 0.35;
      normH = rng();
      if (kind === 0) {                       // đĩa: vào lốc sớm, xoáy ở phần thấp
        swRef[i] = i;
        swTj[i] = 0.42 + rng() * 0.3; swDj[i] = 0.75 + rng() * 0.2;
        swVh[i] = rng() * 0.55;
        if (rng() < 0.7) { swR[i] = PLATE_DEF.R; swY[i] = PLATE_DEF.y0 + rng() * (PLATE_DEF.y1 - PLATE_DEF.y0); }
        else { swR[i] = PLATE_DEF.R * (0.8 + 0.19 * rng()); swY[i] = PLATE_DEF.y1; }
        swTh[i] = rng() * TWO_PI;
        swSize[i] = 0.6 + rng() * 1.2; swAlpha[i] = 0.45 + rng() * 0.5;
        k = rng(); swCol[i] = k < 0.5 ? 1 : k < 0.8 ? 0 : 4;
        c0 = PLATE_DEF.c0;
      } else if (kind <= 3) {                 // tầng bánh: dùng chính hạt lấp lánh của tầng đó
        t = kind - 1; k = i - swTier0[t];
        var g = tierGlitter[t], td = TIER_DEFS[t];
        swRef[i] = k; swTh[i] = g.th0[k]; swR[i] = g.r[k]; swY[i] = g.y[k];
        swSize[i] = g.size[k]; swAlpha[i] = g.alpha[k]; swCol[i] = g.col[k];
        normH = g.isTop[k] ? 1 : (g.y[k] - td.y0) / (td.y1 - td.y0);   // hạt thấp đáp trước: xây từ dưới lên
        swVh[i] = clamp(g.y[k] + (rng() - 0.5) * 0.7, 0.02, 1.85);
        c0 = td.c0;
      } else if (kind === 4) {                // số tuổi / nến: xoáy ở phần trên của lốc
        swRef[i] = i - swCandle0;
        swTh[i] = rng() * TWO_PI;            // góc ngẫu nhiên: hạt ùa vào con số từ mọi phía của cơn lốc
        swTj[i] = 0.7 + rng() * 0.9;
        swVh[i] = 1.25 + rng() * 0.6;
        swSize[i] = 0.7 + rng() * 1.1; swAlpha[i] = 0.55 + rng() * 0.45;
        k = rng(); swCol[i] = k < 0.35 ? 0 : k < 0.6 ? 1 : k < 0.8 ? 2 : 4;
        c0 = CANDLE_C0;
      } else {                                // bụi sáng: làm lốc dày hơn, cuối cùng toả ra rồi tan
        swRef[i] = 0;
        swTj[i] = 0.45 + rng() * 1.1;
        swVh[i] = rng() * 1.9;
        swSize[i] = 0.5 + rng() * 1.3; swAlpha[i] = 0.35 + rng() * 0.5;
        swCol[i] = Math.floor(rng() * 5);
        swPhi[i] = rng() * TWO_PI;
        swTc[i] = 4.3 + rng() * 0.8; swDc[i] = 0.9 + rng() * 0.4;
        continue;
      }
      var dc = CONV_DC0 + rng() * (CONV_DC1 - CONV_DC0);
      var tc = Math.max(c0 + CONV_SPAN * (0.65 * normH + 0.35 * rng()), swTj[i] + swDj[i] + 0.12);
      tc = Math.min(tc, c0 + CONV_SPAN + CONV_DC1 - dc);     // không đáp trễ hơn lúc phần đó ghép xong
      swTc[i] = tc; swDc[i] = dc;
      // Góc xuất phát chọn sao cho hạt quay theo lốc, chậm dần đều rồi dừng đúng chỗ của nó (xem swEval).
      swPhi[i] = swTh[i] - swW[i] * (tc + dc * 0.5);
      if (kind >= 1 && kind <= 3) tierGlitter[kind - 1].arrive[swRef[i]] = tc + dc;
    }
  }

  // Vị trí hạt i lúc t -> evX, evY (toạ độ màn hình), evS (> 0: phía trước trục bánh). Trả về tiến độ đáp 0..1.
  function swEval(i, t, rot) {
    var kind = swKind[i], tc = swTc[i], dc = swDc[i], k = 0;
    var yv = swVh[i] + 0.045 * Math.sin(1.7 * t + swBob[i]);
    var rv = swRmax * swVr[i] * (0.80 + 0.30 * swVh[i] / 1.9) * (1 - 0.16 * smoothstep(1.5, 4.8, t));
    var psi = swPhi[i] + swW[i] * t, r = rv, y = yv;
    if (t > tc) {
      k = (t - tc) / dc; if (k > 1) k = 1;
      if (kind === 5) { var e = k * k; r = rv * (1 + 0.9 * e); y = yv + 0.5 * e; }
      else if (kind !== 4) {
        var E = k * k * (3 - 2 * k);
        psi = swPhi[i] + swW[i] * (tc + dc * (k - 0.5 * k * k));   // quay chậm dần đều tới đúng góc đích
        r = rv + (swR[i] - rv) * E; y = yv + (swY[i] - yv) * E;
      }
    }
    var th = psi + rot, s = Math.sin(th);
    var x = cx + r * u * Math.cos(th), yy = floorY - y * u + r * u * K_FLAT * s;
    if (kind === 4 && k > 0 && candles.length > 0) {          // bay vào đúng nét của số tuổi / cây nến
      var j = swRef[i], nC = candles.length, c = candles[j % nC];
      if (c.npts > 0) {
        var pi = (Math.floor(j / nC) % c.npts) * 2, E2 = k * k * (3 - 2 * k);
        x += (c.drawX + c.pts[pi] - x) * E2; yy += (c.drawY + c.pts[pi + 1] - yy) * E2;
        s += (1 - s) * E2;
      }
    }
    var tj = swTj[i], dj = swDj[i];
    if (t < tj + dj) {                                       // còn đang từ chỗ rải bay vào lốc
      var sx = swNx[i] * W + 6 * Math.sin(0.8 * t + swBob[i]), sy = swNy[i] * H + 5 * Math.cos(0.6 * t + 1.3 * swBob[i]);
      var ej = t <= tj ? 0 : easeInOutCubic((t - tj) / dj);
      x = sx + (x - sx) * ej; yy = sy + (yy - sy) * ej; s = 1 + (s - 1) * ej;
    }
    evX = x; evY = yy; evS = s;
    return k;
  }

  function prepGroup(i0, n, rot, trail, sizeMult) {
    var t = T, tGhost = T - 0.035, maxL = Math.max(10, 0.15 * u);
    for (var i = i0, iEnd = i0 + n; i < iEnd; i++) {
      var kind = swKind[i];
      if (kind !== 4 && t >= swTc[i] + swDc[i]) continue;   // đĩa/tầng: đã đáp thì tự vẽ; bụi: đã tan
      if (kind === 4 && t > CANDLE_LOCK + 0.5) continue;
      var fade = smoothstep(swA0[i], swA0[i] + 0.6, t);
      if (fade <= 0.01) continue;
      var k = swEval(i, t, rot), x = evX, y = evY, f = 0.5 + 0.5 * evS;
      var a = swAlpha[i] * fade * (0.62 + 0.38 * Math.sin(Tg * swTwS[i] + swTwP[i])) * (0.38 + 0.62 * f);
      if (kind === 5 && k > 0) a *= 1 - k;
      if (kind === 4 && k >= 1) a *= 1 - smoothstep(CANDLE_LOCK, CANDLE_LOCK + 0.5, t); // nhường chỗ cho cây nến thật
      if (a <= 0.012) continue;
      var o = soN++;
      soX[o] = x; soY[o] = y; soA[o] = a > 1 ? 1 : a; soCol[o] = swCol[i]; soFront[o] = evS >= 0 ? 1 : 0;
      soS[o] = swSize[i] * sizeMult * (0.78 + 0.4 * f);
      if (trail && k < 1) {
        swEval(i, tGhost, rot);
        var dx = evX - x, dy = evY - y, d2 = dx * dx + dy * dy;
        if (d2 > maxL * maxL) { var sc = maxL / Math.sqrt(d2); dx *= sc; dy *= sc; } // vệt dài nhất maxL px
        soGX[o] = x + dx; soGY[o] = y + dy;
      }
      else { soGX[o] = x; soGY[o] = y; }
    }
  }

  function prepareSwarm(rot) {
    soN = 0;
    var sizeMult = (level.name === 'high' ? 1.25 : 1.0) * 5.0, tr = level.swTrail;
    prepGroup(swPlate0, level.swPlate, rot, tr, sizeMult);
    for (var t = 0; t < 3; t++) prepGroup(swTier0[t], tierGlitterCount[t], rot, tr, sizeMult);
    prepGroup(swCandle0, level.swCandle, rot, tr, sizeMult);
    prepGroup(swDust0, level.swDust, rot, tr, sizeMult);
  }

  // front = 0: nửa sau trục bánh (vẽ trước bánh), 1: nửa trước (vẽ sau bánh) -> lốc trông có chiều sâu
  function drawSwarmPass(front) {
    if (soN === 0) return;
    var i, c, sz;
    ctx.globalCompositeOperation = 'lighter';
    if (level.swTrail) {                                // vệt sáng ngắn phía sau mỗi hạt đang bay
      ctx.lineCap = 'round'; ctx.lineWidth = 1.2; ctx.globalAlpha = front ? 0.30 : 0.14;
      for (c = 0; c < 5; c++) {
        var any = false;
        ctx.beginPath();
        for (i = 0; i < soN; i++) {
          if (soFront[i] !== front || soCol[i] !== c) continue;
          var dx = soX[i] - soGX[i], dy = soY[i] - soGY[i];
          if (dx * dx + dy * dy < 4) continue;
          ctx.moveTo(soGX[i], soGY[i]); ctx.lineTo(soX[i], soY[i]); any = true;
        }
        if (any) { ctx.strokeStyle = palColors[c]; ctx.stroke(); }
      }
    }
    for (i = 0; i < soN; i++) {
      if (soFront[i] !== front) continue;
      sz = soS[i];
      ctx.globalAlpha = soA[i];
      ctx.drawImage(sprGlow32[soCol[i]], soX[i] - sz * 0.5, soY[i] - sz * 0.5, sz, sz);
    }
  }

  function drawSwarmCore() {                            // quầng sáng mờ ở lõi cơn lốc
    var inten = smoothstep(0.5, 1.8, T) * (1 - smoothstep(4.6, 6.0, T));
    if (inten <= 0.01) return;
    var w = 1.6 * u, h = 2.4 * u, yc = floorY - 0.95 * u;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.18 * inten; ctx.drawImage(sprGlow64[0], cx - w * 0.5, yc - h * 0.5, w, h);
    ctx.globalAlpha = 0.12 * inten; ctx.drawImage(sprGlow64[1], cx - w * 0.28, yc - h * 0.42, w * 0.56, h * 0.84);
  }

  // Hạt đã đáp xuống đĩa: lấp lánh quanh vành đĩa (nửa sau mờ hơn vì bị tầng bánh che).
  function drawPlateGlints(rot) {
    var sizeMult = (level.name === 'high' ? 1.25 : 1.0) * 5.0;
    ctx.globalCompositeOperation = 'lighter';
    for (var j = 0; j < level.swPlate; j++) {
      var i = swPlate0 + j, since = calm ? 99 : T - (swTc[i] + swDc[i]);
      if (since < 0) continue;
      var th = swTh[i] + rot, s = Math.sin(th);
      var x = cx + swR[i] * u * Math.cos(th), y = floorY - swY[i] * u + swR[i] * u * K_FLAT * s;
      var tw = calm ? 0.8 : (0.5 + 0.5 * Math.sin(Tg * swTwS[i] + swTwP[i]));
      var pop = since < 0.45 ? 1 - since / 0.45 : 0;
      var a = Math.min(1, (swAlpha[i] * 0.55 * tw + pop * 0.6) * (s < 0 ? 0.3 : 1));
      if (a <= 0.015) continue;
      var sz = swSize[i] * sizeMult * (1 + 0.9 * pop * pop);
      ctx.globalAlpha = a; ctx.drawImage(sprGlow32[swCol[i]], x - sz * 0.5, y - sz * 0.5, sz, sz);
    }
  }

  function lockFlash(lock) { var a = T - lock; return (a >= 0 && a < 1.2) ? Math.exp(-a * 5) : 0; }

  function ringArc(yC, rr, front, col, core, coreW, a) {
    if (a <= 0.01) return;
    ctx.beginPath();
    if (front) ctx.ellipse(cx, yC, rr, rr * K_FLAT, 0, 0, Math.PI);
    else ctx.ellipse(cx, yC, rr, rr * K_FLAT, 0, Math.PI, TWO_PI);
    strokeGlow(col, core, coreW, a);
  }

  function lockRing(lock, R, y, col, core, front, coreW) {
    var age = T - lock;
    if (age < 0 || age > 0.8) return;
    var e = age / 0.8;
    ringArc(floorY - y * u, R * (1.03 + 0.6 * easeOutCubic(e)) * u, front, col, core, coreW, (1 - e) * (1 - e) * 0.9);
  }

  // Vòng sáng lan ra: mỗi lần một phần bánh ghép xong, khi cả bánh hoàn thành và khi thắp lại nến xong.
  function drawRings(front) {
    if (calm || state === 'idle') return;
    var coreW = Math.max(1.2, u * 0.012), i;
    lockRing(PLATE_DEF.lock, PLATE_DEF.R, PLATE_DEF.y1, pal.c2, c2Core, front, coreW);
    for (i = 0; i < 3; i++) lockRing(TIER_DEFS[i].lock, TIER_DEFS[i].R, TIER_DEFS[i].y1, pal.rim, rimCore, front, coreW);
    if (shockAt < 0) return;
    var a = Tg - shockAt, dur = shockBig ? 1.5 : 0.9;
    if (a > dur + 0.3) { shockAt = -1; return; }
    for (i = 0; i < (shockBig ? 2 : 1); i++) {
      var ak = a - i * 0.25;
      if (ak < 0 || ak > dur) continue;
      var e = ak / dur, ee = easeOutCubic(e);
      var rr = (shockBig ? 1.25 + 1.9 * ee : 0.35 + 0.9 * ee) * u;
      var yC = floorY - (shockBig ? 0.03 : TIER_DEFS[2].y1) * u;
      ringArc(yC, rr, front, i ? pal.c2 : pal.rim, i ? c2Core : rimCore, coreW * 1.3, (1 - e) * (1 - e) * (i ? 0.55 : 1));
    }
  }

  // Tia sáng nhỏ từ quanh bấc bay vào, tới nơi đúng lúc lửa bùng (lúc dựng bánh và lúc thắp lại nến).
  function spawnInwardSparks(lead, step) {
    var n = level.inSparks;
    for (var i = 0; i < candles.length; i++) {
      var c = candles[i], life = lead + i * step;
      for (var k = 0; k < n; k++) {
        var ang = Math.random() * TWO_PI, d = (0.28 + Math.random() * 0.4) * u;
        var sx = c.wickX + Math.cos(ang) * d, sy = c.wickTopY - 0.05 * u + Math.sin(ang) * d * 0.75;
        var lf = Math.max(0.12, life * (0.82 + Math.random() * 0.18));
        spawnSpark(sx, sy, (c.wickX - sx) / lf, (c.wickTopY - sy) / lf, lf, 5 + Math.random() * 4, k % 3 === 0 ? 4 : (i + k) % 4, 0, 1, true, true);
      }
    }
  }

  // Điểm đích cho hạt ghép thành cây nến: 60% nằm trên viền, 40% bên trong.
  function rectPoints(x, y, w, h, n, seed) {
    var rng = mulberry32(seed), out = new Float32Array(n * 2);
    for (var i = 0; i < n; i++) {
      var px, py;
      if (rng() < 0.6) {
        var per = rng() * 2 * (w + h);
        if (per < w) { px = x + per; py = y; }
        else if (per < w + h) { px = x + w; py = y + per - w; }
        else if (per < 2 * w + h) { px = x + (per - w - h); py = y + h; }
        else { px = x; py = y + (per - 2 * w - h); }
      } else { px = x + rng() * w; py = y + rng() * h; }
      out[i * 2] = px; out[i * 2 + 1] = py;
    }
    return out;
  }

  function pickPoints(cand, maxN, seed) {
    var n = cand.length >> 1;
    if (n <= maxN) return new Float32Array(cand);
    var rng = mulberry32(seed), out = new Float32Array(maxN * 2);
    for (var i = 0; i < maxN; i++) {
      var j = Math.floor(rng() * n);
      out[i * 2] = cand[j * 2]; out[i * 2 + 1] = cand[j * 2 + 1];
    }
    return out;
  }

  /* ---- Pre-Rendered Sprites (No shadowBlur, No filter) ---- */
  function buildRadialSprite(size, stops) {
    var c = makeCanvas(size, size), g = c.getContext('2d'), h = size * 0.5;
    var gr = g.createRadialGradient(h, h, 0, h, h, h);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return c;
  }

  function buildBalloonSprite(col, scaleDpr) {
    var lw = 100, lh = 176, c = makeCanvas(lw * scaleDpr, lh * scaleDpr), g = c.getContext('2d');
    g.setTransform(scaleDpr, 0, 0, scaleDpr, 0, 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    var bx = 50, by = 52;
    function traceEgg() {
      g.beginPath();
      g.moveTo(bx, by - 42);
      g.bezierCurveTo(bx + 36, by - 42, bx + 40, by - 4, bx + 28, by + 24);
      g.bezierCurveTo(bx + 19, by + 40, bx + 6, by + 45, bx, by + 46);
      g.bezierCurveTo(bx - 6, by + 45, bx - 19, by + 40, bx - 28, by + 24);
      g.bezierCurveTo(bx - 40, by - 4, bx - 36, by - 42, bx, by - 42);
      g.closePath();
    }
    traceEgg(); g.fillStyle = hexRgba(col, 0.08); g.fill();
    var coreCol = mixWhite(col, 0.35);
    g.globalCompositeOperation = 'lighter';
    var passes = [[7, 0.12, col], [3.5, 0.30, col], [1.4, 1.0, coreCol]];
    for (var p = 0; p < passes.length; p++) {
      traceEgg(); g.lineWidth = passes[p][0]; g.globalAlpha = passes[p][1]; g.strokeStyle = passes[p][2]; g.stroke();
    }
    g.beginPath(); g.arc(bx - 6, by - 10, 22, Math.PI * 1.08, Math.PI * 1.42);
    g.lineWidth = 2; g.globalAlpha = 0.45; g.strokeStyle = '#ffffff'; g.stroke();
    g.beginPath(); g.moveTo(bx, by + 46); g.lineTo(bx - 4.5, by + 53); g.lineTo(bx + 4.5, by + 53); g.closePath();
    g.lineWidth = 1.3; g.globalAlpha = 0.85; g.strokeStyle = coreCol; g.stroke();
    g.beginPath(); g.moveTo(bx, by + 53); g.bezierCurveTo(bx - 8, by + 72, bx + 9, by + 92, bx - 4, by + 113);
    g.lineWidth = 1.2; g.globalAlpha = 0.52; g.strokeStyle = coreCol; g.stroke();
    return c;
  }

  function buildSprinkleSprite(col, scaleDpr) {
    var c = makeCanvas(22 * scaleDpr, 12 * scaleDpr), g = c.getContext('2d');
    g.setTransform(scaleDpr, 0, 0, scaleDpr, 0, 0);
    g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
    g.beginPath(); g.moveTo(5, 6); g.lineTo(17, 6);
    g.strokeStyle = col; g.lineWidth = 6.5; g.globalAlpha = 0.22; g.stroke();
    g.lineWidth = 3.2; g.globalAlpha = 0.65; g.stroke();
    g.strokeStyle = mixWhite(col, 0.45); g.lineWidth = 1.6; g.globalAlpha = 0.98; g.stroke();
    return c;
  }

  function buildFlameBodySprite(flameCol, scaleDpr) {
    var c = makeCanvas(48 * scaleDpr, 96 * scaleDpr), g = c.getContext('2d');
    g.setTransform(scaleDpr, 0, 0, scaleDpr, 0, 0);
    g.beginPath();
    g.moveTo(24, 6);
    g.bezierCurveTo(34, 30, 42, 58, 38, 76); g.bezierCurveTo(35, 87, 29, 91, 24, 91);
    g.bezierCurveTo(19, 91, 13, 87, 10, 76); g.bezierCurveTo(6, 58, 14, 30, 24, 6);
    g.closePath();
    var gr = g.createRadialGradient(24, 70, 2, 24, 62, 56);
    gr.addColorStop(0.00, '#fffdf0'); gr.addColorStop(0.25, '#ffe7a0');
    gr.addColorStop(0.55, flameCol); gr.addColorStop(1.00, 'rgba(255,120,40,0)');
    g.fillStyle = gr; g.fill();

    g.save(); g.translate(24, 81); g.scale(1, 0.72);
    var bg = g.createRadialGradient(0, 0, 0, 0, 0, 8.5);
    bg.addColorStop(0, 'rgba(110,150,255,0.55)'); bg.addColorStop(0.7, 'rgba(110,150,255,0.22)'); bg.addColorStop(1, 'rgba(110,150,255,0)');
    g.fillStyle = bg; g.beginPath(); g.arc(0, 0, 8.5, 0, TWO_PI); g.fill();
    g.restore();
    return c;
  }

  function rebuildSprites() {
    palColors[0] = pal.c1; palColors[1] = pal.c2; palColors[2] = pal.c3; palColors[3] = pal.c4; palColors[4] = '#ffffff';
    rimCore = mixWhite(pal.rim, 0.35); c2Core = mixWhite(pal.c2, 0.35);

    if (!sprStar) {
      sprStar = buildRadialSprite(24, [[0, 'rgba(255,255,255,1)'], [0.24, 'rgba(255,255,255,0.62)'], [0.58, 'rgba(255,255,255,0.14)'], [1, 'rgba(255,255,255,0)']]);
    }
    if (!sprSmoke) {
      sprSmoke = buildRadialSprite(64, [[0, 'rgba(225,220,235,0.82)'], [0.38, 'rgba(205,200,220,0.42)'], [0.72, 'rgba(185,180,205,0.12)'], [1, 'rgba(180,175,200,0)']]);
    }
    var i, col;
    for (i = 0; i < 3; i++) {
      col = palColors[i];
      sprBokeh[i] = buildRadialSprite(128, [[0, hexRgba(col, 0.62)], [0.60, hexRgba(col, 0.50)], [0.82, hexRgba(col, 0.60)], [0.93, hexRgba(col, 0.16)], [1, hexRgba(col, 0)]]);
    }
    for (i = 0; i < 5; i++) {
      col = palColors[i];
      sprGlow32[i] = buildRadialSprite(32, [[0, '#ffffff'], [0.18, col], [0.48, hexRgba(col, 0.34)], [1, hexRgba(col, 0)]]);
      sprGlow64[i] = buildRadialSprite(64, [[0, '#ffffff'], [0.16, col], [0.44, hexRgba(col, 0.34)], [0.75, hexRgba(col, 0.09)], [1, hexRgba(col, 0)]]);
    }
    sprFloorGlow = buildRadialSprite(128, [[0, 'rgba(' + pal.glow + ',0.95)'], [0.36, 'rgba(' + pal.glow + ',0.38)'], [0.72, 'rgba(' + pal.glow + ',0.09)'], [1, 'rgba(' + pal.glow + ',0)']]);
    sprWarmGlow = buildRadialSprite(128, [[0, 'rgba(255,238,195,0.95)'], [0.36, hexRgba(pal.flame, 0.38)], [0.72, hexRgba(pal.flame, 0.08)], [1, hexRgba(pal.flame, 0)]]);
    sprFlameGlow = buildRadialSprite(128, [[0, 'rgba(255,245,215,0.95)'], [0.35, hexRgba(pal.flame, 0.35)], [1, hexRgba(pal.flame, 0)]]);
    sprFlameBody = buildFlameBodySprite(pal.flame, dpr);
    for (i = 0; i < 4; i++) {
      sprBalloons[i] = buildBalloonSprite(palColors[i], dpr);
      sprSprinkles[i] = buildSprinkleSprite(palColors[i], dpr);
    }
    spriteDpr = dpr; spritePal = palName;
  }

  function rebuildBackgroundAndGradients() {
    bgCanvas = makeCanvas(Math.ceil(W), Math.ceil(H));
    var g = bgCanvas.getContext('2d');
    var vGrad = g.createLinearGradient(0, 0, 0, H);
    vGrad.addColorStop(0.00, pal.bgTop); vGrad.addColorStop(0.60, pal.bgMid); vGrad.addColorStop(1.00, '#020107');
    g.fillStyle = vGrad; g.fillRect(0, 0, W, H);

    var gy = floorY - S * 0.55, gr = Math.max(10, S * 1.5);
    var rGrad = g.createRadialGradient(cx, gy, 0, cx, gy, gr);
    rGrad.addColorStop(0.00, 'rgba(' + pal.glow + ',0.16)');
    rGrad.addColorStop(0.55, 'rgba(' + pal.glow + ',0.05)');
    rGrad.addColorStop(1.00, 'rgba(' + pal.glow + ',0)');
    g.fillStyle = rGrad; g.fillRect(0, 0, W, H);

    var vr0 = Math.min(W, H) * 0.35, vr1 = Math.max(vr0 + 10, Math.hypot(W, H) * 0.68);
    var vig = g.createRadialGradient(W * 0.5, H * 0.45, vr0, W * 0.5, H * 0.45, vr1);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.46)');
    g.fillStyle = vig; g.fillRect(0, 0, W, H);

    if (!ctx) return;
    floorLineGrad = ctx.createLinearGradient(cx - 2.1 * u, floorY, cx + 2.1 * u, floorY);
    floorLineGrad.addColorStop(0, hexRgba(pal.c1, 0)); floorLineGrad.addColorStop(0.5, hexRgba(pal.c1, 0.55)); floorLineGrad.addColorStop(1, hexRgba(pal.c1, 0));

    var pr = PLATE_DEF.R * u;
    plateBodyGrad = ctx.createLinearGradient(cx - pr, 0, cx + pr, 0);
    plateBodyGrad.addColorStop(0.00, 'rgba(' + pal.body + ',0.04)'); plateBodyGrad.addColorStop(0.35, 'rgba(' + pal.body + ',0.12)');
    plateBodyGrad.addColorStop(0.70, 'rgba(' + pal.body + ',0.06)'); plateBodyGrad.addColorStop(1.00, 'rgba(' + pal.body + ',0.025)');

    for (var i = 0; i < 3; i++) {
      var td = TIER_DEFS[i], tr = td.R * u;
      var bg = ctx.createLinearGradient(cx - tr, 0, cx + tr, 0);
      bg.addColorStop(0.00, 'rgba(' + pal.body + ',0.07)'); bg.addColorStop(0.35, 'rgba(' + pal.body + ',0.20)');
      bg.addColorStop(0.70, 'rgba(' + pal.body + ',0.10)'); bg.addColorStop(1.00, 'rgba(' + pal.body + ',0.04)');
      tierBodyGrads[i] = bg;

      var topY = floorY - td.y1 * u;
      var maxD = (0.03 + 0.16 * td.dripScale) * u + td.R * u * K_FLAT;
      var fg = ctx.createLinearGradient(0, topY, 0, topY + maxD);
      fg.addColorStop(0, hexRgba(pal.frost, 0.70)); fg.addColorStop(1, hexRgba(pal.frost, 0.40));
      tierFrostGrads[i] = fg;
    }

    refCapH = Math.max(2, Math.min(floorY, 1.75 * u));
    refW = Math.max(1, Math.round(4.2 * u * dpr * 0.5));
    refH = Math.max(1, Math.round(refCapH * dpr * 0.5));
    refCanvas = makeCanvas(refW, refH);
    refCtx = refCanvas.getContext('2d');
    refMaskGrad = refCtx.createLinearGradient(0, 0, 0, refH);
    refMaskGrad.addColorStop(0.00, 'rgba(0,0,0,0.9)'); refMaskGrad.addColorStop(0.70, 'rgba(0,0,0,0)'); refMaskGrad.addColorStop(1.00, 'rgba(0,0,0,0)');
    refReady = false;
  }

  /* ---- Candles & Candle Sprites ---- */
  function buildPlainCandleSprite(stripeCol, scaleDpr) {
    var cw = Math.max(6, 0.055 * u), ch = Math.max(16, 0.26 * u), pad = Math.max(6, cw * 0.8);
    var lw = cw + pad * 2, lh = ch + pad * 2;
    var c = makeCanvas(lw * scaleDpr, lh * scaleDpr), g = c.getContext('2d');
    g.setTransform(scaleDpr, 0, 0, scaleDpr, 0, 0);
    var x = pad, y = pad, r = Math.min(cw * 0.36, 4);
    function traceRR() {
      g.beginPath();
      g.moveTo(x + r, y); g.lineTo(x + cw - r, y); g.quadraticCurveTo(x + cw, y, x + cw, y + r);
      g.lineTo(x + cw, y + ch - r); g.quadraticCurveTo(x + cw, y + ch, x + cw - r, y + ch);
      g.lineTo(x + r, y + ch); g.quadraticCurveTo(x, y + ch, x, y + ch - r);
      g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
    }
    g.save();
    traceRR();
    var fg = g.createLinearGradient(0, y, 0, y + ch);
    fg.addColorStop(0, hexRgba(pal.frost, 0.85)); fg.addColorStop(1, hexRgba(stripeCol, 0.42));
    g.fillStyle = fg; g.fill(); g.clip();
    g.strokeStyle = hexRgba(stripeCol, 0.72); g.lineWidth = Math.max(1.8, cw * 0.28);
    for (var s = 0; s < 4; s++) {
      var sy = y + ch * (0.14 + s * 0.24);
      g.beginPath(); g.moveTo(x - cw * 0.4, sy + cw * 0.65); g.lineTo(x + cw * 1.4, sy - cw * 0.65); g.stroke();
    }
    g.restore();

    g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
    traceRR(); g.strokeStyle = pal.rim; g.lineWidth = Math.max(2.6, cw * 0.32); g.globalAlpha = 0.20; g.stroke();
    g.strokeStyle = mixWhite(pal.rim, 0.35); g.lineWidth = Math.max(1.0, cw * 0.11); g.globalAlpha = 0.92; g.stroke();
    return { canvas: c, lw: lw, lh: lh, pad: pad, cw: cw, ch: ch, pts: rectPoints(pad, pad, cw, ch, 120, SEED + 9) };
  }

  function buildDigitSprite(ch, fs, col, scaleDpr) {
    var pad = Math.ceil(fs * 0.32), lw = Math.ceil(fs * 0.82 + pad * 2), lh = Math.ceil(fs * 1.15 + pad * 2);
    var c = makeCanvas(lw * scaleDpr, lh * scaleDpr), g = c.getContext('2d');
    g.setTransform(scaleDpr, 0, 0, scaleDpr, 0, 0);
    g.font = '700 ' + fs + 'px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineCap = 'round';
    var mx = lw * 0.5, my = lh * 0.52;
    g.fillStyle = hexRgba(col, 0.12); g.fillText(ch, mx, my);

    g.globalCompositeOperation = 'lighter';
    var passes = [[fs * 0.17, 0.10, col], [fs * 0.095, 0.26, col], [fs * 0.05, 1.0, mixWhite(col, 0.25)], [fs * 0.018, 0.90, '#ffffff']];
    for (var p = 0; p < passes.length; p++) {
      g.lineWidth = passes[p][0]; g.globalAlpha = passes[p][1]; g.strokeStyle = passes[p][2]; g.strokeText(ch, mx, my);
    }

    // Alpha scan to locate glyph bounds and midpoint of topmost opaque run for wick
    var pw = c.width, ph = c.height, topY = pad, botY = lh - pad, wickX = mx, pts = null;
    var glyphW = Math.max(fs * 0.48, g.measureText(ch).width);
    try {
      var data = g.getImageData(0, 0, pw, ph).data;
      var topRow = -1, botRow = -1, leftCol = pw, rightCol = 0, row, colX;
      var st = Math.max(1, Math.round(scaleDpr * 1.5)), cand = []; // điểm trên nét số: đích cho hạt sáng
      for (row = 0; row < ph; row++) {
        var rOff = row * pw * 4;
        for (colX = 0; colX < pw; colX++) {
          var al = data[rOff + colX * 4 + 3];
          if (al > 95) {
            if (topRow < 0) topRow = row;
            botRow = row;
            if (colX < leftCol) leftCol = colX;
            if (colX > rightCol) rightCol = colX;
            if (al > 150 && row % st === 0 && colX % st === 0) cand.push(colX / scaleDpr, row / scaleDpr);
          }
        }
      }
      if (cand.length >= 40) pts = pickPoints(cand, 320, SEED + ch.charCodeAt(0));
      if (topRow >= 0 && botRow > topRow) {
        topY = topRow / scaleDpr; botY = botRow / scaleDpr;
        glyphW = Math.max(fs * 0.36, (rightCol - leftCol) / scaleDpr);
        var scanEnd = Math.min(ph - 1, topRow + Math.max(2, Math.round(scaleDpr * 2)));
        var bestMid = pw * 0.5, bestLen = 0;
        for (row = topRow; row <= scanEnd; row++) {
          var ro = row * pw * 4, runS = -1;
          for (colX = 0; colX <= pw; colX++) {
            var op = colX < pw && data[ro + colX * 4 + 3] > 95;
            if (op && runS < 0) runS = colX;
            else if (!op && runS >= 0) {
              if (colX - runS > bestLen) { bestLen = colX - runS; bestMid = (runS + colX - 1) * 0.5; }
              runS = -1;
            }
          }
        }
        wickX = bestMid / scaleDpr;
      }
    } catch (e) {}
    // Không đọc được điểm ảnh (trình duyệt chặn): cho hạt ghép vào khung hình chữ nhật của con số
    if (!pts) pts = rectPoints(mx - glyphW * 0.5, topY, glyphW, Math.max(4, botY - topY), 160, SEED + 31);
    return { canvas: c, lw: lw, lh: lh, topY: topY, botY: botY, wickX: wickX, glyphW: glyphW, pts: pts };
  }

  function rebuildCandles() {
    // Đang thổi dở mà phải dựng lại nến (đổi tuổi, đổi màu, đổi khổ màn hình): coi như đã thổi xong,
    // tránh mảng thứ tự thổi trỏ vào cây nến không còn tồn tại.
    if (state === 'blowing') {
      state = 'out'; blowOrder = [];
      if (celebDelayTimer < 0) celebDelayTimer = 0.6;
      emit('blown');
    }
    var prevLit = (state === 'lit');
    candles = [];
    var wickLen = 0.025 * u, rng = mulberry32(SEED + 77), i;

    if (ageDigits.length > 0) {
      var n = ageDigits.length, fs = Math.max(14, Math.round(0.30 * u / 0.72)), gap = 0.05 * u;
      var sprites = [], totalW = 0;
      for (i = 0; i < n; i++) { sprites.push(buildDigitSprite(ageDigits.charAt(i), fs, palColors[i % 3], dpr)); totalW += sprites[i].glyphW; }
      totalW += gap * (n - 1);
      if (totalW > 0.90 * u) {
        var shrink = (0.90 * u) / totalW;
        fs = Math.max(12, Math.floor(fs * shrink)); gap *= shrink; sprites = []; totalW = 0;
        for (i = 0; i < n; i++) { sprites.push(buildDigitSprite(ageDigits.charAt(i), fs, palColors[i % 3], dpr)); totalW += sprites[i].glyphW; }
        totalW += gap * (n - 1);
      }
      var baseY = cakeTopY + 0.25 * TIER_DEFS[2].R * u * K_FLAT, curX = cx - totalW * 0.5;
      for (i = 0; i < n; i++) {
        var sp = sprites[i], candX = curX + sp.glyphW * 0.5, drawX = candX - sp.lw * 0.5, drawY = baseY - sp.botY;
        var wx = drawX + sp.wickX, wy = drawY + sp.topY;
        candles.push({
          x: candX, baseY: baseY, w: sp.glyphW, h: sp.botY - sp.topY, drawX: drawX, drawY: drawY,
          wickX: wx, wickY: wy, wickTopY: wy - wickLen, sprite: sp, isNum: true, pts: sp.pts, npts: sp.pts.length >> 1,
          ignite: prevLit ? 1 : 0, ignited: prevLit, blowDone: false, blowLean: 0, wickGlow: 0, phase: rng() * TWO_PI
        });
        curX += sp.glyphW + gap;
      }
    } else {
      sprPlainCandles[0] = buildPlainCandleSprite(pal.c1, dpr);
      sprPlainCandles[1] = buildPlainCandleSprite(pal.c2, dpr);
      var defs = [
        // hàng sau 2 cây (lệch vào giữa), hàng trước 3 cây: 5 cây không che nhau
        [235, 0.22], [305, 0.22], [165, 0.33], [90, 0.33], [15, 0.33]
      ];
      for (i = 0; i < defs.length; i++) {
        var p = proj(defs[i][1], defs[i][0] * Math.PI / 180, TIER_DEFS[2].y1), spP = sprPlainCandles[i % 2];
        candles.push({
          x: p.x, baseY: p.y, w: spP.cw, h: spP.ch, drawX: p.x - spP.lw * 0.5, drawY: p.y - spP.ch - spP.pad,
          wickX: p.x, wickY: p.y - spP.ch, wickTopY: p.y - spP.ch - wickLen, sprite: spP, isNum: false, pts: spP.pts, npts: spP.pts.length >> 1,
          ignite: prevLit ? 1 : 0, ignited: prevLit, blowDone: false, blowLean: 0, wickGlow: 0, phase: rng() * TWO_PI
        });
      }
      candles.sort(function (a, b) { return a.baseY - b.baseY; });
    }

    if (state === 'building' && !relighting && T >= FLAME_T0) {
      var allLit = true;
      for (i = 0; i < candles.length; i++) {
        var fi = clamp01((T - (FLAME_T0 + i * FLAME_STEP)) / 0.35);
        candles[i].ignite = fi > 0 ? Math.max(0, easeOutBack(fi)) : 0;
        candles[i].ignited = fi > 0;
        if (fi < 1) allLit = false;
      }
      if (allLit && candles.length > 0) {
        for (i = 0; i < candles.length; i++) candles[i].ignite = 1;
        state = 'lit'; emit('lit');
      }
    }
    recomputeFlameTopY();
  }

  function recomputeFlameTopY() {
    var fh = FLAME_H * u;
    if (candles.length === 0) { flameTopY = cakeTopY - (0.30 + 0.025 + FLAME_H) * u; return; }
    var minY = Infinity;
    for (var i = 0; i < candles.length; i++) { var ty = candles[i].wickTopY - fh; if (ty < minY) minY = ty; }
    flameTopY = minY;
  }

  /* ---- Layout & Resize ---- */
  function computeLayout() {
    W = Math.max(1, global.innerWidth || 1);
    H = Math.max(1, global.innerHeight || 1);
    dpr = Math.min(global.devicePixelRatio || 1, level.dprMax);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dọc (điện thoại): bánh ở phần trên, chừa chỗ cho dòng gợi ý và tấm thiệp bên dưới.
    // Ngang thấp (điện thoại xoay ngang): đặt bánh cao hơn một chút để nút bấm không tràn đáy.
    portrait = W <= H;
    var viewH = Math.max(240, H - bottomReserve);
    if (portrait) { cx = W * 0.50; S = Math.min(viewH * 0.28, W * 0.60); floorY = Math.max(viewH * 0.10, 56) + S; }
    else { cx = W * 0.30; floorY = viewH * (H < 500 ? 0.70 : 0.74); S = Math.min(viewH * 0.50, W * 0.30); }
    u = S / 1.64;
    cakeTopY = floorY - TIER_DEFS[2].y1 * u;
    cakeLeft = cx - PLATE_DEF.R * u;
    cakeRight = cx + PLATE_DEF.R * u;
    // Bán kính lớn nhất của cơn lốc (đơn vị bánh) để lốc không tràn ra ngoài mép màn hình.
    swRmax = clamp((Math.min(cx, W - cx) - 12) / (1.1 * Math.max(1, u)), 1.0, 1.9);

    var bRng = mulberry32(SEED + 313);
    for (var i = 0; i < NBL; i++) {
      if (Math.abs(balNx[i] * W - cx) < 1.4 * u) balNx[i] = pickBalloonNx(bRng);
    }
    if (spriteDpr !== dpr || spritePal !== palName) rebuildSprites();
    rebuildBackgroundAndGradients();
    rebuildCandles();
  }

  function onResize() {
    if (resizeRaf || !initialized) return;
    resizeRaf = global.requestAnimationFrame(function () {
      resizeRaf = 0;
      if (!initialized) return;
      computeLayout();
      emit('layout', getLayoutObj());
      if (calm) renderCalm();
    });
  }

  function getLayoutObj() {
    // bottomY = mép trước thấp nhất của đĩa bánh (để đặt dòng gợi ý ngay bên dưới, không đè lên đĩa)
    var bottomY = floorY + (PLATE_DEF.R * K_FLAT - PLATE_DEF.y0) * u;
    return { W: W, H: H, portrait: portrait, cx: cx, floorY: floorY, cakeTopY: cakeTopY, flameTopY: flameTopY, cakeLeft: cakeLeft, cakeRight: cakeRight, bottomY: bottomY };
  }

  /* ---- Dynamic Particle Spawners ---- */
  function clearDynamicParticles() {
    spActive.fill(0); smActive.fill(0); cfActive.fill(0);
    for (var i = 0; i < MAX_ROCKETS; i++) rockets[i].active = false;
    celebActive = false; celebT = 0; celebBlinkLeft = 0; celebConfettiSpawned = 0; celebDelayTimer = -1;
  }

  function spawnSpark(x, y, vx, vy, life, size, colIdx, grav, drag, hasTrail, inward) {
    var idx = spCursor; spCursor = (spCursor + 1) % MAX_SPARKS;
    spActive[idx] = 1; spX[idx] = x; spY[idx] = y; spPx[idx] = x; spPy[idx] = y;
    spVx[idx] = vx; spVy[idx] = vy; spLife[idx] = life; spMaxLife[idx] = life;
    spSize[idx] = size; spGrav[idx] = grav; spDrag[idx] = drag; spCol[idx] = colIdx; spTrail[idx] = hasTrail ? 1 : 0;
    spIn[idx] = inward ? 1 : 0;
  }

  function spawnIgnitionSparks(x, y) {
    for (var i = 0; i < 10; i++) {
      var ang = -HALF_PI + (Math.random() - 0.5) * 2.2, spd = 30 + Math.random() * 60;
      spawnSpark(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, 0.35 + Math.random() * 0.2, 4 + Math.random() * 4, i % 3 === 0 ? 4 : 3, 60, 0.96, false);
    }
  }

  function spawnSmokeWisp(x, y) {
    var count = level.name === 'high' ? 14 : level.name === 'mid' ? 10 : 6;
    for (var i = 0; i < count; i++) {
      var idx = smCursor; smCursor = (smCursor + 1) % MAX_SMOKE;
      smActive[idx] = 1; smX[idx] = x + (Math.random() - 0.5) * 3; smY[idx] = y;
      smVy[idx] = -(28 + Math.random() * 14); smAge[idx] = 0;
      smDelay[idx] = (i / count) * 0.42 + Math.random() * 0.08;
      smPhase[idx] = Math.random() * TWO_PI; smAmp[idx] = 4 + Math.random() * 8;
    }
  }

  function startCelebration() {
    celebActive = true; celebT = 0; celebBlinkLeft = 2.0; celebConfettiSpawned = 0;
    var fwCount = level.fireworks;
    // Pháo hoa nổ hai bên phần trên của bánh (không sát mép trên, không nổ đè lên tấm thiệp khi màn hình ngang).
    var minBy = Math.max(40, flameTopY - 0.7 * u);
    var maxBy = Math.max(minBy + 20, flameTopY + 0.35 * u);
    var maxBx = portrait ? W - 40 : Math.max(80, Math.min(W - 40, W * 0.5));
    for (var i = 0; i < MAX_ROCKETS; i++) {
      var rk = rockets[i];
      if (i >= fwCount) { rk.active = false; continue; }
      var side = (i % 2 === 0 ? -1 : 1);
      rk.bx = clamp(cx + side * (0.75 + Math.random() * 0.75) * u, 40, maxBx);
      rk.by = minBy + Math.random() * (maxBy - minBy);
      var sx = clamp(rk.bx + (Math.random() - 0.5) * 0.3 * u, 28, W - 28);
      rk.active = true; rk.delay = i * 0.35; rk.t = 0;
      rk.sx = sx; rk.sy = floorY; rk.x = sx; rk.y = floorY; rk.px = sx; rk.py = floorY;
      rk.col = i % 4;
    }
  }

  function explodeFirework(bx, by, baseCol) {
    var n = level.sparks;
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * TWO_PI, spd = 60 + Math.random() * 170;
      var col = Math.random() < 0.22 ? 4 : (Math.random() < 0.55 ? baseCol : Math.floor(Math.random() * 4));
      spawnSpark(bx, by, Math.cos(ang) * spd, Math.sin(ang) * spd, 1.1 + Math.random() * 0.7, 5 + Math.random() * 6, col, 85, 0.985, true);
    }
  }

  function spawnConfettiPiece(idx) {
    cfActive[idx] = 1; cfX[idx] = Math.random() * W; cfY[idx] = -20 - Math.random() * (H * 0.25);
    cfVy[idx] = 70 + Math.random() * 80; cfSwayAmp[idx] = 18 + Math.random() * 28;
    cfSwayFreq[idx] = 1.6 + Math.random() * 2.2; cfPhase[idx] = Math.random() * TWO_PI;
    cfAngle[idx] = Math.random() * TWO_PI; cfSpin[idx] = (Math.random() - 0.5) * 6;
    cfSpin2[idx] = Math.random() * TWO_PI; cfSpin2Rate[idx] = 4 + Math.random() * 5; cfCol[idx] = idx % 5;
  }

  /* ---- Neon Stroke & Cylinder Path Helpers ---- */
  function strokeGlow(colour, coreCol, coreW, alphaMult, dashLen, progress) {
    if (alphaMult <= 0.005) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var dashed = progress !== undefined && progress < 0.999 && dashLen > 0;
    if (dashed) ctx.setLineDash([dashLen * progress, dashLen + 6]);
    if (level.glowPasses >= 3) {
      ctx.lineWidth = coreW * 7; ctx.globalAlpha = Math.min(1, 0.07 * alphaMult); ctx.strokeStyle = colour; ctx.stroke();
    }
    ctx.lineWidth = coreW * 3.2; ctx.globalAlpha = Math.min(1, 0.18 * alphaMult); ctx.strokeStyle = colour; ctx.stroke();
    ctx.lineWidth = coreW; ctx.globalAlpha = Math.min(1, 0.95 * alphaMult); ctx.strokeStyle = coreCol; ctx.stroke();
    if (dashed) ctx.setLineDash([]);
  }

  function sampleArc(R, y, thStart, thEnd, segs) {
    var len = 0, px = 0, py = 0;
    for (var i = 0; i <= segs; i++) {
      var th = thStart + (thEnd - thStart) * (i / segs);
      var x = cx + R * u * Math.cos(th), sy = floorY - y * u + R * u * K_FLAT * Math.sin(th);
      bufX[i] = x; bufY[i] = sy;
      if (i > 0) len += Math.hypot(x - px, sy - py);
      px = x; py = sy;
    }
    return len;
  }

  function traceBuffer(count, moveFirst) {
    if (moveFirst) ctx.moveTo(bufX[0], bufY[0]);
    for (var i = 1; i <= count; i++) ctx.lineTo(bufX[i], bufY[i]);
  }

  function drawCylinderOutlines(R, y0, y1, col, coreCol, coreW, p, botLen, segs, am) {
    if (am === undefined) am = 1; // am > 1: viền sáng bừng (lúc vừa ghép xong)
    var lx = cx - R * u, rx = cx + R * u, yTopS = floorY - y1 * u, yBotS = floorY - y0 * u;
    var backLen = sampleArc(R, y1, Math.PI, TWO_PI, segs);
    ctx.beginPath(); traceBuffer(segs, true); strokeGlow(col, coreCol, coreW, 0.45 * am, backLen, p);

    var frontLen = sampleArc(R, y1, Math.PI, 0, segs);
    ctx.beginPath(); traceBuffer(segs, true); strokeGlow(col, coreCol, coreW, 1.0 * am, frontLen, p);

    var sideH = Math.abs(yBotS - yTopS);
    sampleArc(R, y0, Math.PI, 0, segs);
    ctx.beginPath(); ctx.moveTo(lx, yTopS); ctx.lineTo(lx, yBotS); traceBuffer(segs, false); ctx.lineTo(rx, yTopS);
    strokeGlow(col, coreCol, coreW, 0.95 * am, botLen + sideH * 2, p);
  }

  /* ---- Per-Frame Simulation Update ---- */
  function updateSimulation(dt) {
    var i;
    wind += (windTarget - wind) * 0.18;

    for (i = 0; i < level.bokeh; i++) {
      var nx = bokehNx[i] + (bokehVx[i] * dt) / W, ny = bokehNy[i] + (bokehVy[i] * dt) / H;
      var mx = (bokehR[i] + 10) / W, my = (bokehR[i] + 10) / H;
      bokehNx[i] = nx < -mx ? 1 + mx : nx > 1 + mx ? -mx : nx;
      bokehNy[i] = ny < -my ? 1 + my : ny > 1 + my ? -my : ny;
    }

    for (i = 0; i < level.balloons; i++) {
      var bny = balNy[i] + (balVy[i] * dt) / H;
      if (bny * H < -130) { bny = (H + 110) / H; balNx[i] = pickBalloonNx(Math.random); }
      balNy[i] = bny;
    }

    if (state !== 'idle') {
      for (i = 0; i < level.motes; i++) {
        moteOy[i] += (moteVy[i] * dt) / Math.max(1, u);
        if (moteOy[i] > 1.9) { moteOy[i] = 0; moteOx[i] = (Math.random() - 0.5) * 3.2; }
      }
    }

    // Build phases, flame ignition & relight
    if (state === 'building') {
      if (!relighting) {
        while (phaseEmittedIdx < PHASES.length && T >= PHASES[phaseEmittedIdx].t0) {
          emit('phase', PHASES[phaseEmittedIdx].name); phaseEmittedIdx++;
        }
        if (!inSparksDone && T >= FLAME_T0 - RELIGHT_LEAD && candles.length > 0) {
          inSparksDone = true; spawnInwardSparks(FLAME_T0 - T, FLAME_STEP);
        }
        if (T >= FLAME_T0 && candles.length > 0) {
          var allDone = true;
          for (i = 0; i < candles.length; i++) {
            var c = candles[i], st = FLAME_T0 + i * FLAME_STEP;
            if (T >= st) {
              if (!c.ignited) { c.ignited = true; spawnIgnitionSparks(c.wickX, c.wickTopY); }
              var fp = clamp01((T - st) / 0.35);
              c.ignite = fp >= 1 ? 1 : Math.max(0, easeOutBack(fp));
              if (fp < 1) allDone = false;
            } else allDone = false;
          }
          if (allDone) {
            for (i = 0; i < candles.length; i++) candles[i].ignite = 1;
            state = 'lit'; shockAt = Tg; shockBig = true; emit('lit');
          }
        }
      } else {
        relightElapsed += dt;
        var allRelit = true;
        for (i = 0; i < candles.length; i++) {
          var cr = candles[i], rst = RELIGHT_LEAD + i * RELIGHT_STEP;
          if (relightElapsed >= rst) {
            if (!cr.ignited) { cr.ignited = true; spawnIgnitionSparks(cr.wickX, cr.wickTopY); }
            var rfp = clamp01((relightElapsed - rst) / 0.35);
            cr.ignite = rfp >= 1 ? 1 : Math.max(0, easeOutBack(rfp));
            if (rfp < 1) allRelit = false;
          } else allRelit = false;
        }
        if (allRelit) {
          for (i = 0; i < candles.length; i++) candles[i].ignite = 1;
          relighting = false; state = 'lit'; shockAt = Tg; shockBig = false; emit('lit');
        }
      }
    }

    // Blow-out sequence (left -> right staggered 0.05 s)
    if (state === 'blowing') {
      blowElapsed += dt;
      var allOut = true;
      for (i = 0; i < blowOrder.length; i++) {
        var cb = candles[blowOrder[i]], bst = i * 0.05;
        if (blowElapsed < bst) { allOut = false; continue; }
        var bp = clamp01((blowElapsed - bst) / 0.28);
        cb.ignite = Math.max(0, 1 - bp * bp);
        cb.blowLean = bp * 0.6;
        if (bp >= 1) {
          if (!cb.blowDone) {
            cb.blowDone = true; cb.ignite = 0; cb.wickGlow = 0.6;
            spawnSmokeWisp(cb.wickX, cb.wickTopY);
          }
        } else allOut = false;
      }
      if (allOut) { state = 'out'; celebDelayTimer = 0.6; emit('blown'); }
    }

    for (i = 0; i < candles.length; i++) {
      if (candles[i].wickGlow > 0) candles[i].wickGlow = Math.max(0, candles[i].wickGlow - dt);
    }

    if (celebDelayTimer >= 0) {
      celebDelayTimer -= dt;
      if (celebDelayTimer <= 0) { celebDelayTimer = -1; emit('celebrate'); startCelebration(); }
    }

    if (celebActive) {
      celebT += dt;
      if (celebBlinkLeft > 0) celebBlinkLeft = Math.max(0, celebBlinkLeft - dt);
      var targetCf = Math.min(level.confetti, Math.floor((celebT / 1.2) * level.confetti));
      while (celebConfettiSpawned < targetCf) spawnConfettiPiece(celebConfettiSpawned++);

      var anyRocket = false;
      for (i = 0; i < MAX_ROCKETS; i++) {
        var rk = rockets[i];
        if (!rk.active) continue;
        anyRocket = true;
        if (celebT < rk.delay) continue;
        rk.t += dt;
        var rp = clamp01(rk.t / 0.55);
        rk.px = rk.x; rk.py = rk.y;
        rk.x = rk.sx + (rk.bx - rk.sx) * rp;
        rk.y = rk.sy + (rk.by - rk.sy) * easeOutCubic(rp);
        if (Math.random() < 0.65) {
          spawnSpark(rk.x, rk.y, (Math.random() - 0.5) * 18, 12 + Math.random() * 25, 0.28, 3.5, rk.col, 30, 0.94, false);
        }
        if (rp >= 1) { rk.active = false; explodeFirework(rk.bx, rk.by, rk.col); }
      }
      if (!anyRocket && celebT > 7.5) celebActive = false;
    }

    var dt60 = dt * 60;
    for (i = 0; i < MAX_SPARKS; i++) {
      if (!spActive[i]) continue;
      spLife[i] -= dt;
      if (spLife[i] <= 0) { spActive[i] = 0; continue; }
      spPx[i] = spX[i]; spPy[i] = spY[i];
      spVy[i] += spGrav[i] * dt;
      var damp = Math.pow(spDrag[i], dt60);
      spVx[i] *= damp; spVy[i] *= damp;
      spX[i] += spVx[i] * dt; spY[i] += spVy[i] * dt;
    }
    for (i = 0; i < MAX_SMOKE; i++) {
      if (!smActive[i]) continue;
      if (smDelay[i] > 0) { smDelay[i] -= dt; continue; }
      smAge[i] += dt;
      if (smAge[i] >= 2.2) { smActive[i] = 0; continue; }
      smY[i] += smVy[i] * dt;
      smX[i] += Math.sin(Tg * 2.1 + smPhase[i]) * smAmp[i] * dt;
    }
    for (i = 0; i < MAX_CONFETTI; i++) {
      if (!cfActive[i]) continue;
      cfY[i] += cfVy[i] * dt;
      cfX[i] += Math.sin(Tg * cfSwayFreq[i] + cfPhase[i]) * cfSwayAmp[i] * dt;
      cfAngle[i] += cfSpin[i] * dt; cfSpin2[i] += cfSpin2Rate[i] * dt;
      if (cfY[i] > H + 16) cfActive[i] = 0;
    }
  }

  /* ---- Scene Layers: Background, Reflection, Floor & Motes ---- */
  function drawBackgroundLayer() {
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';
    var i, x, y, sz, a, starMaxY = floorY * 0.98;
    for (i = 0; i < level.stars; i++) {
      a = starAlpha[i] * (calm ? 0.85 : (0.55 + 0.45 * Math.sin(Tg * starSpeed[i] + starPhase[i])));
      if (a <= 0.02) continue;
      x = starNx[i] * W; y = starNy[i] * starMaxY; sz = starSize[i] * 3.8;
      ctx.globalAlpha = a; ctx.drawImage(sprStar, x - sz * 0.5, y - sz * 0.5, sz, sz);
    }
    // Màn hình ngang: tấm thiệp nằm nửa phải, nên đốm sáng và bóng bay bên đó mờ bớt cho chữ dễ đọc.
    var cardX = portrait ? Infinity : W * 0.5;
    for (i = 0; i < level.bokeh; i++) {
      x = bokehNx[i] * W; y = bokehNy[i] * H; sz = bokehR[i] * 2;
      ctx.globalAlpha = bokehAlpha[i] * (x > cardX ? 0.45 : 1); ctx.drawImage(sprBokeh[bokehCol[i]], x - bokehR[i], y - bokehR[i], sz, sz);
    }
    for (i = 0; i < level.balloons; i++) {
      var sc = balScale[i], bw = 100 * sc, bh = 176 * sc;
      x = balNx[i] * W + (calm ? 0 : Math.sin(Tg * 0.7 + balPhase[i]) * 10);
      y = balNy[i] * H;
      ctx.globalAlpha = (0.28 + ((sc - 0.55) / 0.45) * 0.27) * (x > cardX ? 0.5 : 1);
      ctx.drawImage(sprBalloons[balCol[i]], x - bw * 0.5, y - bh * 0.30, bw, bh);
    }
  }

  function drawReflectionLayer() {
    if (level.ref <= 0 || state === 'idle' || !refReady || !refCanvas) return;
    var hRef = Math.min(H - floorY, refCapH);
    if (hRef <= 1) return;
    var srcH = Math.max(1, Math.round(refH * (hRef / refCapH)));
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.30;
    ctx.drawImage(refCanvas, 0, 0, refW, srcH, cx - 2.1 * u, floorY, 4.2 * u, hRef);
  }

  function captureReflection() {
    if (level.ref <= 0 || state === 'idle' || !refCtx) return;
    var sx = Math.round((cx - 2.1 * u) * dpr), sy = Math.round((floorY - refCapH) * dpr);
    var sw = Math.round(4.2 * u * dpr), sh = Math.round(refCapH * dpr);
    if (sw <= 0 || sh <= 0) return;
    var clX = Math.max(0, sx), clY = Math.max(0, sy);
    var clW = Math.min(canvas.width, sx + sw) - clX, clH = Math.min(canvas.height, sy + sh) - clY;
    if (clW <= 0 || clH <= 0) return;

    refCtx.globalCompositeOperation = 'source-over'; refCtx.globalAlpha = 1;
    refCtx.clearRect(0, 0, refW, refH);
    refCtx.save(); refCtx.translate(0, refH); refCtx.scale(1, -1);
    refCtx.drawImage(canvas, clX, clY, clW, clH, ((clX - sx) / sw) * refW, ((clY - sy) / sh) * refH, (clW / sw) * refW, (clH / sh) * refH);
    refCtx.restore();

    refCtx.globalCompositeOperation = 'destination-in';
    refCtx.fillStyle = refMaskGrad; refCtx.fillRect(0, 0, refW, refH);
    refCtx.globalCompositeOperation = 'source-over';
    refReady = true;
  }

  function getMeanLit() {
    if (candles.length === 0) return 0;
    var sum = 0;
    for (var i = 0; i < candles.length; i++) sum += Math.min(1, candles[i].ignite);
    return sum / candles.length;
  }

  function drawFloorAndMotes() {
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = floorLineGrad;
    ctx.fillRect(cx - 2.1 * u, floorY - 0.6, 4.2 * u, 1.2);

    if (state !== 'idle' && (calm || T >= PLATE_DEF.c0)) {
      var plateP = calm ? 1 : smoothstep(PLATE_DEF.c0, PLATE_DEF.lock, T);
      var pw = 3.0 * u, ph = 0.55 * u;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 * plateP;
      ctx.drawImage(sprFloorGlow, cx - pw * 0.5, floorY - ph * 0.5, pw, ph);
      var litFrac = getMeanLit();
      if (litFrac > 0.01) {
        ctx.globalAlpha = 0.15 * litFrac;
        ctx.drawImage(sprWarmGlow, cx - pw * 0.45, floorY - ph * 0.45, pw * 0.9, ph * 0.9);
      }
    }

    if (state !== 'idle') {
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < level.motes; i++) {
        var fade = smoothstep(0, 0.25, moteOy[i]) * smoothstep(1.9, 1.5, moteOy[i]);
        var ma = 0.55 * fade * (calm ? 0.75 : (0.5 + 0.5 * Math.sin(Tg * moteSpeed[i] + motePhase[i])));
        if (ma <= 0.015) continue;
        var mx = cx + moteOx[i] * u, my = floorY - moteOy[i] * u, ms = moteSize[i] * 5.2;
        ctx.globalAlpha = ma; ctx.drawImage(sprGlow32[moteCol[i]], mx - ms * 0.5, my - ms * 0.5, ms, ms);
      }
    }
  }

  /* ---- Cake Parts: Plate, Glitter, Frosting, Decor & Tiers ---- */
  function getBlinkBrightness(idx) {
    if (celebBlinkLeft > 0) return (Math.floor(celebT * 6) % 2 === 0) ? 1.0 : 0.22;
    return calm ? 0.88 : (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(Tg * 3.2 - idx * 0.9)));
  }

  function drawPlate(rot) {
    if (!calm && T < PLATE_DEF.c0) return;
    // Hạt đáp dần xuống: thân đĩa hiện mờ dần, viền neon chạy một vòng rồi lóe sáng lúc hạt cuối cùng đáp.
    var lock = PLATE_DEF.lock;
    var p = calm ? 1 : smoothstep(lock - 0.75, lock, T);
    var tr = calm ? 1 : easeOutCubic(clamp01((T - lock + 0.85) / 0.85));
    var am = calm ? 1 : 1 + 1.8 * lockFlash(lock);
    var R = PLATE_DEF.R, y0 = PLATE_DEF.y0, y1 = PLATE_DEF.y1, segs = 44;
    var coreW = Math.max(1.1, u * 0.011), lx = cx - R * u, rx = cx + R * u, yTopS = floorY - y1 * u, yBotS = floorY - y0 * u;
    if (p <= 0.003 && tr <= 0.003) { drawPlateGlints(rot); return; }

    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = p;
    ctx.beginPath(); ctx.moveTo(lx, yTopS); ctx.lineTo(lx, yBotS);
    var botLen = sampleArc(R, y0, Math.PI, 0, segs); traceBuffer(segs, false);
    ctx.lineTo(rx, yTopS); sampleArc(R, y1, 0, Math.PI, segs); traceBuffer(segs, false);
    ctx.closePath(); ctx.fillStyle = plateBodyGrad; ctx.fill();

    sampleArc(R, y1, 0, TWO_PI, 56);
    ctx.beginPath(); traceBuffer(56, true); ctx.closePath();
    ctx.fillStyle = 'rgba(' + pal.body + ',0.06)'; ctx.fill();

    if (tr > 0.003) drawCylinderOutlines(R, y0, y1, pal.c2, c2Core, coreW, tr, botLen, segs, am);

    // 14 chasing bead lights around plate rim
    ctx.globalCompositeOperation = 'lighter';
    var nB = PLATE_DEF.beads, beadY = (y0 + y1) * 0.5, bSz = Math.max(8, 0.075 * u);
    for (var i = 0; i < nB; i++) {
      var th = (i / nB) * TWO_PI + rot, s = Math.sin(th);
      var bx = cx + R * u * Math.cos(th), by = floorY - beadY * u + R * u * K_FLAT * s;
      ctx.globalAlpha = p * (s < 0 ? 0.35 : 1.0) * getBlinkBrightness(i) * 0.9;
      ctx.drawImage(sprGlow32[i % 4], bx - bSz * 0.5, by - bSz * 0.5, bSz, bSz);
    }
    drawPlateGlints(rot);
  }

  function drawTierGlitter(tIdx, rot, mode) {
    // mode: 0 = back wall (sin < 0), 1 = front wall (sin >= 0), 2 = top surface
    var g = tierGlitter[tIdx], count = tierGlitterCount[tIdx];
    var sizeMult = (level.name === 'high' ? 1.25 : 1.0) * 5.0;
    // Hạt bay tới (bầy hạt vẽ lúc đang bay); đáp xong thì vẽ ở đây, lóe to một chút trong 0.45 giây đầu.
    var popOn = !calm && state === 'building' && !relighting;
    ctx.globalCompositeOperation = 'lighter';

    for (var i = 0; i < count; i++) {
      if (mode === 2 ? !g.isTop[i] : g.isTop[i]) continue;
      var since = calm ? 99 : T - g.arrive[i];
      if (since < 0) continue;
      var th = g.th0[i] + rot, s = Math.sin(th);
      if (mode === 0 && s >= 0) continue;
      if (mode === 1 && s < 0) continue;

      var tx = cx + g.r[i] * u * Math.cos(th);
      var ty = floorY - g.y[i] * u + g.r[i] * u * K_FLAT * s;
      var pop = (popOn && since < 0.45) ? 1 - since / 0.45 : 0;
      var tw = calm ? 0.85 : (0.55 + 0.45 * Math.sin(Tg * g.speed[i] + g.phase[i]));
      var a = (g.alpha[i] * tw + pop * 0.7) * (mode === 0 ? 0.22 : 1.0);
      if (a <= 0.015) continue;
      var sz = g.size[i] * sizeMult * (1 + 0.8 * pop * pop);
      ctx.globalAlpha = a > 1 ? 1 : a; ctx.drawImage(sprGlow32[g.col[i]], tx - sz * 0.5, ty - sz * 0.5, sz, sz);
    }
  }

  function evalDripDepth(dr, th, rot, frostEl) {
    var sum = 0;
    for (var i = 0; i < dr.count; i++) {
      var grow = calm ? 1 : clamp01((frostEl - dr.delay[i]) / 0.55);
      if (grow <= 0) continue;
      var sc = grow >= 1 ? 1 : Math.max(0, easeOutBack(grow));
      var thi = (dr.th0[i] + rot) % TWO_PI;
      if (thi < 0) thi += TWO_PI;
      var diff = th - thi;
      if (diff > Math.PI) diff -= TWO_PI; else if (diff < -Math.PI) diff += TWO_PI;
      var x = diff / dr.w[i];
      if (x > -1 && x < 1) sum += dr.len[i] * sc * Math.pow(1 - x * x, 1.6);
    }
    return sum;
  }

  function drawTier(tIdx, rot) {
    var td = TIER_DEFS[tIdx];
    if (!calm && T < td.c0) return;
    // Giống đĩa: thân tầng hiện dần theo số hạt đã đáp, viền chạy một vòng rồi lóe sáng lúc ghép xong.
    var p = calm ? 1 : smoothstep(td.lock - 0.75, td.lock, T);
    var tr = calm ? 1 : easeOutCubic(clamp01((T - td.lock + 0.85) / 0.85));
    var am = calm ? 1 : 1 + 1.8 * lockFlash(td.lock);
    var R = td.R, y0 = td.y0, y1 = td.y1, segs = 44;
    var coreW = Math.max(1.1, u * 0.011), lx = cx - R * u, rx = cx + R * u, yTopS = floorY - y1 * u, yBotS = floorY - y0 * u;
    var i, th, s, px, py;

    // a) Back glitter
    drawTierGlitter(tIdx, rot, 0);

    // b) Side-wall glass body
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = p;
    ctx.beginPath(); ctx.moveTo(lx, yTopS); ctx.lineTo(lx, yBotS);
    var botLen = sampleArc(R, y0, Math.PI, 0, segs); traceBuffer(segs, false);
    ctx.lineTo(rx, yTopS); sampleArc(R, y1, 0, Math.PI, segs); traceBuffer(segs, false);
    ctx.closePath(); ctx.fillStyle = tierBodyGrads[tIdx]; ctx.fill();

    var showDecor = calm || T >= DECOR_T0;
    var decorP = calm ? 1 : clamp01((T - DECOR_T0) / 1.10);

    // c) Pearl border
    if (showDecor) {
      ctx.globalCompositeOperation = 'lighter';
      var pBase = Math.max(6, 0.022 * u * 4.6);
      for (i = 0; i < td.pearls; i++) {
        th = (i / td.pearls) * TWO_PI + rot; s = Math.sin(th);
        if (s <= 0) continue;
        px = cx + R * u * Math.cos(th); py = floorY - y0 * u + R * u * K_FLAT * s;
        var popP = calm ? 1 : clamp01((decorP - ((px - lx) / (2 * R * u)) * 0.55) / 0.35);
        if (popP <= 0) continue;
        var pSz = pBase * (popP >= 1 ? 1 : Math.max(0.1, easeOutBack(popP)));
        ctx.globalAlpha = 0.85 * smoothstep(0, 0.2, s) * Math.min(1, popP * 2);
        ctx.drawImage(sprGlow32[4], px - pSz * 0.5, py - pSz * 0.5, pSz, pSz);
      }
    }

    // d) Sprinkles (front only, rotated cached sprite)
    if (showDecor) {
      var sp = tierSprinkles[tIdx], spLen = Math.max(5, 0.04 * u * 1.45), spWid = spLen * (12 / 22);
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < sp.count; i++) {
        th = sp.th0[i] + rot; s = Math.sin(th);
        if (s <= 0.08) continue;
        var popS = calm ? 1 : clamp01((decorP - sp.delay[i]) / 0.35);
        if (popS <= 0) continue;
        px = cx + R * u * Math.cos(th); py = floorY - sp.y[i] * u + R * u * K_FLAT * s;
        var sa = smoothstep(0.08, 0.35, s) * (calm ? 0.9 : (0.78 + 0.22 * Math.sin(Tg * 2.8 + sp.phase[i]))) * Math.min(1, popS * 2);
        var scS = popS >= 1 ? 1 : Math.max(0.1, easeOutBack(popS));
        var ca = Math.cos(sp.rot[i]) * dpr * scS, saR = Math.sin(sp.rot[i]) * dpr * scS;
        ctx.globalAlpha = sa; ctx.setTransform(ca, saR, -saR, ca, px * dpr, py * dpr);
        ctx.drawImage(sprSprinkles[sp.col[i]], -spLen * 0.5, -spWid * 0.5, spLen, spWid);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // e) LED garland & bulbs (front only, left->right switch-on)
    if (showDecor) {
      var yMid = y0 + (y1 - y0) * 0.46, ledN = td.ledN, ledSegs = 48;
      var xLim = lx + (2 * R * u) * easeOutCubic(decorP), ledPts = 0;
      for (i = 0; i <= ledSegs; i++) {
        th = Math.PI - (i / ledSegs) * Math.PI;
        px = cx + R * u * Math.cos(th);
        if (!calm && decorP < 1 && px > xLim) break;
        py = floorY - (yMid + 0.055 * Math.abs(Math.sin(ledN * (th - rot)))) * u + R * u * K_FLAT * Math.sin(th);
        bufX[ledPts] = px; bufY[ledPts] = py; ledPts++;
      }
      if (ledPts > 1) {
        ctx.beginPath(); ctx.moveTo(bufX[0], bufY[0]);
        for (i = 1; i < ledPts; i++) ctx.lineTo(bufX[i], bufY[i]);
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = pal.rim; ctx.lineWidth = Math.max(2.2, coreW * 2.2); ctx.globalAlpha = 0.22; ctx.stroke();
        ctx.strokeStyle = rimCore; ctx.lineWidth = Math.max(0.85, coreW * 0.72); ctx.globalAlpha = 0.78; ctx.stroke();
      }
      var bulbSz = Math.max(10, 0.095 * u);
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < td.bulbs; i++) {
        var bTh0 = (i / td.bulbs) * TWO_PI; th = bTh0 + rot; s = Math.sin(th);
        if (s <= 0) continue;
        px = cx + R * u * Math.cos(th);
        if (!calm && decorP < 1 && px > xLim) continue;
        var bFade = (calm || decorP >= 1) ? 1 : clamp01((xLim - px) / (0.18 * R * u));
        py = floorY - (yMid + 0.055 * Math.abs(Math.sin(ledN * bTh0))) * u + R * u * K_FLAT * s;
        ctx.globalAlpha = smoothstep(0, 0.18, s) * getBlinkBrightness(i) * bFade;
        ctx.drawImage(sprGlow64[i % 4], px - bulbSz * 0.5, py - bulbSz * 0.5, bulbSz, bulbSz);
      }
    }

    // f) Front wall glitter
    drawTierGlitter(tIdx, rot, 1);

    // g) Frosting drips
    if (calm || T >= FROST_T0) {
      var frostEl = calm ? 10 : (T - FROST_T0), lipP = calm ? 1 : easeOutCubic(clamp01(frostEl / 0.40));
      var dr = tierDrips[tIdx], dSegs = 160; // nhiều điểm để giọt kem tròn, không bị nhọn

      sampleArc(R, y1, Math.PI, 0, dSegs);
      ctx.beginPath(); traceBuffer(dSegs, true);
      for (i = 0; i <= dSegs; i++) {
        th = (i / dSegs) * Math.PI;
        var dy = y1 - (0.03 * lipP + evalDripDepth(dr, th, rot, frostEl));
        bufX[i] = cx + R * u * Math.cos(th);
        bufY[i] = floorY - dy * u + R * u * K_FLAT * Math.sin(th);
        ctx.lineTo(bufX[i], bufY[i]);
      }
      ctx.closePath(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = lipP;
      ctx.fillStyle = tierFrostGrads[tIdx]; ctx.fill();

      ctx.beginPath(); traceBuffer(dSegs, true);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = pal.rim; ctx.lineWidth = coreW * 2.8; ctx.globalAlpha = 0.22 * lipP; ctx.stroke();
      ctx.strokeStyle = rimCore; ctx.lineWidth = Math.max(0.95, coreW * 0.85); ctx.globalAlpha = 0.88 * lipP; ctx.stroke();
    }

    // h) Top surface fill + highlight + top glitter
    sampleArc(R, y1, 0, TWO_PI, 56);
    ctx.beginPath(); traceBuffer(56, true); ctx.closePath();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = p;
    ctx.fillStyle = 'rgba(' + pal.body + ',0.10)'; ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.07 * p;
    ctx.fillStyle = pal.rim; ctx.fill();
    drawTierGlitter(tIdx, rot, 2);

    // i) Neon outline glow strokes
    if (tr > 0.003) drawCylinderOutlines(R, y0, y1, pal.rim, rimCore, coreW, tr, botLen, segs, am);
  }

  /* ---- Candles, Flames, Smoke, Sparks, Fireworks & Confetti ---- */
  function drawCandlesAndFlames() {
    if (state === 'idle' || candles.length === 0 || (!calm && state === 'building' && !relighting && T < CANDLE_LOCK - 0.55)) return;
    var litFrac = getMeanLit(), i, c, n = candles.length;
    // Lúc dựng bánh: cây nến / con số hiện ra đúng chỗ bầy hạt vừa ghép thành, rồi lóe sáng một cái.
    var forming = !calm && state === 'building' && !relighting;
    var gp = forming ? smoothstep(CANDLE_LOCK - 0.55, CANDLE_LOCK, T) : 1;
    var cFlash = calm ? 0 : lockFlash(CANDLE_LOCK);

    if (litFrac > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      var tw = 1.6 * u, th = 0.5 * u, aw = 2.8 * u;
      ctx.globalAlpha = 0.22 * litFrac; ctx.drawImage(sprWarmGlow, cx - tw * 0.5, cakeTopY - th * 0.5, tw, th);
      ctx.globalAlpha = 0.10 * litFrac; ctx.drawImage(sprWarmGlow, cx - aw * 0.5, flameTopY + 0.1 * u - aw * 0.5, aw, aw);
    }

    for (i = 0; i < n; i++) {
      c = candles[i];
      if (gp <= 0.003) break;
      var sc = gp >= 1 ? 1 : 0.92 + 0.08 * gp, midY = c.baseY - c.h * 0.5;

      ctx.save();
      if (sc !== 1) { ctx.translate(c.x, midY); ctx.scale(sc, sc); ctx.translate(-c.x, -midY); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = gp;
      ctx.drawImage(c.sprite.canvas, c.drawX, c.drawY, c.sprite.lw, c.sprite.lh);
      if (cFlash > 0.01) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, 0.85 * cFlash);
        ctx.drawImage(c.sprite.canvas, c.drawX, c.drawY, c.sprite.lw, c.sprite.lh);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = gp;
      }

      ctx.beginPath(); ctx.moveTo(c.wickX, c.wickY); ctx.lineTo(c.wickX, c.wickTopY);
      ctx.strokeStyle = 'rgba(40,25,20,0.9)'; ctx.lineWidth = Math.max(1.3, 0.012 * u); ctx.lineCap = 'round'; ctx.stroke();

      if (c.wickGlow > 0) {
        var eg = c.wickGlow / 0.6, es = Math.max(8, 0.08 * u) * (0.6 + 0.4 * eg);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9 * eg;
        ctx.drawImage(sprWarmGlow, c.wickX - es * 0.5, c.wickTopY - es * 0.5, es, es);
      }
      ctx.restore();
    }

    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < n; i++) {
      c = candles[i];
      if (c.ignite <= 0.005) continue;
      var ph = c.phase;
      var flick = calm ? 1 : (1 + 0.07 * Math.sin(Tg * 13 + ph) + 0.05 * Math.sin(Tg * 23.7 + 2 * ph));
      var lean = calm ? 0 : (wind * 0.55 + 0.05 * Math.sin(Tg * 2.3 + ph) + c.blowLean);
      var shrink = calm ? 1 : (1 - 0.45 * wind * (0.5 + 0.5 * Math.sin(Tg * 31 + ph)));
      var fh = FLAME_H * u * flick * c.ignite * shrink, fw = fh * 0.48;
      var midX = c.wickX + Math.sin(lean) * fh * 0.5, midY = c.wickTopY - Math.cos(lean) * fh * 0.5;
      var gSz = 0.62 * u * Math.min(1.15, c.ignite);

      ctx.globalAlpha = Math.min(1, 0.55 * flick * Math.min(1, c.ignite));
      ctx.drawImage(sprFlameGlow, midX - gSz * 0.5, midY - gSz * 0.5, gSz, gSz);

      ctx.save(); ctx.translate(c.wickX, c.wickTopY); ctx.rotate(lean);
      ctx.globalAlpha = Math.min(1, c.ignite);
      ctx.drawImage(sprFlameBody, -fw * 0.5, -fh * 0.96, fw, fh);
      ctx.restore();
    }
  }

  function drawSmokeAndSparks() {
    var i;
    ctx.globalCompositeOperation = 'source-over';
    if (calm && calmSmoke) {
      for (i = 0; i < candles.length; i++) {
        var c = candles[i];
        ctx.globalAlpha = 0.26; ctx.drawImage(sprSmoke, c.wickX - 10, c.wickTopY - 26, 20, 20);
        ctx.globalAlpha = 0.16; ctx.drawImage(sprSmoke, c.wickX - 15, c.wickTopY - 48, 30, 30);
      }
    } else {
      for (i = 0; i < MAX_SMOKE; i++) {
        if (!smActive[i] || smDelay[i] > 0) continue;
        var p = smAge[i] / 2.2, r = 3 + 17 * p, a = 0.32 * (1 - p);
        if (a <= 0.005) continue;
        ctx.globalAlpha = a; ctx.drawImage(sprSmoke, smX[i] - r, smY[i] - r, r * 2, r * 2);
      }
    }

    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < MAX_SPARKS; i++) {
      if (!spActive[i]) continue;
      var frac = clamp01(spLife[i] / spMaxLife[i]), sz = spSize[i] * (0.35 + 0.65 * frac), spr = sprGlow32[spCol[i]];
      if (spIn[i]) { var fin = 1 - frac; sz = spSize[i] * (0.6 + 0.4 * fin); frac = 0.5 + 0.5 * fin; } // bay vào: càng gần càng sáng
      if (spTrail[i]) {
        ctx.globalAlpha = frac * 0.4;
        ctx.drawImage(spr, spPx[i] - sz * 0.45, spPy[i] - sz * 0.45, sz * 0.9, sz * 0.9);
      }
      ctx.globalAlpha = frac; ctx.drawImage(spr, spX[i] - sz * 0.5, spY[i] - sz * 0.5, sz, sz);
    }
  }

  function drawFireworksAndConfetti() {
    var i;
    if (calm && calmCeleb) { drawCalmCelebration(); return; }

    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < MAX_ROCKETS; i++) {
      var rk = rockets[i];
      if (!rk.active || celebT < rk.delay) continue;
      var spr = sprGlow64[rk.col];
      ctx.globalAlpha = 0.45; ctx.drawImage(spr, rk.px - 7, rk.py - 7, 14, 14);
      ctx.globalAlpha = 0.95; ctx.drawImage(spr, rk.x - 10, rk.y - 10, 20, 20);
    }

    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.9;
    for (i = 0; i < MAX_CONFETTI; i++) {
      if (!cfActive[i]) continue;
      var flip = Math.cos(cfSpin2[i]), ca = Math.cos(cfAngle[i]), sa = Math.sin(cfAngle[i]);
      ctx.setTransform(ca * flip * dpr, sa * flip * dpr, -sa * dpr, ca * dpr, cfX[i] * dpr, cfY[i] * dpr);
      ctx.fillStyle = palColors[cfCol[i]]; ctx.fillRect(-2.5, -4.5, 5, 9);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawCalmCelebration() {
    var rng = mulberry32(SEED + 99), i, j;
    ctx.globalCompositeOperation = 'lighter';
    var bursts = [
      { x: clamp(cx - 1.05 * u, 60, W - 60), y: Math.max(48, flameTopY - 0.55 * u), col: 0 },
      { x: clamp(cx + 1.15 * u, 60, W - 60), y: Math.max(54, flameTopY - 0.35 * u), col: 2 }
    ];
    for (i = 0; i < bursts.length; i++) {
      var b = bursts[i];
      ctx.globalAlpha = 0.25; ctx.drawImage(sprGlow64[b.col], b.x - 42, b.y - 42, 84, 84);
      for (j = 0; j < 36; j++) {
        var ang = (j / 36) * TWO_PI + (rng() - 0.5) * 0.14;
        var dist = (0.28 + rng() * 0.72) * Math.max(45, 0.55 * u);
        var px = b.x + Math.cos(ang) * dist, py = b.y + Math.sin(ang) * dist;
        var tx = b.x + Math.cos(ang) * (dist * 0.86), ty = b.y + Math.sin(ang) * (dist * 0.86);
        var col = j % 4 === 0 ? 4 : (j % 2 === 0 ? b.col : (b.col + 1) % 4), sz = 6 + rng() * 5;
        ctx.globalAlpha = 0.38; ctx.drawImage(sprGlow32[col], tx - sz * 0.4, ty - sz * 0.4, sz * 0.8, sz * 0.8);
        ctx.globalAlpha = 0.88; ctx.drawImage(sprGlow32[col], px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.9;
    for (i = 0; i < 60; i++) {
      var x = rng() * W, y = rng() * H * 0.88, angC = rng() * TWO_PI, flip = Math.cos(rng() * TWO_PI);
      var ca = Math.cos(angC), sa = Math.sin(angC);
      ctx.setTransform(ca * flip * dpr, sa * flip * dpr, -sa * dpr, ca * dpr, x * dpr, y * dpr);
      ctx.fillStyle = palColors[i % 5]; ctx.fillRect(-2.5, -4.5, 5, 9);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ---- Master Draw, Main Loop & Auto-Downgrade ---- */
  function drawFrame(doCaptureRef) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var rot = calm ? 0 : Tg * 0.16;

    drawBackgroundLayer();
    drawReflectionLayer();
    drawFloorAndMotes();

    if (state !== 'idle') {
      // Bầy hạt: nửa sau cơn lốc vẽ trước bánh, nửa trước vẽ sau bánh cho có chiều sâu.
      var sw = !calm && !relighting && state === 'building' && T < SW_END && SW_N > 0;
      if (sw) { prepareSwarm(rot); drawSwarmCore(); drawSwarmPass(0); }
      drawRings(0);
      drawPlate(rot);
      drawTier(0, rot);
      drawTier(1, rot);
      drawTier(2, rot);
      drawCandlesAndFlames();
      drawRings(1);
      if (sw) drawSwarmPass(1);
      drawSmokeAndSparks();
    }
    if (doCaptureRef) captureReflection();
    drawFireworksAndConfetti();

    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  function renderCalm() {
    if (level.ref > 0 && state !== 'idle') { refReady = false; drawFrame(true); drawFrame(false); }
    else drawFrame(false);
  }

  function resetPerfGrace() { graceElapsed = 0; perfFrames = 0; badCount = 0; }

  function checkAutoDowngrade(dtMs, dt) {
    if (dtMs > 0 && dtMs <= 250) ema += (dtMs - ema) * 0.08;
    if (qualityLocked || calm || level.name === 'low') return;
    graceElapsed += dt;
    if (graceElapsed < 2.5 || ++perfFrames < 90) return;
    perfFrames = 0;
    if (ema > 25) badCount++; else badCount = 0;
    if (badCount >= 2) {
      level = level.name === 'high' ? LEVELS.mid : LEVELS.low;
      badCount = 0; graceElapsed = 0; perfFrames = 0; ema = 16.67;
      updateTierGlitterCounts();
      computeLayout();
      console.info('[banh] chat luong:', level.name);
    }
  }

  function tick(now) {
    rafId = 0;
    if (!initialized || calm || document.hidden) return;
    var dtMs = now - lastTime; lastTime = now;
    var dt = dtMs > 0 ? Math.min(dtMs / 1000, 0.05) : 0;
    Tg += dt; if (state !== 'idle') T += dt; frameNo++;

    checkAutoDowngrade(dtMs, dt);
    updateSimulation(dt);
    drawFrame(level.ref > 0 && state !== 'idle' && (!refReady || (frameNo % level.ref === 0)));
    rafId = global.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (calm || rafId || document.hidden) return;
    lastTime = performance.now();
    rafId = global.requestAnimationFrame(tick);
  }

  function onVisibilityChange() {
    if (!initialized || calm) return;
    if (document.hidden) { if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; } }
    else { resetPerfGrace(); startLoop(); }
  }

  function clearCalmTimers() {
    for (var i = 0; i < calmTimers.length; i++) global.clearTimeout(calmTimers[i]);
    calmTimers.length = 0;
  }
  function scheduleCalm(fn) {
    var id = global.setTimeout(function () {
      var idx = calmTimers.indexOf(id);
      if (idx >= 0) calmTimers.splice(idx, 1);
      fn();
    }, 0);
    calmTimers.push(id);
  }

  function detectDefaultLevel() {
    var coarse = global.matchMedia && global.matchMedia('(pointer: coarse)').matches;
    return (coarse || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4) ? LEVELS.mid : LEVELS.high;
  }

  function resetCandles(lit) {
    for (var i = 0; i < candles.length; i++) {
      candles[i].ignite = lit ? 1 : 0; candles[i].ignited = lit;
      candles[i].blowDone = false; candles[i].blowLean = 0; candles[i].wickGlow = 0;
    }
  }

  /* ---- Public API: window.CakeFX ---- */
  var CakeFX = {
    init: function (cv, opts) {
      if (!cv) return;
      if (initialized) {
        if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; }
        if (resizeRaf) { global.cancelAnimationFrame(resizeRaf); resizeRaf = 0; }
        clearCalmTimers();
        global.removeEventListener('resize', onResize);
        global.removeEventListener('orientationchange', onResize);
        if (global.visualViewport) global.visualViewport.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      opts = opts || {};
      canvas = cv; ctx = canvas.getContext('2d'); calm = !!opts.calm;
      palName = (opts.palette && PALETTES[opts.palette]) ? opts.palette : 'hong';
      pal = PALETTES[palName];
      if (opts.quality && LEVELS[opts.quality]) { level = LEVELS[opts.quality]; qualityLocked = true; }
      else { level = detectDefaultLevel(); qualityLocked = false; }

      ageDigits = String(opts.age || '').replace(/\D/g, '').slice(0, 3);
      state = 'idle'; Tg = 0; T = 0; frameNo = 0; phaseEmittedIdx = 0; inSparksDone = false; shockAt = -1;
      wind = 0; windTarget = 0; relighting = false; calmSmoke = false; calmCeleb = false; ema = 16.67;
      resetPerfGrace(); clearDynamicParticles();

      spriteDpr = 0; spritePal = '';
      initStaticData();
      computeLayout();

      initialized = true;
      global.addEventListener('resize', onResize);
      global.addEventListener('orientationchange', onResize);
      if (global.visualViewport) global.visualViewport.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVisibilityChange);

      emit('layout', getLayoutObj());
      if (calm) renderCalm(); else startLoop();
    },

    start: function () {
      if (!initialized || state !== 'idle') return;
      clearCalmTimers(); clearDynamicParticles(); relighting = false; calmSmoke = false; calmCeleb = false; resetPerfGrace();
      if (calm) {
        T = 10; phaseEmittedIdx = PHASES.length; state = 'lit'; resetCandles(true); renderCalm();
        scheduleCalm(function () {
          for (var p = 0; p < PHASES.length; p++) emit('phase', PHASES[p].name);
          emit('lit');
        });
        return;
      }
      T = 0; phaseEmittedIdx = 0; state = 'building'; inSparksDone = false; shockAt = -1;
      resetCandles(false); refReady = false; startLoop();
    },

    replay: function () {
      if (!initialized) return;
      clearCalmTimers(); clearDynamicParticles(); relighting = false; calmSmoke = false; calmCeleb = false; resetPerfGrace();
      if (calm) { state = 'idle'; CakeFX.start(); return; }
      T = 0; phaseEmittedIdx = 0; state = 'building'; inSparksDone = false; shockAt = -1;
      resetCandles(false); refReady = false; startLoop();
    },

    setPalette: function (name) {
      palName = (name && PALETTES[name]) ? name : 'hong';
      pal = PALETTES[palName];
      if (!initialized) return;
      rebuildSprites(); rebuildBackgroundAndGradients(); rebuildCandles();
      if (calm) renderCalm();
    },

    setAge: function (str) {
      ageDigits = String(str || '').replace(/\D/g, '').slice(0, 3);
      if (!initialized) return;
      rebuildCandles();
      if (calm) renderCalm();
    },

    blow: function () {
      if (!initialized || state !== 'lit') return false;
      if (calm) {
        clearCalmTimers(); state = 'out'; calmSmoke = true; calmCeleb = false; resetCandles(false); renderCalm();
        scheduleCalm(function () {
          emit('blown');
          if (state === 'out') { calmCeleb = true; renderCalm(); emit('celebrate'); }
        });
        return true;
      }
      state = 'blowing'; blowElapsed = 0; blowOrder = [];
      for (var k = 0; k < candles.length; k++) { candles[k].blowDone = false; candles[k].blowLean = 0; blowOrder.push(k); }
      blowOrder.sort(function (a, b) { return candles[a].x - candles[b].x; });
      return true;
    },

    relight: function () {
      if (!initialized || state !== 'out') return false;
      if (calm) {
        clearCalmTimers(); state = 'lit'; calmSmoke = false; calmCeleb = false; resetCandles(true); renderCalm();
        scheduleCalm(function () { emit('lit'); });
        return true;
      }
      celebDelayTimer = -1; // thắp lại ngay sau khi thổi: bỏ màn pháo hoa đang chờ
      state = 'building'; relighting = true; relightElapsed = 0; shockAt = -1; resetCandles(false);
      spawnInwardSparks(RELIGHT_LEAD, RELIGHT_STEP); // tia sáng bay vào bấc rồi lửa mới bùng lên
      return true;
    },

    setWind: function (v) { windTarget = clamp01(Number(v) || 0); },

    hit: function (x, y) {
      if (!initialized || state === 'idle' || candles.length === 0) return false;
      if (!calm && state === 'building' && !relighting && T < CANDLE_LOCK - 0.55) return false;
      var minX = Infinity, maxX = -Infinity;
      for (var i = 0; i < candles.length; i++) {
        if (candles[i].x < minX) minX = candles[i].x;
        if (candles[i].x > maxX) maxX = candles[i].x;
      }
      var left = minX - 0.22 * u, right = maxX + 0.22 * u, top = flameTopY - 0.12 * u, bottom = cakeTopY + 0.18 * u;
      if (right - left < 96) { var mx = (left + right) * 0.5; left = mx - 48; right = mx + 48; }
      if (bottom - top < 96) { var my = (top + bottom) * 0.5; top = my - 48; bottom = my + 48; }
      return x >= left && x <= right && y >= top && y <= bottom;
    },

    state: function () { return state; },
    layout: getLayoutObj,
    setBottomReserve: function (px) {
      var next = Math.max(0, Math.round(Number(px) || 0));
      if (next === bottomReserve) return;
      bottomReserve = next;
      if (!initialized) return;
      computeLayout();
      emit('layout', getLayoutObj());
      if (calm) renderCalm();
    },
    quality: function () { return level.name; },
    on: function (name, fn) {
      if (typeof fn !== 'function') return;
      if (!listeners[name]) listeners[name] = [];
      listeners[name].push(fn);
    },
    _debug: function () { return { T: T, state: state, level: level.name, fps: ema > 0 ? 1000 / ema : 60 }; }
  };

  global.CakeFX = CakeFX;
})(window);
