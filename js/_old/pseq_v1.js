/* 깨진 자리
   조작: DNA를 잡고 옆으로 끈다. 가운데 틀(리보솜)이 코돈을 세 글자씩 읽어 아미노산을 잇는다.
   서열은 NCBI 기록 그대로다(scripts/15_fetch_sequences.py). 이중나선은 오른나사 방향, 한 바퀴에 10.5염기쌍. */
APP.register({
  id: 'seq', title: ['깨진', '자리'], color: '#17604A', ink: '#fff', layout: 'side',
  key() { const f = (APP.D.seq || {}).featured; return f ? f.stopBases + ' · ' + f.stopCodon + '번째' : ''; },
  mount(ctx) {
    const { D, fmt, clamp } = ctx, Q = D.seq, F = Q && Q.featured;
    if (!F || !F.seq) { ctx.claim('서열 자료가 없다.'); return; }
    let seq = F.seq, NB = seq.length, NC = Math.floor(NB / 3);
    const GENES = { broken: F, clean: Q.clean }; let which = 'broken', play = false;
    // 표준 유전 부호
    const B = 'TCAG', AA = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', code = {};
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) code[B[i] + B[j] + B[k]] = AA[i * 16 + j * 4 + k];
    let aa = [], stop = 0, full = 0, early = false;
    function load(k) {
      which = k; seq = GENES[k].seq; NB = seq.length; NC = Math.floor(NB / 3);
      aa = []; for (let c = 0; c < NC; c++) aa.push(code[seq.substr(c * 3, 3)] || '?');
      stop = aa.indexOf('*') + 1;                     // 처음 만나는 정지 코돈(1부터 셈)
      full = aa[NC - 1] === '*' ? NC - 1 : NC;        // 단백질 길이
      early = stop > 0 && stop < NC;
    }
    load('broken');
    const COMP = { A: 'T', T: 'A', G: 'C', C: 'G' }, COL = { A: '#FFD23F', T: '#FF7A66', G: '#F4F1EA', C: '#86D9FF' };

    ctx.claim(early && stop === F.stopCodon
      ? (Q.clean ? `닮은 유전자 두 개. 하나는 끝까지 읽히고, 하나는 ${fmt(stop)}번째에서 끊긴다.` : `돌고래의 이 후각 유전자는 ${fmt(stop)}번째 코돈에서 끊긴다.`)
      : '돌고래의 후각 유전자 서열을 직접 읽는다.');
    ctx.facts([
      early ? `원래 길이는 아미노산 ${fmt(full)}개다. NCBI는 정지 코돈 ${seq.substr((stop - 1) * 3, 3)} 한 자리를 고쳐 단백질 모델을 만들고 LOW QUALITY PROTEIN이라고 적었다.` : null,
      `큰돌고래에서 이 표시가 붙은 후각 유전자 ${fmt(Q.n)}개 가운데 ${fmt(Q.nStopGenes)}개에 중간 정지 코돈이, ${fmt(Q.nIndelGenes)}개에 틀이동이 있다.`,
      Q.clean ? `비교하는 멀쩡한 유전자는 같은 큰돌고래의 같은 10J 계열이다(${Q.clean.acc}). 정지 코돈이 맨 끝에 하나뿐이다.` : null,
      '서열에 적힌 사실이다. 세포 안에서 번역이 정말 여기서 멈추는지는 실험하지 않았다.',
    ]);
    ctx.hint('DNA를 잡고 끌기');

    const read = ctx.el('div', '', '<div class="big"></div><div class="cap"></div>');
    const big = read.firstChild, cap = read.lastChild;
    read.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none';
    const src = ctx.el('div', 'lab dim', `${ctx.esc(F.acc)} · ${ctx.esc(F.name)}`);
    src.style.cssText = 'position:absolute;right:0;bottom:0;pointer-events:none;text-align:right';
    const range = ctx.el('input', 'sr-range'); range.type = 'range'; range.min = 0; range.max = NC; range.step = 1;
    range.setAttribute('aria-label', '읽는 자리. 코돈 번호'); range.style.cssText = 'left:0;bottom:0;width:100%;height:30px;pointer-events:none';

    const cv = ctx.canvas(), TAU = Math.PI * 2, TURN = TAU / 10.5;
    let pos = 0, tpos = 0, vel = 0, drag = null, auto = !ctx.reduced, t0 = 0, spin = 0, shown = -1, mapY = 0, pitch = 16, cy = 0, A = 60, jump = false, lastX = 0;
    const SANS = '"Pretendard Variable", Pretendard, sans-serif', MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';

    function setRead() {
      const c = clamp(Math.floor(pos / 3), 0, NC), n = early ? Math.min(c, stop - 1) : Math.min(c, full);
      if (n === shown) return; shown = n; big.textContent = fmt(n);
      cap.innerHTML = !early && n >= full ? '개를 끝까지 읽었다 <span class="dim">· 정지 코돈이 맨 끝에 있다</span>' : early && c >= stop - 1 && n === stop - 1 ? `개에서 멈춘다 <span class="dim">· 원래 ${fmt(full)}개</span>` : `개째 아미노산 <span class="dim">· 전체 ${fmt(full)}개</span>`;
      range.value = c; range.setAttribute('aria-valuetext', `코돈 ${c}`);
    }
    function layout(w, h) {
      cv.fit(); const top = read.offsetHeight + 10; mapY = h - 58;
      pitch = clamp(w / 46, 15, 22); A = clamp((mapY - top) * .27, 34, 110); cy = top + (mapY - top) * .40;
    }
    function frame(t, dt) {
      const g = cv.g, w = cv.w, h = cv.h; if (!w) return;
      if (auto) { if (!t0) t0 = t; const u = clamp((t - t0 - 800) / 5200, 0, 1); tpos = ctx.ease(u) * ((early ? stop : NC * .4) * 3 - 1.5); if (u >= 1) auto = false; }
      else if (play) { const end = early ? stop * 3 - 1.5 : NB - 1.5; tpos = Math.min(end, tpos + dt * .09); if (tpos >= end) { play = false; if (early && chips) chips.children[1].classList.add('nudge'); } }
      else if (!drag) { tpos = clamp(tpos + vel, 0, NB); vel *= .93; }
      pos += (tpos - pos) * (drag || auto ? .35 : .2); spin += dt * .0006; setRead();
      g.clearRect(0, 0, w, h);
      const rx = w * .5, b0 = Math.max(0, Math.floor(pos - rx / pitch) - 1), b1 = Math.min(NB - 1, Math.ceil(pos + (w - rx) / pitch) + 1);
      const deadFrom = early ? stop * 3 : Infinity;   // 정지 코돈 뒤: 읽히지 않는 구간
      // 이중나선: 뒤에 있는 것부터 그린다
      const prim = [];
      for (let b = b0; b <= b1; b++) {
        const x = rx + (b + .5 - pos) * pitch, ph = b * TURN + spin, ph2 = ph + 2.25;
        const y1 = cy - A * Math.cos(ph), z1 = Math.sin(ph), y2 = cy - A * Math.cos(ph2), z2 = Math.sin(ph2);
        prim.push({ z: (z1 + z2) / 2 - .01, k: 0, x, y1, y2, z1, z2, b }, { z: z1, k: 1, x, y: y1, b, s: 0 }, { z: z2, k: 1, x, y: y2, b, s: 1 });
        const xn = x + pitch, pn = ph + TURN, pn2 = ph2 + TURN;      // 다음 염기까지 잇는 뼈대
        prim.push({ z: (z1 + Math.sin(pn)) / 2 - .02, k: 2, x, y: y1, xn, yn: cy - A * Math.cos(pn), b }, { z: (z2 + Math.sin(pn2)) / 2 - .02, k: 2, x, y: y2, xn, yn: cy - A * Math.cos(pn2), b });
      }
      prim.sort((a, c) => a.z - c.z);
      const r0 = pitch * .36;
      for (const p of prim) {
        const dead = p.b >= deadFrom, base = seq[p.b];
        if (p.k === 0) {                              // 염기쌍 가로대: 반은 이 염기, 반은 짝 염기
          const ym = (p.y1 + p.y2) / 2; g.lineWidth = pitch * .42; g.lineCap = 'butt';
          g.globalAlpha = (dead ? .28 : 1) * (.55 + .45 * (p.z + 1) / 2);
          g.strokeStyle = COL[base] || '#fff'; g.beginPath(); g.moveTo(p.x, p.y1); g.lineTo(p.x, ym); g.stroke();
          g.strokeStyle = COL[COMP[base]] || '#fff'; g.beginPath(); g.moveTo(p.x, ym); g.lineTo(p.x, p.y2); g.stroke();
        } else if (p.k === 2) {
          g.globalAlpha = (dead ? .3 : 1) * (p.z > 0 ? 1 : .5); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = r0 * (1.5 + .5 * p.z);
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.xn, p.yn); g.stroke();
        } else {                                      // 뼈대 구슬
          const r = r0 * (1 + .3 * p.z); g.globalAlpha = dead ? .3 : 1;
          g.fillStyle = p.z > 0 ? '#fff' : 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
        }
      }
      g.globalAlpha = 1;
      // 글자: 염기 줄과 아미노산 줄
      const ly = cy + A + pitch * 1.9; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 ' + Math.round(pitch * 1.05) + 'px ' + MONO;
      for (let b = b0; b <= b1; b++) { g.globalAlpha = b >= deadFrom ? .35 : 1; g.fillStyle = COL[seq[b]] || '#fff'; g.fillText(seq[b], rx + (b + .5 - pos) * pitch, ly); }
      const ay = ly + pitch * 1.9, cNow = Math.floor(pos / 3);
      for (let c = Math.floor(b0 / 3); c <= Math.floor(b1 / 3) && c < NC; c++) {
        const x = rx + (c * 3 + 1.5 - pos) * pitch, isStop = aa[c] === '*', dead = c * 3 >= deadFrom;
        g.globalAlpha = dead ? .35 : (c <= cNow ? 1 : .5);
        if (isStop) {
          g.fillStyle = '#FF7A66'; g.fillRect(x - pitch * 1.45, ay - pitch * .95, pitch * 2.9, pitch * 1.9);
          g.fillStyle = '#111214'; g.font = '800 ' + Math.round(pitch * 1.0) + 'px ' + SANS; g.fillText('정지', x, ay + 1);
        } else {
          g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(x - pitch * 1.38, ay - pitch * .9, pitch * 2.76, pitch * 1.8);
          g.fillStyle = '#fff'; g.font = '700 ' + Math.round(pitch * 1.1) + 'px ' + SANS; g.fillText(aa[c], x, ay + 1);
        }
        if (c % 10 === 9 || isStop) { g.globalAlpha = .8; g.fillStyle = '#fff'; g.font = '600 15px ' + SANS; g.fillText(String(c + 1), x, ay + pitch * 1.75); }
      }
      g.globalAlpha = 1;
      // 읽는 틀(리보솜): 가운데에 고정. 코돈 세 글자 너비.
      const fx = rx + (cNow * 3 - pos) * pitch, stuck = early && cNow >= stop - 1;
      g.strokeStyle = stuck ? '#FF7A66' : '#fff'; g.lineWidth = 3;
      g.beginPath(); if (g.roundRect) g.roundRect(fx - 4, cy - A - r0 * 2.2, pitch * 3 + 8, ay + pitch * .95 - (cy - A - r0 * 2.2) + 6, 10); else g.rect(fx - 4, cy - A - r0 * 2.2, pitch * 3 + 8, ay + pitch - cy + A + r0 * 2.2); g.stroke();
      // 유전자 전체: 지금 자리와 정지 코돈
      const mx = 0, mw = w, my = mapY + 24;
      g.globalAlpha = .35; g.fillStyle = '#fff'; g.fillRect(mx, my, mw, 6); g.globalAlpha = 1;
      if (early) { g.fillRect(mx, my, mw * (stop - 1) / NC, 6); g.fillStyle = '#FF7A66'; g.fillRect(mx + mw * (stop - 1) / NC - 2, my - 8, 5, 22); }
      else { g.fillRect(mx, my, mw * full / NC, 6); g.fillStyle = '#FF7A66'; g.fillRect(mx + mw - 5, my - 8, 5, 22); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(mx + mw * clamp(pos / NB, 0, 1), my + 3, 9, 0, TAU); g.fill();
      g.font = '600 15px ' + SANS; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText('유전자 처음', mx, my - 12);
      if (early) { g.textAlign = 'center'; g.fillStyle = '#FF9C8C'; g.fillText('정지 코돈', clamp(mx + mw * (stop - 1) / NC, 40, mw - 40), my - 14); }
      else { g.textAlign = 'right'; g.fillStyle = '#FF9C8C'; g.fillText('정지 코돈은 맨 끝', mw, my - 14); }
    }

    let chips = null;
    if (Q.clean) {
      chips = ctx.el('div', 'chips', '<button type="button" class="chip" aria-pressed="true">깨진 유전자</button><button type="button" class="chip" aria-pressed="false">멀쩡한 유전자</button><button type="button" class="chip">자동으로 읽기 ▶</button>');
      chips.style.cssText = 'position:absolute;right:0;top:0;z-index:3;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end';
      ctx.listen(chips, 'pointerdown', e => e.stopPropagation());
      const pick = k => {
        load(k); pos = tpos = 0; vel = 0; shown = -1; auto = false; play = true; range.max = NC;
        src.textContent = GENES[k].acc + ' · ' + GENES[k].name;
        chips.children[0].setAttribute('aria-pressed', k === 'broken'); chips.children[1].setAttribute('aria-pressed', k === 'clean'); chips.children[1].classList.remove('nudge');
        setRead();
      };
      ctx.listen(chips.children[0], 'click', () => pick('broken'));
      ctx.listen(chips.children[1], 'click', () => pick('clean'));
      ctx.listen(chips.children[2], 'click', () => { auto = false; if (tpos >= (early ? stop * 3 - 2 : NB - 2)) tpos = pos = 0; play = true; });
    }
    setRead(); ctx.onResize(layout);
    ctx.pointer({
      down(x, y) { auto = false; play = false; ctx.hintDone(); jump = y > mapY; drag = { x, p: tpos }; vel = 0; lastX = x; if (jump) tpos = clamp(x / cv.w, 0, 1) * NB; ctx.art.style.cursor = 'grabbing'; },
      move(x, y, isDown) {
        if (!isDown || !drag) return;
        if (jump) tpos = clamp(x / cv.w, 0, 1) * NB;
        else { tpos = clamp(drag.p - (x - drag.x) / pitch * 1.6, 0, NB); vel = -(x - lastX) / pitch * 1.6; lastX = x; }
      },
      up() { drag = null; ctx.art.style.cursor = 'grab'; },
    });
    ctx.art.style.cursor = 'grab';
    ctx.listen(ctx.art, 'wheel', e => { auto = false; ctx.hintDone(); tpos = clamp(tpos + (e.deltaY + e.deltaX) / 12, 0, NB); e.preventDefault(); }, { passive: false });
    ctx.listen(range, 'input', () => { auto = false; ctx.hintDone(); tpos = clamp(+range.value * 3 + 1.5, 0, NB); });
    if (ctx.reduced) tpos = pos = early ? stop * 3 - 1.5 : 0;
    ctx.loop(frame);
  },
});
