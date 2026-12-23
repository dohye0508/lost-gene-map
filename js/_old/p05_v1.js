/* 05 한 종으론 모른다
   조작: 좌우로 움직이면 함께 보는 고래가 늘어난다.
   네모 하나가 유전자 하나. 고래를 더할수록 한 종의 빈틈이던 네모가 떨어진다. */
APP.register({
  id: 'repeat', no: '05', title: ['한 종으론', '모른다'], color: '#5A3FC0', ink: '#fff', layout: 'side',
  key() { const r = APP.D.rigor.replication_curve; return APP.fmt(r[0].mean) + ' → ' + APP.fmt(r[r.length - 1].mean); },
  mount(ctx) {
    const { D, fmt, clamp } = ctx, ink = ctx.piece.ink || '#fff';
    // 분석 방법에서 정한 값(scripts/04_rigor.py). data.json에는 실려 있지 않다.
    const DRAWS = 60, LOST_PCT = 10;
    const FAINT = .18, GAP = .22, FALL = 520;

    const curve = ((D.rigor || {}).replication_curve || []).filter(c => c && c.k >= 1 && isFinite(c.mean)).sort((a, b) => a.k - b.k);
    if (!curve.length) { ctx.claim('고래를 여러 종 겹쳐 본 자료가 없다.'); return; }
    const ks = curve.map(c => Math.round(c.k)), cnt = curve.map(c => Math.max(0, Math.round(c.mean)));
    const M = ks.length, K = ks[M - 1], N0 = Math.max(1, ...cnt), sel = new Set(ks);

    // 문장은 조건을 확인한 뒤에만 쓴다.
    const n1 = cnt[0], nK = cnt[M - 1];
    let rises = 0, stepped = 0;                   // 늘어나는 구간마다, 허용되는 예외 종 수도 함께 늘었는지 본다
    for (let i = 1; i < M; i++) if (cnt[i] > cnt[i - 1]) { rises++; if (Math.floor(ks[i] * LOST_PCT / 100) > Math.floor(ks[i - 1] * LOST_PCT / 100)) stepped++; }
    ctx.claim(ks[0] === 1 && n1 > nK
      ? `고래 한 종만 보면 ${fmt(n1)}개가 사라진 것처럼 보인다. ${fmt(K)}종이 함께 잃은 것은 ${fmt(nK)}개다.`
      : M > 1 ? `고래 ${fmt(ks[0])}종을 보면 ${fmt(n1)}개, ${fmt(K)}종을 함께 보면 ${fmt(nK)}개가 잃은 유전자로 잡힌다.`
        : `고래 ${fmt(K)}종이 함께 잃은 유전자는 ${fmt(nK)}개다.`);
    ctx.facts([
      '한 종에서만 안 보이는 유전자는 유전체 해독의 빈틈일 수 있다. 빈틈은 종마다 다른 자리에 난다.',
      `네모 하나가 유전자 하나다. 종을 무작위로 골라 ${DRAWS}번 반복한 평균이다.`,
      rises && rises === stepped ? `중간에 조금 늘어나는 구간은 기준이 고래의 ${LOST_PCT}% 이하여서, 허용되는 예외 종 수가 계단처럼 늘기 때문이다.` : null,
    ]);
    ctx.hint('고래 더하기', 'tr');

    const read = ctx.el('div', '', '<div class="big"></div><div class="cap"></div>');
    const big = read.firstChild, cap = read.lastChild;
    read.style.cssText = 'position:absolute;left:0;top:0;max-width:100%;z-index:2;pointer-events:none';
    const axis = ctx.el('div', 'lab', `<span>고래 1종</span><span>${fmt(K)}종</span>`);
    axis.style.cssText = 'position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;pointer-events:none';
    const range = ctx.el('input', 'sr-range');
    range.type = 'range'; range.min = 0; range.max = M - 1; range.step = 1; range.setAttribute('aria-label', '함께 보는 고래 종 수. 오른쪽이 많다');
    const capText = k => k === 1 ? '고래 1종에서 안 보이는 유전자' : `고래 ${fmt(k)}종이 함께 잃은 유전자`;

    const cv = ctx.canvas();
    // 네모마다: 남아 있는가, 지금 얼마나 진한가, 언제 떨어지기 시작하는가
    const on = new Uint8Array(N0).fill(1), vis = new Float32Array(N0).fill(1), fall = new Float64Array(N0);
    const jit = Float32Array.from({ length: N0 }, () => Math.random()), spin = Float32Array.from({ length: N0 }, () => Math.random() - .5);
    const tok = new Float32Array(K);              // 동그라미가 채워진 정도
    let ki = -1, n = N0, L = null, dirty = true, auto = !ctx.reduced && M > 1, t0 = 0, focus = false, alive = true;

    function setK(i) {
      i = clamp(Math.round(i), 0, M - 1); if (i === ki) return;
      ki = i; const k = ks[i], m = cnt[i], now = performance.now(), still = ctx.reduced || !L;
      const spread = Math.min(240, Math.abs(n - m) * 1.6);          // 한꺼번에 많이 바뀔수록 차례를 벌린다
      for (let j = 0; j < N0; j++) {
        const want = j < m ? 1 : 0; if (want === on[j]) continue;
        on[j] = want;
        if (want) { fall[j] = 0; if (!still && vis[j] <= 0) vis[j] = -jit[j] * spread / 140; }   // 돌아오는 네모
        else if (still || vis[j] < .5) vis[j] = 0;
        else { vis[j] = 1; fall[j] = now + jit[j] * spread; }                                      // 떨어질 네모
      }
      n = m;
      big.textContent = fmt(m); cap.textContent = capText(k);
      range.value = i; range.setAttribute('aria-valuetext', `고래 ${k}종, 유전자 ${m}개`);
      dirty = true;
    }

    function layout(w, h) {
      cv.fit();
      const keep = cap.textContent; let top = 0;                    // 글이 가장 길 때의 높이만큼 비워 둔다
      for (const k of [ks[0], K]) { cap.textContent = capText(k); top = Math.max(top, read.offsetHeight); }
      cap.textContent = keep; top += 12;
      // 고래 동그라미. 한 줄에 다 못 서면 위아래로 엇갈려 세운다.
      const labH = axis.offsetHeight + 12, zig = w / K < 21;
      const R = zig ? clamp((w + 3) / (K + 1) - 1.5, 7.5, 12) : clamp((w / K - 5) / 2, 9, 13), r = zig ? 7 : clamp(R * .62, 7, 9);
      const pitch = zig ? Math.max(0, w - 2 * R) / Math.max(1, K - 1) : w / K, x0 = zig ? R : pitch / 2;
      const dy = zig ? Math.sqrt(Math.max(0, (2 * R + 3) ** 2 - pitch * pitch)) : 0, tokH = 2 * R + dy, tokY = h - labH - tokH;
      // 네모 N0개가 들어가는 가장 큰 격자
      const fh = Math.max(24, tokY - 12 - top);
      let side = 0, cols = 1;
      for (let c = 1; c <= N0; c++) {
        const s = Math.min(w / (c * (1 + GAP) - GAP), fh / (Math.ceil(N0 / c) * (1 + GAP) - GAP));
        if (s > side) { side = s; cols = c; }
      }
      const px = 1 / (cv.dpr || 1), cell = Math.max(px, Math.floor(side * (1 + GAP) / px) * px);
      side = Math.max(px, Math.floor(cell / (1 + GAP) / px) * px);
      L = { w, h, cols, cell, side, gy: Math.round(top), x0, pitch, zig, R, r, y1: tokY + R, y2: tokY + R + dy, tokY, tokH };
      range.style.cssText = `left:0;width:100%;top:${tokY}px;height:${tokH}px;pointer-events:none`;
      dirty = true;
    }

    function step(t, dt) {
      let busy = false;
      for (let j = 0; j < N0; j++) {
        if (fall[j]) { busy = true; if (t >= fall[j]) { vis[j] = 0; if (t - fall[j] > FALL) fall[j] = 0; } }
        else if (vis[j] !== on[j]) { busy = true; vis[j] = on[j] && !ctx.reduced ? Math.min(1, vis[j] + dt / 140) : on[j]; }
      }
      const k = ks[ki];
      for (let i = 0; i < K; i++) {
        const want = i < k ? 1 : 0; if (tok[i] === want) continue;
        busy = true; tok[i] = ctx.reduced ? want : clamp(tok[i] + (want ? dt : -dt) / 120, 0, 1);
      }
      return busy;
    }

    function draw(t) {
      const g = cv.g, { w, h, cols, cell, side, gy, x0, pitch, zig, R, r, y1, y2, tokY, tokH } = L;
      g.clearRect(0, 0, w, h); g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 2;
      for (let j = 0; j < N0; j++) {                                // 자리마다 흐린 네모, 남은 것은 진하게
        g.globalAlpha = FAINT + (1 - FAINT) * Math.max(0, vis[j]);
        g.fillRect((j % cols) * cell, gy + Math.floor(j / cols) * cell, side, side);
      }
      const grav = cell * 55, hs = side / 2, floor = tokY + tokH - hs;
      for (let j = 0; j < N0; j++) {                                // 떨어지는 네모는 고래 줄에 닿기 전에 사라진다
        const f = fall[j]; if (!f || t < f) continue;
        const a = (t - f) / 1000, y = gy + Math.floor(j / cols) * cell + hs + .5 * grav * a * a;
        const al = Math.min(1, (1 - a * 1000 / FALL) * 1.6, (floor - y) / cell);
        if (al <= 0) continue;
        g.globalAlpha = al; g.save();
        g.translate((j % cols) * cell + hs + spin[j] * cell * 2.4 * a, y); g.rotate(spin[j] * 7 * a);
        g.fillRect(-hs, -hs, side, side); g.restore();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < K; i++) {                                 // 고래 한 종이 동그라미 하나. 고를 수 있는 자리는 크다
        const x = x0 + i * pitch, y = zig && i % 2 ? y2 : y1, rad = sel.has(i + 1) ? R : r, f = tok[i];
        if (f < 1) { g.beginPath(); g.arc(x, y, rad - 1, 0, 6.2832); g.stroke(); }
        if (f > 0) { g.beginPath(); g.arc(x, y, rad * ctx.ease(f), 0, 6.2832); g.fill(); }
      }
      if (focus) g.fillRect(x0 + (ks[ki] - 1) * pitch - R, tokY + tokH + 4, 2 * R, 3);   // 자판으로 고를 때의 자리 표시
    }

    // 가로 위치에서 가장 가까운, 자료가 있는 종 수
    const pick = x => { const p = L.pitch > 0 ? (x - L.x0) / L.pitch + 1 : 1; let b = 0; for (let i = 1; i < M; i++) if (Math.abs(ks[i] - p) < Math.abs(ks[b] - p)) b = i; return b; };

    ctx.onResize(layout);
    ctx.onCleanup(() => { alive = false; });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const s = ctx.size(); if (alive && s.w > 0 && s.h > 0) layout(s.w, s.h); });
    ctx.pointer({
      move(x, y, isDown) {
        if (!L) return;
        if (auto) { if (!isDown) return; auto = false; }            // 시연 중에는 눌러야 넘겨받는다
        const was = ki; setK(pick(x)); if (ki !== was) ctx.hintDone();
      },
    });
    ctx.listen(range, 'input', () => { auto = false; ctx.hintDone(); setK(+range.value); });
    ctx.listen(range, 'focus', () => { focus = true; dirty = true; });
    ctx.listen(range, 'blur', () => { focus = false; dirty = true; });
    setK(auto ? 0 : M - 1);

    ctx.loop((t, dt) => {
      if (!L) return;
      if (auto) {                                 // 처음 한 번, 한 종에서 전체까지 저절로 더해진다
        if (!t0) t0 = t + 500;
        const p = clamp((t - t0) / 3000, 0, 1);
        setK(Math.floor(Math.pow(p, 1.3) * (M - 1) + 1e-6));
        if (p >= 1) auto = false;
      }
      if (step(t, dt)) dirty = true;
      if (dirty) { dirty = false; draw(t); }
    });
  },
});
