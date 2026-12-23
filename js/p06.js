/* 06 처음 보는 고래
   조작: 입력을 바꾸면 점들이 목록 그대로 센 점수에서 깨진 유전자를 뺀 점수로 옮겨 간다.
   점 하나가 한 종. 가로 자리는 그 종의 계통을 한 번도 보지 못한 모델이 매긴 점수다. */
APP.register({
  id: 'unseen', no: '06', title: ['처음 보는', '고래'], color: '#0F8F8F', ink: '#fff', layout: 'top',
  key() { return 'AUC ' + APP.D.v2.rigor.ml_logo.clean.Cetacea.auc_vs_land.toFixed(3); },
  mount(ctx) {
    const { S, D, fmt, esc, clamp } = ctx, ink = ctx.piece.ink || '#fff';
    const DIM = .38, MOVE = 700, TAU = 6.2832;
    const KEY = ['sA', 'sC'], SET = ['annotation', 'clean'];
    const num = v => typeof v === 'number' && isFinite(v);

    const F = S.filter(s => s.flagOK && num(s.sA) && num(s.sC)), N = F.length;
    if (!N) { ctx.claim('모델이 매긴 점수 자료가 없다.'); return; }
    // 점의 종류: 2 고래, 1 물범과 매너티, 0 그 밖의 종
    const kd = F.map(s => s.group === 'Cetacea' ? 2 : s.group === 'Pinnipedia' || s.group === 'Sirenia' ? 1 : 0);
    const cet = F.filter(s => s.group === 'Cetacea'), pin = F.filter(s => s.group === 'Pinnipedia'), land = F.filter(s => s.habitat === 'land');

    // 육상 종보다 위에 놓을 확률. 저장된 값이 없으면 점수에서 다시 센다.
    const ML = ((D.v2 || {}).rigor || {}).ml_logo || {};
    const rank = (pos, k) => { let n = 0; pos.forEach(p => land.forEach(q => { n += p[k] > q[k] ? 1 : p[k] === q[k] ? .5 : 0; })); return pos.length && land.length ? n / (pos.length * land.length) : NaN; };
    const auc = (g, pos) => KEY.map((k, m) => { const v = ((ML[SET[m]] || {})[g] || {}).auc_vs_land; return num(v) ? v : rank(pos, k); });
    const cetAuc = auc('Cetacea', cet), pinAuc = auc('Pinnipedia', pin);
    const f3 = v => num(v) ? fmt(v, 3) : '?';
    const ro = t => t + (/[036]$/.test(t) ? '으로' : '로');          // 숫자를 읽었을 때 받침이 있으면 '으로'

    // 문장은 조건을 확인한 뒤에만 쓴다.
    const knows = cetAuc[1] > .9, up = a => a[1] > a[0];
    const allAbove = cet.length > 0 && land.length > 0 && Math.min(...cet.map(s => s.sC)) > Math.max(...land.map(s => s.sC));
    const byNose = cet.length > 0 && land.length > 0 && Math.max(...cet.map(s => s.OR)) < Math.min(...land.map(s => s.OR));
    const nFam = Object.keys((ML.clean || {}).importances || {}).length;
    const fam = nFam ? (['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'][nFam] || nFam + '개') + ' 가족' : '여러 가족';
    ctx.claim(knows ? '처음 보는 고래를 컴퓨터가 맞혔다.' : '처음 보는 고래를 컴퓨터에게 물었다.');
    ctx.facts([
      `컴퓨터에게 감각 유전자 ${fam}의 개수만 알려 줬어요. 시험할 무리는 연습에서 통째로 뺐어요.`,
      up(cetAuc) && up(pinAuc)
        ? `깨진 유전자를 빼고 세면 고래는 ${f3(cetAuc[0])}에서 ${ro(f3(cetAuc[1]))}, 물범은 ${f3(pinAuc[0])}에서 ${ro(f3(pinAuc[1]))} 올라요.`
        : `고래를 육상 동물보다 위에 놓을 확률은 목록 그대로 세면 ${f3(cetAuc[0])}, 깨진 것을 빼고 세면 ${ro(f3(cetAuc[1]))} 나와요.`,
      knows ? (byNose ? '고래는 냄새 유전자 수 하나만으로도 갈려요. ' : '') + '다른 무리에서 배운 규칙이 고래에도 통한다는 뜻이에요.' : null,
    ]);
    ctx.hint('입력 바꾸기');

    /* 글자는 전부 DOM, 점과 축은 캔버스 */
    const chips = ctx.el('div', 'chips', '<button type="button" class="chip">목록 그대로 세기</button><button type="button" class="chip">깨진 것은 빼고 세기</button>');
    chips.style.cssText = 'position:absolute;left:0;top:0;max-width:100%;z-index:3';
    const btn = [...chips.children];
    btn.forEach(b => { b.style.outlineOffset = '-6px'; });           // 자판 초점 테두리가 그림 영역 밖으로 잘리지 않게 안쪽에 그린다
    const read = ctx.el('div', '', '<div class="big"></div><div><div class="cap">고래를 육상 종보다 위에 놓을 확률</div><div class="cap"></div></div>');
    const big = read.firstChild, cap2 = read.lastChild.lastChild;
    read.setAttribute('aria-live', 'polite');
    if (allAbove) cap2.textContent = `고래 ${fmt(cet.length)}종 전부가 육상 ${fmt(land.length)}종보다 위에 있다.`; else cap2.style.display = 'none';
    const axis = ctx.el('div', 'lab', '<span>0 육상 같다</span><span>수생 같다 1</span>');
    const mark = 'display:inline-block;border-radius:50%;margin-right:.4em;';
    const legend = ctx.el('div', 'lab',
      `<span><span style="${mark}width:.9em;height:.9em;vertical-align:-.1em;background:currentColor"></span>고래</span>` +
      `<span><span style="${mark}width:.9em;height:.9em;vertical-align:-.1em;border:2.5px solid currentColor"></span>물범과 매너티</span>` +
      `<span><span style="${mark}width:.5em;height:.5em;vertical-align:.1em;background:currentColor;opacity:${DIM}"></span>그 밖의 종</span>`);
    const info = ctx.el('div', 'cap');

    const cv = ctx.canvas();
    const X = new Float32Array(N), Y = new Float32Array(N);
    // 자리를 잡는 순서: 큰 점부터, 같은 종류 안에서는 점수가 낮은 종부터
    const ORD = KEY.map(k => F.map((_, i) => i).sort((a, b) => kd[b] - kd[a] || F[a][k] - F[b][k] || (F[a].sci < F[b].sci ? -1 : 1)));
    let mode = 0, pos = 0, from = 0, t0 = 0, hov = -1, L = null, dirty = true, auto = !ctx.reduced, alive = true;

    // 격자 한 칸이 작은 점 하나이고 큰 점은 가로세로 두 칸씩 쓴다. 세로는 반 칸 단위로 잰다.
    // 점수에 맞는 칸의 가운데 줄부터 채우고, 차 있으면 위아래로 쌓고, 높이 쌓이면 옆으로 제 너비만큼까지 비켜 선다.
    function pack(m, nC, M, c, xl, yc, force) {
      const key = KEY[m], rows = 2 * M, occ = new Uint8Array((nC + 1) * rows + 1), out = new Float32Array(2 * N);
      const at = i => clamp(F[i][key], 0, 1) * nC;
      const free = (j, t, cw, ch) => {
        if (t < -M || t + ch > M) return false;
        for (let a = 0; a < cw; a++) for (let b = 0; b < ch; b++) if (occ[(j + a) * rows + t + b + M]) return false;
        return true;
      };
      // 큰 점끼리는 두 칸 간격으로 줄을 맞춘다. 두 가지 줄 맞춤 가운데 점수에서 덜 벗어나는 쪽을 쓴다.
      let e0 = 0, e1 = 0;
      for (let i = 0; i < N; i++) if (kd[i]) { const v = at(i) - .5; e0 += (v - 2 * Math.round(v / 2)) ** 2; e1 += (v - 1 - 2 * Math.round((v - 1) / 2)) ** 2; }
      const ph = e1 < e0 ? 1 : 0;
      // 이 입력에서 고래의 점수가 그 밖의 종보다 모두 높으면 그림에서도 고래를 전부 그 오른쪽 칸에 세운다.
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < N; i++) { if (kd[i] === 2) lo = Math.min(lo, at(i)); else if (!kd[i]) hi = Math.max(hi, at(i)); }
      const wall = lo > hi && Math.round(hi) + 1 <= nC - 2 ? Math.round(hi) + 1 : 0;
      for (const i of ORD[m]) {
        const cw = kd[i] ? 2 : 1, ch = 2 * cw, jMax = nC + 1 - cw;
        const jLo = kd[i] === 2 ? wall : 0, jHi = !kd[i] && wall > 0 ? wall - 1 : jMax;
        let j0 = cw === 2 ? ph + 2 * Math.round((at(i) - .5 - ph) / 2) : Math.round(at(i));
        while (j0 > jHi) j0 -= cw; while (j0 < jLo) j0 += cw;
        let bj = j0, bt = -cw, best = Infinity;
        for (let q = 0; q < 3; q++) {                                // 제자리, 왼쪽, 오른쪽
          const n = q === 2 ? 1 : -q, j = j0 + n * cw, cx = 9 * n * n;
          if (j < jLo || j > jHi || cx >= best) continue;
          for (let k = 0; k <= rows; k += cw * cw) {
            const cost = cx + k * k / 4; if (cost >= best) break;
            const t = free(j, -cw - k, cw, ch) ? -cw - k : k && free(j, -cw + k, cw, ch) ? -cw + k : null;
            if (t === null) continue;
            best = cost; bj = j; bt = t; break;
          }
        }
        if (best === Infinity && !force) return null;
        if (best < Infinity) for (let a = 0; a < cw; a++) for (let b = 0; b < ch; b++) occ[(bj + a) * rows + bt + b + M] = 1;
        out[2 * i] = xl + (bj + (cw - 1) / 2) * c; out[2 * i + 1] = yc + (bt + cw) * c / 2;
      }
      return out;
    }

    function layout(w, h) {
      cv.fit();
      // 위: 버튼는 왼쪽, 숫자는 오른쪽. 낮고 넓으면 숫자 옆에 글을 두고, 버튼 옆에 못 들어가면 버튼 아래로 내린다.
      const tight = w < 430;
      chips.style.gap = tight ? '8px' : '';
      btn.forEach(b => { b.style.padding = tight ? '0 13px' : ''; });
      big.style.fontSize = clamp(Math.min(h * .25, w * .17), 44, 176) + 'px';
      const chH = chips.offsetHeight, room = w - chips.offsetWidth - 24;
      const setRead = (row, top, maxW, wrap) => {
        read.style.cssText = `position:absolute;right:0;top:${top}px;max-width:${maxW}px;display:flex;flex-direction:${row ? 'row' : 'column'};` +
          `align-items:${row ? 'center' : 'flex-end'};gap:0 18px;text-align:${row ? 'left' : 'right'};white-space:${wrap ? 'normal' : 'nowrap'};z-index:2;pointer-events:none`;
      };
      let headH;
      setRead(true, 0, 1e5, false);
      if (!(h < 480 && read.offsetWidth <= room)) setRead(false, 0, 1e5, false);
      if (read.offsetWidth <= room) headH = Math.max(chH, read.offsetHeight);
      else { setRead(false, chH + 6, w, true); headH = chH + 6 + read.offsetHeight; }

      // 아래: 축 이름, 그 밑에 고른 종과 범례. 좁으면 범례를 맨 아랫줄로 내린다.
      const base = 'position:absolute;pointer-events:none;';
      legend.style.cssText = base + 'right:0;bottom:0;display:flex;flex-wrap:wrap;gap:0 1.1em;white-space:nowrap;line-height:1.15';
      info.style.cssText = base + 'left:0;bottom:0;display:flex;gap:.55em;align-items:baseline;white-space:nowrap;min-height:1.35em;max-width:100%';
      const lgW = legend.offsetWidth, lgH = legend.offsetHeight, inH = info.offsetHeight, one = w - lgW >= 300;
      let botH = Math.max(inH, lgH);
      if (one) { legend.style.bottom = (inH - lgH) / 2 + 'px'; info.style.maxWidth = w - lgW - 20 + 'px'; }
      else { legend.style.right = 'auto'; legend.style.left = '0'; info.style.bottom = lgH + 4 + 'px'; botH = inH + 4 + lgH; }
      // 축 선은 아래 가운데에 뜨는 조작 안내보다 위에 둔다. 선 위에 얹히면 손잡이처럼 보인다.
      const axB = Math.max(botH + 4, 64 - 6 - axis.offsetHeight);
      axis.style.cssText = base + `left:0;right:0;bottom:${axB}px;display:flex;justify-content:space-between`;
      const yAx = h - axB - axis.offsetHeight - 6;

      // 가장 높이 쌓이는 줄이 위아래 여백 안에 들어가는 가장 큰 점 크기를 찾는다.
      const yBot = yAx - 9, yTop = Math.min(headH + 10, yBot - 24), yc = (yTop + yBot) / 2, half = (yBot - yTop) / 2, ww = Math.max(40, w - 6);
      let nC = Math.max(8, Math.ceil(ww / clamp(w / 46, 7, 14) - 1.68)), c, xl, A, C;
      for (; ;) {
        c = ww / (nC + 1.68); xl = 3 + .84 * c;
        const M = Math.max(0, Math.floor(half / (c / 2))), last = c < 3;
        A = pack(0, nC, M, c, xl, yc, last); C = A && pack(1, nC, M, c, xl, yc, last);
        if (C) break;
        nC = Math.ceil(nC * 1.04);
      }
      L = { w, h, r: Math.max(1.2, c * .36), R: Math.max(2.4, c * .86), x0: xl, x1: xl + nC * c, yAx, A, C };
      dirty = true;
    }

    function draw() {
      const g = cv.g, { w, h, r, R, x0, x1, yAx, A, C } = L, sw = clamp(R * .3, 2, 2.5);
      g.clearRect(0, 0, w, h); g.fillStyle = ink; g.strokeStyle = ink;
      g.fillRect(x0, yAx - 1, x1 - x0, 2); g.fillRect(x0 - 1, yAx - 7, 2, 8); g.fillRect(x1 - 1, yAx - 7, 2, 8);
      for (let i = 0; i < N; i++) { X[i] = A[2 * i] + (C[2 * i] - A[2 * i]) * pos; Y[i] = A[2 * i + 1] + (C[2 * i + 1] - A[2 * i + 1]) * pos; }
      const dots = (k, rad) => { g.beginPath(); for (let i = 0; i < N; i++) if (kd[i] === k) { g.moveTo(X[i] + rad, Y[i]); g.arc(X[i], Y[i], rad, 0, TAU); } };
      g.globalAlpha = DIM; dots(0, r); g.fill();
      g.globalAlpha = 1; g.lineWidth = sw; dots(1, R - sw / 2); g.stroke();
      for (let i = 0; i < N; i++) if (kd[i] === 2) APP.whale(g, X[i], Y[i], R * 1.45, 0);   // 고래는 고래 모양으로, 맨 위에
      if (hov >= 0) {                                               // 고른 점: 둘레를 비우고 고리를 두른다
        const x = X[hov], y = Y[hov], k = kd[hov], rad = k ? R : r;
        g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, rad + 7, 0, TAU); g.fill();
        g.globalCompositeOperation = 'source-over'; g.lineWidth = sw;
        g.beginPath(); g.arc(x, y, k === 1 ? R - sw / 2 : rad, 0, TAU); if (k === 1) g.stroke(); else g.fill();
        g.lineWidth = 3; g.beginPath(); g.arc(x, y, rad + 4.5, 0, TAU); g.stroke();
      }
    }

    function show() {
      if (hov < 0) { info.textContent = ''; return; }
      const s = F[hov];
      info.innerHTML = `<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${ctx.nameHTML(s)}</span>` +
        `<span class="dim" style="flex:none">${esc(s.groupKr || s.group || '')}</span><span style="flex:none">${fmt(s[KEY[mode]], 2)}</span>`;
    }

    function setMode(m) {
      mode = m; t0 = 0;
      btn.forEach((b, i) => b.setAttribute('aria-pressed', i === m ? 'true' : 'false'));
      big.textContent = f3(cetAuc[m]);
      cap2.style.visibility = m === 1 ? 'visible' : 'hidden';        // 자리는 늘 비워 둔다
      if (ctx.reduced) pos = m;
      show(); dirty = true;
    }

    function pick(x, y, tol) {
      if (!L) return;
      let b = -1, bd = tol;
      for (let i = 0; i < N; i++) { const d = Math.hypot(X[i] - x, Y[i] - y) - (kd[i] ? L.R : L.r); if (d < bd) { bd = d; b = i; } }
      if (b === hov) return;
      hov = b; show(); dirty = true;
    }

    setMode(ctx.reduced ? 1 : 0); pos = mode;
    ctx.onResize(layout);
    ctx.onCleanup(() => { alive = false; });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const s = ctx.size(); if (alive && s.w > 0 && s.h > 0) layout(s.w, s.h); });

    // 그림 영역이 포인터를 붙잡으면 click이 버튼에 닿지 않으므로 여기서 멈춘다.
    ctx.listen(chips, 'pointerdown', e => e.stopPropagation());
    btn.forEach((b, i) => ctx.listen(b, 'click', () => { auto = false; if (i !== mode) { ctx.hintDone(); setMode(i); } }));
    ctx.pointer({
      move(x, y, isDown, e) {
        const touch = !!e && e.pointerType !== 'mouse';
        pick(x, y, touch ? 24 : 14);
        if (touch && hov >= 0) ctx.hintDone();                       // 손가락으로 점을 짚으면 안내가 글을 가리지 않게 치운다
      },
      leave(e) { if (e && e.pointerType !== 'mouse') return; if (hov >= 0) { hov = -1; show(); dirty = true; } },
    });
    if (auto) ctx.timer(() => { if (auto) { auto = false; setMode(1); } }, 1600);   // 처음 한 번, 입력이 저절로 바뀐다

    ctx.loop(t => {
      if (!L) return;
      if (pos !== mode) {
        if (!t0) { t0 = t; from = pos; }
        const p = clamp((t - t0) / MOVE, 0, 1);
        pos = p >= 1 ? mode : from + (mode - from) * ctx.ease(p);
        dirty = true;
      }
      if (dirty || !ctx.reduced) { dirty = false; draw(); }
    });
  },
});
