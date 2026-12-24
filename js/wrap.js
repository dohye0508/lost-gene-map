/* 결과 정리: 여덟 문항을 본 뒤 누르면서 넘기는 일곱 장.
   대회 공지의 탐구 과정(질문, 자료 수집, 정제, AI 분석, 검증, 새 가설) 순서를 따른다. 숫자는 모두 data.js에서 읽는다. */
(function () {
  'use strict';
  const APP = window.APP, D = window.DATA || {}, fmt = APP.fmt;
  const S = (d, ex) => `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.map(p => `<path pathLength="1" d="${p}"/>`).join('')}${ex || ''}</svg>`;
  const circ = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
  const WHALE = 'M92 52C87 26 42 22 20 44L4 28L8 50L4 70L20 58C37 76 80 76 92 52Z';
  // 카드와 정리 화면에 쓰는 선 그림. 문항 id로 찾는다.
  APP.ICONS = {
    smell: S(['M30 86q-12-14 0-28t0-28', 'M50 86q-12-14 0-28t0-28', 'M70 86q-12-14 0-28t0-28', circ(30, 18, 5), circ(50, 14, 5), circ(70, 18, 5)]),
    dive: S(['M6 42q11-12 22 0t22 0t22 0t22 0', 'M50 14v70', 'M36 68l14 16l14-16']),
    hidden: S([circ(42, 42, 26), 'M61 61l28 28', 'M32 32l20 20', 'M52 32l-20 20']),
    seq: S(['M8 30q21 40 42 0t42 0', 'M8 70q21-40 42 0t42 0', 'M19 42v16', 'M29 37v26', 'M40 42v16', 'M61 42v16', 'M71 37v26', 'M82 42v16']),
    taste: S([circ(50, 50, 20), 'M30 50L10 36v28Z', 'M70 50l20-14v28Z', 'M22 82L78 18']),
    repeat: S([circ(50, 50, 36), 'M40 40h20v20h-20Z', circ(50, 14, 5), circ(86, 50, 5), circ(50, 86, 5), circ(14, 50, 5)]),
    unseen: S([WHALE, 'M48 40q0-8 8-8t8 8q0 6-8 9v5', 'M56 64v1']),
    map: S(['M10 10h80v80h-80Z', 'M10 36h80', 'M10 63h80', 'M36 10v80', 'M63 10v80', 'M16 16l14 14', 'M42 42l14 14', 'M69 69l14 14']),
    whale: S([WHALE, 'M6 88q11-10 22 0t22 0t22 0t22 0']),
    data: S(['M20 24a30 10 0 1 0 60 0a30 10 0 1 0-60 0', 'M20 24v26a30 10 0 0 0 60 0V24', 'M20 50v26a30 10 0 0 0 60 0V50']),
    check: S([circ(50, 50, 38), 'M30 52l14 14l28-30']),
    idea: S(['M34 60a24 24 0 1 1 32 0v10H34Z', 'M38 80h24', 'M42 90h16', 'M50 8v-4', 'M16 20l-4-4', 'M84 20l4-4']),
  };

  /* ---------- 결과 분석: 글자는 한 줄, 나머지는 움직이는 그림. 마우스가 조명이고, 누르면 다음 장면으로 간다.
     그림은 scripts/19_render_sea_blender.py 로 그린 것. 소리는 파일 없이 브라우저에서 합성한다. ---------- */
  document.addEventListener('pointerover', e => {
    const c = e.target.closest && e.target.closest('.card'); if (!c || (e.relatedTarget && c.contains(e.relatedTarget))) return;
    c.querySelectorAll('.c-art path').forEach(p => { p.style.animation = 'none'; p.getBoundingClientRect(); p.style.animation = 'drawIn2 1.1s cubic-bezier(.6,0,.2,1) forwards'; });
  });
  const SFX = (function () {
    let ac = null, out = null, lastT = 0;
    const on = () => { if (ac) return true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ac = new AC(); out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination); return true; };
    const PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    function pluck(semi, vol, when) {                  // 사인파에 배음 하나, 빠르게 사라진다
      if (!ac || box || document.querySelector('.pi-page.pg1')) return; const t = ac.currentTime + (when || 0), f = 392 * Math.pow(2, semi / 12);
      [[1, 1], [3, .22]].forEach(([m, a]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + (m === 1 ? .5 : .14)); o.connect(g); g.connect(out); o.start(t); o.stop(t + .55); });
    }
    const quiet = gap => { const n = performance.now(); if (n - lastT < gap) return true; lastT = n; return false; };
    document.addEventListener('pointerdown', on, true);
    let nb = null;
    function pop() { if (!ac || box) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(340, t); o.frequency.exponentialRampToValueAtTime(110, t + .11); g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.0001, t + .14); o.connect(g); g.connect(out); o.start(t); o.stop(t + .16); }
    function swish() { if (!ac || box) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = nb; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3000, t + .26); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .1); g.gain.exponentialRampToValueAtTime(.0001, t + .32); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + .35); }
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button, .chip, [role=button]'); if (!b || b.closest('.pi-live, .pg1, .pg0 .pi-ok, .pg2 .pi-prev')) return; on(); pop(); if (/다음|이전|결과|처음/.test(b.textContent) || b.classList.contains('card')) swish(); }, true);
    // 그림 위에서는 마우스 자리가 곧 음높이다. 문항마다 축이 다르다: 02는 위아래, 06은 돌아가는 각도, 나머지는 좌우
    const IDS = ['smell', 'dive', 'hidden', 'seq', 'taste', 'repeat', 'unseen', 'map']; let lastIdx = -1, widx = 5;
    const idxAt = (e, a) => { const r = a.getBoundingClientRect(), id = IDS[(+location.hash.slice(2) || 1) - 1], fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      const f = id === 'dive' ? 1 - fy : id === 'repeat' ? (Math.atan2(fx - .5, .5 - fy) / (Math.PI * 2) + 1) % 1 : fx; return Math.max(0, Math.min(10, Math.floor(f * 11))); };
    document.addEventListener('pointermove', e => {
      const a = e.target.closest && e.target.closest('.p-art'); if (!a || a.closest('.pi-live')) return; const k = idxAt(e, a); if (k === lastIdx || quiet(70)) return; lastIdx = widx = k; pluck(PENT[k], .06);
    }, true);
    document.addEventListener('wheel', e => {          // 스크롤로 움직이는 문항: 굴리는 쪽으로 한 음씩
      const a = e.target.closest && e.target.closest('.p-art'); if (!a || a.closest('.pi-live') || quiet(70)) return; on(); const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; widx = Math.max(0, Math.min(10, widx + (d > 0 ? 1 : -1))); pluck(PENT[widx], .06);
    }, { capture: true, passive: true });
    const resolve = () => { [[-12, .1], [0, .11], [4, .1], [7, .1], [12, .09]].forEach(([s2, v], i) => pluck(s2, v, i * .05)); };
    document.addEventListener('pointerover', e => { const c = e.target.closest && e.target.closest('.card'); if (c && !(e.relatedTarget && c.contains(e.relatedTarget))) pluck(PENT[(+c.dataset.i || 0) % 11], .09); });
    let lastSoft = 0; const soft = semi => { const n = performance.now(); if (n - lastSoft < 55) return; lastSoft = n; pluck(semi, .035); };
    return { pluck, resolve, soft };
  })();
  APP.sfx = SFX;
  const mk = APP.makeCtx;
  APP.makeCtx = function () {                          // 문장이 바뀔 때와 첫 조작에 성공했을 때 소리
    const c = mk.apply(this, arguments), cl = c.claim, hd = c.hintDone; let n = 0, done = false, last = '';
    if (c.root.classList.contains('pi-live')) return c;
    c.claim = html => { cl(html); if (html !== last && n++ > 0) SFX.resolve(); last = html; };
    c.hintDone = () => { if (!done) { done = true; SFX.resolve(); } hd(); };
    return c;
  };
  let box = null;
  const B3 = 'img/b3d/', seq = (n, c) => Array.from({ length: c }, (_, i) => { const im = new Image(); im.src = B3 + n + '_' + String(i).padStart(2, '0') + '.png'; return im; });
  const one = n => { const im = new Image(); im.src = B3 + n + '.png'; return im; }, ok = im => im && im.complete && im.naturalWidth > 0;
  let IM = null;
  const load = () => IM || (IM = { wt: Array.from({ length: 13 }, (_, i) => seq('whale_t' + String(i).padStart(2, '0'), 6)), jelly: seq('jelly', 12), seal: seq('seal', 8), land: ['cow', 'horse', 'zebra', 'pig', 'sheep', 'llama', 'pug'].map(n => seq('q_' + n, 24)), fish: seq('fish', 8), gok: seq('gene_ok', 8), gbad: seq('gene_bad', 8), q: seq('qmark', 12), kelp: seq('kelp', 12),
    far: [one('rock_far_dark'), one('rock_far_lit')], near: [one('rock_near_dark'), one('rock_near_lit')] });

  // 소리: 톱니파 세 개를 겹치고 필터를 천천히 열어 금관처럼 부풀게 한다
  function sound() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ac = new AC(), out = ac.createGain(); out.gain.value = .5;
    const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(); dl.delayTime.value = .31; fb.gain.value = .42; wet.gain.value = .35;   // 울림
    out.connect(ac.destination); out.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(ac.destination);
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ns = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); ns.buffer = nb; ns.loop = true; nf.type = 'lowpass'; nf.frequency.value = 260; ng.gain.value = .0; ns.connect(nf); nf.connect(ng); ng.connect(out); ns.start();
    ng.gain.linearRampToValueAtTime(.09, ac.currentTime + 2);                                   // 물속 웅웅거림
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const brass = (notes, vol, len) => {
      const t = ac.currentTime, f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(2100, t + len * .45); f.frequency.exponentialRampToValueAtTime(380, t + len);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * .4); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      f.connect(g); g.connect(out);
      notes.forEach((m, i) => [-6, 5].forEach(dt => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = dt + i * 2; const og = ac.createGain(); og.gain.value = .16; o.connect(og); og.connect(f); o.start(t + i * .06); o.stop(t + len + .1); }));
    };
    let lastB = 0;
    const blip = (hi) => { const t = ac.currentTime; if (t - lastB < .05) return; lastB = t; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; const f0 = (hi ? 700 : 380) + Math.random() * 300; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 2.2, t + .12); g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(g); g.connect(out); o.start(t); o.stop(t + .18); };
    const CH = [[38, 50, 57, 65], [34, 46, 53, 62], [31, 43, 50, 58], [36, 48, 55, 64], [41, 53, 60, 69], [33, 45, 52, 60, 67], [38, 50, 57, 62, 66], [38, 50, 57, 62, 66, 74, 81]];
    const whoosh = () => { const t = ac.currentTime, s2 = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s2.buffer = nb; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + .7); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .35); g.gain.exponentialRampToValueAtTime(.0001, t + .9); s2.connect(f); f.connect(g); g.connect(out); s2.start(t); s2.stop(t + 1); };
    return { scene: k => brass(CH[k] || CH[0], k === 7 ? .5 : .36, k === 7 ? 6 : 3.4), blip, whoosh, stop: () => { try { out.gain.linearRampToValueAtTime(0, ac.currentTime + .4); setTimeout(() => ac.close(), 600); } catch (e) {} } };
  }

  APP.openWrap = function () {
    if (box) return;
    const I = load(); let snd = null; try { snd = sound(); } catch (e) { snd = null; }
    const h = (D.v2 || {}).hidden || {}, loss = h.cetacea_loss || {}, rd = h.recall_direct || {}, rc = h.recall_cited || {};
    const ml = ((D.v2 || {}).rigor || {}).ml_logo || {}, a0 = ((ml.annotation || {}).Cetacea || {}).auc_vs_land, a1 = ((ml.clean || {}).Cetacea || {}).auc_vs_land;
    const nPub = (rd.n || 0) + (rc.n || 0), p0 = (rd.detected_annotation || 0) + (rc.detected_annotation || 0), p1 = (rd.detected_clean || 0) + (rc.detected_clean || 0);
    const SP = D.species || [], nS = SP.length, n0 = loss.n_annotation_based || 0, n1 = loss.n_clean_based || 0;
    const num = v => typeof v === 'number' && isFinite(v);
    const F = SP.filter(x => x.flagOK && num(x.sA) && num(x.sC));
    const kind = sp => sp.group === 'Cetacea' ? 2 : sp.group === 'Pinnipedia' || sp.group === 'Sirenia' ? 1 : 0;
    const CAP = [
      '바다로 돌아간 포유류는 어떤 유전자를 잃었을까?',
      `NCBI에서 포유류 ${fmt(nS)}종의 유전자 목록을 직접 받았어요.`,
      `목록만 보면 ${fmt(n0)}개. 빛으로 꼬리표를 비추면 숨은 것이 드러나요.`,
      `처음 보는 고래를 컴퓨터가 골라냈어요. ${fmt(a0, 3)} → ${fmt(a1, 3)}`,
      `과학자들이 논문에서 고래가 잃었다고 한 유전자 ${fmt(nPub)}개. 처음엔 ${fmt(p0)}개, 꼬리표를 읽으니 ${fmt(p1)}개를 우리도 찾았어요.`,
      '땅속이나 동굴로 간 동물에게도 같은 흔적이 남아 있을까요?',
      'NCBI 자료를 직접 받고, 꼬리표를 읽고, AI의 답을 다시 확인했어요.',
      '',
    ];
    box = document.createElement('section'); box.id = 'wrap'; box.innerHTML = '<canvas></canvas><p class="w-cap"></p>';
    document.body.appendChild(box);
    const cv = box.firstChild, g = cv.getContext('2d'), cap = box.lastChild, TAU = Math.PI * 2;
    const off = document.createElement('canvas'), og = off.getContext('2d'), prev = document.createElement('canvas'); let tr = 0;
    const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
    const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.pow(1 - u, 4), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let st = {}; let w = 0, hh = 0, dpr = 1, mx = 0, my = 0, lx = 0, ly = 0, k = 0, ts = 0, raf = 0, last = 0, moved = false, flash = 0;
    const fit = () => { if (st && st.fs) st.fs(); dpr = Math.min(2, window.devicePixelRatio || 1); w = box.clientWidth; hh = box.clientHeight; cv.width = w * dpr; cv.height = hh * dpr; off.width = cv.width; off.height = cv.height; prev.width = cv.width; prev.height = cv.height; if (!moved) { mx = lx = w / 2; my = ly = hh * .42; } };
    const motes = Array.from({ length: 170 }, (_, i) => ({ x: rnd(i), y: rnd(i + 500), z: .25 + rnd(i + 900) * .75, p: rnd(i + 40) * TAU }));
    const jel = Array.from({ length: 6 }, (_, i) => ({ x: rnd(i + 3), y: rnd(i + 31), z: .35 + rnd(i + 77) * .65, p: rnd(i + 5) * 12 }));
    const school = Array.from({ length: 22 }, (_, i) => ({ ox: (rnd(i + 8) - .5) * 260, oy: (rnd(i + 18) - .5) * 110, p: rnd(i + 28) * 8 }));
    const bub = [];
    const disc = (n, R) => Array.from({ length: n }, (_, i) => { const r = R * Math.sqrt((i + .5) / n), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r]; });
    function enter(i) {
      k = i; ts = performance.now(); flash = 1; cap.style.opacity = 0; setTimeout(() => { if (box) { cap.textContent = CAP[k] || ''; cap.style.opacity = 1; } }, 350);
      st = { rev: new Float32Array(Math.max(1, n1)), lit: p0, pod: Array.from({ length: 9 }, (_, j) => ({ x: -200 - j * 90, y: hh * (.3 + rnd(j) * .4), vx: 0, vy: 0 })), wx: -w * .3 };
      if (snd) snd.scene(k);
    }
    const near = (x, y, r) => clamp(1 - Math.hypot(x - lx, y - ly) / r, 0, 1);
    function whale(x, y, s, dir, al, rot) { g.save(); g.globalAlpha = al == null ? 1 : al; if (dir < 0) { g.translate(x, y); g.scale(-1, 1); APP.whale(g, 0, 0, s, 0); } else APP.whale(g, x, y, s, rot || 0); g.restore(); }
    // 그림 한 장: 가운데 (x,y), 높이 hgt. 빛에 가까우면 조금 커지고 밝아진다
    function spr(arr, f, x, y, hgt, flip, al) { const im = arr[((f | 0) % arr.length + arr.length) % arr.length]; if (!ok(im)) return; const ww = hgt * im.naturalWidth / im.naturalHeight; if (al != null) g.globalAlpha = al; if (flip) { g.save(); g.translate(x, y); g.scale(-1, 1); g.drawImage(im, -ww / 2, -hgt / 2, ww, hgt); g.restore(); } else g.drawImage(im, x - ww / 2, y - hgt / 2, ww, hgt); if (al != null) g.globalAlpha = 1; }
    // 바닥 층: 어두운 판 위에, 조명 둘레만 빛 받은 판을 겹친다
    function floor(pair, depth, yBase, hgt, t) {
      const px = (lx - w / 2) * -depth, ww = w * 1.25, x = (w - ww) / 2 + px, y = yBase + (ly - hh / 2) * -depth * .25;
      if (ok(pair[0])) g.drawImage(pair[0], x, y, ww, hgt);
      if (ok(pair[1])) {
        og.setTransform(dpr, 0, 0, dpr, 0, 0); og.globalCompositeOperation = 'source-over'; og.clearRect(0, 0, w, hh); og.drawImage(pair[1], x, y, ww, hgt);
        og.globalCompositeOperation = 'destination-in'; const R = Math.min(w, hh) * (.5 + depth * 1.5), m = og.createRadialGradient(lx, ly, 0, lx, ly, R); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(.45, 'rgba(0,0,0,.6)'); m.addColorStop(1, 'rgba(0,0,0,0)'); og.fillStyle = m; og.fillRect(0, 0, w, hh);
        g.drawImage(off, 0, 0, w, hh);
      }
    }
    function kelp(x, yb, hgt, depth, t, al, ph) { const px = (lx - w / 2) * -depth; spr(I.kelp, t * .006 + ph, x + px, yb - hgt / 2, hgt, ph % 2 > 1, al); }
    function back(t) {
      const U = Math.min(w, hh), gr = g.createLinearGradient(0, 0, 0, hh); (k === 6 ? ['#5AC8D8', '#147A9C', '#062A40'] : ['#1478A8', '#0B4A72', '#04192A']).forEach((c, i) => gr.addColorStop([0, .4, 1][i], c)); g.fillStyle = gr; g.fillRect(0, 0, w, hh);
      const sg = g.createRadialGradient(w * .5 + (lx - w / 2) * .1, -hh * .15, 0, w * .5, -hh * .15, hh * 1.1); sg.addColorStop(0, 'rgba(190,240,255,.5)'); sg.addColorStop(1, 'rgba(190,240,255,0)'); g.fillStyle = sg; g.fillRect(0, 0, w, hh);   // 수면의 빛
      g.save(); g.globalCompositeOperation = 'lighter';                         // 빛줄기: 겹겹이, 폭과 세기가 일렁인다
      for (let i = 0; i < 11; i++) { const z = .4 + rnd(i + 2) * .6, x = w * (i / 10) + Math.sin(t * .00025 * z + i * 2) * 80 + (lx - w / 2) * .1 * z, ww = (40 + rnd(i) * 130) * (1 + .3 * Math.sin(t * .0007 + i)), a = (.05 + .09 * z) * (.7 + .3 * Math.sin(t * .0011 + i * 3)); const lg = g.createLinearGradient(0, 0, 0, hh * (.6 + z * .4)); lg.addColorStop(0, 'rgba(170,230,255,' + a + ')'); lg.addColorStop(1, 'rgba(170,230,255,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + ww, 0); g.lineTo(x + ww * 1.8 - 260 * z, hh); g.lineTo(x - 260 * z, hh); g.closePath(); g.fill(); }
      g.restore();
      // 먼 물고기 떼와 먼 해파리
      const sx = ((t * .03) % (w + 700)) - 350, sy = hh * .26 + Math.sin(t * .0004) * 40;
      school.forEach((f, i) => spr(I.fish, t * .012 + f.p, sx + f.ox + Math.sin(t * .002 + f.p) * 8 + (lx - w / 2) * -.03, sy + f.oy + Math.sin(t * .003 + f.p) * 5, U * .024, false, .55));
      jel.forEach((j, i) => { if (j.z > .6) return; const x = ((j.x * w + (lx - w / 2) * -.05 * j.z) % w + w) % w, y = ((j.y * hh - t * .008 * j.z + Math.sin(t * .0006 + j.p) * 14) % (hh * 1.2) + hh * 1.2) % (hh * 1.2) - hh * .1; spr(I.jelly, t * .007 + j.p, x, y, U * .13 * j.z, false, .35 + .25 * near(x, y, 300)); });
      floor(I.far, .03, hh * .66, hh * .34, t);
      const fog = g.createLinearGradient(0, hh * .5, 0, hh); fog.addColorStop(0, 'rgba(11,74,114,0)'); fog.addColorStop(1, 'rgba(8,52,86,.55)'); g.fillStyle = fog; g.fillRect(0, hh * .5, w, hh * .5);
      for (let i = 0; i < 7; i++) kelp(w * (.06 + i * .15 + rnd(i + 60) * .05), hh * .98, hh * (.3 + rnd(i + 70) * .2), .05, t, .5, i * 3.3);
      g.fillStyle = '#CFEFFF';
      motes.forEach(m => { const x = ((m.x * w + t * .012 * m.z + (lx - w / 2) * -.08 * m.z) % w + w) % w, y = ((m.y * hh - t * .006 * m.z + Math.sin(t * .001 + m.p) * 8) % hh + hh) % hh, d = Math.hypot(x - lx, y - ly); g.globalAlpha = clamp(1 - d / 360, .06, .9) * m.z; g.beginPath(); g.arc(x, y, .8 + m.z * 2, 0, TAU); g.fill(); });
      g.globalAlpha = 1;
    }
    function front(t) {
      const U = Math.min(w, hh);
      jel.forEach(j => { if (j.z <= .6) return; const x = ((j.x * w + (lx - w / 2) * -.12 * j.z) % w + w) % w, y = ((j.y * hh - t * .012 * j.z + Math.sin(t * .0006 + j.p) * 14) % (hh * 1.3) + hh * 1.3) % (hh * 1.3) - hh * .15; spr(I.jelly, t * .008 + j.p, x, y, U * .2 * j.z, false, .5 + .4 * near(x, y, 280)); });
      floor(I.near, .09, hh * .74, hh * .34, t);
      for (let i = 0; i < 5; i++) kelp(w * (.02 + i * .24 + rnd(i + 90) * .06), hh * 1.04, hh * (.42 + rnd(i + 80) * .22), .12, t, 1, i * 2.1 + 1);
    }
    function bubbles(t, dt) {
      for (let i = bub.length - 1; i >= 0; i--) { const b = bub[i]; b.y -= b.v * dt; b.x += Math.sin(t * .004 + b.p) * .4; b.a -= dt * .00045; if (b.a <= 0 || b.y < -10) { bub.splice(i, 1); continue; }
        g.globalAlpha = b.a; g.strokeStyle = '#DFF6FF'; g.lineWidth = 1.5; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x - b.r * .35, b.y - b.r * .35, b.r * .22, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    }
    const puff = (x, y, n) => { for (let i = 0; i < n; i++) bub.push({ x: x + (Math.random() - .5) * 30, y: y + (Math.random() - .5) * 20, r: 2 + Math.random() * 6, v: .03 + Math.random() * .06, a: .8, p: Math.random() * 9 }); };
    function light(t) {                                // 마우스 조명: 둘레는 깊은 바다색으로 가라앉고, 빛 속에는 따뜻한 기운과 빛살이 돈다
      const R = Math.max(w, hh) * .7, lg = g.createRadialGradient(lx, ly, 0, lx, ly, R);
      (LS[k] || LS[0]).forEach((c, i) => lg.addColorStop([0, .2, .5, 1][i], c));
      g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = lg; g.fillRect(0, 0, w, hh);
      g.globalCompositeOperation = 'lighter';
      const gl = g.createRadialGradient(lx, ly, 0, lx, ly, 260); gl.addColorStop(0, 'rgba(255,240,190,.3)'); gl.addColorStop(.4, 'rgba(255,225,160,.1)'); gl.addColorStop(1, 'rgba(255,225,160,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, hh);
      g.translate(lx, ly); g.rotate(t * .00012);
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + Math.sin(t * .0005 + i) * .12, L = 220 + 90 * Math.sin(t * .0009 + i * 2), rg = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L); rg.addColorStop(0, 'rgba(255,245,210,.1)'); rg.addColorStop(1, 'rgba(255,245,210,0)'); g.fillStyle = rg; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - .09) * L, Math.sin(a - .09) * L); g.lineTo(Math.cos(a + .09) * L, Math.sin(a + .09) * L); g.closePath(); g.fill(); }
      g.restore();
      if (flash > .01) { g.fillStyle = 'rgba(220,245,255,' + flash * .35 + ')'; g.fillRect(0, 0, w, hh); flash *= .9; }
      const vg = g.createRadialGradient(w / 2, hh / 2, Math.min(w, hh) * .45, w / 2, hh / 2, Math.max(w, hh) * .75); vg.addColorStop(0, 'rgba(0,10,20,0)'); vg.addColorStop(1, 'rgba(0,10,20,.55)'); g.fillStyle = vg; g.fillRect(0, 0, w, hh);
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); g.arc(lx, ly, 9 + Math.sin(t * .005) * 2, 0, TAU); g.stroke();
    }
    // ---- 바다가 아닌 장면의 배경. 모두 계산해서 그린다
    const LS = [['#ffffff', '#e6f3fb', '#86a9c2', '#3f5a73'], ['#ffffff', '#f6f8f8', '#dde4e6', '#b9c6cc'], ['#ffffff', '#ecdcf7', '#8a6fb0', '#3d2a5c'], ['#ffffff', '#dbe8ff', '#6f86c9', '#2a3970'], ['#ffffff', '#fbefd9', '#b08a5a', '#4d3521'], ['#ffffff', '#f3e3c4', '#5a4630', '#0c0806'], ['#ffffff', '#e9f8fb', '#8fc0cc', '#3f6f80']];
    const par = d => (lx - w / 2) * -d, vfill = (cols, y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => gr.addColorStop(i / (cols.length - 1), c)); g.fillStyle = gr; g.fillRect(0, y0, w, y1 - y0); };
    const blob = (x, y, r, col) => { const b = g.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, col); b.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = b; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const dust = (t, col) => { g.fillStyle = col; motes.forEach(m => { const x = ((m.x * w + t * .01 * m.z + par(.08) * m.z) % w + w) % w, y = ((m.y * hh - t * .005 * m.z) % hh + hh) % hh; g.globalAlpha = clamp(1 - Math.hypot(x - lx, y - ly) / 360, .05, .85) * m.z; g.beginPath(); g.arc(x, y, .8 + m.z * 2, 0, TAU); g.fill(); }); g.globalAlpha = 1; };
    function ridge(y, amp, seed, col, d, t) { g.fillStyle = col; g.beginPath(); g.moveTo(0, hh); for (let x = 0; x <= w + 20; x += 20) { const u = (x - par(d)) * .004 + seed; g.lineTo(x, y - amp * (Math.sin(u) * .6 + Math.sin(u * 2.3 + seed) * .3 + Math.sin(u * 5.1) * .1)); } g.lineTo(w, hh); g.closePath(); g.fill(); }
    function shore(t) {                                // 뭍과 바닷가: 하늘, 해, 구름, 언덕, 물결
      vfill(['#7CC8F2', '#BFE6F5', '#FCE9C8'], 0, hh * .75); const sx = w * .8 + par(.01), sy = hh * .2;
      g.save(); g.globalCompositeOperation = 'lighter'; blob(sx, sy, hh * .7, 'rgba(255,236,170,.55)'); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + t * .00008, L = hh * (.5 + .12 * Math.sin(t * .001 + i * 2)); g.fillStyle = 'rgba(255,240,190,.07)'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a - .07) * L, sy + Math.sin(a - .07) * L); g.lineTo(sx + Math.cos(a + .07) * L, sy + Math.sin(a + .07) * L); g.fill(); } g.restore();
      g.fillStyle = '#FFF6D6'; g.beginPath(); g.arc(sx, sy, hh * .06, 0, TAU); g.fill();
      for (let i = 0; i < 7; i++) { const z = .4 + rnd(i + 3) * .6, x = ((rnd(i) * w * 1.4 + t * .008 * z + par(.04 * z)) % (w * 1.4)) - w * .2, y = hh * (.08 + rnd(i + 9) * .3); for (let j = 0; j < 4; j++) blob(x + (j - 1.5) * 60 * z, y + Math.sin(j * 2 + i) * 12, 90 * z, 'rgba(255,255,255,.5)'); }
      ridge(hh * .6, hh * .1, 1, '#9CCB9A', .02, t); ridge(hh * .68, hh * .08, 4, '#6FB071', .04, t); ridge(hh * .76, hh * .05, 9, '#4C9457', .07, t);
      vfill(['#3BA6CF', '#0F5F8E'], hh * .8, hh);
      for (let j = 0; j < 5; j++) { g.strokeStyle = 'rgba(255,255,255,' + (.5 - j * .08) + ')'; g.lineWidth = 3; g.beginPath(); const y = hh * (.81 + j * .04); for (let x = 0; x <= w + 12; x += 12) { const yy = y + Math.sin(x * .02 + t * .002 + j * 2) * 5 + Math.sin(x * .007 - t * .001) * 4; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); }
    }
    function cell(t) {                                 // 세포 속: 핵막 안에서 유전자를 들여다본다
      const U = Math.min(w, hh), cx = w / 2, cy = hh * .42, b = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, hh) * .8); b.addColorStop(0, '#6B2F9C'); b.addColorStop(.5, '#3A1663'); b.addColorStop(1, '#15082B'); g.fillStyle = b; g.fillRect(0, 0, w, hh);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) { const z = .3 + rnd(i + 4) * .7, x = rnd(i) * w + Math.sin(t * .0002 * z + i) * 60 + par(.1 * z), y = rnd(i + 20) * hh + Math.cos(t * .00025 + i * 2) * 40; blob(x, y, U * (.1 + .2 * z), ['rgba(255,90,170,.16)', 'rgba(80,220,230,.14)', 'rgba(255,190,90,.12)'][i % 3]); }
      g.restore();
      g.save(); g.translate(cx + par(.02), cy); g.rotate(t * .00005);
      [[U * .47, 10, 'rgba(255,170,225,.28)'], [U * .445, 3, 'rgba(255,210,240,.4)']].forEach(([r, lw, c], j) => { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(j ? [] : [U * .07, U * .018]); g.beginPath(); for (let a = 0; a <= TAU + .05; a += .05) { const rr = r * (1 + .012 * Math.sin(a * 7 + t * .001)); a ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(rr, 0); } g.stroke(); });
      g.setLineDash([]); g.restore(); dust(t, '#FFD9F2');
    }
    function grid(t) {                                 // 컴퓨터 속: 멀리 뻗는 격자 바닥과 훑고 지나가는 빛
      vfill(['#040A1C', '#0A1C48', '#12306E'], 0, hh); const hz = hh * .66, vx = w / 2 + par(.15);
      g.save(); g.globalCompositeOperation = 'lighter'; blob(vx, hz, w * .6, 'rgba(60,160,255,.3)');
      for (let i = 0; i < 26; i++) { const p0x = rnd(i + 1) * w + par(.03), p0y = rnd(i + 51) * hz * .9, j = (i * 7 + 3) % 26, p1x = rnd(j + 1) * w + par(.03), p1y = rnd(j + 51) * hz * .9, a = .1 + .12 * Math.sin(t * .002 + i); g.strokeStyle = 'rgba(110,200,255,' + a + ')'; g.lineWidth = 1; g.beginPath(); g.moveTo(p0x, p0y); g.lineTo(p1x, p1y); g.stroke(); g.fillStyle = 'rgba(150,225,255,' + (a + .25) + ')'; g.beginPath(); g.arc(p0x, p0y, 2.5, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(80,220,255,.55)'; g.lineWidth = 1.5;
      for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(vx, hz); g.lineTo(vx + i * w * .16, hh); g.stroke(); }
      for (let i = 0; i < 12; i++) { const u = ((i / 12 + t * .00012) % 1), y = hz + (hh - hz) * u * u; g.globalAlpha = .15 + u * .7; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.globalAlpha = 1; const sx = ((t * .25) % (w * 1.4)) - w * .2, sg = g.createLinearGradient(sx - 90, 0, sx + 10, 0); sg.addColorStop(0, 'rgba(120,230,255,0)'); sg.addColorStop(1, 'rgba(120,230,255,.28)'); g.fillStyle = sg; g.fillRect(sx - 90, 0, 100, hh);
      g.restore(); dust(t, '#9FE4FF');
    }
    function paper(t) {                                // 논문 더미: 종이가 천천히 떠다닌다
      vfill(['#4A2E18', '#2A180C', '#0F0704'], 0, hh); g.save(); g.globalCompositeOperation = 'lighter'; blob(w * .5, hh * .1, hh * .9, 'rgba(255,190,110,.22)'); g.restore();
      for (let i = 0; i < 18; i++) { const z = .35 + rnd(i + 6) * .65, x = ((rnd(i) * w * 1.2 + t * .006 * z + par(.14 * z)) % (w * 1.2)) - w * .1, y = ((rnd(i + 30) * hh * 1.2 - t * .008 * z) % (hh * 1.2) + hh * 1.2) % (hh * 1.2) - hh * .1, s = 70 * z + 26, n = near(x, y, 320);
        g.save(); g.translate(x, y); g.rotate(Math.sin(t * .0003 * z + i) * .5 + i); g.transform(1, 0, Math.sin(t * .0004 + i) * .3, .8 + .2 * Math.cos(t * .0005 + i), 0, 0); g.globalAlpha = (.25 + .5 * z) * (.55 + .45 * n);
        g.fillStyle = '#F4EAD4'; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 16 * z; g.shadowOffsetY = 8 * z; g.fillRect(-s * .5, -s * .7, s, s * 1.4); g.shadowColor = 'transparent';
        g.fillStyle = '#B9A888'; for (let j = 0; j < 7; j++) g.fillRect(-s * .38, -s * .55 + j * s * .16, s * (j % 3 === 2 ? .5 : .76), s * .045); g.restore(); }
      g.globalAlpha = 1; dust(t, '#FFE2B0');
    }
    function spikes(n, seed, col, d, top, len) { g.fillStyle = col; g.beginPath(); g.moveTo(-60, top ? 0 : hh); for (let i = 0; i <= n; i++) { const x = -60 + (w + 120) * i / n + par(d), L = len * (.25 + rnd(i + seed) * .75), bw = (w + 120) / n * .5; g.lineTo(x - bw, top ? L * .12 : hh - L * .12); g.quadraticCurveTo(x - bw * .15, top ? L * .5 : hh - L * .5, x + (rnd(i + seed + 9) - .5) * 10, top ? L : hh - L); g.quadraticCurveTo(x + bw * .15, top ? L * .5 : hh - L * .5, x + bw, top ? L * .12 : hh - L * .12); } g.lineTo(w + 60, top ? 0 : hh); g.closePath(); g.fill(); }
    function cave(t) {                                 // 동굴: 빛이 닿는 곳만 보인다
      vfill(['#241A12', '#3B2B1D', '#1B130D'], 0, hh); g.save(); g.globalCompositeOperation = 'lighter'; blob(lx, ly, Math.min(w, hh) * .7, 'rgba(255,200,120,.16)'); g.restore();
      spikes(9, 3, '#4A3827', .02, true, hh * .42); spikes(8, 40, '#4A3827', .02, false, hh * .3);
      spikes(13, 11, '#33261A', .06, true, hh * .34); spikes(11, 60, '#33261A', .06, false, hh * .26);
      for (let i = 0; i < 6; i++) { const x = rnd(i + 70) * w + par(.06), u = ((t * .0004 + rnd(i + 80)) % 1), y = hh * .25 + u * u * hh * .6; g.fillStyle = 'rgba(190,225,255,' + (1 - u) * .8 + ')'; g.beginPath(); g.ellipse(x, y, 2.5, 6, 0, 0, TAU); g.fill(); }
      spikes(17, 21, '#1A120B', .14, true, hh * .2); spikes(15, 90, '#1A120B', .14, false, hh * .16); dust(t, '#FFE7C2');
    }
    const ENV = [null, shore, cell, grid, paper, cave, null, rise];
    const eio = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    function rise(t) {                                 // 카메라가 물 밖으로 올라온다: 수면이 위에서 아래로 지나가고 고래가 뛰어오른다
      const T = t - ts, U = Math.min(w, hh), e = eio(clamp(T / 4200, 0, 1)), sY = e * hh * 1.25;
      shore(t);
      if (e > .55) for (let i = 0; i < 7; i++) { const x = ((rnd(i + 11) * w + t * .03 * (.6 + rnd(i))) % (w + 200)) - 100; spr(I.land[i % 7], t * .014 + i * 1.3, x, hh * (.69 + rnd(i + 2) * .06), U * .15, true, clamp((e - .55) * 4, 0, 1)); }
      if (sY < hh) { g.save(); g.beginPath(); g.rect(0, sY, w, hh - sY); g.clip(); g.translate(0, sY); const ok6 = k; k = 6; back(t); front(t); k = ok6; g.restore(); }
      for (let i = 0; i < 5; i++) {                     // 뛰어오르는 고래와 물보라
        const t0 = 900 + i * 260, v = clamp((T - t0) / 1700, 0, 1), x0 = w * (.12 + i * .19), x = x0 + v * w * .1, hY = Math.min(sY, hh * .86);
        if (v > 0 && v < 1) whale(x, hY - Math.sin(v * Math.PI) * hh * (.3 + (i % 2) * .08) + hh * .04, U * (.085 + (i % 3) * .015), 1, 1, -Math.cos(v * Math.PI) * .95);
        [[t0, x0], [t0 + 1700, x0 + w * .1]].forEach(([a, sx], j) => { const u2 = (T - a) / 700; if (u2 > 0 && u2 < 1) APP.splash(g, sx, hY, U * .34, u2, i + j * 3); });
      }
      if (sY < hh + 40) { g.save(); g.globalCompositeOperation = 'lighter'; const b = g.createLinearGradient(0, sY - 70, 0, sY + 50); b.addColorStop(0, 'rgba(255,255,255,0)'); b.addColorStop(.6, 'rgba(220,250,255,.55)'); b.addColorStop(1, 'rgba(160,230,255,0)'); g.fillStyle = b; g.fillRect(0, sY - 70, w, 120); g.restore();
        for (let j = 0; j < 3; j++) { g.strokeStyle = 'rgba(255,255,255,' + (.95 - j * .28) + ')'; g.lineWidth = 5 - j * 1.3; g.beginPath(); for (let x = 0; x <= w + 10; x += 10) { const y = sY + j * 9 + Math.sin(x * .018 + t * .004 + j) * 9 + Math.sin(x * .006 - t * .002) * 7; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
        if (Math.random() < .5) puff(Math.random() * w, sY + 30 + Math.random() * 80, 2); }
      if (T > 4300 && !st.paper) sheet();
    }
    function sheet() {                                 // A0 포스터가 아래에서 올라와 결과를 보고한다
      st.paper = true; if (snd) snd.whoosh();
      const el = document.createElement('a'); el.className = 'w-paper img';
      el.href = 'report.pdf?v=140'; el.target = '_blank'; el.rel = 'noopener'; el.title = '연구 포스터 PDF 확대 보기';
      el.innerHTML = '<img src="img/poster.webp?v=140" alt="해양 포유류의 잃어버린 유전자 지도 연구 포스터 · PDF 확대 보기">';
      el.addEventListener('click', e => e.stopPropagation());
      box.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('on'); }));
    }
    // 돌림판 그림 13방향으로, 가려는 쪽을 향해 몸을 돌리는 고래. o.yaw: 0은 오른쪽, 180은 왼쪽.
    function whale3(o, tx, ty, x, y, s, t) {
      const dx = tx - x, dy = ty - y; if (o.yaw == null) o.yaw = 0; if (Math.abs(dx) > s * .5) o.face = dx > 0 ? 0 : 180;
      o.yaw += ((o.face || 0) - o.yaw) * .06; const yi = Math.max(0, Math.min(12, Math.round(o.yaw / 15))), im = I.wt[yi][Math.floor(t * .008 + x * .01) % 6];
      const c = Math.cos(o.yaw * Math.PI / 180), pit = Math.max(-.6, Math.min(.6, Math.atan2(dy, Math.max(Math.abs(dx), s * 1.2)))) * c;
      o.pit = (o.pit || 0) + (pit - (o.pit || 0)) * .08;
      if (!(im && im.complete && im.naturalWidth)) { whale(x, y, s, c < 0 ? -1 : 1); return c < 0 ? -1 : 1; }
      g.save(); g.translate(x, y); g.rotate(o.pit); g.drawImage(im, -1.45 * s, -.72 * s, 2.9 * s, 1.45 * s); g.restore(); return c < 0 ? -1 : 1;
    }
    function animal(sp, i, x, y, s, t) { const kd = kind(sp); if (kd === 2) whale(x, y, s * .62, 1); else if (kd === 1) spr(I.seal, t * .008 + i, x, y, s * .8); else spr(I.land[i % 7], t * .014 + i * .37, x, y, s * 1.2, true); }
    function frame(t) {
      raf = requestAnimationFrame(frame); const dt = Math.min(50, t - last || 16); last = t; const T = t - ts, U = Math.min(w, hh);
      lx += (mx - lx) * .12; ly += (my - ly) * .12;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); (ENV[k] || back)(t);
      const cx = w / 2, cy = hh * .42;
      if (k === 0) {                                   // 고래 한 마리가 빛을 따라 헤엄친다
        whale(w * (.2 + ((t * .00003) % 1) * .9), hh * .2, U * .035, 1, .35); whale(w * (1.05 - ((t * .00002 + .4) % 1) * 1.2), hh * .6, U * .05, -1, .3);
        st.wy = st.wy == null ? cy : st.wy; st.wx += (lx - st.wx) * .018; st.wy += (ly - st.wy) * .02;
        const y = st.wy + Math.sin(t * .0012) * 18, sd = whale3(st, lx, ly, st.wx, y, U * .17, t); if (Math.random() < .18) puff(st.wx + sd * U * .2, y - U * .05, 1);
      } else if (k === 1) {                            // 273종이 모여든다
        const P = disc(nS, U * .37), order = SP.map((_, i) => i).sort((a, b) => P[a][1] - P[b][1]);
        order.forEach(i => { const sp = SP[i], u = ease((T - 200 - i * 6) / 1500), a0x = cx + Math.cos(i * 2.1) * w * .9, a0y = cy + Math.sin(i * 2.1) * hh * .9;
          const x = a0x + (cx + P[i][0] - a0x) * u, y = a0y + (cy + P[i][1] - a0y) * u + Math.sin(t * .0015 + i) * 3, n = near(x, y, 170); animal(sp, i, x, y, U * .042 * (1 + n * .9), t); });
      } else if (k === 2) {                            // 빛이 닿은 유전자만 깨진 것으로 드러난다
        const P = disc(n1, U * .36); let c = 0;
        for (let i = 0; i < n1; i++) {
          const x = cx + P[i][0], y = cy + P[i][1] + Math.sin(t * .0012 + i * .7) * 3, pre = rnd(i + 77) < n0 / n1;
          if (!pre && st.rev[i] === 0 && (near(x, y, 110) > 0 || T > 9000 + i * 40)) { st.rev[i] = .001; if (snd) snd.blip(false); }
          if (st.rev[i] > 0) st.rev[i] = Math.min(1, st.rev[i] + dt * .004);
          const v = pre ? 1 : st.rev[i]; if (v > .5) c++;
          const s = U * .05 * (1 + near(x, y, 150) * .5) * (1 - Math.sin(v * Math.PI) * .35);
          spr(v > .5 ? I.gbad : I.gok, t * .006 + i, x, y, s);
          if (v > 0 && v < 1 && !pre) { g.strokeStyle = 'rgba(255,120,100,' + (1 - v) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s * .4 + v * 26, 0, TAU); g.stroke(); }
        }
        st.count = c;
      } else if (k === 3) {                            // 점수에 따라 줄을 선다. 고래가 오른쪽 끝으로 모인다
        const u = ease((T - 900) / 2600), x0 = w * .1, x1 = w * .9;
        [0, 1, 2].forEach(pass => F.forEach((sp, i) => { if (kind(sp) !== pass) return; const sc = sp.sA + (sp.sC - sp.sA) * u, x = x0 + sc * (x1 - x0), y = cy + (rnd(i + 5) - .5) * U * .52 + Math.sin(t * .0013 + i) * 4; animal(sp, i, x, y, U * (pass === 2 ? .075 : .04) * (1 + near(x, y, 150) * .5), t); }));
      } else if (k === 4) {                            // 논문의 유전자에 하나씩 불이 켜진다
        const lit = Math.min(p1, p0 + Math.max(0, Math.floor((T - 1400) / 380))), cols = Math.min(10, nPub), d = Math.min(w * .8 / cols, U * .17), rows = Math.ceil(nPub / cols);
        if (lit > st.lit) { st.lit = lit; if (snd) snd.blip(true); }
        for (let i = 0; i < nPub; i++) {
          const x = cx + ((i % cols) - (cols - 1) / 2) * d, y = cy + (Math.floor(i / cols) - (rows - 1) / 2) * d * 1.1 + Math.sin(t * .0014 + i) * 5, on = i < lit, n = near(x, y, 180);
          if (on) { const age = i < p0 ? 1 : clamp((T - 1400 - (i - p0) * 380) / 500, 0, 1); g.save(); g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(x, y, 0, x, y, d * .75); gg.addColorStop(0, 'rgba(255,210,63,' + (.55 + .15 * Math.sin(t * .004 + i)) + ')'); gg.addColorStop(1, 'rgba(255,210,63,0)'); g.fillStyle = gg; g.fillRect(x - d, y - d, d * 2, d * 2); g.restore();
            spr(I.gbad, t * .008 + i, x, y, d * .8 * (.7 + .3 * ease(age))); if (age < 1) { g.strokeStyle = 'rgba(255,210,63,' + (1 - age) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, d * .3 + age * 44, 0, TAU); g.stroke(); } }
          else spr(I.gok, t * .004 + i, x, y, d * .7, false, .35 + .5 * n);
        }
      } else if (k === 5) {                            // 어둠 속 물음표: 빛이 닿아야 보인다
        for (let i = 0; i < 40; i++) { const x = ((rnd(i) * w + t * .012 * (rnd(i + 9) - .5)) % w + w) % w, y = rnd(i + 200) * hh * .72 + Math.sin(t * .0008 + i) * 22, n = near(x, y, 280); if (n > 0) spr(I.q, t * .006 + i * 1.7, x, y, U * .16 * (.5 + n * .8), false, n); }
      } else if (k === 6) {                            // 고래 떼가 빛을 따라온다
        st.pod.forEach((p, j) => { const bk = p.face === 180 ? -1 : 1, tx = lx - bk * (60 + (j % 3) * U * .16 + Math.floor(j / 3) * 40), ty = ly + (Math.floor(j / 3) - 1) * U * .17 + Math.sin(t * .0013 + j) * 14; p.vx += (tx - p.x) * .0009 * dt; p.vy += (ty - p.y) * .0009 * dt; p.vx *= .93; p.vy *= .93; p.x += p.vx; p.y += p.vy; const sd = whale3(p, lx, ly, p.x, p.y, U * (.05 + (j % 3) * .012), t); if (Math.random() < .03) puff(p.x + sd * 30, p.y - 10, 1); });
      }
      bubbles(t, dt); if (!ENV[k]) front(t); light(t); cap.style.display = k === 7 ? 'none' : '';
      if (k === 2) { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'top'; g.font = '700 ' + Math.round(U * .11) + 'px Georgia, serif'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 18; g.fillText(fmt(st.count || 0), cx, hh * .03); g.shadowBlur = 0; }
      if (tr) {                                        // 장면 전환: 앞 장면이 마우스 자리에서부터 둥글게 걷힌다
        const u = (t - tr) / 1100; if (u >= 1) tr = 0; else { og.setTransform(1, 0, 0, 1, 0, 0); og.globalCompositeOperation = 'source-over'; og.clearRect(0, 0, off.width, off.height); og.drawImage(prev, 0, 0); og.globalCompositeOperation = 'destination-out'; og.setTransform(dpr, 0, 0, dpr, 0, 0); const R = ease(u) * Math.hypot(w, hh) * 1.1, m = og.createRadialGradient(mx, my, R * .8, mx, my, R + 1); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); og.fillStyle = m; og.fillRect(0, 0, w, hh); g.drawImage(off, 0, 0, w, hh); }
      }
    }
    function close() { cancelAnimationFrame(raf); if (snd) snd.stop(); window.removeEventListener('resize', fit); document.removeEventListener('keydown', key); box.remove(); box = null; if (APP.goHome) APP.goHome(); }
    function next() { puff(mx, my, 12); if (k === 7 && !st.paper) { ts = performance.now() - 4300; return; } if (k >= CAP.length - 1) close(); else { prev.getContext('2d').drawImage(cv, 0, 0); tr = performance.now(); enter(k + 1); flash = .25; } }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') next(); }
    box.addEventListener('pointermove', e => { moved = true; mx = e.clientX; my = e.clientY; });
    box.addEventListener('click', next); document.addEventListener('keydown', key); window.addEventListener('resize', fit);
    fit(); enter(0); raf = requestAnimationFrame(frame);
  };
})();

