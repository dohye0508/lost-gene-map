/* 유전자 지도
   조작: 세로 줄(유전자) 위에 커서를 올리면 그 유전자가 무엇인지 나온다.
   가로 한 줄이 고래 한 종. 칸의 색은 셋뿐이다: 없음, 깨짐, 멀쩡함.
   고래가 함께 잃은 유전자 가운데 이름과 기능이 알려진 것만 보여 준다. 나머지는 개수만 적는다. */
APP.register({
  id: 'map', title: ['유전자', '지도'], color: '#E6E4DD', ink: '#111214', layout: 'side',
  key() { const g = APP.D.v2.grid; return g.species.filter(s => s.flag).length + ' × ' + g.genes.filter(x => x.in_v2).length; },
  mount(ctx) {
    const { D, fmt, clamp } = ctx, ink = ctx.piece.ink, grid = D.v2.grid, ACC = '#E4572E';
    const rows = grid.species.map((s, i) => ({ s, i })).filter(o => o.s.flag === true);
    const all = grid.genes.filter(x => x.in_v2 === true);
    const CATS = [['냄새·맛 수용체', '냄새와 맛'], ['케라틴 계열', '털과 피부'], ['선행 연구가 보고한 유전자', '앞선 연구가 찾은 것']];
    const genes = []; const bands = [];
    CATS.forEach(([c, label]) => { const a = all.filter(x => x.cat === c); if (a.length) { bands.push({ label, from: genes.length, n: a.length }); genes.push(...a); } });
    const rest = all.length - genes.length, NR = rows.length, NG = genes.length;
    if (!NR || !NG) { ctx.claim('지도 자료가 없다.'); return; }
    const st = (x, r) => x.states[r.i];                       // 0 없음, 2 깨짐, 3 멀쩡함
    ctx.claim(`고래가 함께 잃은 유전자 ${fmt(NG)}개.`);
    ctx.facts([
      '세로 한 줄이 유전자 하나, 가로 한 줄이 고래 한 종이에요.',
      '검은 칸은 유전자가 없고, 주황 칸은 깨졌고, 흰 칸은 멀쩡해요.',
      rest > 0 ? `기능이 여러 갈래인 나머지 ${fmt(rest)}개는 여기에 그리지 않았어요.` : null,
    ]);
    ctx.hint('세로 줄에 올려 보기', 'tr');
    const read = ctx.el('div', '', '<div class="mid"></div><div class="cap"></div>');
    ctx.tip(read); const BC = ['#E8457A', '#2D6BE0', '#12956A'];
    const cv = ctx.canvas(), SANS = '"Pretendard Variable", Pretendard, sans-serif';
    let hov = APP.phone?.matches ? -2 : -1, L = null, auto = !ctx.reduced, t0 = 0;
    function say(j) {
      if (j === hov) return; hov = j;
      if (j < 0) { read.firstChild.textContent = '줄 하나를 골라 보세요'; read.lastChild.textContent = '검정 = 없음 · 주황 = 깨짐 · 흰색 = 멀쩡함'; return; }
      const x = genes[j], c = [0, 0, 0]; rows.forEach(r => { const v = st(x, r); c[v === 0 ? 0 : v === 2 ? 1 : 2]++; });
      const b = bands.find(q => j >= q.from && j < q.from + q.n);
      read.firstChild.textContent = x.Symbol + ' · ' + b.label;
      read.lastChild.textContent = `고래 ${fmt(NR)}종 가운데 없음 ${c[0]}, 깨짐 ${c[1]}, 멀쩡함 ${c[2]}`;
    }
    function layout(w, h) {
      cv.fit(); const top = 44, gap = 14, cw = Math.min(30, (w - gap * (bands.length - 1)) / NG), chh = Math.min(26, (h - top - 6) / NR);
      const xs = []; let x = 0; bands.forEach((b, bi) => { b.x = x; for (let k = 0; k < b.n; k++) { xs.push(x); x += cw; } b.w = b.n * cw; x += gap; });
      L = { top, cw, ch: chh, xs };
    }
    function frame(t) {
      const g = cv.g, w = cv.w, h = cv.h; if (!w || !L) return;
      if (auto) { if (!t0) t0 = t; const u = (t - t0 - 500) / 2600; if (u >= 1) auto = false; else if (u >= 0) say(Math.floor(u * NG)); }
      g.clearRect(0, 0, w, h);
      bands.forEach((b, bi) => { g.fillStyle = BC[bi % 3]; g.font = '800 21px ' + SANS; g.textAlign = 'left'; g.textBaseline = 'bottom'; if (APP.phone?.matches) {
        g.font = '800 14px ' + SANS;
        g.fillText(['냄새·맛', '털·피부', '선행 연구'][bi], b.x, L.top - 10, Math.max(1, b.w + 4));
      } else g.fillText(b.label, b.x, L.top - 10); g.fillRect(b.x, L.top - 7, b.w - 3, 5); });
      for (let j = 0; j < NG; j++) for (let r = 0; r < NR; r++) {
        const v = st(genes[j], rows[r]), x = L.xs[j], y = L.top + r * L.ch;
        g.globalAlpha = hov < 0 || hov === j ? 1 : .6;
        g.fillStyle = v === 0 ? ink : v === 2 ? ACC : '#fff'; g.fillRect(x, y, L.cw - 3, L.ch - 3); if (v !== 0) APP.cell(g, x, y, L.cw - 3, L.ch - 3);
      }
      g.globalAlpha = 1;
      if (hov >= 0) { g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(L.xs[hov] - 3, L.top - 3, L.cw + 3, NR * L.ch + 3); }
    }
    say(-1); ctx.onResize(layout);
    ctx.pointer({
      move(x, y) { if (!L) return; auto = false; ctx.hintDone(); let j = -1; for (let k = 0; k < NG; k++) if (x >= L.xs[k] && x < L.xs[k] + L.cw) { j = k; break; } if (j >= 0 && y >= L.top - 30) say(j); },
    });
    ctx.loop(frame);
  },
});
