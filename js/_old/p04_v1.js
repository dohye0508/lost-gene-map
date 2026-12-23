/* 단맛을 모른다
   조작: 동물 무리에 커서를 올린다. 점 하나가 한 종. 찬 점은 수용체 유전자가 깨끗한 종, 빈 점은 깨졌거나 없는 종.
   단맛 수용체는 TAS1R2+TAS1R3, 감칠맛 수용체는 TAS1R1+TAS1R3 두 유전자가 짝을 이뤄야 한다. */
APP.register({
  id: 'taste', title: ['단맛을', '모른다'], color: '#F5B80C', ink: '#111214', layout: 'side',
  key() { const c = APP.flag(APP.G.cet); return c.filter(s => s.t1 && s.t1[1] === 'clean' && s.t1[2] === 'clean').length + ' / ' + c.length; },
  mount(ctx) {
    const { G, fmt, clamp } = ctx, ink = ctx.piece.ink, F = APP.flag;
    const ok = (s, a, b) => !!s.t1 && s.t1[a] === 'clean' && s.t1[b] === 'clean';
    const groups = [['고래', F(G.cet)], ['물범과 바다사자', F(G.pin)], ['매너티', F(G.sir)], ['고양이과', F(G.felid)], ['개과', F(G.canid)], ['소와 사슴의 친척', F(G.landArt)]]
      .filter(g => g[1].length).map(([name, arr]) => ({ name, n: arr.length, sweet: arr.filter(s => ok(s, 1, 2)).length, umami: arr.filter(s => ok(s, 0, 2)).length }));
    const by = n => groups.find(g => g.name === n), cet = by('고래'), pin = by('물범과 바다사자'), sir = by('매너티'), cat = by('고양이과');
    ctx.claim(cet && cet.sweet === 0 && cet.umami === 0
      ? (pin && pin.sweet <= 1 && pin.umami <= 1 ? '고래와 물범은 단맛도 감칠맛도 잃었다.' : '고래는 단맛도 감칠맛도 잃었다.')
      : '바다로 간 포유류의 맛 수용체를 세었다.');
    ctx.facts([
      '점 하나가 한 종이다. 수용체를 이루는 유전자 두 개가 모두 깨끗해야 찬 점이다.',
      cat && cat.sweet === 0 ? `고양이과 ${cat.n}종은 단맛만 없다. 고기만 먹는 동물이다.` : null,
      sir && sir.sweet === sir.n ? '같은 바다에 살아도 풀을 씹어 먹는 매너티는 둘 다 그대로다. 먹이를 통째로 삼키는 습성과 이어 보는 해석이 있다(Jiang 등 2012).' : null,
    ]);
    ctx.hint('동물 고르기', 'tr');

    const read = ctx.el('div', '', '<div class="mid"></div><div class="cap"></div>');
    read.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none';
    const cv = ctx.canvas(), TAU = Math.PI * 2, SANS = '"Pretendard Variable", Pretendard, sans-serif';
    let sel = -1, hot = new Float32Array(groups.length), cells = [], auto = !ctx.reduced, t0 = 0;
    function pick(i) {
      if (i === sel) return; sel = i; const g = groups[i];
      read.firstChild.textContent = g ? g.name + ' ' + fmt(g.n) + '종' : '';
      read.lastChild.textContent = g ? `단맛 ${fmt(g.sweet)}종 · 감칠맛 ${fmt(g.umami)}종` : '';
    }
    function layout(w, h) {
      cv.fit(); const top = read.offsetHeight + 14, cols = w > 560 ? 3 : 2, rows = Math.ceil(groups.length / cols), cw = w / cols, ch = (h - top) / rows;
      cells = groups.map((g, i) => ({ x: (i % cols) * cw, y: top + Math.floor(i / cols) * ch, w: cw, h: ch }));
    }
    function dots(g, x, y, w, h, n, k, label, a) {
      const cols = n > 12 ? 6 : n > 4 ? 4 : Math.max(1, n), rows = Math.ceil(n / cols), d = Math.min(w / cols, (h - 26) / Math.max(rows, 3)), r = d * .36;
      g.globalAlpha = a; g.fillStyle = ink; g.strokeStyle = ink; g.font = '700 ' + Math.round(clamp(d * .7, 15, 19)) + 'px ' + SANS; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText(label + ' ' + k + '/' + n, x, y);
      for (let i = 0; i < n; i++) {
        const px = x + (i % cols) * d + d / 2, py = y + 30 + Math.floor(i / cols) * d + d / 2;
        g.beginPath(); g.arc(px, py, r, 0, TAU); g.lineWidth = Math.max(1.5, r * .22);
        if (i < k) g.fill(); else { g.arc(px, py, r, 0, TAU); g.stroke(); }
      }
    }
    function frame(t) {
      const g = cv.g, w = cv.w, h = cv.h; if (!w) return;
      if (auto) { if (!t0) t0 = t; const i = Math.floor((t - t0 - 600) / 900); if (i >= groups.length) { auto = false; pick(0); } else if (i >= 0) pick(i); }
      g.clearRect(0, 0, w, h);
      cells.forEach((c, i) => {
        hot[i] += ((i === sel ? 1 : 0) - hot[i]) * .2; const gr = groups[i], a = .66 + .34 * hot[i], pad = 14;
        g.globalAlpha = hot[i] * .14; g.fillStyle = ink; g.fillRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8);
        g.globalAlpha = a; g.fillStyle = ink; g.font = '800 ' + Math.round(clamp(c.w * .075, 18, 26)) + 'px ' + SANS; g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(gr.name, c.x + pad, c.y + pad);
        const by = c.y + pad + 40, bw = (c.w - pad * 3) / 2, bh = c.h - pad * 2 - 40;
        dots(g, c.x + pad, by, bw, bh, gr.n, gr.sweet, '단맛', a); dots(g, c.x + pad * 2 + bw, by, bw, bh, gr.n, gr.umami, '감칠맛', a);
      });
      g.globalAlpha = 1;
    }
    const hit = (x, y) => cells.findIndex(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
    pick(0); ctx.onResize(layout);
    ctx.pointer({ move(x, y) { const i = hit(x, y); if (i >= 0) { auto = false; ctx.hintDone(); pick(i); } } });
    ctx.listen(ctx.root, 'keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { auto = false; pick((sel + (e.key === 'ArrowDown' ? 1 : groups.length - 1)) % groups.length); e.preventDefault(); } });
    ctx.loop(frame);
  },
});
