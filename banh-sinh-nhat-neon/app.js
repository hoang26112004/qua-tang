(function () {
  'use strict';

  var DEFAULTS = {
    tenTab: 'Chúc Mừng Sinh Nhật',
    loiMoDau: 'Hôm nay là một ngày thật đặc biệt…',
    nutBatDau: 'Mở quà 🎁',
    tuoi: '20',
    chuLon: 'Happy Birthday',
    guiToi: 'GỬI: người thương của tôi',
    tieuDe: 'Chúc Mừng Sinh Nhật!',
    loiChuc: [
      'Chúc bạn tuổi mới thật nhiều niềm vui và sức khoẻ,',
      'mọi điều ước đều thành sự thật, mỗi ngày đều rực rỡ,',
      'và luôn có những người thương ở bên cạnh.'
    ],
    chucKhiThoiNen: [
      'Điều ước của bạn đã bay tới các vì sao ✨',
      'Chúc tuổi mới rực rỡ như ánh nến 🕯️',
      'Mong mọi điều tốt đẹp nhất sẽ đến với bạn 💖',
      'Tuổi mới thêm yêu đời, thêm may mắn 🎉',
      'Cảm ơn vì bạn đã đến với thế giới này 🎂'
    ],
    mau: 'hong',
    nhac: '',
    choPhepSua: true,
    anh: []
  };

  var PALETTES = ['hong', 'xanh', 'vang'];
  var STORE_KEY = 'banhSinhNhatNeon.v1';
  var DEFAULT_NOTE = 'Chữ sửa ở đây chỉ lưu trên trình duyệt này. Muốn đổi hẳn cho người khác xem, hãy sửa file noi-dung.js.';

  var P = new URLSearchParams(location.search);
  var CALM = P.get('calm') === '1';
  var qParam = P.get('q') || '';
  var Q = /^(low|mid|high)$/.test(qParam) ? qParam : null;

  var $ = function (id) { return document.getElementById(id); };
  var scene = $('scene');
  var codeEl = $('code');
  var intro = $('intro');
  var introText = $('introText');
  var batDau = $('batDau');
  var card = $('card');
  var chuLonEl = $('chuLon');
  var guiToiEl = $('guiToi');
  var tieuDeEl = $('tieuDe');
  var loiChucEl = $('loiChuc');
  var hint = $('hint');
  var hintText = $('hintText');
  var thoiBtn = $('thoiBtn');
  var micBtn = $('micBtn');
  var thapBtn = $('thapBtn');
  var micMeter = $('micMeter');
  var micBar = micMeter ? micMeter.querySelector('i') : null;
  var wishEl = $('wish');
  var replayBtn = $('replayBtn');
  var musicBtn = $('musicBtn');
  var colorBtn = $('colorBtn');
  var fsBtn = $('fsBtn');
  var editBtn = $('editBtn');
  var editor = $('editor');
  var editForm = $('editForm');
  var fChuLon = $('fChuLon');
  var fGuiToi = $('fGuiToi');
  var fTuoi = $('fTuoi');
  var fTieuDe = $('fTieuDe');
  var fLoiChuc = $('fLoiChuc');
  var fGhiChu = $('fGhiChu');
  var fMacDinh = $('fMacDinh');
  var fDong = $('fDong');
  var bgm = $('bgm');
  var filmEl = $('film');
  var filmTrack = $('filmTrack');

  function validPalette(name) {
    return typeof name === 'string' && PALETTES.indexOf(name) !== -1 ? name : null;
  }

  function normStr(val, fallback) {
    if (val === undefined || val === null) return fallback;
    if (typeof val === 'number') return String(val).trim();
    if (typeof val === 'string') return val.trim();
    return fallback;
  }

  function normPhotos(val, fallback) {
    var list = normArr(val, fallback);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var src = list[i].replace(/\\/g, '/');
      if (!src || src.indexOf('..') !== -1) continue;
      out.push(src);
    }
    return out;
  }

  function normArr(val, fallback) {
    if (val === undefined || val === null) return fallback.slice();
    if (typeof val === 'string') {
      var s = val.trim();
      return s ? [s] : [];
    }
    if (typeof val === 'number') return [String(val)];
    if (Array.isArray(val)) {
      var out = [];
      for (var i = 0; i < val.length; i++) {
        var item = val[i];
        if (typeof item === 'number') item = String(item);
        if (typeof item === 'string') {
          var t = item.trim();
          if (t) out.push(t);
        }
      }
      return out;
    }
    return fallback.slice();
  }

  function showSyntaxToast() {
    var toast = document.createElement('div');
    toast.id = 'loi-chu';
    toast.setAttribute('role', 'alert');
    toast.textContent = 'Không đọc được file noi-dung.js (có thể lỡ xoá mất dấu ngoặc kép hoặc dấu phẩy). Trang đang dùng chữ mặc định. Bấm để đóng.';
    toast.addEventListener('click', function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    });
    document.body.appendChild(toast);
  }

  function normaliseConfig(raw) {
    var mauRaw = normStr(raw.mau, DEFAULTS.mau).toLowerCase();
    return {
      tenTab: normStr(raw.tenTab, DEFAULTS.tenTab) || DEFAULTS.tenTab,
      loiMoDau: normStr(raw.loiMoDau, DEFAULTS.loiMoDau),
      nutBatDau: normStr(raw.nutBatDau, DEFAULTS.nutBatDau) || DEFAULTS.nutBatDau,
      tuoi: normStr(raw.tuoi, DEFAULTS.tuoi),
      chuLon: normStr(raw.chuLon, DEFAULTS.chuLon),
      guiToi: normStr(raw.guiToi, DEFAULTS.guiToi),
      tieuDe: normStr(raw.tieuDe, DEFAULTS.tieuDe),
      loiChuc: normArr(raw.loiChuc, DEFAULTS.loiChuc),
      chucKhiThoiNen: normArr(raw.chucKhiThoiNen, DEFAULTS.chucKhiThoiNen),
      mau: validPalette(mauRaw) || DEFAULTS.mau,
      nhac: normStr(raw.nhac, DEFAULTS.nhac),
      choPhepSua: typeof raw.choPhepSua === 'boolean' ? raw.choPhepSua : DEFAULTS.choPhepSua,
      anh: normPhotos(raw.anh, DEFAULTS.anh)
    };
  }

  var hasUserData = !!(window.NOI_DUNG && typeof window.NOI_DUNG === 'object');
  if (!hasUserData) showSyntaxToast();
  var baseCfg = normaliseConfig(hasUserData ? window.NOI_DUNG : {});
  var cfg = {
    tenTab: baseCfg.tenTab,
    loiMoDau: baseCfg.loiMoDau,
    nutBatDau: baseCfg.nutBatDau,
    tuoi: baseCfg.tuoi,
    chuLon: baseCfg.chuLon,
    guiToi: baseCfg.guiToi,
    tieuDe: baseCfg.tieuDe,
    loiChuc: baseCfg.loiChuc.slice(),
    chucKhiThoiNen: baseCfg.chucKhiThoiNen.slice(),
    mau: baseCfg.mau,
    nhac: baseCfg.nhac,
    choPhepSua: baseCfg.choPhepSua,
    anh: baseCfg.anh.slice()
  };

  if (cfg.choPhepSua !== false) {
    try {
      var storedRaw = localStorage.getItem(STORE_KEY);
      if (storedRaw) {
        var stored = JSON.parse(storedRaw);
        if (stored && typeof stored === 'object') {
          if (stored.chuLon !== undefined) cfg.chuLon = normStr(stored.chuLon, cfg.chuLon);
          if (stored.guiToi !== undefined) cfg.guiToi = normStr(stored.guiToi, cfg.guiToi);
          if (stored.tuoi !== undefined) cfg.tuoi = normStr(stored.tuoi, cfg.tuoi).replace(/\D/g, '').slice(0, 3);
          if (stored.tieuDe !== undefined) cfg.tieuDe = normStr(stored.tieuDe, cfg.tieuDe);
          if (stored.loiChuc !== undefined) cfg.loiChuc = normArr(stored.loiChuc, cfg.loiChuc);
        }
      }
    } catch (e) {}
  } else {
    editBtn.hidden = true;
  }

  /* Defensive CakeFX wrapper / stub */
  var hasFX = !!(window.CakeFX && typeof window.CakeFX.init === 'function');
  var FX = hasFX ? window.CakeFX : (function () {
    var listeners = {};
    var curState = 'idle';
    function emit(name, arg) {
      var list = listeners[name];
      if (!list) return;
      for (var i = 0; i < list.length; i++) list[i](arg);
    }
    function getLayout() {
      var W = window.innerWidth;
      var H = window.innerHeight;
      var portrait = W <= H;
      return {
        W: W,
        H: H,
        portrait: portrait,
        cx: portrait ? W * 0.5 : W * 0.28,
        floorY: portrait ? H * 0.44 : H * 0.74,
        cakeTopY: H * 0.2,
        flameTopY: H * 0.16,
        cakeLeft: 0,
        cakeRight: 0
      };
    }
    return {
      init: function () { emit('layout', getLayout()); },
      start: function () { curState = 'lit'; emit('lit'); },
      replay: function () { curState = 'lit'; emit('lit'); },
      setPalette: function () {},
      setAge: function () {},
      blow: function () {
        if (curState !== 'lit') return false;
        curState = 'out';
        emit('blown');
        setTimeout(function () { emit('celebrate'); }, 600);
        return true;
      },
      relight: function () {
        if (curState !== 'out') return false;
        curState = 'lit';
        emit('lit');
        return true;
      },
      setWind: function () {},
      hit: function () { return false; },
      setBottomReserve: function () {},
      state: function () { return curState; },
      layout: getLayout,
      quality: function () { return 'low'; },
      on: function (name, fn) {
        if (!listeners[name]) listeners[name] = [];
        listeners[name].push(fn);
      }
    };
  })();

  function applyTexts() {
    document.title = cfg.tenTab;
    introText.textContent = cfg.loiMoDau;
    batDau.textContent = cfg.nutBatDau;
    chuLonEl.textContent = cfg.chuLon;
    chuLonEl.setAttribute('data-text', cfg.chuLon);
    guiToiEl.textContent = cfg.guiToi;
    tieuDeEl.textContent = cfg.tieuDe;

    loiChucEl.textContent = '';
    var frag = document.createDocumentFragment();
    for (var i = 0; i < cfg.loiChuc.length; i++) {
      var sp = document.createElement('span');
      sp.className = 'ln';
      sp.style.setProperty('--i', String(i));
      sp.textContent = cfg.loiChuc[i];
      frag.appendChild(sp);
    }
    loiChucEl.appendChild(frag);
    card.style.setProperty('--n', String(cfg.loiChuc.length));
  }

  /* Palette management */
  function hashPalette() {
    return validPalette((location.hash || '').replace(/^#/, '').toLowerCase());
  }

  var curPalette = hashPalette() || validPalette(cfg.mau) || 'hong';

  function applyPalette(name) {
    if (!validPalette(name)) return;
    curPalette = name;
    document.documentElement.dataset.mau = name;
    FX.setPalette(name);
  }

  document.documentElement.dataset.mau = curPalette;

  colorBtn.addEventListener('click', function () {
    var next = PALETTES[(PALETTES.indexOf(curPalette) + 1) % PALETTES.length];
    applyPalette(next);
    try { history.replaceState(null, '', '#' + next); } catch (e) {}
  });

  window.addEventListener('hashchange', function () {
    var h = hashPalette();
    if (h) applyPalette(h);
  });

  /* Music: optional user audio file + built-in WebAudio music box */
  var Music = (function () {
    var BEAT = 0.46;
    var LOOP = 28;
    var MEL = [
      [0, 67, 0.75], [0.75, 67, 0.25], [1, 69, 1], [2, 67, 1], [3, 72, 1], [4, 71, 2],
      [6, 67, 0.75], [6.75, 67, 0.25], [7, 69, 1], [8, 67, 1], [9, 74, 1], [10, 72, 2],
      [12, 67, 0.75], [12.75, 67, 0.25], [13, 79, 1], [14, 76, 1], [15, 72, 1], [16, 71, 1], [17, 69, 1],
      [18, 77, 0.75], [18.75, 77, 0.25], [19, 76, 1], [20, 72, 1], [21, 74, 1], [22, 72, 3]
    ];
    var BASS = [
      [1, 48], [4, 43], [7, 43], [10, 48], [13, 48], [16, 41], [19, 48], [21, 43], [22, 48]
    ];
    var CHORD = [
      [2, [64, 67]], [3, [64, 67]], [5, [65, 71]], [6, [65, 71]],
      [8, [65, 71]], [9, [65, 71]], [11, [64, 67]], [12, [64, 67]],
      [14, [64, 70]], [15, [64, 70]], [17, [65, 69]], [18, [65, 69]],
      [20, [64, 67]], [21, [65, 71]], [23, [64, 67]], [24, [64, 67]]
    ];

    var events = [];
    for (var i = 0; i < MEL.length; i++) {
      events.push({ beat: MEL[i][0], midi: MEL[i][1] + 12, vel: 0.55, decay: 1.6 });
    }
    for (var j = 0; j < BASS.length; j++) {
      events.push({ beat: BASS[j][0], midi: BASS[j][1], vel: 0.4, decay: 1.8 });
    }
    for (var k = 0; k < CHORD.length; k++) {
      var notes = CHORD[k][1];
      for (var c = 0; c < notes.length; c++) {
        events.push({ beat: CHORD[k][0], midi: notes[c], vel: 0.16, decay: 1.0 });
      }
    }
    events.sort(function (a, b) { return a.beat - b.beat; });

    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var hasAudioCtx = !!AudioCtx;
    var mode = 'box';
    var fileReady = false;
    var fileFailed = false;
    var on = false;
    var ducked = false;
    var ctx = null;
    var master = null;
    var bus = null;
    var sfxGain = null;
    var schedTimer = 0;
    var suspendTimer = 0;
    var micHold = false; // micro đang dùng: không cho âm thanh ngủ
    var nextIdx = 0;
    var loopStart = 0;

    function syncBtn() {
      musicBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      musicBtn.classList.toggle('off', !on);
      if (!hasAudioCtx && (!fileReady && (mode === 'box' || fileFailed))) {
        musicBtn.hidden = true;
      } else {
        musicBtn.hidden = false;
      }
    }

    function ensureCtx() {
      if (ctx) return ctx;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = ducked ? 0.04 : 0.2;
        master.connect(ctx.destination);

        bus = ctx.createGain();
        bus.gain.value = 1;
        bus.connect(master);

        var delay = ctx.createDelay(1.0);
        delay.delayTime.value = 0.27;
        var fb = ctx.createGain();
        fb.gain.value = 0.25;
        var wet = ctx.createGain();
        wet.gain.value = 0.22;
        bus.connect(delay);
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(wet);
        wet.connect(master);

        sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.3;
        sfxGain.connect(ctx.destination);
      } catch (e) {
        ctx = null;
      }
      return ctx;
    }

    function tone(midi, t, vel, decay, dest) {
      if (!ctx) return;
      var target = dest || bus;
      var f = 440 * Math.pow(2, (midi - 69) / 12);

      var osc1 = ctx.createOscillator();
      var g1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(f, t);
      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.linearRampToValueAtTime(vel, t + 0.005);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc1.connect(g1);
      g1.connect(target);

      var osc2 = ctx.createOscillator();
      var g2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(f * 4.01, t);
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.linearRampToValueAtTime(vel * 0.18, t + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + decay * 0.35);
      osc2.connect(g2);
      g2.connect(target);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + decay + 0.05);
      osc2.stop(t + decay + 0.05);
    }

    function scheduleTick() {
      if (!ctx || !on || mode !== 'box') return;
      var now = ctx.currentTime;
      var until = now + 0.5;
      while (true) {
        var ev = events[nextIdx];
        var t = loopStart + ev.beat * BEAT;
        if (t >= until) break;
        if (t >= now - 0.02) {
          tone(ev.midi, Math.max(t, now), ev.vel, ev.decay, bus);
        }
        nextIdx++;
        if (nextIdx >= events.length) {
          nextIdx = 0;
          loopStart += LOOP * BEAT;
        }
      }
    }

    // Đánh thức âm thanh. iPhone có thể báo 'interrupted' chứ không chỉ 'suspended'.
    function wake() {
      var c = ensureCtx();
      if (c && c.state !== 'running' && c.state !== 'closed') {
        try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      }
      return c;
    }

    // Nhạc tắt và micro không dùng: cho âm thanh ngủ để đỡ tốn máy.
    function maybeSleep() {
      clearTimeout(suspendTimer);
      suspendTimer = setTimeout(function () {
        if (!on && !micHold && ctx && ctx.state === 'running') {
          try { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
        }
      }, 300);
    }

    function boxPlay() {
      if (!wake()) return;
      clearTimeout(suspendTimer);
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(ducked ? 0.04 : 0.2, now);
      loopStart = now + 0.15;
      nextIdx = 0;
      clearInterval(schedTimer);
      scheduleTick();
      schedTimer = setInterval(scheduleTick, 100);
    }

    // Quay lại tab: đồng hồ âm thanh đã đứng yên lúc tab ẩn nên bài hát vẫn đúng chỗ,
    // chỉ cần chạy lại bộ lên lịch (không phát lại từ đầu, tránh chồng nốt cũ với nốt mới).
    function boxResume() {
      if (!wake()) return;
      clearTimeout(suspendTimer);
      if (!(loopStart > 0)) { boxPlay(); return; }
      clearInterval(schedTimer);
      scheduleTick();
      schedTimer = setInterval(scheduleTick, 100);
    }

    function boxStop() {
      clearInterval(schedTimer);
      schedTimer = 0;
      if (!ctx || !master) return;
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.25);
      maybeSleep();
    }

    /* Probe optional local audio file */
    var rawTrack = (cfg.nhac || '').trim();
    if (rawTrack) {
      var candidates = [];
      function addCand(v) {
        if (v && candidates.indexOf(v) === -1) candidates.push(v);
      }
      addCand(rawTrack);
      addCand(rawTrack + '.mp3');
      if (!/\.(mp3|m4a|ogg|wav|aac)$/i.test(rawTrack)) {
        addCand(rawTrack + '.m4a');
      }
      var candIdx = 0;
      mode = 'probe';

      bgm.addEventListener('canplay', function () {
        if (mode !== 'file') {
          fileReady = true;
          mode = 'file';
          syncBtn();
        }
      });

      bgm.addEventListener('error', function () {
        candIdx++;
        if (candIdx < candidates.length) {
          bgm.src = candidates[candIdx];
          if (on) {
            var p = bgm.play();
            if (p && p.catch) p.catch(function () {});
          }
        } else {
          fileFailed = true;
          mode = 'box';
          syncBtn();
          if (on) boxPlay();
        }
      });

      bgm.src = candidates[0];
    } else {
      fileFailed = true;
      mode = 'box';
    }

    syncBtn();

    return {
      start: function () {
        wake();
        on = true;
        if (mode !== 'box') {
          bgm.volume = ducked ? 0.12 : 0.6;
          var p = bgm.play();
          if (p && p.catch) p.catch(function () {});
        } else {
          boxPlay();
        }
        syncBtn();
      },
      toggle: function () {
        if (!on) {
          on = true;
          wake();
          if (mode !== 'box') {
            bgm.volume = ducked ? 0.12 : 0.6;
            var p = bgm.play();
            if (p && p.catch) p.catch(function () {});
          } else {
            boxPlay();
          }
        } else {
          on = false;
          if (mode !== 'box') { bgm.pause(); maybeSleep(); }
          else boxStop();
        }
        syncBtn();
      },
      duck: function (b) {
        ducked = !!b;
        if (mode !== 'box') {
          bgm.volume = ducked ? 0.12 : 0.6;
        }
        if (ctx && master && on) {
          var now = ctx.currentTime;
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(master.gain.value, now);
          master.gain.linearRampToValueAtTime(ducked ? 0.04 : 0.2, now + 0.15);
        }
      },
      chime: function () {
        if (!on || !wake()) return;
        var t = ctx.currentTime + 0.01;
        var notes = [84, 88, 91, 96];
        for (var n = 0; n < notes.length; n++) {
          tone(notes[n], t + n * 0.09, 0.55, 1.2, sfxGain);
        }
      },
      whoosh: function () {
        if (!on || !wake()) return;
        var len = Math.floor(ctx.sampleRate * 0.6);
        var buf = ctx.createBuffer(1, len, ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var s = 0; s < len; s++) data[s] = Math.random() * 2 - 1;
        var src = ctx.createBufferSource();
        src.buffer = buf;
        var bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 900;
        bp.Q.value = 0.7;
        var g = ctx.createGain();
        var t = ctx.currentTime;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.25, t + 0.05);
        g.gain.linearRampToValueAtTime(0, t + 0.55);
        src.connect(bp);
        bp.connect(g);
        g.connect(sfxGain);
        src.start(t);
        src.stop(t + 0.6);
      },
      onVisibility: function (hidden) {
        if (hidden) {
          if (mode !== 'box') bgm.pause();
          clearInterval(schedTimer);
          schedTimer = 0;
          clearTimeout(suspendTimer);
          if (ctx && ctx.state === 'running') {
            try { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
          }
        } else if (on) {
          if (mode !== 'box') {
            var p = bgm.play();
            if (p && p.catch) p.catch(function () {});
          } else {
            boxResume();
          }
        }
      },
      getContext: function () {
        return wake();
      },
      // Micro đang dùng: giữ âm thanh thức (kể cả khi nhạc tắt).
      hold: function (b) {
        micHold = !!b;
        if (micHold) { clearTimeout(suspendTimer); wake(); }
        else if (!on) maybeSleep();
      }
    };
  })();

  musicBtn.addEventListener('click', function () { Music.toggle(); });

  /* Layout sync & CakeFX init */
  if (CALM) document.body.classList.add('calm');

  function setVars(lay) {
    var l = lay || (typeof FX.layout === 'function' ? FX.layout() : null);
    if (!l) return;
    var st = document.documentElement.style;
    st.setProperty('--cx', l.cx + 'px');
    st.setProperty('--floor', l.floorY + 'px');
    st.setProperty('--cake-top', l.flameTopY + 'px');
    st.setProperty('--cake-bottom', (l.bottomY || (l.floorY + 40)) + 'px');
  }

  FX.on('layout', setVars);
  applyTexts();
  FX.init(scene, { calm: CALM, quality: Q, palette: curPalette, age: cfg.tuoi });
  setVars();

  /* Memory film strip: chỉ chạy sau khi thổi tắt nến */
  var filmShown = false;
  var filmTimer = 0;
  var filmPauseTimer = 0;

  function filmReservePx() {
    if (!filmEl || filmEl.hidden) return 0;
    return Math.ceil(filmEl.getBoundingClientRect().height) + 8;
  }

  function makeFilmFrame(src, decorative) {
    var fig = document.createElement('figure');
    fig.className = 'film-frame';
    var img = document.createElement('img');
    img.src = src;
    img.alt = decorative ? '' : 'Ảnh kỷ niệm';
    img.decoding = 'async';
    img.draggable = false;
    img.addEventListener('error', function () {
      fig.hidden = true;
    });
    fig.appendChild(img);
    return fig;
  }

  function fillFilmSet(set, decorative) {
    var photos = cfg.anh;
    if (!photos.length) return;
    var styles = window.getComputedStyle(document.documentElement);
    var frameW = parseFloat(styles.getPropertyValue('--film-frame-w')) || 74;
    var gap = parseFloat(styles.getPropertyValue('--film-gap')) || 10;
    var one = photos.length * (frameW + gap);
    var repeat = Math.max(1, Math.ceil((window.innerWidth + 48) / Math.max(1, one)));
    for (var r = 0; r < repeat; r++) {
      for (var i = 0; i < photos.length; i++) {
        set.appendChild(makeFilmFrame(photos[i], decorative || r > 0));
      }
    }
  }

  function buildFilmTrack() {
    if (!filmTrack) return;
    filmTrack.textContent = '';
    if (!cfg.anh.length) return;
    var setA = document.createElement('div');
    setA.className = 'film-set';
    fillFilmSet(setA, false);
    var setB = setA.cloneNode(true);
    setB.setAttribute('aria-hidden', 'true');
    var imgs = setB.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) imgs[i].alt = '';
    filmTrack.appendChild(setA);
    filmTrack.appendChild(setB);
    var styles = window.getComputedStyle(document.documentElement);
    var frameW = parseFloat(styles.getPropertyValue('--film-frame-w')) || 74;
    var gap = parseFloat(styles.getPropertyValue('--film-gap')) || 10;
    var count = setA.children.length;
    var dur = Math.max(22, Math.round(count * (frameW + gap) / 38));
    document.documentElement.style.setProperty('--film-dur', dur + 's');
  }

  function hideFilm() {
    filmShown = false;
    clearTimeout(filmTimer);
    clearTimeout(filmPauseTimer);
    document.body.classList.remove('film-on');
    if (filmEl) {
      filmEl.classList.remove('show', 'paused');
      filmEl.hidden = true;
    }
    if (typeof FX.setBottomReserve === 'function') FX.setBottomReserve(0);
  }

  function revealFilm() {
    if (!filmEl || !filmTrack || !cfg.anh.length || filmShown) return;
    filmShown = true;
    buildFilmTrack();
    filmEl.hidden = false;
    document.body.classList.add('film-on');
    if (typeof FX.setBottomReserve === 'function') FX.setBottomReserve(filmReservePx());
    requestAnimationFrame(function () {
      if (filmShown) filmEl.classList.add('show');
    });
  }

  function scheduleFilm() {
    if (!cfg.anh.length || filmShown) return;
    clearTimeout(filmTimer);
    filmTimer = setTimeout(revealFilm, CALM ? 0 : 900);
  }

  if (filmEl) {
    filmEl.addEventListener('pointerdown', function () {
      filmEl.classList.add('paused');
      clearTimeout(filmPauseTimer);
    });
    filmEl.addEventListener('pointerup', function () {
      clearTimeout(filmPauseTimer);
      filmPauseTimer = setTimeout(function () {
        if (filmEl) filmEl.classList.remove('paused');
      }, 1600);
    });
    filmEl.addEventListener('pointercancel', function () {
      filmEl.classList.remove('paused');
    });
  }

  window.addEventListener('resize', function () {
    if (!filmShown) return;
    buildFilmTrack();
    if (typeof FX.setBottomReserve === 'function') FX.setBottomReserve(filmReservePx());
  });

  if (cfg.anh.length) buildFilmTrack();

  /* Main interactive flow */
  var started = false;
  var cardShownForBuild = false;
  var hintTimer = 0;
  var wishTimer = 0;
  var safetyTimer = 0;
  var lastWishIdx = -1;

  function markCode(name) {
    var els = codeEl.querySelectorAll('.cl[data-on="' + name + '"]');
    for (var i = 0; i < els.length; i++) els[i].classList.add('on');
  }

  function resetCode() {
    var els = codeEl.querySelectorAll('.cl.on');
    for (var i = 0; i < els.length; i++) els[i].classList.remove('on');
  }

  function hideHint() {
    hint.classList.remove('show');
  }

  function randomWish() {
    var list = cfg.chucKhiThoiNen;
    if (!list || !list.length) return 'Chúc mừng sinh nhật! 🎂';
    if (list.length === 1) {
      lastWishIdx = 0;
      return list[0];
    }
    // Lần đầu chọn trong cả danh sách; các lần sau bỏ câu vừa hiện để không lặp lại liền nhau.
    var idx = Math.floor(Math.random() * (lastWishIdx < 0 ? list.length : list.length - 1));
    if (lastWishIdx >= 0 && idx >= lastWishIdx) idx++;
    lastWishIdx = idx;
    return list[idx];
  }

  function showWish(text) {
    wishEl.textContent = text;
    wishEl.classList.add('show');
    clearTimeout(wishTimer);
    wishTimer = setTimeout(function () {
      wishEl.classList.remove('show');
    }, 5500);
  }

  /* Microphone blow detection */
  var micOK = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext !== false;
  if (!micOK) micBtn.hidden = true;

  var listening = false;
  var micPending = false; // đang chờ người dùng cho phép micro (chặn bấm hai lần)
  var micTimer = 0;
  var micStream = null;
  var micSource = null;
  var micAnalyser = null;
  var micSink = null;

  function stopMic() {
    if (micTimer) {
      clearInterval(micTimer);
      micTimer = 0;
    }
    if (micSource) {
      try { micSource.disconnect(); } catch (e) {}
      micSource = null;
    }
    if (micSink) {
      try { micSink.disconnect(); } catch (e) {}
      micSink = null;
    }
    micAnalyser = null;
    if (micStream) {
      var tracks = micStream.getTracks();
      for (var i = 0; i < tracks.length; i++) {
        try { tracks[i].stop(); } catch (e) {}
      }
      micStream = null;
    }
    FX.setWind(0);
    Music.duck(false);
    Music.hold(false);
    listening = false;
    micMeter.hidden = true;
    if (micBar) micBar.style.width = '0%';
    micBtn.textContent = '🎤 Thổi qua micro';
  }

  function showHint(mode) {
    if (mode === 'lit') {
      hintText.textContent = 'Nhắm mắt, ước một điều, rồi chạm vào nến để thổi nhé 🕯️';
      thoiBtn.hidden = false;
      micBtn.hidden = !micOK;
      micBtn.textContent = '🎤 Thổi qua micro';
      thapBtn.hidden = true;
      micMeter.hidden = true;
    } else if (mode === 'mic') {
      hintText.textContent = 'Thổi thật mạnh vào micro nhé…';
      thoiBtn.hidden = true;
      micBtn.hidden = false;
      micBtn.textContent = 'Dừng micro';
      thapBtn.hidden = true;
      micMeter.hidden = false;
      if (micBar) micBar.style.width = '0%';
    } else if (mode === 'out') {
      hintText.textContent = 'Muốn ước thêm? Thắp nến rồi thổi lần nữa nhé';
      thoiBtn.hidden = true;
      micBtn.hidden = true;
      thapBtn.hidden = false;
      micMeter.hidden = true;
    }
    hint.classList.add('show');
  }

  function doBlow() {
    if (FX.blow()) {
      stopMic();
      Music.whoosh();
      clearTimeout(hintTimer);
      hideHint();
    }
  }

  micBtn.addEventListener('click', function () {
    if (listening) {
      stopMic();
      if (FX.state() === 'lit') showHint('lit');
      return;
    }
    if (FX.state() !== 'lit' || micPending) return;

    function onMicError() {
      micPending = false;
      stopMic();
      micOK = false;
      micBtn.hidden = true;
      showWish('Không mở được micro. Bạn chạm vào nến để thổi nhé.');
      if (FX.state() === 'lit') showHint('lit');
    }

    try {
      micPending = true;
      Music.hold(true); // giữ âm thanh thức, mở khoá ngay lúc bấm (iPhone cần vậy)
      navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      }).then(function (stream) {
        micPending = false;
        if (FX.state() !== 'lit' || document.hidden) {
          var ts = stream.getTracks();
          for (var i = 0; i < ts.length; i++) {
            try { ts[i].stop(); } catch (e) {}
          }
          Music.hold(false);
          return;
        }
        var c = Music.getContext();
        if (!c) {
          var t2 = stream.getTracks();
          for (var j = 0; j < t2.length; j++) {
            try { t2[j].stop(); } catch (e) {}
          }
          onMicError();
          return;
        }

        micStream = stream;
        listening = true;
        Music.duck(true);
        showHint('mic');

        micSource = c.createMediaStreamSource(stream);
        micAnalyser = c.createAnalyser();
        micAnalyser.fftSize = 1024;
        micSource.connect(micAnalyser);
        // Safari cần nối bộ đo tới loa (âm lượng 0) thì mới đọc được tiếng.
        micSink = c.createGain();
        micSink.gain.value = 0;
        micAnalyser.connect(micSink);
        micSink.connect(c.destination);

        var hasFloat = typeof micAnalyser.getFloatTimeDomainData === 'function';
        var buf = hasFloat ? new Float32Array(micAnalyser.fftSize) : new Uint8Array(micAnalyser.fftSize);
        var startTs = Date.now();
        var calib = [];
        var calibStart = 0;
        var calibrated = false;
        var base = 0;
        var thr = 0.10;
        var hold = 0;

        micTimer = setInterval(function () {
          if (!listening || !micAnalyser || FX.state() !== 'lit') {
            stopMic();
            return;
          }
          var sum = 0;
          var n = buf.length;
          if (hasFloat) {
            micAnalyser.getFloatTimeDomainData(buf);
            for (var i = 0; i < n; i++) sum += buf[i] * buf[i];
          } else {
            micAnalyser.getByteTimeDomainData(buf);
            for (var k = 0; k < n; k++) {
              var v = (buf[k] - 128) / 128;
              sum += v * v;
            }
          }
          var rms = Math.sqrt(sum / n);
          var elapsed = Date.now() - startTs;

          if (!calibrated) {
            if (c.state !== 'running') { // âm thanh chưa thức hẳn: chưa đo tiếng nền
              if (elapsed >= 25000) {
                stopMic();
                if (FX.state() === 'lit') showHint('lit');
              }
              return;
            }
            if (!calibStart) calibStart = Date.now();
            calib.push(rms);
            if (Date.now() - calibStart >= 500) {
              calib.sort(function (a, b) { return a - b; });
              base = calib[Math.floor(calib.length / 2)] || 0;
              thr = Math.max(0.10, base * 4.5);
              calibrated = true;
            }
            return;
          }

          var denom = Math.max(0.001, thr - base);
          var level = Math.max(0, Math.min(1.5, (rms - base) / denom));
          var w = Math.min(level, 1);
          FX.setWind(w);
          if (micBar) micBar.style.width = (w * 100).toFixed(1) + '%';

          if (level >= 1) hold += 0.04;
          else hold = Math.max(0, hold - 0.02);

          if (hold >= 0.28) {
            doBlow();
            return;
          }
          if (elapsed >= 25000) {
            stopMic();
            if (FX.state() === 'lit') showHint('lit');
          }
        }, 40);
      }).catch(onMicError);
    } catch (e) {
      onMicError();
    }
  });

  function startExperience() {
    if (started) return;
    started = true;
    Music.start();
    intro.classList.add('gone');
    cardShownForBuild = false;
    clearTimeout(safetyTimer);
    safetyTimer = setTimeout(function () {
      if (!card.classList.contains('show')) card.classList.add('show');
    }, 14000);
    FX.start();
    if (!hasFX) card.classList.add('show');
  }

  batDau.addEventListener('click', startExperience);

  FX.on('phase', function (name) {
    markCode(name);
    if (name === 'swirl' && !CALM) Music.whoosh(); // tiếng gió khi hạt sáng bị hút vào cơn lốc
  });

  FX.on('lit', function () {
    markCode('lit');
    clearTimeout(hintTimer);
    if (!cardShownForBuild) {
      cardShownForBuild = true;
      clearTimeout(safetyTimer);
      card.classList.add('show');
      var delay = CALM ? 0 : 1300 + cfg.loiChuc.length * 600;
      if (delay <= 0) {
        showHint('lit');
      } else {
        hintTimer = setTimeout(function () {
          if (FX.state() === 'lit') showHint('lit');
        }, delay);
      }
    } else {
      showHint('lit');
    }
  });

  FX.on('blown', function () {
    clearTimeout(hintTimer);
    hideHint();
  });

  FX.on('celebrate', function () {
    markCode('celebrate');
    showWish(randomWish());
    Music.chime();
    scheduleFilm();
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () {
      if (FX.state() === 'out') showHint('out');
    }, 1600);
  });

  thoiBtn.addEventListener('click', doBlow);
  thapBtn.addEventListener('click', function () {
    if (FX.relight()) {
      clearTimeout(hintTimer);
      hideHint();
    }
  });

  scene.addEventListener('pointerdown', function (e) {
    if (!started) return;
    if (!FX.hit(e.clientX, e.clientY)) return;
    var st = FX.state();
    if (st === 'lit') {
      doBlow();
    } else if (st === 'out') {
      if (FX.relight()) {
        clearTimeout(hintTimer);
        hideHint();
      }
    }
  });

  scene.addEventListener('pointermove', function (e) {
    if (!started) {
      scene.style.cursor = '';
      return;
    }
    var st = FX.state();
    scene.style.cursor = ((st === 'lit' || st === 'out') && FX.hit(e.clientX, e.clientY)) ? 'pointer' : '';
  });

  replayBtn.addEventListener('click', function () {
    if (!started) {
      startExperience();
      return;
    }
    stopMic();
    clearTimeout(hintTimer);
    clearTimeout(wishTimer);
    clearTimeout(safetyTimer);
    cardShownForBuild = false;
    card.classList.remove('show');
    hideHint();
    hideFilm();
    wishEl.classList.remove('show');
    resetCode();
    safetyTimer = setTimeout(function () {
      if (!card.classList.contains('show')) card.classList.add('show');
    }, 14000);
    FX.replay();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && listening) {
      stopMic();
      if (FX.state() === 'lit') showHint('lit'); // quay lại thì gợi ý trở về bình thường
    }
    Music.onVisibility(document.hidden);
  });

  /* Edit drawer */
  var editorCloseTimer = 0;

  function fillEditor() {
    fChuLon.value = cfg.chuLon;
    fGuiToi.value = cfg.guiToi;
    fTuoi.value = cfg.tuoi;
    fTieuDe.value = cfg.tieuDe;
    fLoiChuc.value = cfg.loiChuc.join('\n');
  }

  if (cfg.choPhepSua !== false) {
    editBtn.addEventListener('click', function () {
      if (!editor.hidden) {
        clearTimeout(editorCloseTimer);
        editor.hidden = true;
        return;
      }
      clearTimeout(editorCloseTimer);
      fillEditor();
      fGhiChu.textContent = DEFAULT_NOTE;
      editor.hidden = false;
      fChuLon.focus();
    });

    editForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var chuLon = fChuLon.value.trim();
      var guiToi = fGuiToi.value.trim();
      var tuoi = fTuoi.value.replace(/\D/g, '').slice(0, 3);
      var tieuDe = fTieuDe.value.trim();
      var rawLines = fLoiChuc.value.split(/\r?\n/);
      var loiChuc = [];
      for (var i = 0; i < rawLines.length; i++) {
        var ln = rawLines[i].trim();
        if (ln) loiChuc.push(ln);
      }

      cfg.chuLon = chuLon;
      cfg.guiToi = guiToi;
      cfg.tuoi = tuoi;
      cfg.tieuDe = tieuDe;
      cfg.loiChuc = loiChuc;

      var saved = false;
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({
          chuLon: chuLon,
          guiToi: guiToi,
          tuoi: tuoi,
          tieuDe: tieuDe,
          loiChuc: loiChuc
        }));
        saved = true;
      } catch (err) {}

      applyTexts();
      FX.setAge(cfg.tuoi);
      fGhiChu.textContent = saved
        ? 'Đã lưu trên trình duyệt này ✓'
        : 'Trình duyệt này không cho lưu, chữ chỉ đổi tạm tới khi tải lại trang.';

      if (saved) {
        clearTimeout(editorCloseTimer);
        editorCloseTimer = setTimeout(function () {
          editor.hidden = true;
        }, 900);
      }
    });

    fMacDinh.addEventListener('click', function () {
      try { localStorage.removeItem(STORE_KEY); } catch (err) {}
      cfg.chuLon = baseCfg.chuLon;
      cfg.guiToi = baseCfg.guiToi;
      cfg.tuoi = baseCfg.tuoi;
      cfg.tieuDe = baseCfg.tieuDe;
      cfg.loiChuc = baseCfg.loiChuc.slice();
      applyTexts();
      FX.setAge(cfg.tuoi);
      fillEditor();
      fGhiChu.textContent = 'Đã trả về chữ gốc trong file noi-dung.js.';
    });

    fDong.addEventListener('click', function () {
      clearTimeout(editorCloseTimer);
      editor.hidden = true;
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !editor.hidden) {
        clearTimeout(editorCloseTimer);
        editor.hidden = true;
      }
    });
  }

  /* Fullscreen toggle */
  var docEl = document.documentElement;
  var reqFs = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
  if (!reqFs) {
    fsBtn.hidden = true;
  } else {
    var fsTx = fsBtn.querySelector('.tx');
    function isFs() {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }
    function syncFs() {
      var lbl = isFs() ? 'Thu nhỏ' : 'Toàn màn hình';
      if (fsTx) fsTx.textContent = lbl;
      fsBtn.title = lbl;
      fsBtn.setAttribute('aria-label', lbl);
    }
    fsBtn.addEventListener('click', function () {
      try {
        if (isFs()) {
          var ex = document.exitFullscreen || document.webkitExitFullscreen;
          if (ex) ex.call(document);
        } else {
          var r = reqFs.call(docEl);
          if (r && r.catch) r.catch(function () {});
        }
      } catch (e) {}
    });
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
  }
})();
