/* 01 코끼리와 돌고래
   조작: 좌우로 움직이면 273종을 후각 유전자가 많은 순서로 넘겨 본다.
   점 하나가 유전자 하나. 바탕색은 그 종이 사는 곳이다. */
APP.register({
  id: 'smell', no: '01', title: ['코끼리와', '돌고래'], color: APP.COL.land, ink: '#fff', layout: 'side',
  key() {
    const S = APP.S, top = S.reduce((a, b) => b.OR > a.OR ? b : a), dol = S.find(s => s.sci === 'Tursiops truncatus');
    return APP.fmt(top.OR) + ' → ' + APP.fmt(dol.OR);
  },
  mount(ctx) {
    const { S, G, fmt, root } = ctx;
    const list = S.slice().sort((a, b) => b.OR - a.OR || a.sci.localeCompare(b.sci));
    const N = list.length, maxN = list[0].OR;

    // 문장은 조건을 확인한 뒤에만 쓴다.
    let run = 0; for (let i = N - 1; i >= 0 && list[i].group === 'Cetacea'; i--) run++;
    const cetMax = Math.max(...G.cet.map(s => s.OR_p10k)), landMin = Math.min(...G.land.map(s => s.OR_p10k));
    const dol = S.find(s => s.sci === 'Tursiops truncatus');
    ctx.claim(run === G.cet.length
      ? `후각 유전자가 가장 적은 ${run}종은 전부 고래다.`
      : `후각 유전자가 가장 적은 종은 고래다.`);
    ctx.facts([
      '점 하나는 NCBI가 단백질을 만든다고 적은 후각수용체 유전자 하나다.',
      `${ctx.nameHTML(list[0])} ${fmt(maxN)}개, ${ctx.nameHTML(dol)} ${fmt(dol.OR)}개. ${Math.round(maxN / dol.OR)}배 차이다.`,
      cetMax < landMin ? `종마다 다른 유전자 총수를 보정해도 고래 ${G.cet.length}종과 육상 ${G.land.length}종은 한 종도 겹치지 않는다.` : null,
    ]);
    ctx.hint('좌우로 움직이기', 'tr');

    const read = ctx.el('div', 'p01-read', '<div class="big"></div><div class="cap"></div>');
    const big = read.firstChild, cap = read.lastChild;
    read.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none';
    const axis = ctx.el('div', 'lab', '<span>유전자가 많은 종</span><span>적은 종</span>');
    axis.style.cssText = 'position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;pointer-events:none';
    const range = ctx.el('input', 'sr-range');
    range.type = 'range'; range.min = 0; range.max = N - 1; range.step = 1; range.setAttribute('aria-label', '종 고르기. 왼쪽이 유전자가 많은 종');

    const cv = ctx.canvas();
    let idx = -1, shown = maxN, target = maxN, L = null, dirty = true, auto = !ctx.reduced, t0 = 0;

    function setIdx(i) {
      i = ctx.clamp(Math.round(i), 0, N - 1); if (i === idx) return;
      idx = i; const s = list[i];
      target = s.OR; big.textContent = fmt(s.OR);
      cap.innerHTML = ctx.nameHTML(s) + ' <span class="dim">· ' + ctx.esc(s.groupKr || s.orderKr || '') + ' · ' + APP.HAB[s.habitat] + '</span>';
      root.style.setProperty('--bg', APP.COL[s.habitat]);
      range.value = i; range.setAttribute('aria-valuetext', (s.kr || s.sci) + ' ' + s.OR + '개');
      dirty = true;
    }

    function layout(w, h) {
      cv.fit();
      const top = read.offsetHeight + 14, stripH = ctx.clamp(h * .13, 40, 84), labH = axis.offsetHeight + 8;
      const fh = Math.max(60, h - top - stripH - labH - 22);
      let cell = Math.sqrt(w * fh / maxN), cols, rows;
      for (let k = 0; k < 200; k++) { cols = Math.max(1, Math.floor(w / cell)); rows = Math.ceil(maxN / cols); if (rows * cell <= fh) break; cell *= .985; }
      L = { w, h, cell, cols, fy: top, stripY: h - labH - stripH, stripH };
      range.style.cssText = `left:0;width:100%;top:${L.stripY}px;height:${stripH}px`;
      dirty = true;
    }

    function draw() {
      const g = cv.g, { w, h, cell, cols, fy, stripY, stripH } = L, r = Math.max(1.1, cell * .34), n = Math.round(shown);
      g.clearRect(0, 0, w, h); g.fillStyle = '#fff';
      const dots = (from, to) => { g.beginPath(); for (let i = from; i < to; i++) { const x = (i % cols + .5) * cell, y = fy + (Math.floor(i / cols) + .5) * cell; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); } g.fill(); };
      g.globalAlpha = .2; dots(n, maxN);
      g.globalAlpha = 1; dots(0, n);
      // 아래 띠: 273종을 유전자 수 순서로 세운 막대
      const bw = w / N;
      for (let i = 0; i < N; i++) {
        const bh = Math.max(2, list[i].OR / maxN * stripH);
        g.globalAlpha = i === idx ? 1 : .45;
        g.fillRect(i * bw, stripY + stripH - bh, Math.max(1, bw - .7), bh);
      }
      g.globalAlpha = 1; g.fillRect((idx + .5) * bw - 1.5, stripY - 8, 3, stripH + 8);
    }

    ctx.onResize(layout);
    ctx.pointer({ move(x) { if (auto || !L) return; ctx.hintDone(); setIdx(x / L.w * (N - 1)); } });
    ctx.listen(range, 'input', () => { auto = false; ctx.hintDone(); setIdx(+range.value); });
    setIdx(auto ? 0 : N - 1);

    ctx.loop((t, dt) => {
      if (!L) return;
      if (auto) {                                 // 처음 한 번, 코끼리에서 돌고래까지 저절로 넘어간다
        if (!t0) t0 = t + 500;
        const p = ctx.clamp((t - t0) / 3000, 0, 1);
        setIdx(ctx.ease(p) * (N - 1));
        if (p >= 1) auto = false;
      }
      if (Math.abs(target - shown) > .5) { shown += (target - shown) * Math.min(1, dt / 80); dirty = true; }
      else if (shown !== target) { shown = target; dirty = true; }
      if (dirty) { dirty = false; draw(); }
    });
  },
});
