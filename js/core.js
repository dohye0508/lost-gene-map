/* 공용 도구. 작품 파일(p01.js ~ p07.js)은 APP.register()로 자신을 등록하고,
   mount(ctx)에서 받은 ctx만 써서 그린다. 등록한 리스너와 타이머는 ctx가 대신 치운다. */
(function () {
  'use strict';
  const D = window.DATA;
  const APP = window.APP = {
    D, S: D.species, pieces: [],
    register(p) { this.pieces.push(p); },
    // 사는 곳 세 가지의 색. 사이트 전체에서 같은 뜻으로만 쓴다.
    COL: { land: '#B5541C', semi: '#1F8A70', full: '#0B5CAD' },
    HAB: { land: '육상', semi: '반수생', full: '완전 수생' },
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };

  APP.fmt = (n, d = 0) => Number(n).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  APP.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  APP.med = a => { const v = a.slice().sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : NaN; };
  // 한국어 이름이 없는 종은 학명을 기울여 쓴다.
  APP.nameHTML = s => s.kr ? APP.esc(s.kr) : '<i>' + APP.esc(s.sci) + '</i>';
  APP.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  APP.ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  // 자주 쓰는 종 묶음. flagOK는 NCBI RefSeq가 주석해 품질 표시가 있는 유전체(251종)다.
  const S = D.species;
  APP.G = {
    cet: S.filter(s => s.group === 'Cetacea'),
    pin: S.filter(s => s.group === 'Pinnipedia'),
    sir: S.filter(s => s.group === 'Sirenia'),
    eleph: S.filter(s => s.group === 'Proboscidea'),
    landArt: S.filter(s => s.group === 'Artiodactyla' && s.habitat === 'land'),
    landCarn: S.filter(s => s.group === 'Carnivora' && s.habitat === 'land'),
    felid: S.filter(s => s.family === 'Felidae'),
    canid: S.filter(s => s.family === 'Canidae'),
    land: S.filter(s => s.habitat === 'land'),
  };
  APP.flag = arr => arr.filter(s => s.flagOK);

  // 고래 한 마리(오른쪽을 본다). s는 몸길이의 절반.
  const WH = []; for (let i = 0; i < 12; i++) { const im = new Image(); im.src = 'img/b3d/whale_' + String(i).padStart(2, '0') + '.png'; WH.push(im); }
  APP.tile = new Image(); APP.tile.src = 'img/b3d/tile.png';
  const mk = n => { const im = new Image(); im.src = 'img/b3d/' + n + '.png'; return im; }, okI = im => im.complete && im.naturalWidth;
  const BALL = mk('ball'), CELL = mk('cell'), SPL = [0, 1, 2].map(v => Array.from({ length: 15 }, (_, i) => mk('splash_' + v + '_' + String(i).padStart(2, '0'))));
  // Blender로 그린 음영을 이미 칠한 색 위에 곱한다: 납작한 원이 공으로, 네모가 도톰한 칸으로 보인다.
  APP.ball = (g, x, y, r) => { if (!okI(BALL) || r < 2.5) return; const op = g.globalCompositeOperation; g.globalCompositeOperation = 'multiply'; g.drawImage(BALL, x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = op; };
  APP.cell = (g, x, y, w, h) => { if (!okI(CELL)) return; const op = g.globalCompositeOperation; g.globalCompositeOperation = 'multiply'; g.drawImage(CELL, x, y, w, h); g.globalCompositeOperation = op; };
  APP.splash = (g, x, y, s, u, sd) => { const im = SPL[(sd || 0) % 3][Math.min(14, Math.floor(u * 15))]; if (!okI(im)) return; g.save(); g.translate(x, y); g.scale((sd || 0) & 4 ? -1 : 1, 1); g.drawImage(im, -s / 2, -s * .705, s, s); g.restore(); };   // u: 0..1
  APP.whale = (g, x, y, s, a) => {
    const t3 = APP.reduced ? 0 : performance.now() * .012 + x * .07 + y * .05, im = WH[Math.floor(t3) % 12];
    if (im.complete && im.naturalWidth) {            // Blender로 그린 고래. 꼬리 젓는 12장을 돌려 쓴다.
      g.save(); g.translate(x, y + Math.sin(t3 * .26) * s * .1); g.rotate(a || 0); g.drawImage(im, -1.45 * s, -.72 * s, 2.9 * s, 1.45 * s); g.restore(); return;
    }
    const ph = APP.reduced ? 0 : performance.now() * .006 + x * .05 + y * .03, wg = Math.sin(ph) * .2;   // 꼬리를 흔들며 살짝 오르내린다
    g.save(); g.translate(x, y + Math.sin(ph * .5) * s * .12); g.rotate(a || 0); g.scale(s, s); g.beginPath();
    g.moveTo(1, .05); g.bezierCurveTo(.9, -.55, -.2, -.6, -.75, -.12 + wg * .4); g.lineTo(-1.15, -.5 + wg); g.lineTo(-1.05, wg); g.lineTo(-1.15, .42 + wg); g.lineTo(-.75, .1 + wg * .4);
    g.bezierCurveTo(-.3, .5, .7, .5, 1, .05); g.closePath(); g.fill(); g.restore();
  };

  APP.makeCtx = function (root, piece) {
    const cleanups = [];
    const art = root.querySelector('.p-art');
    let hintGone = null;
    const ctx = {
      tip(el) {                                       // 마우스를 따라다니는 작은 설명 상자
        el.classList.add('tipbox'); el.style.cssText = 'position:absolute;left:0;top:0;z-index:5;pointer-events:none;opacity:0';
        ctx.listen(art, 'pointermove', e => { const r = art.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight; let x = e.clientX - r.left + 22, y = e.clientY - r.top + 26; if (x + w > r.width) x = e.clientX - r.left - w - 16; if (y + h > r.height) y = e.clientY - r.top - h - 16; el.style.transform = `translate(${Math.max(0, x)}px,${Math.max(0, y)}px)`; el.style.opacity = 1; });
        ctx.listen(art, 'pointerleave', () => { el.style.opacity = 0; });
      },
      APP, D, S, G: APP.G, root, art, piece,
      reduced: APP.reduced,
      fmt: APP.fmt, esc: APP.esc, med: APP.med, nameHTML: APP.nameHTML, clamp: APP.clamp, ease: APP.ease,

      /* 왼쪽 글 */
      claim(html) { root.querySelector('.p-claim').innerHTML = html; },
      facts(list) { root.querySelector('.p-facts').innerHTML = list.filter(Boolean).map(t => '<li>' + t + '</li>').join(''); },

      /* 조작 안내. 두세 낱말만. 마우스를 따라다니다가 hintDone() 뒤에 사라진다. */
      hint(text, where) {          // where: 'tr'이면 처음 자리가 오른쪽 위, 없으면 아래 가운데
        const pill = document.createElement('div');
        pill.className = 'p-pill' + (where ? ' ' + where : ''); pill.textContent = text; art.appendChild(pill);
        let gone = false;
        ctx.listen(art, 'pointermove', e => {
          if (gone || e.pointerType !== 'mouse') return;
          const r = art.getBoundingClientRect();
          const x = APP.clamp(e.clientX - r.left + 18, 4, r.width - pill.offsetWidth - 4);
          const y = APP.clamp(e.clientY - r.top + 20, 4, r.height - pill.offsetHeight - 4);
          pill.style.setProperty('--px', x + 'px'); pill.style.setProperty('--py', y + 'px');
          pill.classList.add('follow');
        });
        hintGone = () => { if (gone) return; gone = true; ctx.timer(() => pill.classList.add('gone'), 1600); };
      },
      hintDone() { if (hintGone) hintGone(); },

      /* 치우기 */
      onCleanup(fn) { cleanups.push(fn); },
      listen(target, type, fn, opts) { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); },
      timer(fn, ms) { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id; },
      loop(fn) {
        let id = 0, alive = true, last = performance.now();
        const tick = t => { if (!alive) return; const dt = Math.min(50, t - last); last = t; fn(t, dt); id = requestAnimationFrame(tick); };
        id = requestAnimationFrame(tick);
        const stop = () => { alive = false; cancelAnimationFrame(id); };
        cleanups.push(stop); return stop;
      },

      /* 그림 영역 */
      size() { const r = art.getBoundingClientRect(); return { w: r.width, h: r.height }; },
      onResize(fn) {
        const ro = new ResizeObserver(() => { const s = ctx.size(); if (s.w > 0 && s.h > 0) fn(s.w, s.h); });
        ro.observe(art); cleanups.push(() => ro.disconnect());
      },
      el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; art.appendChild(e); return e; },
      /* 큰 숫자가 바뀔 때마다 톡 튄다 */
      tickOn() {
        let last = 0;
        const mo = new MutationObserver(ms => {
          const now = performance.now(); if (now - last < 140) return; last = now;
          for (const m of ms) { const e = (m.target.nodeType === 3 ? m.target.parentNode : m.target); const b = e && e.closest && e.closest('.big,.mid'); if (b && b.animate) { b.animate([{ scale: '1.14', opacity: .6 }, { scale: '1', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.34,1.56,.64,1)' }); break; } }
        });
        mo.observe(art, { subtree: true, childList: true, characterData: true }); cleanups.push(() => mo.disconnect());
      },
      canvas() {
        const cv = document.createElement('canvas'); cv.className = 'p-canvas'; art.insertBefore(cv, art.firstChild);
        const g = cv.getContext('2d');
        const st = { cv, g, w: 0, h: 0, dpr: 1 };
        st.fit = () => {
          const s = ctx.size(); st.dpr = Math.min(2, window.devicePixelRatio || 1); st.w = s.w; st.h = s.h;
          cv.width = Math.round(s.w * st.dpr); cv.height = Math.round(s.h * st.dpr);
          cv.style.width = s.w + 'px'; cv.style.height = s.h + 'px';
          g.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
        };
        return st;
      },
      /* 마우스와 손가락을 하나로. 좌표는 그림 영역 왼쪽 위가 (0,0). */
      pointer(h) {
        const pos = e => { const r = art.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        let down = false;
        ctx.listen(art, 'pointerdown', e => {
          down = true; try { art.setPointerCapture(e.pointerId); } catch (_) { }
          const [x, y] = pos(e); if (h.down) h.down(x, y, e); if (h.move) h.move(x, y, true, e);
        });
        ctx.listen(art, 'pointermove', e => {
          if (e.pointerType !== 'mouse' && !down) return;
          const [x, y] = pos(e); if (h.move) h.move(x, y, down, e);
        });
        const up = e => { if (!down) return; down = false; const [x, y] = pos(e); if (h.up) h.up(x, y, e); };
        ctx.listen(art, 'pointerup', up); ctx.listen(art, 'pointercancel', up);
        ctx.listen(art, 'pointerleave', e => { if (h.leave) h.leave(e); });
      },

      destroy() { cleanups.splice(0).reverse().forEach(f => { try { f(); } catch (_) { } }); },
    };
    return ctx;
  };
})();
