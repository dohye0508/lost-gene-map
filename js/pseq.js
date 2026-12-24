/* 깨진 자리
   조작: 리보솜이 마우스를 따라간다. 오른쪽으로 옮기면 mRNA를 세 글자씩 읽으며 아미노산을 잇고, 정지 코돈에서 두 조각으로 갈라진다.
   위는 DNA(유전자), 아래는 그것을 베낀 mRNA다. 서열은 NCBI 기록 그대로다(scripts/15_fetch_sequences.py).
   이중나선과 리보솜은 Blender로 그렸다(scripts/16_render_dna_blender.py). 가로대 색만 실제 서열에 맞춰 입힌다.
   리보솜과 운반 RNA의 모양, 사슬이 뻗는 방향은 알아보기 쉽게 단순화했다. */
APP.register({
  id: 'seq', title: ['깨진', '자리'], color: '#17604A', ink: '#fff', layout: 'side',
  key() { const f = (APP.D.seq || {}).featured; return f ? f.stopBases + ' · ' + f.stopCodon + '번째' : ''; },
  mount(ctx) {
    const { D, fmt, clamp } = ctx, Q = D.seq, F = Q && Q.featured;
    if (!F || !F.seq) { ctx.claim('서열 자료가 없다.'); return; }
    const B = 'TCAG', AA = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', code = {};   // 표준 유전 부호
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) code[B[i] + B[j] + B[k]] = AA[i * 16 + j * 4 + k];
    const GENES = { broken: F, clean: Q.clean };
    let seq = '', NB = 0, NC = 0, aa = [], stop = 0, full = 0, early = false, which = 'broken';
    function load(k) {
      which = k; seq = GENES[k].seq; NB = seq.length; NC = Math.floor(NB / 3);
      aa = []; for (let c = 0; c < NC; c++) aa.push(code[seq.substr(c * 3, 3)] || '?');
      stop = aa.indexOf('*') + 1;                     // 처음 만나는 정지 코돈(1부터 셈)
      full = aa[NC - 1] === '*' ? NC - 1 : NC;        // 단백질 길이
      early = stop > 0 && stop < NC;
    }
    load('broken');
    const COMP = { A: 'T', T: 'A', G: 'C', C: 'G' }, COL = { A: '#FFD23F', T: '#FF7A66', G: '#F4F1EA', C: '#86D9FF' };

    ctx.claim('깨진 유전자는 중간에서 끊긴다.');
    ctx.facts([
      `큰돌고래의 깨진 후각 유전자 ${fmt(Q.n)}개 가운데 ${fmt(Q.nStopGenes)}개가 이렇게 중간에서 끊겨요.`,
      '서열은 NCBI 기록 그대로예요. 리보솜 모양은 단순하게 그렸어요.',
    ]);
    const NAME = { A: ['Ala', '알라닌'], R: ['Arg', '아르지닌'], N: ['Asn', '아스파라진'], D: ['Asp', '아스파트산'], C: ['Cys', '시스테인'], Q: ['Gln', '글루타민'], E: ['Glu', '글루탐산'], G: ['Gly', '글라이신'], H: ['His', '히스티딘'], I: ['Ile', '아이소류신'],
      L: ['Leu', '류신'], K: ['Lys', '라이신'], M: ['Met', '메싸이오닌'], F: ['Phe', '페닐알라닌'], P: ['Pro', '프롤린'], S: ['Ser', '세린'], T: ['Thr', '트레오닌'], W: ['Trp', '트립토판'], Y: ['Tyr', '타이로신'], V: ['Val', '발린'] };
    // 구슬 색은 아미노산의 성질: 물을 싫어함, 물을 좋아함, 산성, 염기성
    const KIND = a => 'AVLIMFWPG'.includes(a) ? '#FFD23F' : 'DE'.includes(a) ? '#FF7A66' : 'KRH'.includes(a) ? '#C3B3FF' : '#86D9FF';
    ctx.hint(APP.phone?.matches ? '오른쪽으로 밀기' : '마우스를 오른쪽으로 옮기기');

    const read = ctx.el('div', '', '<div class="big"></div><div class="cap"></div>');
    const big = read.firstChild, cap = read.lastChild;
    read.style.cssText = 'position:absolute;left:0;top:0;z-index:2;pointer-events:none';
    const src = ctx.el('div', 'lab dim', ctx.esc(F.acc));
    src.style.cssText = 'position:absolute;right:0;top:44px;pointer-events:none;text-align:right;opacity:.6';
    const range = ctx.el('input', 'sr-range'); range.type = 'range'; range.min = 0; range.max = NC; range.step = 1;
    range.setAttribute('aria-label', '리보솜 자리. 코돈 번호'); range.style.cssText = 'left:0;bottom:0;width:100%;height:30px;pointer-events:none';

    const IM = {}; ['dna_rung', 'dna_back', 'ribo_large', 'ribo_small'].forEach(n => { const im = new Image(); im.src = 'img/b3d/' + n + '.png'; IM[n] = im; });
    const ok = im => im.complete && im.naturalWidth > 0;
    const cv = ctx.canvas(), oc = document.createElement('canvas'), og = oc.getContext('2d');
    const TAU = Math.PI * 2, TURN = TAU / 10.5, OFF = 2.25, TILE = 21;
    const SANS = '"Pretendard Variable", Pretendard, sans-serif', MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
    let p = 18, sh = 144, S = 160, yD = 0, yM = 0, yA = 0, mapY = 0, rx = 0, lo = 0, hi = 0, lim = 0;
    let pos = 0, tpos = 0, rb = 1.5, mx = 0, inside = false, auto = !ctx.reduced, t0 = 0, rel = 0, shown = -1, lastC = 0, jump = false, down = false;
    const fly = [];                                   // 들어오는 운반 RNA

    function limits() {
      lim = (early ? stop : NC) * 3 - 1.5;            // 리보솜이 갈 수 있는 끝: 첫 정지 코돈의 가운데
      lo = rx / p - 2.5; hi = Math.max(lo, Math.min(NB - rx / p + 2.5, lim + rx / p * .45));
    }
    function layout(w, h) {
      cv.fit(); const short = APP.phone?.matches && h < 350;
      const top = short ? 69 : Math.max(read.offsetTop + read.offsetHeight, 100) + 34; mapY = h - 40; rx = w / 2;
      p = APP.phone?.matches ? clamp(Math.min(w / 19, (mapY - top) / 22), 3, 21)
        : clamp(Math.min(w / 40, (mapY - top) / 18.2), 9, 24); sh = 8 * p; S = 9 * p;
      yD = top + sh / 2; yM = yD + sh / 2 + .66 * S; yA = yM + .36 * S + p * 2.1;
      oc.width = Math.round(w * cv.dpr); oc.height = Math.round(sh * cv.dpr);
      limits(); tpos = clamp(tpos, lo, hi); if (!pos) pos = tpos = lo;
    }
    function setRead(n, done) {
      const key = n * 2 + (done ? 1 : 0); if (key === shown) return; shown = key; big.textContent = fmt(n); if (!ctx.root.classList.contains('pi-live') && APP.sfx && n > (setRead.n || 0)) APP.sfx.soft([12, 14, 16, 19, 21][n % 5]); setRead.n = n;   // 아미노산이 하나 붙을 때마다 작은 소리
      cap.innerHTML = done ? (early ? `칸에서 끊겼다 <span class="dim">· 원래 ${fmt(full)}칸</span>` : '칸을 끝까지 읽었다') : `<span class="dim">전체 ${fmt(full)}칸 가운데</span>`;
      range.value = n; range.setAttribute('aria-valuetext', `코돈 ${n}`);
    }
    const X = b => rx + (b + .5 - pos) * p;

    function frame(t, dt) {
      const g = cv.g, w = cv.w, h = cv.h; if (!w) return;
      if (auto) { if (!t0) t0 = t; const u = clamp((t - t0 - 700) / 4200, 0, 1); mx = w * (.16 + .7 * ctx.ease(u)); inside = true; }
      if (inside && !jump) {                           // 가장자리에 가면 화면이 따라 흐른다
        const e = (mx - w * .68) / (w * .32), e2 = (w * .3 - mx) / (w * .3);
        if (e > 0) tpos += e * dt * .075; else if (e2 > 0) tpos -= e2 * dt * .075;
      }
      tpos = clamp(tpos, lo, hi); pos += (tpos - pos) * .18;
      const rbT = clamp(inside ? pos + (mx - rx) / p : rb, 1.5, lim); rb += (rbT - rb) * .3;
      const cR = Math.floor(rb / 3), atStop = rb >= lim - .5, endAA = early ? stop - 1 : full, n = clamp(cR, 0, endAA);
      rel = clamp(rel + (atStop ? dt : -dt) / 520, 0, 1);
      if (cR > lastC && !atStop && !ctx.reduced) fly.push({ t0: t, c: cR }); lastC = cR;
      setRead(n, atStop);
      if (atStop && early && chips) chips.children[1].classList.add('nudge');
      g.clearRect(0, 0, w, h);
      const b0 = Math.max(0, Math.floor(pos - rx / p) - 1), b1 = Math.min(NB - 1, Math.ceil(pos + (w - rx) / p) + 1);
      const gx0 = X(0) - p / 2, gx1 = X(NB - 1) + p / 2, deadB = early ? stop * 3 : Infinity, deadX = early ? X(deadB) - p / 2 : Infinity;
      const dpr = cv.dpr, Rp = p / .34, tw = TILE * p, k0 = Math.floor(b0 / TILE), k1 = Math.floor(b1 / TILE);

      // ---- DNA: Blender로 그린 이중나선. 가로대에 실제 서열의 색을 입힌다.
      if (ok(IM.dna_rung) && ok(IM.dna_back)) {
        og.setTransform(dpr, 0, 0, dpr, 0, 0); og.globalCompositeOperation = 'source-over'; og.clearRect(0, 0, w, sh);
        const tiles = im => { for (let k = k0; k <= k1; k++) og.drawImage(im, rx + (k * TILE - pos) * p, 0, tw, sh); };
        tiles(IM.dna_rung); og.globalCompositeOperation = 'source-atop';
        for (let b = b0; b <= b1; b++) {
          const x = X(b) - p / 2, y1 = sh / 2 - Rp * Math.cos(b * TURN), y2 = sh / 2 - Rp * Math.cos(b * TURN + OFF), ym = (y1 + y2) / 2;
          og.fillStyle = COL[seq[b]] || '#fff'; if (y1 < ym) og.fillRect(x, 0, p, ym); else og.fillRect(x, ym, p, sh - ym);
          og.fillStyle = COL[COMP[seq[b]]] || '#fff'; if (y2 < ym) og.fillRect(x, 0, p, ym); else og.fillRect(x, ym, p, sh - ym);
        }
        og.globalCompositeOperation = 'multiply'; tiles(IM.dna_rung);          // 색 위에 음영을 다시 얹는다
        const part = (xa, xb, al) => {
          if (xb <= xa) return; g.save(); g.beginPath(); g.rect(xa, yD - sh / 2 - 2, xb - xa, sh + 4); g.clip(); g.globalAlpha = al;
          g.drawImage(oc, 0, 0, oc.width, oc.height, 0, yD - sh / 2, w, sh);
          for (let k = k0; k <= k1; k++) g.drawImage(IM.dna_back, rx + (k * TILE - pos) * p, yD - sh / 2, tw, sh);
          g.restore();
        };
        part(Math.max(0, gx0), Math.min(w, gx1, deadX), 1); part(Math.max(0, deadX), Math.min(w, gx1), .28);
      }
      // ---- mRNA: 한 가닥. 글자 대신 색 막대만 둔다.
      const mh = p * .5;
      for (let b = b0; b <= b1; b++) {
        const x = X(b); g.globalAlpha = b >= deadB ? .28 : 1; g.fillStyle = COL[seq[b]] || '#fff';
        g.beginPath(); if (g.roundRect) g.roundRect(x - p * .38, yM - mh, p * .76, mh * 2, p * .2); else g.rect(x - p * .38, yM - mh, p * .76, mh * 2); g.fill();
      }
      g.globalAlpha = 1;
      if (early || b1 >= NB - 3) {                    // 정지 코돈 자리: 붉은 팔각형
        const sx = X(((early ? stop : NC) - 1) * 3 + 1), r8 = p * 1.25;
        if (sx > -r8 && sx < w + r8) { g.fillStyle = '#FF5A4D'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(sx + Math.cos(a) * r8, yM + Math.sin(a) * r8); } g.closePath(); g.fill();
          g.fillStyle = '#fff'; g.font = '800 ' + Math.round(p * .78) + 'px ' + SANS; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('정지', sx, yM + 1); }
      }
      // ---- 아미노산 사슬: 구슬 색은 성질. 리보솜에서 나와 뒤로 늘어진다.
      const xr = X(rb), br = p * .52, d = br * 1.72, ex = xr - .34 * S - rel * 26, ey = yM - .5 * S - rel * 22, K = Math.max(3, Math.floor((ex - 70) / d));
      const vis = Math.min(n, K), by = i => ey + Math.sin(i * .7 + t * .003) * br * .7;
      g.lineWidth = br * .55; g.strokeStyle = 'rgba(255,255,255,.5)'; g.beginPath();
      for (let i = 0; i < vis; i++) { if (i) g.lineTo(ex - i * d, by(i)); else g.moveTo(ex, by(0)); } g.stroke();
      for (let i = vis - 1; i >= 0; i--) {
        const x = ex - i * d, y = by(i), a1 = aa[n - 1 - i];
        g.fillStyle = KIND(a1); g.beginPath(); g.arc(x, y, br, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(x - br * .3, y - br * .32, br * .3, 0, TAU); g.fill();
      }
      if (n > K) {                                    // 화면에 다 못 그린 앞쪽은 접힌 덩어리로
        const m = Math.min(70, n - K);
        for (let i = 0; i < m; i++) { const a = i * 2.4 + t * .0006, r = br * .95 * Math.sqrt(i); g.fillStyle = KIND(aa[n - K - 1 - i] || 'S'); g.beginPath(); g.arc(34 + Math.cos(a) * r, ey + Math.sin(a) * r, br * .7, 0, TAU); g.fill(); }
      }
      // ---- 지금 읽는 코돈과 붙이는 아미노산: 리보솜 아래 한 줄
      if (!atStop && cR < NC) {
        const cd = seq.substr(cR * 3, 3).replace(/T/g, 'U'), a1 = aa[cR], nm = NAME[a1], fs = Math.round(p * 1.15), cy2 = yA;
        g.font = '800 ' + fs + 'px ' + MONO; g.textBaseline = 'middle'; g.textAlign = 'center';
        const cw = fs * .72, xl = clamp(xr, cw * 4, w - cw * 10); for (let i = 0; i < 3; i++) { g.fillStyle = COL[seq[cR * 3 + i]] || '#fff'; g.fillText(cd[i], xl - cw * 3.4 + i * cw, cy2); }
        g.fillStyle = '#fff'; g.globalAlpha = .7; g.fillText('→', xl - cw * .6, cy2); g.globalAlpha = 1;
        g.fillStyle = a1 === '*' ? '#FF5A4D' : KIND(a1); g.beginPath(); g.arc(xl + cw * .7, cy2, br, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.font = '800 ' + fs + 'px ' + SANS; g.textAlign = 'left'; g.fillText(a1 === '*' ? '정지' : nm ? nm[1] : a1, xl + cw * .7 + br + 6, cy2 + 1);
      }
      // ---- 운반 RNA: 아미노산을 하나씩 들고 들어온다
      for (let i = fly.length - 1; i >= 0; i--) {
        const f = fly[i], u = (t - f.t0) / 420; if (u >= 1) { fly.splice(i, 1); continue; }
        const e = 1 - (1 - u) * (1 - u), x = xr + (1 - e) * S * .55, y = yM - .05 * S + (1 - e) * S * .5;
        g.globalAlpha = u < .8 ? 1 : (1 - u) * 5; g.strokeStyle = '#86D9FF'; g.lineWidth = p * .3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y + p * 1.2); g.lineTo(x, y); g.lineTo(x - p * .7, y); g.stroke();
        g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(x - p * .7, y - br, br, 0, TAU); g.fill(); g.globalAlpha = 1;
      }
      // ---- 리보솜: 작은 소단위는 mRNA 아래, 큰 소단위는 위. 정지 코돈에서 갈라진다.
      const bob = ctx.reduced ? 0 : Math.sin(t * .004) * 2;
      const put = (im, cx, cy, rot) => { if (!ok(im)) return; g.save(); g.translate(cx, cy); g.rotate(rot); g.drawImage(im, -S / 2, -S / 2, S, S); g.restore(); };
      put(IM.ribo_small, xr + rel * S * .12, yM + .17 * S + rel * S * .42 + bob, rel * .25);
      put(IM.ribo_large, xr - rel * S * .16, yM - .30 * S - rel * S * .5 - bob, -rel * .35);
      if (!ok(IM.ribo_large)) { g.strokeStyle = atStop ? '#FF7A66' : '#fff'; g.lineWidth = 3; g.strokeRect(xr - p * 1.6, yM - p * 3, p * 3.2, p * 4.4); }
      if (rel > .05) {                                // 멈춘 자리 알림: 리보솜을 그린 뒤 옆에 띄운다
        const msg = early ? `${fmt(n)}칸에서 끊겼다` : `${fmt(n)}칸 완성`, fs = Math.round(p * 1.35);
        g.font = '800 ' + fs + 'px ' + SANS; const tw2 = g.measureText(msg).width + fs * 1.4, lx = xr - S * .95 - tw2 / 2 > 8 ? xr - S * .95 : xr + S * 1.05, cx2 = clamp(lx, tw2 / 2 + 8, w - tw2 / 2 - 8), cy3 = yA + p * .4 - (1 - rel) * 14;
        g.globalAlpha = rel; g.fillStyle = early ? '#FF5A4D' : '#FFD23F'; g.beginPath(); if (g.roundRect) g.roundRect(cx2 - tw2 / 2, cy3 - fs, tw2, fs * 2, fs); else g.rect(cx2 - tw2 / 2, cy3 - fs, tw2, fs * 2); g.fill();
        g.fillStyle = early ? '#fff' : '#111214'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(msg, cx2, cy3 + 1); g.globalAlpha = 1;
      }
      // ---- 유전자 전체: 지금 자리와 정지 코돈
      const my = mapY + 14, sx2 = early ? w * (stop - 1) / NC : w - 4;
      g.globalAlpha = .3; g.fillStyle = '#fff'; g.fillRect(0, my, w, 5); g.globalAlpha = 1; g.fillRect(0, my, sx2, 5);
      g.fillStyle = '#FF5A4D'; g.fillRect(sx2 - 2, my - 7, 5, 19);
      g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(w * clamp(rb / NB, 0, 1), my + 2.5, 8, 0, TAU); g.fill();
    }

    let chips = null;
    const pick = k => {
      load(k); limits(); pos = tpos = lo; rb = 1.5; rel = 0; shown = -1; lastC = 0; fly.length = 0; range.max = NC;
      src.textContent = GENES[k].acc;
      if (chips) { chips.children[0].setAttribute('aria-pressed', k === 'broken'); chips.children[1].setAttribute('aria-pressed', k === 'clean'); chips.children[1].classList.remove('nudge'); }
    };
    if (Q.clean) {
      chips = ctx.el('div', 'chips', '<button type="button" class="chip" aria-pressed="true">깨진 유전자</button><button type="button" class="chip" aria-pressed="false">멀쩡한 유전자</button>');
      chips.style.cssText = 'position:absolute;right:0;top:0;z-index:3;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end';
      ctx.listen(chips, 'pointerdown', e => e.stopPropagation());
      ctx.listen(chips, 'pointermove', e => e.stopPropagation());
      ctx.listen(chips.children[0], 'click', () => pick('broken'));
      ctx.listen(chips.children[1], 'click', () => pick('clean'));
    }
    ctx.onResize(layout);
    ctx.pointer({
      down(x, y) { down = true; jump = y > mapY; if (jump) { tpos = clamp(x / cv.w * NB, lo, hi); } },
      move(x, y, isDown) {
        if (auto) { auto = false; ctx.hintDone(); }
        if (isDown && jump) { tpos = clamp(x / cv.w * NB, lo, hi); mx = rx; inside = true; return; }
        mx = x; inside = true;
      },
      up() { down = false; jump = false; },
      leave() { if (!auto) inside = false; },
    });
    ctx.listen(ctx.art, 'wheel', e => { auto = false; ctx.hintDone(); tpos = clamp(tpos + (e.deltaY + e.deltaX) / 12, lo, hi); e.preventDefault(); }, { passive: false });
    ctx.listen(range, 'input', () => { auto = false; ctx.hintDone(); tpos = clamp(+range.value * 3 + 1.5, lo, hi); mx = rx; inside = true; });
    ctx.loop(frame);
  },
});
