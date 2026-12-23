/* 02 세 번의 입수
   조작: 뭍에 놓인 흰 원을 물속으로 끌어내린다. 원의 넓이가 유전자 수다.
   물에 들어간 원 둘레에는 뭍에서의 크기가 고리로 남는다. */
APP.register({
  id: 'dive', no: '02', title: ['세 번의', '입수'], color: APP.COL.full, ink: '#fff', layout: 'side',
  key() { const m = APP.D.derived.groupMedians; return APP.fmt(m.artio_land.OR) + ' → ' + APP.fmt(m.cetacea.OR); },
  mount(ctx) {
    const { D, fmt, clamp, ease } = ctx;
    const M = (D.derived && D.derived.groupMedians) || {};
    const INK = ctx.piece.ink, SEA = ctx.piece.color, LAND = APP.COL.land;
    const PAIRS = [
      { land: 'artio_land', sea: 'cetacea', from: '소와 사슴의 친척', to: '고래' },
      { land: 'carn_land', sea: 'pinniped', from: '개와 고양이의 친척', to: '물범과 바다사자' },
      { land: 'elephant', sea: 'sirenia', from: '코끼리', to: '매너티' },
    ];
    const FAMS = [
      { k: 'OR', chip: '냄새', word: '후각수용체' },
      { k: 'V1R', chip: '페로몬', word: '서골비수용체' },
      { k: 'TAS2R', chip: '쓴맛', word: '쓴맛수용체' },
      { k: 'KRTAP', chip: '털', word: '털 케라틴 결합 단백질' },
    ];
    const val = (g, k) => { const v = M[g] ? +M[g][k] : NaN; return isFinite(v) && v > 0 ? v : 0; };
    const show = v => Math.round(v) >= 100 ? fmt(v, 0) : fmt(v, 1);
    const fell = k => PAIRS.map(p => val(p.sea, k) < val(p.land, k));

    // 문장은 조건을 확인한 뒤에만 쓴다.
    ctx.claim(fell('OR').every(Boolean)
      ? '바다로 간 동물은 냄새 유전자가 줄었다.'
      : '바다로 간 동물의 냄새 유전자를 본다.');
    function tell(f) {
      const down = fell(f.k), stay = PAIRS.filter((p, i) => !down[i]).map(p => p.to);
      const hip = ((D.derived && D.derived.descent) || []).find(d => d.name === '하마');
      let third;
      if (f.k === 'OR' && down[0] && hip && hip.retention > 100) {
        third = Math.abs(hip.sisterPer10k - val('artio_land', 'OR')) < 1
          ? `고래와 가장 가까운 친척인 하마는 줄지 않았어요. 육상 친척의 ${Math.round(hip.retention)}%예요.`
          : `고래와 가장 가까운 친척인 하마는 ${Math.round(hip.retention)}%로 줄지 않았어요.`;
      } else if (!stay.length) third = `${f.word} 유전자${f.k === 'OR' ? '는' : '도'} 세 무리 모두에서 줄었어요.`;
      else if (stay.length < PAIRS.length) third = `${stay.join('와 ')}의 ${f.word} 유전자는 줄지 않았어요. 예외도 그대로 보여 줘요.`;
      else third = `${f.word} 유전자는 세 무리 어디에서도 줄지 않았어요.`;
      ctx.facts([
        `원이 클수록 ${f.word} 유전자가 많아요.`,
        '바다로 따로 들어간 무리는 셋뿐이라 비교 대상도 셋이에요.',
        third,
      ]);
    }

    // 안내 알약은 오른쪽 아래에 둔다. 가운데 아래는 좁은 화면에서 첫 칸의 글자와 겹친다.
    ctx.hint('원 위에서 아래로 내리기', 'p02-pill');
    ctx.el('style', null, '.p-pill.p02-pill:not(.follow){left:auto;right:0;transform:none}');
    const pill = ctx.art.querySelector('.p-pill');

    const band = ctx.el('div');
    band.style.cssText = 'display:none';
    const bg = ctx.canvas(), fx = [];       // 뭍과 물결, 물방울은 캔버스에 그린다
    const meter = ctx.el('div'); meter.setAttribute('aria-hidden', 'true');
    meter.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;text-align:center';

    const chips = ctx.el('div', 'chips');
    chips.style.cssText = 'position:absolute;right:0;top:0;z-index:3;justify-content:flex-end;max-width:100%';
    chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', '유전자 가족 고르기');
    const chipEls = FAMS.map((f, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = f.chip;
      chips.appendChild(b); ctx.listen(b, 'click', () => setFam(i)); return b;
    });
    ctx.listen(chips, 'pointerdown', e => e.stopPropagation());   // 칩을 누를 때는 원을 잡지 않는다

    const cols = PAIRS.map(pair => {
      const btn = ctx.el('button'); btn.type = 'button';
      btn.style.cssText = 'position:absolute;left:0;top:0;z-index:1;border-radius:50%;cursor:grab;touch-action:none';
      const ring = document.createElement('span'), disc = document.createElement('span');
      ring.style.cssText = `position:absolute;inset:0;border:2.5px solid ${INK};border-radius:50%`;
      disc.style.cssText = `position:absolute;inset:0;background:${INK};border-radius:50%`;
      btn.append(ring, disc);
      const num = ctx.el('div', 'mid'); num.setAttribute('aria-hidden', 'true');
      num.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none;white-space:nowrap;line-height:1';
      const lab = ctx.el('div'); lab.setAttribute('aria-hidden', 'true');
      lab.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none;text-align:center';
      const name = document.createElement('div'), keep = document.createElement('div'); keep.className = 'cap';
      lab.append(name, keep);
      // p: 0이면 뭍, 1이면 물속. fl, fs는 지금 그려지는 넓이 비율이고 tl, ts는 가야 할 값이다.
      return { pair, btn, disc, num, lab, name, keep, p: 0, rest: 0, tw: null, land: 0, sea: 0, fl: 0, fs: 0, tl: 0, ts: 0, cx: 0, y: 0, R: 0, nm: '', txt: '' };
    });

    let L = null, dirty = true, drag = null, touched = false, alive = true;
    ctx.onCleanup(() => { alive = false; });

    const say = c => {
      const sea = c.rest === 1;
      c.btn.setAttribute('aria-pressed', sea);
      c.btn.setAttribute('aria-label', sea
        ? `${c.pair.to} ${show(c.sea)}, ${c.keep.textContent}. 물속`
        : `${c.pair.from} ${show(c.land)}. 뭍`);
    };

    function setFam(i, first) {
      const f = FAMS[i];
      chipEls.forEach((b, j) => b.setAttribute('aria-pressed', j === i));
      const mx = Math.max(1e-9, ...PAIRS.map(p => Math.max(val(p.land, f.k), val(p.sea, f.k))));
      cols.forEach(c => {
        c.land = val(c.pair.land, f.k); c.sea = val(c.pair.sea, f.k);
        c.tl = c.land / mx; c.ts = c.sea / mx;
        if (first || ctx.reduced) { c.fl = c.tl; c.fs = c.ts; }
        c.keep.textContent = c.sea < c.land ? Math.round(c.sea / c.land * 100) + '% 남음' : '줄지 않음';
        say(c);
      });
      tell(f); dirty = true;
    }

    // 쉴 자리(뭍 0, 물속 1)로 부드럽게 보낸다.
    function settle(c, rest, ms) {
      c.rest = rest;
      if (ctx.reduced) { c.p = rest; c.tw = null; }
      else c.tw = { a: c.p, b: rest, t0: null, d: ms || 200 + 420 * Math.abs(rest - c.p) };
      say(c); dirty = true;
    }
    function done() {
      ctx.hintDone();
      if (pill && !pill.classList.contains('follow')) pill.classList.add('gone');
    }

    function layout(w, h) {
      const tight = w < 430;
      chips.style.gap = tight ? '6px' : '';
      chipEls.forEach(b => { b.style.padding = tight ? '0 13px' : ''; });
      const colW = w / PAIRS.length, cls = colW < 190 ? 'lab' : 'cap', labW = Math.max(40, colW - 8);
      meter.style.width = labW + 'px';
      const tall = (k, list) => { meter.className = k; return Math.max(...list.map(s => { meter.textContent = s; return meter.offsetHeight; })); };
      const hFrom = tall(cls, PAIRS.map(p => p.from)), hTo = tall(cls, PAIRS.map(p => p.to)), hKeep = tall('cap', ['100% 남음']);
      meter.textContent = '';
      // 위에서부터: 칩 한 줄, 뭍 띠(원과 이름), 수면, 바다(고리와 이름과 남은 비율)
      const top = chips.offsetHeight + 10;
      const A = top + 8 + 8 + hFrom + 10, B = 12 + 8 + hTo + hKeep + 8;
      const wl = Math.round(clamp((h + A - B) / 2, h * .46, h * .54));
      const rMax = Math.max(10, Math.min(.42 * Math.min(colW, wl - top), (wl - A) / 2, (h - wl - B) / 2));
      const landRest = Math.min(wl - 1, top + 8 + Math.max(rMax, (wl - A) / 2));
      const seaRest = wl + 12 + Math.max(rMax, (h - wl - B) / 2);
      const sideFs = clamp(colW * .085, 17, 28);
      bg.fit();
      L = { top, w, h, colW, wl, rMax, landRest, seaRest, span: seaRest - landRest, labW, sideFs, inMin: Math.max(15.5, sideFs * .8), maxFs: clamp(rMax * .66, 20, 60) };
      band.style.top = top + 'px'; band.style.height = Math.max(0, wl - top) + 'px';
      cols.forEach(c => { c.lab.style.width = labW + 'px'; c.name.className = cls; });
      draw();
    }

    function draw() {
      const { w, colW, wl, rMax, landRest, seaRest, span, labW, sideFs, inMin, maxFs } = L;
      dirty = false;
      cols.forEach((c, i) => {
        const cx = (i + .5) * colW, y = landRest + c.p * span;
        const t = clamp((y - wl) / (seaRest - wl), 0, 1), e = ease(t);
        const R = Math.max(1, rMax * Math.sqrt(c.fl));                          // 뭍에서의 크기. 고리로 남는다
        const r = rMax * Math.sqrt(Math.max(0, c.fl + (c.fs - c.fl) * e));     // 지금 크기
        const out = Math.max(R, r), v = c.land + (c.sea - c.land) * e;
        c.cx = cx; c.y = y; c.R = out;
        c.btn.style.width = c.btn.style.height = (2 * R).toFixed(1) + 'px';
        c.btn.style.transform = `translate(${(cx - R).toFixed(1)}px,${(y - R).toFixed(1)}px)`;
        c.disc.style.transform = `scale(${(r / R).toFixed(4)})`;

        // 숫자: 원 안에 들어가면 안에, 아니면 고리 바로 옆에
        const txt = show(v);
        if (txt !== c.txt) { c.txt = txt; c.num.textContent = txt; }
        const em = [...txt].reduce((s, ch) => s + (ch >= '0' && ch <= '9' ? .6 : .3), 0);
        const fit = .86 * r / Math.hypot(em / 2, .38), inside = fit >= inMin;
        const fs = Math.round(inside ? Math.min(maxFs, fit) : sideFs), ny = (y + fs * .04).toFixed(1);
        c.num.style.fontSize = fs + 'px';
        if (inside) {
          c.num.style.color = y < wl ? LAND : SEA;
          c.num.style.transform = `translate(${cx.toFixed(1)}px,${ny}px) translate(-50%,-50%)`;
        } else {
          c.num.style.color = INK;
          c.num.style.transform = cx + out + 8 + em * fs > w - 2
            ? `translate(${(cx - out - 8).toFixed(1)}px,${ny}px) translate(-100%,-50%)`
            : `translate(${(cx + out + 8).toFixed(1)}px,${ny}px) translate(0,-50%)`;
        }

        const nm = t > .5 ? c.pair.to : c.pair.from;
        if (nm !== c.nm) { c.nm = nm; c.name.textContent = nm; }
        c.keep.style.opacity = clamp((t - .8) / .2, 0, 1).toFixed(2);
        c.lab.style.transform = `translate(${(cx - labW / 2).toFixed(1)}px,${(y + out + 8).toFixed(1)}px)`;
      });
    }

    const hit = (x, y) => {
      let best = null, bd = Infinity;
      cols.forEach(c => { const d = Math.hypot(x - c.cx, y - c.y); if (d <= Math.max(c.R, 22) + 12 && d < bd) { bd = d; best = c; } });
      return best;
    };

    let hov = null;
    // 배경: 울퉁불퉁한 뭍, 출렁이는 물결, 물에 든 원에서 올라오는 물방울, 수면을 지날 때 퍼지는 물결
    ctx.loop(t => {
      if (!L || !bg.w) return;
      const g = bg.g, w = bg.w, h = bg.h, wl = L.wl, top = L.top, T = ctx.reduced ? 0 : t;
      g.clearRect(0, 0, w, h);
      // 뭍: 원마다 언덕 하나. 세 언덕이 물가에서 이어진다.
      const hillTop = Math.max(top, L.landRest - L.rMax - 18), dip = (wl - hillTop) * .62;
      const yTop = x => hillTop + dip * (1 - Math.pow(Math.abs(Math.sin(Math.PI * x / L.colW)), .42)) + Math.sin(x * .05) * 3;
      g.fillStyle = LAND; g.beginPath(); g.moveTo(0, wl + 10);
      for (let x = 0; x <= w; x += 6) g.lineTo(x, yTop(x));
      g.lineTo(w, wl + 10); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.1)';                                    // 언덕 윗면의 밝은 띠
      g.beginPath(); for (let x = 0; x <= w; x += 6) g.lineTo(x, yTop(x)); for (let x = w; x >= 0; x -= 6) g.lineTo(x, yTop(x) + 9); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.moveTo(0, wl + 10); g.lineTo(0, wl - 16);   // 물가의 젖은 흙
      for (let x = 0; x <= w; x += 10) g.lineTo(x, wl - 14 + Math.sin(x * .02) * 4); g.lineTo(w, wl + 10); g.closePath(); g.fill();
      [['#6FB1EE', 9, .0021, 0], ['#2F7FD0', 7, .0015, 2], [SEA, 5, .0011, 4]].forEach(([col, amp, sp, ph], k) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, wl + 40);
        for (let x = 0; x <= w; x += 8) g.lineTo(x, wl - 9 + k * 7 + Math.sin(x * .017 + T * sp + ph) * amp + Math.sin(x * .041 - T * sp * .7) * amp * .4);
        g.lineTo(w, wl + 40); g.closePath(); g.fill();
      });
      cols.forEach((c, i) => {
        const sea = c.y > wl;
        if (c.wasSea !== undefined && sea !== c.wasSea && !ctx.reduced) fx.push({ k: 1, x: c.cx + (Math.random() - .5) * c.R * .5, y: wl, t0: t, sd: Math.floor(Math.random() * 1000), sc: .75 + Math.random() * .7 + Math.min(.6, c.R / 160) });
        c.wasSea = sea;
        if (sea && !ctx.reduced && Math.random() < .08) fx.push({ k: 0, x: c.cx + (Math.random() - .5) * c.R * 1.6, y: c.y - c.R * .5, t0: t, r: 2 + Math.random() * 4 });
        const bob = sea && !drag && !ctx.reduced ? Math.sin(t * .002 + i * 2) * 4 : 0;
        c.btn.style.translate = c.num.style.translate = c.lab.style.translate = '0 ' + bob.toFixed(1) + 'px';
      });
      g.strokeStyle = '#fff'; g.lineWidth = 2;
      for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i], u = (t - f.t0) / (f.k ? 1100 : 1600);
        if (u >= 1) { fx.splice(i, 1); continue; }
        if (f.k) { g.globalAlpha = 1; APP.splash(g, f.x, f.y, 150 * f.sc, u, f.sd); g.globalAlpha = 1 - u; g.beginPath(); g.ellipse(f.x, f.y, 20 + u * 90, 4 + u * 12, 0, 0, Math.PI * 2); g.stroke(); }
        else { const y = f.y - u * (f.y - wl); g.globalAlpha = .7 * (1 - u); g.beginPath(); g.arc(f.x + Math.sin(u * 9 + f.r) * 5, y, f.r, 0, Math.PI * 2); g.stroke(); }
      }
      g.globalAlpha = 1;
    });

    ctx.pointer({
      down(x, y) {
        if (!L) return;
        const c = hit(x, y); if (!c) return; hov = null;
        touched = true; c.tw = null;
        drag = { c, dy: y - c.y, y0: y, moved: false };
        ctx.art.style.cursor = 'grabbing';
      },
      move(x, y, isDown) {
        if (!L) return;
        if (!drag) {
          if (isDown) return;
          let c = null, bd = Infinity; cols.forEach(o => { const d = Math.abs(x - o.cx); if (d < bd) { bd = d; c = o; } });
          if (!c || bd > Math.max(c.R, 40) + 30) { if (hov) { settle(hov, hov.p >= .5 ? 1 : 0); hov = null; } return; }
          if (hov && hov !== c) settle(hov, hov.p >= .5 ? 1 : 0);
          hov = c; touched = true; c.tw = null; c.p = (clamp(y, L.landRest, L.seaRest) - L.landRest) / L.span; if (c.p > .3) done(); dirty = true; return;
        }
        const far = Math.abs(y - drag.y0);
        if (far > 6) drag.moved = true;
        if (far > 14) done();
        drag.c.p = (clamp(y - drag.dy, L.landRest, L.seaRest) - L.landRest) / L.span;
        dirty = true;
      },
      up() {
        if (!drag) return;
        const c = drag.c;
        if (drag.moved) settle(c, c.p >= .5 ? 1 : 0);             // 놓으면 가까운 쪽으로
        else { done(); settle(c, c.rest ? 0 : 1); }               // 누르기만 하면 반대쪽으로
        drag = null; ctx.art.style.cursor = '';
      },
      leave() { if (hov) { settle(hov, hov.p >= .5 ? 1 : 0); hov = null; } if (!drag) ctx.art.style.cursor = ''; },
    });
    // 키보드: 엔터나 스페이스는 detail이 0인 click으로 온다. 마우스와 손가락은 위에서 처리했다.
    cols.forEach(c => ctx.listen(c.btn, 'click', e => {
      if (e.detail !== 0) return;
      touched = true; done(); settle(c, c.rest ? 0 : 1);
    }));

    setFam(0, true);
    if (ctx.reduced) { cols[0].p = cols[0].rest = 1; say(cols[0]); }
    else ctx.timer(() => { if (!touched) settle(cols[0], 1, 1200); }, 600);   // 처음 한 번, 첫 칸이 저절로 물에 들어간다

    ctx.onResize(layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {   // 글꼴이 늦게 오면 이름 높이가 달라진다
      const s = ctx.size(); if (alive && s.w > 0 && s.h > 0) layout(s.w, s.h);
    });

    ctx.loop((t, dt) => {
      if (!L) return;
      cols.forEach(c => {
        if (c.tw) {
          if (c.tw.t0 == null) c.tw.t0 = t;
          const q = clamp((t - c.tw.t0) / c.tw.d, 0, 1);
          c.p = c.tw.a + (c.tw.b - c.tw.a) * ease(q);
          if (q >= 1) { c.p = c.tw.b; c.tw = null; }
          dirty = true;
        }
        if (c.fl !== c.tl || c.fs !== c.ts) {                    // 가족을 바꾸면 원의 크기가 따라간다
          const k = Math.min(1, dt / 90);
          c.fl = Math.abs(c.tl - c.fl) < 1e-3 ? c.tl : c.fl + (c.tl - c.fl) * k;
          c.fs = Math.abs(c.ts - c.fs) < 1e-3 ? c.ts : c.fs + (c.ts - c.fs) * k;
          dirty = true;
        }
      });
      if (dirty) draw();
    });
  },
});
