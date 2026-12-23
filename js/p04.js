/* 단맛을 모른다
   조작: 커서가 먹이다. 윗줄에서는 사탕(단맛), 아랫줄에서는 고기(감칠맛). 동물에게 가져가면 그 무리가 맛을 느끼는지 드러난다.
   점 하나가 한 종. 찬 점은 수용체 유전자 두 개가 모두 깨끗한 종. 단맛은 TAS1R2+TAS1R3, 감칠맛은 TAS1R1+TAS1R3. */
APP.register({
  id: 'taste', title: ['단맛을', '모른다'], color: '#F5B80C', ink: '#111214', layout: 'side',
  key() { const c = APP.flag(APP.G.cet); return c.filter(s => s.t1 && s.t1[1] === 'clean' && s.t1[2] === 'clean').length + ' / ' + c.length; },
  mount(ctx) {
    const { G, fmt, clamp } = ctx, ink = ctx.piece.ink, F = APP.flag, RED = '#C2261B';
    const ok = (s, a, b) => !!s.t1 && s.t1[a] === 'clean' && s.t1[b] === 'clean';
    const groups = [['고래', F(G.cet)], ['물범', F(G.pin)], ['매너티', F(G.sir)], ['고양이', F(G.felid)], ['개', F(G.canid)], ['소·사슴', F(G.landArt)]]
      .filter(g => g[1].length).map(([name, arr]) => ({ name, n: arr.length, k: [arr.filter(s => ok(s, 1, 2)).length, arr.filter(s => ok(s, 0, 2)).length] }));
    const by = n => groups.find(g => g.name === n), cet = by('고래'), pin = by('물범'), sir = by('매너티'), cat = by('고양이');
    ctx.claim(cet && !cet.k[0] && !cet.k[1]
      ? (pin && pin.k[0] <= 1 && pin.k[1] <= 1 ? '고래와 물범은 단맛도 감칠맛도 잃었다.' : '고래는 단맛도 감칠맛도 잃었다.')
      : '바다로 간 포유류의 맛 수용체를 세었다.');
    ctx.facts([
      '점 하나가 동물 한 종이에요. 맛을 느끼는 유전자 두 개가 모두 멀쩡해야 색이 채워져요.',
      cat && !cat.k[0] ? `고양이과 ${cat.n}종은 단맛만 없어요. 고기만 먹는 동물이에요.` : null,
      sir && sir.k[0] === sir.n ? '같은 바다에 살아도 풀을 씹어 먹는 매너티는 둘 다 그대로예요. 먹이를 통째로 삼키는 습성과 이어 보는 해석이 있어요(Jiang 등 2012).' : null,
    ]);
    ctx.hint('먹이를 동물에게 가져가기', 'tr');

    const read = ctx.el('div', '', '<div class="mid"></div><div class="cap"></div>');
    ctx.tip(read); const ROWC = ['#E8457A', '#2D6BE0'];
    let curImg = null;
    const cv = ctx.canvas(), TAU = Math.PI * 2, SANS = '"Pretendard Variable", Pretendard, sans-serif', NG = groups.length;
    const seen = new Float32Array(NG * 2), want = new Uint8Array(NG * 2), TASTE = ['단맛', '감칠맛'];
    let top = 0, cw = 0, rh = 0, mx = -99, my = -99, sx = -99, sy = -99, inside = false, auto = !ctx.reduced, t0 = 0, last = -1;
    function say(i) {
      if (i === last) return; last = i; const g = groups[i % NG], t = i < NG ? 0 : 1, k = g.k[t];
      read.firstChild.textContent = `${g.name} · ${TASTE[t]}`;
      read.lastChild.textContent = k === 0 ? `${fmt(g.n)}종 모두 깨졌어요` : k === g.n ? `${fmt(g.n)}종 모두 멀쩡해요` : `${fmt(g.n)}종 가운데 ${fmt(k)}종만 멀쩡해요`;
    }
    function layout(w, h) { cv.fit(); top = 6; cw = w / NG; rh = (h - top) / 2; }
    const cell = (x, y) => (y < top || x < 0 || x >= cv.w) ? -1 : Math.min(1, Math.floor((y - top) / rh)) * NG + Math.min(NG - 1, Math.floor(x / cw));
    function food(g, x, y, t, s) {            // 사탕 또는 고기
      g.save(); g.translate(x, y);
      if (!t) { g.fillStyle = RED; g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-s, 0); g.lineTo(-s * 1.9, -s * .7); g.lineTo(-s * 1.9, s * .7); g.closePath(); g.moveTo(s, 0); g.lineTo(s * 1.9, -s * .7); g.lineTo(s * 1.9, s * .7); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = s * .22; g.beginPath(); g.arc(0, 0, s * .5, .4, 3.4); g.stroke(); }
      else { g.fillStyle = '#8A3B1E'; g.beginPath(); g.ellipse(0, 0, s * 1.5, s, -.3, 0, TAU); g.fill(); g.fillStyle = '#F4E9D8'; g.beginPath(); g.arc(s * .35, -s * .1, s * .36, 0, TAU); g.fill(); }
      g.restore();
    }
    function frame(t) {
      const g = cv.g, w = cv.w, h = cv.h; if (!w) return;
      if (auto) { if (!t0) t0 = t; const i = Math.floor((t - t0 - 500) / 650); if (i >= 3) auto = false; else if (i >= 0) { mx = cw * (i + .5); my = top + rh * .55; inside = true; } }
      const c = inside ? cell(mx, my) : -1; if (c >= 0) { want[c] = 1; say(c); }
      sx += (mx - sx) * .3; sy += (my - sy) * .3;
      g.clearRect(0, 0, w, h);
      const phone = APP.phone?.matches, compact = phone && rh < 145;
      const label = (text, x, y) => phone ? g.fillText(text, x, y, Math.max(1, cw - 3)) : g.fillText(text, x, y);
      for (let r = 0; r < 2; r++) {
        g.globalAlpha = 1; g.fillStyle = ink; g.font = (compact ? '800 14px ' : '800 20px ') + SANS; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(TASTE[r], 0, top + r * rh + 4);
        g.globalAlpha = .25; g.fillRect(0, top + r * rh, w, 2);
        for (let i = 0; i < NG; i++) {
          const id = r * NG + i, gr = groups[i], x0 = i * cw, y0 = top + r * rh + (compact ? 21 : 34), k = gr.k[r];
          seen[id] += (want[id] - seen[id]) * .12; const v = seen[id];
          g.globalAlpha = 1; g.fillStyle = ink; g.textAlign = 'center'; g.font = '700 ' + Math.round(clamp(cw * .13, phone ? 12 : 16, 22)) + 'px ' + SANS; label(gr.name, x0 + cw / 2, y0);
          const cols = gr.n > 12 ? 6 : gr.n > 4 ? 4 : gr.n, rows = Math.ceil(gr.n / cols), d = phone ? Math.max(.5, Math.min((cw - 6) / Math.max(cols, 4), (rh - (compact ? 60 : 100)) / Math.max(rows, 3))) : Math.min((cw - 20) / Math.max(cols, 4), (rh - 100) / Math.max(rows, 3)), rr = d * .38;
          const gx = x0 + (cw - cols * d) / 2, gy = y0 + (compact ? 16 : 34);
          for (let j = 0; j < gr.n; j++) {
            const px = gx + (j % cols) * d + d / 2, py = gy + Math.floor(j / cols) * d + d / 2, on = j < k, a = clamp(v * (gr.n + 4) - j, 0, 1);
            g.lineWidth = Math.max(1.5, rr * .22); g.strokeStyle = ink; g.globalAlpha = .28 + .72 * a; g.beginPath(); g.arc(px, py, rr, 0, TAU); g.stroke();
            if (on && a > 0) { g.globalAlpha = a; g.fillStyle = ink; g.beginPath(); g.arc(px, py, rr * a, 0, TAU); g.fill(); g.globalAlpha = 1; APP.ball(g, px, py, rr * a); }
            else if (!on && a > .5) { g.globalAlpha = a; g.strokeStyle = RED; g.lineWidth = Math.max(2, rr * .3); g.beginPath(); g.moveTo(px - rr * .6, py - rr * .6); g.lineTo(px + rr * .6, py + rr * .6); g.stroke(); }
          }
          g.globalAlpha = v; g.fillStyle = k ? ink : RED; g.font = '800 ' + Math.round(clamp(cw * .12, phone ? 12 : 16, 21)) + 'px ' + SANS;
          label(k === 0 ? '못 느낀다' : k + ' / ' + gr.n, x0 + cw / 2, gy + rows * d + (compact ? 2 : 8));
          if (v < .5) { g.globalAlpha = .5 * (1 - v * 2); g.fillStyle = ink; g.font = (compact ? '800 16px ' : '800 34px ') + SANS; g.fillText('?', x0 + cw / 2, gy + rows * d + 4); }
        }
      }
      g.globalAlpha = 1;
      if (inside && sy > top - 30) {
        const tt = sy < top + rh ? 0 : 1, im = curImg && curImg[tt], sz = clamp(cw * .5, 56, 96);
        if (im && im.complete && im.naturalWidth) g.drawImage(im, sx - sz / 2, sy - sz / 2, sz, sz); else food(g, sx, sy - 6, tt, clamp(cw * .11, 13, 22));
      }
    }
    let armed = false; auto = false;
    cv.cv.style.opacity = '.3'; cv.cv.style.transition = 'opacity .4s';
    const gate = ctx.el('div', 'gate', '<button type="button">시작하기</button>');
    ctx.listen(gate, 'pointerdown', e => e.stopPropagation());
    ctx.listen(gate.firstChild, 'click', () => { armed = true; gate.remove(); cv.cv.style.opacity = '1'; });
    const again = ctx.el('button', 'chip', '다시 하기'); again.type = 'button'; again.style.cssText = 'position:absolute;right:0;bottom:0;z-index:3';
    ctx.listen(again, 'pointerdown', e => e.stopPropagation());
    ctx.listen(again, 'click', () => { if (ctx.restart) ctx.restart(); });
    curImg = ['cur_sweet', 'cur_umami'].map(n => { const im = new Image(); im.src = 'img/' + n + '.png'; return im; });
    say(0); read.firstChild.textContent = '먹이를 가져가 보세요'; read.lastChild.textContent = '윗줄은 사탕, 아랫줄은 고기'; last = -1; ctx.onResize(layout);
    ctx.pointer({ move(x, y, d, e) { if (!armed) return; auto = false; ctx.hintDone(); mx = x; my = y; inside = true; ctx.art.style.cursor = e && e.pointerType === 'mouse' ? 'none' : ''; }, leave() { inside = false; ctx.art.style.cursor = ''; } });
    ctx.loop(frame);
  },
});
