/* 03 멀쩡해 보이는 것
   조작: 렌즈로 문지르면 NCBI가 정상이라고 적은 큰돌고래 후각 유전자 가운데 서열이 깨진 것이 드러난다.
   점 하나가 유전자 하나. 한 번 읽힌 점은 돌아가지 않는다.
   깨진 점의 개수는 자료에서 오고, 자리는 고정된 씨앗으로 섞어 정한다. */
APP.register({
  id: 'hidden', no: '03', title: ['멀쩡해', '보이는 것'], color: '#15161A', ink: '#fff', layout: 'side',
  key() { const d = APP.S.find(s => s.sci === 'Tursiops truncatus'); return d.OR + ' → ' + d.OR_c; },
  mount(ctx) {
    const { S, D, fmt, art } = ctx;
    const INK = ctx.piece.ink || '#fff', ACC = '#FF5A4D', TAU = Math.PI * 2, POP = 280;
    const dol = S.find(s => s.sci === 'Tursiops truncatus');
    const OR = dol ? Math.max(0, Math.round(+dol.OR || 0)) : 0;
    if (!OR) { ctx.claim('큰돌고래의 후각 유전자 자료를 찾지 못했다.'); return; }
    const LQ = ctx.clamp(Math.round(+dol.OR_lq || 0), 0, OR), CL = OR - LQ;

    // 문장은 조건을 확인한 뒤에만 쓴다.
    const sums = dol.OR_c === CL;                 // 깨끗한 것과 깨진 것을 더하면 전체가 되는가
    const name = ctx.nameHTML(dol);
    const claimEnd = !sums ? `그중 ${fmt(LQ)}개에 꼬리표가 붙어 있다.`
      : ctx.reduced ? `그중 ${fmt(LQ)}개는 깨져 있다.`
        : `그중 ${fmt(LQ)}개는 깨져 있다.`;
    const loss = (D.v2 && D.v2.hidden && D.v2.hidden.cetacea_loss) || {};
    ctx.claim(`목록에는 냄새 유전자가 ${fmt(OR)}개 적혀 있다.`);
    ctx.facts([
      '유전자가 망가져도 목록에는 그대로 올라가고, LOW QUALITY PROTEIN이라는 꼬리표만 붙어요.',
      loss.n_clean_based > loss.n_annotation_based
        ? `꼬리표까지 읽으면 고래가 함께 잃은 유전자는 ${fmt(loss.n_annotation_based)}개가 아니라 ${fmt(loss.n_clean_based)}개예요.` : null,
      '꼬리표는 글자가 망가졌다는 뜻이에요. 기능이 없다는 실험 증거는 아니에요. 그림에서 깨진 점의 자리는 임의로 정했어요.',
    ]);
    if (!ctx.reduced) ctx.hint('문질러서 읽기', 'tr');
    const pill = art.querySelector('.p-pill');

    // 깨진 점의 자리. 씨앗이 같으면 언제 열어도 같은 그림이다.
    let seed = 20261223;
    const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let v = Math.imul(seed ^ seed >>> 15, 1 | seed); v = v + Math.imul(v ^ v >>> 7, 61 | v) ^ v; return ((v ^ v >>> 14) >>> 0) / 4294967296; };
    const order = Array.from({ length: OR }, (_, i) => i);
    for (let i = OR - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), o = order[i]; order[i] = order[j]; order[j] = o; }
    const dots = Array.from({ length: OR }, () => ({ x: 0, y: 0, bad: false, at: 0 }));   // at: 읽힌 시각. 0이면 아직 안 읽혔다
    for (let i = 0; i < LQ; i++) dots[order[i]].bad = true;

    const read = ctx.el('div', '', '<div class="big"></div><div class="cap"></div>');
    const big = read.firstChild, cap = read.lastChild;
    read.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none';
    const chip = ctx.el('button', 'chip', '전부 비추기');
    chip.type = 'button'; chip.setAttribute('aria-pressed', 'false');
    chip.style.cssText = 'position:absolute;right:6px;bottom:6px;z-index:3';
    const say = ctx.el('div');                    // 화면 낭독기에는 끝났을 때 한 번만 알린다
    say.setAttribute('role', 'status');
    say.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';

    const cv = ctx.canvas();
    const CAP0 = 'NCBI가 정상이라고 적은 유전자', CAP1 = sums ? '서열이 깨끗한 유전자' : '표시가 붙지 않은 유전자';
    const lens = { x: 0, y: 0, px: 0, py: 0, k: 0, on: false, user: false, jump: true };
    let found = 0, done = false, L = null, dirty = true, popEnd = 0, popping = false;
    let mode = 'free', t0 = 0, first = null, alive = true, armed = false;
    cv.cv.style.opacity = '.3'; cv.cv.style.transition = 'opacity .4s';
    const gate = ctx.el('div', 'gate', '<button type="button">시작하기</button>');
    ctx.listen(gate, 'pointerdown', e => e.stopPropagation());
    ctx.listen(gate.firstChild, 'click', () => { armed = true; gate.remove(); cv.cv.style.opacity = '1'; });
    const again = ctx.el('button', 'chip', '다시 하기'); again.type = 'button'; again.style.cssText = 'position:absolute;left:0;bottom:6px;z-index:3';
    ctx.listen(again, 'pointerdown', e => e.stopPropagation());
    ctx.listen(again, 'click', () => { if (ctx.restart) ctx.restart(); });

    function show() {
      big.textContent = fmt(OR - found);
      cap.textContent = !found ? CAP0 : found < LQ ? `깨진 유전자 ${fmt(found)}개 발견` : CAP1;
      if (found && found >= LQ && !done) {
        done = true; ctx.claim(claimEnd); chip.setAttribute('aria-pressed', 'true');
        say.textContent = `깨진 유전자 ${fmt(LQ)}개를 모두 찾았다. 남은 것은 ${fmt(CL)}개다.`;
      }
    }

    // 렌즈가 지나간 선분에 중심이 닿은 점을 읽는다. 빠르게 문질러도 건너뛰지 않는다.
    function scan(x0, y0, x1, y1, rad, t) {
      const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy, r2 = rad * rad; let n = 0;
      for (const p of dots) {
        if (p.at) continue;
        const k = len ? ctx.clamp(((p.x - x0) * dx + (p.y - y0) * dy) / len, 0, 1) : 0, ex = p.x - x0 - k * dx, ey = p.y - y0 - k * dy;
        if (ex * ex + ey * ey <= r2) { p.at = t || 1; n++; if (p.bad) found++; }
      }
      return n;
    }
    function readAll(t) {
      let n = 0;
      for (const p of dots) if (!p.at) { p.at = t || 1; n++; if (p.bad) found++; }
      if (n) { popEnd = t + POP; show(); dirty = true; }
    }

    // 점이 가장 커지는 열 수. 크기가 같으면 영역 비율에 맞고 마지막 줄이 덜 비는 쪽.
    function fit(aw, ah) {
      aw = Math.max(20, aw); ah = Math.max(20, ah);
      let best = null;
      for (let c = 1; c <= OR; c++) {
        const r = Math.ceil(OR / c), d = Math.min(46, aw / c / 1.4, ah / r / 1.4);
        const off = Math.abs(Math.log(c / r * ah / aw)) + (1 - (OR - (r - 1) * c) / c) * .5;
        if (!best || d > best.d + .05 || (d > best.d - .05 && off < best.off)) best = { d, cols: c, rows: r, off };
      }
      return best;
    }

    function layout(w, h) {
      cv.fit();
      big.textContent = fmt(OR); cap.textContent = CAP0;           // 가장 긴 글로 자리를 잰다
      const rw = read.offsetWidth, rh = read.offsetHeight;
      show();
      const bot = chip.offsetHeight + 18, top = rh + 14, side = rw + ctx.clamp(w * .03, 16, 40);
      // 숫자 아래에 놓을지 옆에 놓을지는 점이 더 커지는 쪽으로 정한다.
      const A = fit(w, h - top - bot), B = fit(w - side, h - bot), beside = B.d > A.d * 1.12;
      const F = beside ? B : A, d = Math.max(2, F.d), cell = d * 1.4;
      const ax = beside ? side : 0, ay = beside ? 0 : top, aw = Math.max(20, w - ax), ah = Math.max(20, h - ay - bot);
      const gx = ax + (aw - F.cols * cell) / 2, gy = ay + (ah - F.rows * cell) / 2;
      dots.forEach((p, i) => { p.x = gx + (i % F.cols + .5) * cell; p.y = gy + (Math.floor(i / F.cols) + .5) * cell; });
      const R = ctx.clamp(Math.min(w, h) * .17, 56, 130);
      const x0 = gx + cell * .5, x1 = gx + (F.cols - .5) * cell, y0 = gy + cell * .5, y1 = gy + (F.rows - .5) * cell;
      const dx = Math.min(x1, Math.max(gx + cell, R * .8));        // 시연: 왼쪽 두 줄 사이를 타고 내려간다
      const nb = Math.max(1, Math.ceil(F.rows * cell / (R * 1.4))), sweep = [];
      for (let b = 0; b < nb; b++) { const y = gy + F.rows * cell * (b + .5) / nb; sweep.push([b % 2 ? x1 : x0, y], [b % 2 ? x0 : x1, y]); }
      L = { w, h, d, R, lr: L ? L.lr : 0, demo: [[dx, y0], [dx, y1]], sweep };
      if (pill) pill.classList.toggle('tr', !beside);
      dirty = true;
    }

    // 꺾은선 위의 p(0~1) 지점
    function along(pts, p) {
      const seg = []; let tot = 0;
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); tot += l; }
      let s = p * tot;
      for (let i = 0; i < seg.length; i++) {
        if (s <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, s / seg[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
        s -= seg[i];
      }
      return pts[0];
    }
    function put(pts, p) {
      const q = along(pts, p);
      if (!lens.on) { lens.on = true; lens.jump = true; }
      lens.user = false; lens.x = q[0]; lens.y = q[1]; dirty = true;
    }

    function draw(t) {
      const g = cv.g, { w, h, d, lr } = L, r = d / 2, sw = d >= 14 ? 3 : Math.max(2, d * .22);
      const size = p => {                         // 렌즈 아래에서는 조금 커 보이고, 읽히는 순간 한 번 튄다
        let s = 1;
        if (lr > 2) { const f = 1 - Math.hypot(p.x - lens.x, p.y - lens.y) / lr; if (f > 0) s += .14 * f * f * (3 - 2 * f); }
        if (p.at) { const q = (t - p.at) / POP; if (q >= 0 && q < 1) s *= p.bad ? 1 + 1.35 * Math.pow(q - 1, 3) + .85 * Math.pow(q - 1, 2) : 1 + .16 * Math.sin(Math.PI * q); }
        return r * s;
      };
      g.clearRect(0, 0, w, h);
      if (lr > 2) { g.globalAlpha = .07; g.fillStyle = INK; g.beginPath(); g.arc(lens.x, lens.y, lr, 0, TAU); g.fill(); g.globalAlpha = 1; }
      // 멀쩡해 보이는 점
      g.fillStyle = INK; g.beginPath();
      for (const p of dots) { if (p.bad && p.at) continue; const a = size(p); g.moveTo(p.x + a, p.y); g.arc(p.x, p.y, a, 0, TAU); }
      g.fill();
      for (const p of dots) { if (p.bad && p.at) continue; APP.ball(g, p.x, p.y, size(p)); }
      // 깨진 것으로 읽힌 점: 빈 고리에 빗금
      g.strokeStyle = ACC; g.lineWidth = sw; g.beginPath();
      for (const p of dots) {
        if (!p.bad || !p.at) continue;
        const a = Math.max(.5, size(p) - sw / 2), k = a * .7071;
        g.moveTo(p.x + a, p.y); g.arc(p.x, p.y, a, 0, TAU); g.moveTo(p.x - k, p.y + k); g.lineTo(p.x + k, p.y - k);
      }
      g.stroke();
      if (lr > 2) { g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(lens.x, lens.y, lr - 1.25, 0, TAU); g.stroke(); }
    }

    show();
    if (ctx.reduced) readAll(1);
    ctx.onResize(layout);
    ctx.onCleanup(() => { alive = false; });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {   // 글꼴이 늦게 오면 숫자 높이가 달라진다
      if (!alive) return; const s = ctx.size(); if (s.w > 0 && s.h > 0) layout(s.w, s.h);
    });

    ctx.pointer({
      move(x, y, isDown, e) {
        if (!L || mode === 'sweep' || !armed) return;
        if (mode === 'demo') {                    // 시연 중에는 일부러 움직였을 때만 넘겨받는다
          if (!isDown) { first = first || [x, y]; if (Math.hypot(x - first[0], y - first[1]) < 28) return; }
          mode = 'free';
        }
        if (!lens.user) { lens.user = true; lens.jump = true; lens.k = Math.min(lens.k, .4); }
        lens.on = true; lens.x = x; lens.y = y; dirty = true;
        art.style.cursor = e && e.pointerType === 'mouse' ? 'none' : '';
      },
      leave() {
        art.style.cursor = '';
        if (lens.user) { lens.user = false; lens.on = false; dirty = true; }
      },
    });
    // 그림 영역이 포인터를 붙잡으면 click이 버튼에 닿지 않으므로 여기서 멈춘다.
    ctx.listen(chip, 'pointerdown', e => e.stopPropagation());
    ctx.listen(chip, 'click', () => {
      if (!armed) return; ctx.hintDone();
      if (ctx.reduced || !L) { readAll(1); return; }
      mode = 'sweep'; t0 = performance.now(); art.style.cursor = '';
      lens.on = true; lens.user = false; lens.jump = true; lens.k = 0; dirty = true;
    });

    ctx.loop((t, dt) => {
      if (!L) return;
      if (mode === 'demo') {                      // 처음 한 번, 렌즈가 왼쪽 줄을 저절로 훑고 멈춘다
        if (!t0) t0 = t + 500;
        if (t >= t0) { const p = ctx.clamp((t - t0 - 200) / 1300, 0, 1); put(L.demo, ctx.ease(p)); if (p >= 1) mode = 'free'; }
      } else if (mode === 'sweep') {              // 전부 비추기: 렌즈가 격자를 지그재그로 지나간다
        const p = ctx.clamp((t - t0) / 1500, 0, 1); put(L.sweep, ctx.ease(p));
        if (p >= 1) { readAll(t); mode = 'free'; }
      }
      const k = ctx.reduced ? (lens.on ? 1 : 0) : ctx.clamp(lens.k + (lens.on ? dt : -dt) / 170, 0, 1);
      if (k !== lens.k) { lens.k = k; dirty = true; }
      L.lr = L.R * (1 - Math.pow(1 - lens.k, 3));
      if (lens.on && L.lr > 2) {
        if (lens.jump) { lens.px = lens.x; lens.py = lens.y; lens.jump = false; }
        const n = scan(lens.px, lens.py, lens.x, lens.y, L.lr, t);
        lens.px = lens.x; lens.py = lens.y;
        if (n) { popEnd = t + POP; show(); if (lens.user) ctx.hintDone(); }
      }
      const pop = t < popEnd;
      if (dirty || pop || popping) { dirty = false; popping = pop; draw(t); }
    });
  },
});
