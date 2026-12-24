/* 01 코끼리와 돌고래
   조작: 커서가 곧 동물이다. 커서 둘레의 점 구름이 그 종의 후각 유전자다.
   왼쪽(유전자가 많은 종)에서 오른쪽(적은 종)으로 가면 점이 떨어져 나간다.
   점 하나가 유전자 하나. 바탕색은 그 종이 사는 곳이다. */
APP.register({
  id: 'smell', no: '01', title: ['코끼리와', '돌고래'], color: APP.COL.land, ink: '#fff', layout: 'side',
  key() {
    const S = APP.S, top = S.reduce((a, b) => b.OR > a.OR ? b : a), dol = S.find(s => s.sci === 'Tursiops truncatus');
    return APP.fmt(top.OR) + ' → ' + APP.fmt(dol.OR);
  },
  mount(ctx) {
    const { S, G, fmt, root, clamp } = ctx;
    const list = S.slice().sort((a, b) => b.OR - a.OR || a.sci.localeCompare(b.sci));
    const N = list.length, maxN = list[0].OR;

    // 문장은 조건을 확인한 뒤에만 쓴다.
    let run = 0; for (let i = N - 1; i >= 0 && list[i].group === 'Cetacea'; i--) run++;
    const cetMax = Math.max(...G.cet.map(s => s.OR_p10k)), landMin = Math.min(...G.land.map(s => s.OR_p10k));
    const dol = S.find(s => s.sci === 'Tursiops truncatus');
    ctx.claim(run === G.cet.length
      ? `냄새 유전자가 가장 적은 ${run}종은 모두 고래다.`
      : `냄새 유전자가 가장 적은 동물은 고래다.`);
    ctx.facts([
      '점 하나가 냄새 유전자 하나예요.',
      `${ctx.nameHTML(list[0])} ${fmt(maxN)}개, ${ctx.nameHTML(dol)} ${fmt(dol.OR)}개로 ${Math.round(maxN / dol.OR)}배 차이가 나요.`,
      cetMax < landMin ? `전체 유전자 수 차이를 감안해도 고래 ${G.cet.length}종과 육상 ${G.land.length}종은 한 종도 겹치지 않아요.` : null,
    ]);
    ctx.hint('바다 쪽으로 움직이기', 'tr');

    const read = ctx.el('div', '', '<div class="big"></div><div class="cap"></div>');
    const big = read.firstChild, cap = read.lastChild;
    read.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none';
    const axis = ctx.el('div', 'lab', `<span>← 유전자가 많은 종</span><span>고래 ${run}종 →</span>`);
    axis.style.cssText = 'position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;pointer-events:none';
    const range = ctx.el('input', 'sr-range');
    range.type = 'range'; range.min = 0; range.max = N - 1; range.step = 1; range.setAttribute('aria-label', '종 고르기. 왼쪽이 유전자가 많은 종');
    range.style.cssText = 'left:0;bottom:0;width:100%;height:30px;pointer-events:none';

    const cv = ctx.canvas();
    // 점의 자리: 해바라기 씨처럼 안에서 밖으로. 앞의 n개만 쓰면 언제나 둥근 구름이 된다.
    const GA = Math.PI * (3 - Math.sqrt(5));
    const ox = new Float32Array(maxN), oy = new Float32Array(maxN);
    const px = new Float32Array(maxN), py = new Float32Array(maxN), al = new Float32Array(maxN), vy = new Float32Array(maxN);
    let idx = -1, count = maxN, cx = 0, cy = 0, tx = 0, ty = 0, R = 100, dot = 2, auto = !ctx.reduced, t0 = 0, placed = false, top = 0, bot = 34;

    function setIdx(i) {
      i = clamp(Math.round(i), 0, N - 1); if (i === idx) return;
      idx = i; const s = list[i]; count = s.OR;
      big.textContent = fmt(s.OR);
      cap.innerHTML = ctx.nameHTML(s) + ' <span class="dim">· ' + ctx.esc(s.groupKr || '') + ' · ' + APP.HAB[s.habitat] + '</span>';
      root.style.setProperty('--bg', APP.COL[s.habitat]);
      range.value = i; range.setAttribute('aria-valuetext', (s.kr || s.sci) + ' ' + s.OR + '개');
    }
    function layout(w, h) {
      cv.fit();
      top = read.offsetHeight + 8;
      if (APP.phone?.matches) {
        top = Math.max(top, Math.min(90, h * .32));
        placed = false;
      }
      R = Math.max(40, Math.min(w * .46, (h - top - bot) * .5));
      const c = R / Math.sqrt(maxN); dot = clamp(c * .52, 1.1, 4);
      for (let k = 0; k < maxN; k++) { const r = c * Math.sqrt(k + .5), a = k * GA; ox[k] = r * Math.cos(a); oy[k] = r * Math.sin(a); }
      if (!placed) { placed = true; tx = cx = APP.phone?.matches ? w / 2 : w * .08; ty = cy = top + (h - top - bot) / 2; for (let k = 0; k < maxN; k++) { px[k] = cx + ox[k]; py[k] = cy + oy[k]; al[k] = 1; } }
    }
    function aim(x, y) {
      const w = cv.w, h = cv.h; if (!w) return;
      setIdx(clamp(x / w, 0, 1) * (N - 1));
      if (APP.phone?.matches) {
        const radius = R * Math.sqrt(count / maxN) + 2;
        tx = clamp(x, radius, w - radius);
        ty = clamp(y, top + radius, h - bot - radius);
        return;
      }
      tx = clamp(x, 0, w); ty = clamp(y, top + 20, h - bot - 10);
    }
    function frame(t) {
      const g = cv.g, w = cv.w, h = cv.h; if (!w) return;
      if (auto) {
        if (!t0) t0 = t; const u = clamp((t - t0 - 700) / 3600, 0, 1), e = ctx.ease(u);
        aim(w * (.06 + .9 * e), top + (h - top - bot) * (.5 - .1 * Math.sin(u * Math.PI)));
        if (u >= 1) auto = false;
      }
      cx += (tx - cx) * .2; cy += (ty - cy) * .2;
      g.clearRect(0, 0, w, h);
      if (APP.phone?.matches) {
        g.save(); g.beginPath(); g.rect(0, top - 3, w, h - top - bot + 3); g.clip();
      }
      g.fillStyle = ctx.piece.ink || '#fff';
      g.beginPath();
      for (let k = 0; k < count; k++) {           // 남은 유전자: 커서를 따라온다. 바깥 점일수록 늦게.
        const f = .32 - .22 * (k / maxN);
        px[k] += (cx + ox[k] - px[k]) * f; py[k] += (cy + oy[k] - py[k]) * f; al[k] = 1; vy[k] = 0;
        g.moveTo(px[k] + dot, py[k]); g.arc(px[k], py[k], dot, 0, 6.2832);
      }
      g.fill();
      for (let b = 0; b < 4; b++) {               // 떨어져 나간 유전자: 가라앉으며 흐려진다.
        const lo = b / 4, hi = (b + 1) / 4; let any = false;
        g.beginPath();
        for (let k = count; k < maxN; k++) {
          const a = al[k]; if (a <= .02 || a <= lo || a > hi) continue;
          any = true; g.moveTo(px[k] + dot, py[k]); g.arc(px[k], py[k], dot, 0, 6.2832);
        }
        if (any) { g.globalAlpha = (lo + hi) / 2 * .8; g.fill(); }
      }
      g.globalAlpha = 1;
      for (let k = count; k < maxN; k++) { if (al[k] > .02) { vy[k] += .12; py[k] += vy[k]; al[k] *= .955; } }
      if (APP.phone?.matches) g.restore();
      // 고래가 시작되는 자리
      const sx = w * (N - run - .5) / (N - 1);
      g.globalAlpha = .6; g.fillRect(sx, h - bot + 4, w - sx, 3); g.globalAlpha = 1;
    }

    setIdx(0);
    ctx.onResize(layout);
    ctx.pointer({ move(x, y) { auto = false; ctx.hintDone(); aim(x, y); } });
    ctx.listen(range, 'input', () => { auto = false; ctx.hintDone(); aim(cv.w * range.value / (N - 1), ty); });
    if (ctx.reduced) ctx.timer(() => aim(cv.w * .5, cv.h * .5), 60);
    ctx.loop(frame);
  },
});
