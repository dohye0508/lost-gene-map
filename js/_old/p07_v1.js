/* 07 유전자 지도
   조작: 칸 위로 움직이면 세로 한 줄이 테두리 안으로 떠오르고 그 유전자의 이름이 읽힌다.
   세로 한 줄이 유전자 하나, 가로 한 줄이 고래 한 종. 주황 칸만 깨끗하게 남은 유전자다. */
APP.register({
  id: 'map', no: '07', title: ['유전자', '지도'], color: '#E6E4DD', ink: '#111214', layout: 'top',
  key() { const g = APP.D.v2.grid; return g.species.filter(s => s.flag).length + ' × ' + g.genes.filter(x => x.in_v2).length; },
  mount(ctx) {
    const { D, fmt, esc, clamp } = ctx;
    const INK = ctx.piece.ink, PAPER = ctx.piece.color, ACC = '#E4572E';
    const GAP = 3, TRI = 7, OUT = 2.5, HALO = 2, RULE = 2, LENS = 10;
    const grid = D.v2.grid, hid = D.v2.hidden || {};

    // 가로줄: 품질 표시가 있는 고래. 수염고래가 먼저다.
    const sub = s => s.suborder === 'Mysticeti' ? 0 : 1;
    const rows = grid.species.map((s, i) => ({ s, i })).filter(o => o.s.flag === true).sort((a, b) => sub(a.s) - sub(b.s) || a.i - b.i);
    // 세로줄: 고른 유전자. 묶음 순서대로 세우고 묶음 안에서는 받은 순서를 지킨다.
    const ORDER = ['냄새·맛 수용체', '케라틴 계열', '선행 연구가 보고한 유전자', '그 밖'];
    const SHOW = { '냄새·맛 수용체': '냄새와 맛 수용체' };
    const rank = c => { const k = ORDER.indexOf(c); return k < 0 ? ORDER.length : k; };
    const genes = grid.genes.map((x, i) => ({ x, i })).filter(o => o.x.in_v2 === true).sort((a, b) => rank(a.x.cat) - rank(b.x.cat) || a.i - b.i).map(o => o.x);
    const R = rows.length, N = genes.length;
    if (!R || !N) { ctx.claim('지도를 그릴 자료가 없다.'); return; }

    // 칸의 상태를 세 가지로 줄인다. 0 기록 없음, 1 깨짐, 2 깨끗함.
    const kind = v => v === 3 ? 2 : v === 0 ? 0 : 1;
    const KD = genes.map(x => rows.map(o => kind((x.states && x.states[o.i]) | 0)));
    const cleanN = KD.map(a => a.filter(k => k === 2).length);
    const cleanAll = cleanN.reduce((a, b) => a + b, 0), cleanPct = cleanAll / (R * N) * 100;
    const bands = [], bandOf = [];
    genes.forEach((x, i) => { let b = bands[bands.length - 1]; if (!b || b.cat !== x.cat) bands.push(b = { cat: x.cat, start: i, n: 0 }); b.n++; bandOf.push(bands.length - 1); });
    bands.forEach(b => { b.text = (SHOW[b.cat] || b.cat || '') + ' ' + fmt(b.n) + '개'; });

    // 문장은 조건을 확인한 뒤에만 쓴다.
    const rd = hid.recall_direct, rc = hid.recall_cited;
    const direct = new Set(((rd && rd.genes) || []).map(x => x.Symbol));
    const strict = genes.every((x, c) => cleanN[c] / R <= .1 && x.land_clean >= .9);
    ctx.claim(`고래 ${R}종이 함께 잃은 유전자 ${fmt(N)}개의 지도다.`);
    ctx.facts([
      '가로 한 줄이 고래 한 종, 세로 한 줄이 유전자 하나다.',
      strict
        ? '고래의 90% 이상에서 깨끗하지 않고, 고래를 뺀 우제류의 90% 이상에서 깨끗한 유전자만 골랐다.'
        : '고래 쪽 상태와 고래를 뺀 우제류 쪽 상태를 견주어 유전자를 골랐다.',
      rd && rc ? `서열 정렬로 손실이 보고된 유전자 ${fmt(rd.n + rc.n)}개 가운데 ${fmt(rd.detected_clean + rc.detected_clean)}개가 같은 기준으로 여기에 들어온다.` : null,
    ]);
    ctx.hint('칸 위로 움직이기', ctx.size().w >= 700 ? 'tr' : undefined);

    const headText = `${fmt(N)}개 유전자, 고래 ${R}종`;
    const sumText = `깨끗한 칸은 ${fmt(cleanAll)}개, 전체의 ${fmt(cleanPct, 1)}%` + (cleanPct < 10 ? '뿐이다.' : '다.');
    const cite = x => x.published !== true ? '' : direct.has(x.Symbol) ? ' Huelsmann 등(2019)이 손실을 보고했다.' : ' 선행 연구가 손실을 보고했다.';
    const stat = (n, land, tail) => (typeof land === 'number' && isFinite(land)
      ? `고래 ${R}종 중 ${n}종, 고래를 뺀 우제류의 ${Math.round(land * 100)}%에서 깨끗하다.`
      : `고래 ${R}종 중 ${n}종에서 깨끗하다.`) + tail;
    // 가장 긴 경우를 보이지 않게 깔아 두어, 글이 바뀌어도 지도가 위아래로 움직이지 않게 한다.
    const worst = stat(R, 1, genes.map(cite).reduce((a, b) => b.length > a.length ? b : a, ''));

    const sw = k => `<span style="display:inline-block;width:.8em;height:.8em;margin-right:.4em;background:${k === 2 ? ACC : 'currentColor'}${k === 1 ? ';opacity:.45' : ''}"></span>`;
    const stack = 'display:grid;grid-template-columns:minmax(0,1fr)', ghost = 'grid-area:1/1;visibility:hidden', cut = 'overflow:hidden;text-overflow:ellipsis';
    const read = ctx.el('div', 'p07-read',
      `<div style="${stack}"><div class="mid" aria-hidden="true" style="${ghost}">${esc(headText)}</div>` +
      `<div style="grid-area:1/1;display:flex;align-items:baseline;min-width:0"><div class="mid" style="min-width:0"></div>` +
      `<div class="cap" style="flex:1 1 0;min-width:0;padding-right:.2em;line-height:1.15;text-align:right;white-space:nowrap;${cut}"></div></div></div>` +
      `<div style="${stack}"><div class="cap" aria-hidden="true" style="${ghost}">${esc(sumText)}</div><div class="cap" style="grid-area:1/1;min-width:0;${cut}"></div></div>` +
      `<div style="${stack}"><div class="cap dim" aria-hidden="true" style="${ghost}">${esc(worst)}</div><div class="cap dim" style="grid-area:1/1"></div></div>`);
    read.style.cssText = 'position:absolute;left:0;right:0;top:0;z-index:2;pointer-events:none';
    const [mid, who] = read.children[0].lastChild.children, l1 = read.children[1].lastChild, l2 = read.children[2].lastChild;
    const legend = ctx.el('div', 'lab', ['유전자 기록 없음', '깨짐', '깨끗함'].map((t, k) => `<span>${sw(k)}<span>${t}</span></span>`).join(''));
    legend.style.cssText = 'position:absolute;left:0;right:0;bottom:0;display:flex;flex-wrap:wrap;gap:0 1.2em;line-height:1;white-space:nowrap;pointer-events:none';
    const range = ctx.el('input', 'sr-range');
    range.type = 'range'; range.min = 0; range.max = N - 1; range.step = 1; range.value = 0; range.setAttribute('aria-label', '유전자 고르기. 왼쪽부터 묶음 순서');
    ctx.art.style.cursor = 'crosshair';

    const cv = ctx.canvas();
    let col = -2, row = -2, L = null, dirty = true, auto = !ctx.reduced, t0 = 0, alive = true;

    function select(c, r) {
      if (c === col && r === row) return;
      col = c; row = r; dirty = true;
      const x = c >= 0 ? genes[c] : null, k = x && r >= 0 ? KD[c][r] : -1;
      mid.textContent = x ? (x.Symbol || '') : headText;
      l1.style.whiteSpace = x ? 'nowrap' : 'normal'; l1.textContent = x ? (x.description || '') : sumText;
      l2.textContent = x ? stat(cleanN[c], x.land_clean, cite(x)) : '';
      who.innerHTML = r >= 0 ? '<span style="display:inline-block;width:16px"></span>' + (k >= 0 ? sw(k) : '') + ctx.nameHTML(rows[r].s) : '';
      for (let i = 0; i < 3; i++) legend.children[i].lastChild.style.opacity = k < 0 || k === i ? 1 : .5;   // 범례에서 지금 칸의 상태만 또렷하게
      if (x) { range.value = c; range.setAttribute('aria-valuetext', `${x.Symbol}, ${SHOW[x.cat] || x.cat}, 고래 ${R}종 중 깨끗한 종 ${cleanN[c]}종`); }
    }

    function layout(w, h) {
      cv.fit();
      const g = cv.g, dpr = cv.dpr, snap = v => Math.round(v * dpr) / dpr, cs = getComputedStyle(legend);
      const fam = cs.fontFamily || 'sans-serif', labPx = Math.max(15, parseFloat(cs.fontSize) || 15), labH = Math.round(labPx * 1.3), headH = labH + TRI + 8;
      const labFont = `600 ${labPx}px ${fam}`, nameFont = s => (s.kr ? '' : 'italic ') + '500 15px ' + fam;
      const readH = read.offsetHeight, gy = snap(readH + 6 + headH);
      legend.style.visibility = '';
      let gh = h - gy - legend.offsetHeight - 10;
      if (gh < R * 4) { legend.style.visibility = 'hidden'; gh = h - gy - 6; }   // 아주 낮은 화면에서는 범례를 접는다
      gh = Math.max(R, gh);
      const rh = gh / R, names = w >= 900 && rh >= 17;
      let gx = 0;
      if (names) { rows.forEach(o => { g.font = nameFont(o.s); gx = Math.max(gx, g.measureText(o.s.kr || o.s.sci).width); }); gx = snap(Math.min(gx + 14, w * .28)); }
      const gw = Math.max(1, w - gx), cw = Math.max(1 / dpr, (gw - GAP * (bands.length - 1)) / N);
      const px = cw >= 6 ? 1 : 0, py = rh >= 6 ? 1 : 0;                           // 칸이 5px보다 좁으면 틈을 두지 않는다
      const X0 = new Float32Array(N), X1 = new Float32Array(N), Y0 = new Float32Array(R), Y1 = new Float32Array(R);
      for (let i = 0; i < N; i++) { const x = gx + i * cw + bandOf[i] * GAP; X0[i] = snap(x); X1[i] = Math.max(X0[i] + 1 / dpr, snap(x + cw) - px); }
      for (let r = 0; r < R; r++) { Y0[r] = snap(gy + r * rh); Y1[r] = Math.max(Y0[r] + 1 / dpr, snap(gy + (r + 1) * rh) - py); }
      g.font = labFont;
      bands.forEach(b => { b.x0 = X0[b.start]; b.x1 = X1[b.start + b.n - 1]; b.tw = g.measureText(b.text).width; });
      L = { w, h, gx, gy, gw, gh, rh, X0, X1, Y0, Y1, names, nameFont, labFont, labY: gy - headH + labH / 2, headH, readH, snap };
      range.style.cssText = `left:${gx}px;top:${gy}px;width:${gw}px;height:${gh}px;pointer-events:none`;
      dirty = false; draw();
    }

    function colAt(x) {
      const X0 = L.X0; let lo = 0, hi = N - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (X0[m] <= x) lo = m; else hi = m - 1; }
      return lo;
    }

    function draw() {
      const g = cv.g, { w, h, gx, gy, gw, X0, X1, Y0, Y1 } = L, gb = Y1[R - 1];
      g.clearRect(0, 0, w, h); g.textBaseline = 'middle';
      const pass = (k, style, a) => {
        g.fillStyle = style; g.globalAlpha = a; g.beginPath();
        for (let c = 0; c < N; c++) { const s = KD[c], x = X0[c], cwid = X1[c] - x; for (let r = 0; r < R; r++) if (s[r] === k) g.rect(x, Y0[r], cwid, Y1[r] - Y0[r]); }
        g.fill();
      };
      pass(0, INK, 1); pass(1, INK, .45); pass(2, ACC, 1);

      // 선행 연구가 보고한 유전자 위의 세모
      g.globalAlpha = 1; g.fillStyle = INK; g.beginPath();
      for (let c = 0; c < N; c++) if (genes[c].published === true) {
        const m = (X0[c] + X1[c]) / 2, half = clamp(X1[c] - X0[c], 4, 10) / 2, ty = gy - 6;
        g.moveTo(m - half, ty - TRI); g.lineTo(m + half, ty - TRI); g.lineTo(m, ty); g.closePath();
      }
      g.fill();

      // 묶음 이름. 자리가 되는 것만 쓰고, 가리킨 유전자의 묶음은 언제나 쓴다.
      const hb = col >= 0 ? bandOf[col] : -1, hw = hb >= 0 ? bands[hb].tw : 0, hx = hb >= 0 ? clamp(bands[hb].x0, 0, Math.max(0, w - hw)) : 0;
      g.font = L.labFont; g.textAlign = 'left';
      bands.forEach((b, k) => {
        if (k === hb) { g.globalAlpha = 1; g.fillText(b.text, hx, L.labY); return; }
        if (b.tw > b.x1 - b.x0) return;
        if (hb >= 0 && b.x0 < hx + hw + 12 && b.x0 + b.tw > hx - 12) return;
        g.globalAlpha = hb >= 0 ? .5 : 1; g.fillText(b.text, b.x0, L.labY);
      });

      if (L.names) {
        g.textAlign = 'right';
        rows.forEach((o, r) => { g.font = L.nameFont(o.s); g.globalAlpha = row < 0 || r === row ? 1 : .5; g.fillText(o.s.kr || o.s.sci, gx - 12, (Y0[r] + Y1[r]) / 2 + 1, Math.max(1, gx - 14)); });
      }

      // 가리킨 세로줄은 조금 넓혀 테두리 안에 다시 그리고, 가리킨 가로줄은 위아래에 줄을 긋는다.
      g.globalAlpha = 1;
      let lx = 0, lw = 0;
      if (col >= 0) {
        lw = Math.max(X1[col] - X0[col], LENS); lx = L.snap(clamp((X0[col] + X1[col] - lw) / 2, OUT, Math.max(OUT, w - lw - OUT)));
        g.fillStyle = PAPER; g.fillRect(lx - OUT - HALO, gy - OUT - HALO, lw + 2 * (OUT + HALO), gb - gy + 2 * (OUT + HALO));
        for (let r = 0; r < R; r++) { const k = KD[col][r]; g.fillStyle = k === 2 ? ACC : INK; g.globalAlpha = k === 1 ? .45 : 1; g.fillRect(lx, Y0[r], lw, Y1[r] - Y0[r]); }
        g.globalAlpha = 1;
      }
      if (row >= 0) {
        const a = Y0[row], b = Y1[row];
        g.fillStyle = PAPER; g.fillRect(gx, a - RULE - 1.5, gw, RULE + 1.5); g.fillRect(gx, b, gw, RULE + 1.5);
        g.fillStyle = INK; g.fillRect(gx, a - RULE, gw, RULE); g.fillRect(gx, b, gw, RULE);
      }
      if (col >= 0) {
        g.fillStyle = INK;
        g.fillRect(lx - OUT, gy - OUT, lw + 2 * OUT, OUT); g.fillRect(lx - OUT, gb, lw + 2 * OUT, OUT);
        g.fillRect(lx - OUT, gy, OUT, gb - gy); g.fillRect(lx + lw, gy, OUT, gb - gy);
      }
    }

    const relayout = () => { const s = ctx.size(); if (alive && s.w > 0 && s.h > 0) layout(s.w, s.h); };
    ctx.onCleanup(() => { alive = false; });
    ctx.onResize(layout);
    // 글꼴이 늦게 와서 글의 높이나 너비가 달라지면 다시 잰다.
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (L && read.offsetHeight !== L.readH) relayout(); }); ro.observe(read); ctx.onCleanup(() => ro.disconnect()); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);

    ctx.pointer({
      down() { auto = false; },
      move(x, y, isDown) {
        if (auto || !L) return;
        const { gx, gy, gh, rh, headH } = L, inY = y >= gy && y < gy + gh;
        if (!isDown && (y < gy - headH || (x < gx - 2 && !inY))) return;          // 글을 읽으러 올라간 동안에는 고른 줄을 그대로 둔다
        const c = x < gx - 2 && !isDown ? -1 : colAt(x);
        if (c >= 0) ctx.hintDone();
        select(c, inY || isDown ? clamp(Math.floor((y - gy) / rh), 0, R - 1) : -1);
      },
      leave(e) { if (!auto && e.pointerType === 'mouse') select(-1, -1); },
    });
    ctx.listen(range, 'input', () => { auto = false; ctx.hintDone(); select(+range.value, -1); });
    select(-1, -1);

    ctx.loop(t => {
      if (!L) return;
      if (auto) {                                 // 처음 한 번, 테두리가 첫 유전자에서 끝 유전자까지 저절로 지나간다
        if (!t0) t0 = t + 500;
        const p = clamp((t - t0) / 2500, 0, 1);
        if (t >= t0) select(Math.round(ctx.ease(p) * (N - 1)), -1);
        if (p >= 1) { auto = false; select(-1, -1); }
      }
      if (dirty) { dirty = false; draw(); }
    });
  },
});
