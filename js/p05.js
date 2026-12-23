/* 05 한 종으론 모른다
   조작: 고래 29종이 원을 이루고 있다. 커서 쪽으로 시곗바늘이 따라오고,
   바늘이 지나온 고래까지 함께 본다. 가운데 네모 하나가 유전자 하나. */
APP.register({
  id: 'repeat', no: '05', title: ['한 종으론', '모른다'], color: '#5A3FC0', ink: '#fff', layout: 'side',
  key() { const r = APP.D.rigor.replication_curve; return APP.fmt(r[0].mean) + ' → ' + APP.fmt(r[r.length - 1].mean); },
  mount(ctx) {
    const { D, fmt, clamp } = ctx, ink = ctx.piece.ink || '#fff';
    const DRAWS = 60;                             // scripts/04_rigor.py에서 정한 반복 횟수
    const curve = ((D.rigor || {}).replication_curve || []).filter(c => c && c.k >= 1 && isFinite(c.mean)).sort((a, b) => a.k - b.k);
    if (curve.length < 2) { ctx.claim('고래를 여러 종 겹쳐 본 자료가 없다.'); return; }
    const ks = curve.map(c => Math.round(c.k)), cnt = curve.map(c => Math.max(0, Math.round(c.mean)));
    const M = ks.length, K = ks[M - 1], N0 = Math.max(...cnt), n1 = cnt[0], nK = cnt[M - 1];

    ctx.claim(ks[0] === 1 && n1 > nK
      ? `고래 ${fmt(K)}종이 함께 잃은 유전자는 ${fmt(nK)}개다.`
      : `고래 ${fmt(K)}종이 함께 잃은 유전자는 ${fmt(nK)}개다.`);
    ctx.facts([
      '한 종에서만 안 보이는 유전자는 유전체를 읽다 생긴 빈틈일 수 있어요.',
      `조각 하나가 유전자 하나예요. 고래를 무작위로 골라 ${DRAWS}번 되풀이한 평균이에요.`,
      '여러 종에서 똑같이 없는 것만 진짜로 잃은 것으로 셌어요.',
    ]);
    ctx.hint('원을 따라 돌리기', 'tr');

    const read = ctx.el('div', '', '<div class="big"></div><div class="cap"></div>');
    const big = read.firstChild, cap = read.lastChild;
    read.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none;max-width:46%';
    const range = ctx.el('input', 'sr-range');
    range.type = 'range'; range.min = 0; range.max = M - 1; range.step = 1; range.setAttribute('aria-label', '함께 보는 고래 종 수');
    range.style.cssText = 'left:0;bottom:0;width:100%;height:30px;pointer-events:none';

    const cv = ctx.canvas();
    const TAU = Math.PI * 2;
    // 네모마다 무작위 순서. 뒤 번호부터 떨어진다.
    const order = Array.from({ length: N0 }, (_, i) => i); for (let i = N0 - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[order[i], order[j]] = [order[j], order[i]]; }
    const rank = new Int32Array(N0); order.forEach((cell, r) => { rank[cell] = r; });
    const dy = new Float32Array(N0), vv = new Float32Array(N0), al = new Float32Array(N0).fill(1), rot = Float32Array.from({ length: N0 }, () => (Math.random() - .5) * .08);
    let ki = -1, n = N0, ang = 0, tang = 0, cx = 0, cy = 0, R = 100, auto = !ctx.reduced, t0 = 0, cols = 18, cell = 10, gx = 0, gy = 0;

    function setK(i) {
      i = clamp(Math.round(i), 0, M - 1); if (i === ki) return; ki = i; n = cnt[i];
      big.textContent = fmt(n);
      cap.textContent = ks[i] === 1 ? '고래 1종에서 안 보이는 유전자' : `고래 ${fmt(ks[i])}종에서 함께 안 보이는 유전자`;
      range.value = i; range.setAttribute('aria-valuetext', `고래 ${ks[i]}종, 유전자 ${n}개`);
    }
    function layout(w, h) {
      cv.fit();
      R = Math.max(60, Math.min(w * .37, h * .5 - 22));
      cx = w - R - 22; if (cx < w / 2) cx = w / 2; cy = h / 2;
      const side = R * 1.22; cols = Math.ceil(Math.sqrt(N0)); cell = side / cols; gx = cx - side / 2; gy = cy - Math.ceil(N0 / cols) * cell / 2;
    }
    // 각도(위에서 시계 방향, 0~1)를 가장 가까운 측정 지점으로
    function fromFrac(f) { const k = clamp(f * K, 1, K); let b = 0; for (let i = 1; i < M; i++) if (Math.abs(ks[i] - k) < Math.abs(ks[b] - k)) b = i; return b; }
    function aim(x, y) {
      let a = Math.atan2(x - cx, -(y - cy)); if (a < 0) a += TAU;
      tang = a; setK(fromFrac(a / TAU));
    }
    function frame(t) {
      const g = cv.g, w = cv.w, h = cv.h; if (!w) return;
      if (auto) {
        if (!t0) t0 = t; const u = clamp((t - t0 - 700) / 3800, 0, 1);
        tang = ctx.ease(u) * TAU * .985; setK(fromFrac(tang / TAU)); if (u >= 1) auto = false;
      }
      let d = tang - ang; ang += d * .22;
      g.clearRect(0, 0, w, h); g.fillStyle = ink; g.strokeStyle = ink;
      // 네모
      const s = cell * .78;
      for (let c = 0; c < N0; c++) {
        const keep = rank[c] < n;
        if (keep) { dy[c] += (0 - dy[c]) * .18; vv[c] = 0; al[c] += (1 - al[c]) * .2; }
        else if (al[c] > .01) { vv[c] += .5 + rank[c] % 7 * .05; dy[c] += vv[c]; al[c] *= .93; }
        if (al[c] <= .01) continue;
        const x = gx + (c % cols) * cell, y = gy + Math.floor(c / cols) * cell + dy[c];
        g.globalAlpha = al[c];
        const T = APP.tile, okT = T.complete && T.naturalWidth, q = s * 1.3, wob = keep ? Math.sin(t * .002 + c * .9) * s * .05 : 0;
        g.save(); g.translate(x + s / 2, y + s / 2 + wob); if (!keep) g.rotate(rot[c] * dy[c]);
        if (okT) g.drawImage(T, -q / 2, -q / 2, q, q); else g.fillRect(-s / 2, -s / 2, s, s);
        g.restore();
      }
      g.globalAlpha = 1;
      // 고래 원
      const kNow = ks[ki], tr = clamp(R * .05, 6, 12);
      g.lineWidth = 2;
      for (let j = 1; j <= K; j++) {
        const a = (j - .5) / K * TAU, x = cx + R * Math.sin(a), y = cy - R * Math.cos(a);
        g.globalAlpha = j <= kNow ? 1 : .35; APP.whale(g, x, y, tr * 2.1, a); g.globalAlpha = 1;
      }
      // 지나온 호와 바늘
      g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R + tr + 8, -Math.PI / 2, -Math.PI / 2 + ang); g.stroke();
      const hx = cx + (R - tr - 8) * Math.sin(ang), hy = cy - (R - tr - 8) * Math.cos(ang), ix = cx + R * .9 * Math.sin(ang), iy = cy - R * .9 * Math.cos(ang);
      g.lineWidth = 2; g.globalAlpha = .9; g.beginPath(); g.moveTo(ix, iy); g.lineTo(hx, hy); g.stroke(); g.globalAlpha = 1;
      g.beginPath(); g.arc(hx, hy, 6, 0, TAU); g.fill();
    }

    setK(0);
    ctx.onResize(layout);
    ctx.pointer({ move(x, y) { auto = false; ctx.hintDone(); aim(x, y); } });
    ctx.listen(range, 'input', () => { auto = false; ctx.hintDone(); setK(+range.value); tang = (ks[ki] - .5) / K * TAU; });
    if (ctx.reduced) { ctx.timer(() => { setK(M - 1); tang = ang = TAU * .98; }, 60); }
    ctx.loop(frame);
  },
});
