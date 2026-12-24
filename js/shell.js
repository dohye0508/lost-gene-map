/* 목록(포스터 부채), 작품 열고 닫기, 방법과 한계. */
(function () {
  'use strict';
  const APP = window.APP, P = APP.pieces, D = APP.D, S = APP.S, G = APP.G, fmt = APP.fmt, esc = APP.esc, med = APP.med;
  const $ = (s, r) => (r || document).querySelector(s);
  const home = $('#home'), fan = $('#fan'), stage = $('#stage'), flood = $('#flood'), about = $('#about');
  const baseTitle = document.title, STEP = 6.9;
  P.forEach((p, i) => { p.no = String(i + 1).padStart(2, '0'); });
  const narrow = () => window.matchMedia('(max-width: 820px)').matches;
  let cur = null, cards = [], rot = 0, rotT = 0, token = 0, cover = null, spinning = false;

  /* ---------- 목록 ---------- */
  const restRot = () => narrow() ? 0 : (P.length - 1) / 2;
  function buildHome() {
    $('#hN').textContent = fmt(S.length);
    fan.innerHTML = P.map((p, i) => {
      let key = ''; try { key = typeof p.key === 'function' ? p.key() : (p.key || ''); } catch (e) { console.error(e); }
      return `<button class="card" data-i="${i}" style="--c:${p.color};--i:${p.ink || '#fff'}" aria-label="${p.no} ${esc(p.title.join(' '))}">` +
        `<span><span class="c-title">${p.title.map(esc).join('<br>')}</span><span class="c-key">${esc(key)}</span></span>` +
        `<span class="c-art">${(APP.ICONS || {})[p.id] || ''}</span><span class="c-no">${p.no}</span></button>`;
    }).join('');
    cards = [...fan.querySelectorAll('.card')];
    let dragged = false;
    cards.forEach(el => el.addEventListener('click', () => { if (!home.inert && !dragged && !home.classList.contains('fresh') && !/^#\/\d/.test(location.hash)) go(+el.dataset.i); }));   // 이미 한 장을 골랐으면 다른 카드는 받지 않는다
    rot = rotT = restRot(); layoutFan();
    // 부채는 옆으로 끌어 돌린다. 손을 떼면 미끄러지다 멈춘다.
    let on = false, sx = 0, r0 = 0;
    fan.addEventListener('pointerdown', e => { if (home.inert || APP.phone?.matches || e.button || home.classList.contains('fresh')) return; on = true; dragged = false; sx = e.clientX; r0 = rotT; });
    window.addEventListener('pointermove', e => {
      if (!on || home.inert) return; const dx = e.clientX - sx; if (Math.abs(dx) > 8) { dragged = true; home.classList.add('grabbing'); }
      if (dragged) { rotT = APP.clamp(r0 - dx / (cards[0].offsetWidth * .82), 0, P.length - 1); spin(); }
    });
    const end = () => { if (!on) return; on = false; home.classList.remove('grabbing'); setTimeout(() => { dragged = false; }, 60); };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    window.addEventListener('resize', layoutFan);
    $('#startBtn').addEventListener('click', () => {
      if (home.inert) return;
      home.inert = true;
      end();
      store.set('glm-started', '1');
      if (!APP.phone?.matches) home.classList.remove('fresh');
      go(0);
    });
    if (!store.get('glm-started')) home.classList.add('fresh');
  }
  function layoutFan() {
    cards.forEach((el, i) => { el.style.setProperty('--a', ((i - rot) * STEP).toFixed(3) + 'deg'); el.style.zIndex = 200 - Math.round(Math.abs(i - rot) * 10); });
  }
  function spin() {                       // rot이 rotT를 지수적으로 따라간다
    if (spinning) return; spinning = true; let last = performance.now();
    const tick = t => {
      const k = APP.reduced ? 1 : 1 - Math.exp(-(t - last) / 160); last = t;
      rot += (rotT - rot) * k; if (Math.abs(rotT - rot) < .002) rot = rotT;
      layoutFan(); if (rot !== rotT) requestAnimationFrame(tick); else spinning = false;
    };
    requestAnimationFrame(tick);
  }

  /* 네 꼭짓점으로 종이를 펴는 변환 (포스터가 열릴 때) */
  const adj = m => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
  const mul = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let v = 0; for (let k = 0; k < 3; k++) v += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = v; } return c; };
  const basis = q => { const m = [q[0], q[2], q[4], q[1], q[3], q[5], 1, 1, 1], a = adj(m), v = [a[0] * q[6] + a[1] * q[7] + a[2], a[3] * q[6] + a[4] * q[7] + a[5], a[6] * q[6] + a[7] * q[7] + a[8]]; return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
  function quadCSS(w, h, q) {             // q: 왼위, 오위, 왼아래, 오아래 좌표 8개
    const t = mul(basis(q), adj(basis([0, 0, w, 0, 0, h, w, h]))).map(v => v); const d = t[8];
    return `matrix3d(${t[0] / d},${t[3] / d},0,${t[6] / d},${t[1] / d},${t[4] / d},0,${t[7] / d},0,0,1,0,${t[2] / d},${t[5] / d},0,1)`;
  }

  /* ---------- 처음 보는 사람을 위한 설명 ---------- */
  const top1 = S.reduce((a, b) => b.OR > a.OR ? b : a), dol = S.find(x => x.sci === 'Tursiops truncatus');
  const Q = D.seq || {}, FQ = Q.featured || {}, rc0 = D.rigor.replication_curve, nFlag = D.v2.hidden.n_species_flag_capable;
  const lo = D.v2.rigor.ml_logo, f3 = v => Number(v).toFixed(3);
  const gridAll = D.v2.grid.genes.filter(x => x.in_v2).length, gridNamed = D.v2.grid.genes.filter(x => x.in_v2 && x.cat !== '그 밖').length, nCetF = APP.flag(G.cet).length;
  const rcl = D.v2.hidden.recall_direct, rcc = D.v2.hidden.recall_cited;
  const NCBI = '미국 국립생물공학정보센터(NCBI)';
  const cl = Q.clean || {};
  const INTRO = {
    smell: { acc: '#FFD23F',
      what: ['우리 몸의 세포에는 유전자가 들어 있습니다. 유전자는 몸의 부품을 만드는 설계도이고, 사람에게는 약 2만 개가 있습니다.', '코 안쪽에는 냄새 분자를 붙잡는 부품이 있습니다. 이 부품을 만드는 설계도를 냄새 유전자라고 부르겠습니다. 종류가 많을수록 더 많은 냄새를 구별할 수 있습니다.', `땅에 사는 ${top1.kr || '코끼리'}는 냄새 유전자가 ${fmt(top1.OR)}개입니다. 바다에 사는 큰돌고래는 ${fmt(dol.OR)}개뿐입니다.`],
      why: `돌고래의 조상은 원래 땅에 살던 네발짐승이었습니다. 물속에서는 공기 중의 냄새를 맡을 일이 없습니다. 쓰지 않는 설계도가 정말 사라졌는지, 포유류 ${fmt(S.length)}종을 줄 세워 확인합니다.`,
      how: ['흰 점 1개가 냄새 유전자 1개입니다.', '마우스를 화면 왼쪽에 두면 유전자가 많은 동물이 나옵니다.', '마우스를 오른쪽으로 천천히 옮기면 유전자가 적은 동물로 바뀌고, 점이 떨어져 나갑니다.', '배경이 파랗게 바뀌면 바다에 사는 동물입니다.'],
      made: { data: `${NCBI}는 여러 생물의 유전자 정보를 모아 누구나 내려받게 해 둔 미국의 공공 기관입니다. 여기서 포유류 ${fmt(S.length)}종의 유전자 목록을 받았습니다.`, method: '목록에서 이름에 후각수용체(olfactory receptor)가 들어간 유전자를 종마다 셌습니다.', result: `유전자가 가장 적은 ${G.cet.length}종이 전부 고래 무리였습니다.`, limit: '유전체를 얼마나 꼼꼼히 읽었는지가 종마다 달라서 개수에 오차가 있습니다. 전체 유전자 수로 나눈 값으로 다시 비교해도 순서는 같았습니다.' } },
    dive: { acc: '#8FE3D4',
      what: ['고래, 물범, 매너티는 모두 바다에 살지만 서로 친척이 아닙니다.', '고래의 조상은 하마와 가까웠고, 물범의 조상은 개나 곰과 가까웠고, 매너티의 조상은 코끼리와 가까웠습니다. 세 무리는 서로 다른 때에 따로따로 땅에서 바다로 들어갔습니다.', '이 화면에서는 세 무리를 각각 땅에 남은 친척과 나란히 놓고 냄새 유전자 수를 비교합니다.'],
      why: '고래 한 무리만 유전자가 줄었다면 우연일 수 있습니다. 서로 남남인 세 무리가 똑같이 줄었다면 이야기가 달라집니다. 바다로 들어가면 냄새 유전자가 줄어든다는 규칙이 있다고 볼 근거가 됩니다. 과학에서는 같은 실험을 세 번 되풀이한 것과 비슷한 힘을 가집니다.',
      how: ['위쪽 갈색 땅에 원이 세 개 있습니다. 원이 클수록 유전자가 많습니다.', '원 위에 마우스를 올리고 아래 파란 바다 쪽으로 내립니다. 누를 필요는 없습니다.', '원이 바다에 사는 친척의 크기로 줄어들고, 몇 퍼센트가 남았는지 나옵니다.', '위쪽 버튼를 누르면 냄새 대신 쓴맛이나 털 유전자로 바꿔 볼 수 있습니다.'],
      made: { data: `${NCBI}의 포유류 유전자 목록입니다.`, method: '바다 동물을 가장 가까운 육지 친척과 짝지었습니다. 종마다 전체 유전자 수가 달라서 유전자 1만 개당 몇 개인지로 맞춰 비교했습니다.', result: '세 무리 모두 육지 친척보다 냄새 유전자가 적었고, 고래가 가장 많이 줄었습니다.', limit: `따로 바다로 들어간 경우가 세 번뿐이라 통계로 못 박기에는 적습니다. 매너티는 ${G.sir.length}종, 비교 상대인 코끼리는 ${G.eleph.length}종뿐입니다.` } },
    hidden: { acc: '#FF5A4D',
      what: ['도서관의 책 목록을 떠올려 보세요. 목록에는 책 제목이 한 줄씩 적혀 있습니다. 그런데 어떤 책은 펼쳐 보면 가운데가 찢어져서 읽을 수 없습니다. 목록만 봐서는 알 수 없는 일입니다.', `유전자 목록도 똑같습니다. 큰돌고래의 냄새 유전자는 목록에 ${fmt(dol.OR)}줄이 적혀 있습니다. 하지만 그중 여럿은 속이 망가져서 쓸 수 없습니다. 이런 것을 깨진 유전자라고 부르겠습니다.`, '다행히 목록을 만든 기관이 속이 망가진 유전자에는 꼬리표를 달아 두었습니다. 영어로 LOW QUALITY PROTEIN이라고 적힌 꼬리표입니다. 이 꼬리표가 달린 줄을 세면 깨진 유전자가 몇 개인지 알 수 있습니다.'],
      why: `목록의 줄 수만 세면 큰돌고래의 냄새 유전자는 ${fmt(dol.OR)}개입니다. 꼬리표를 확인하면 ${fmt(dol.OR_lq)}개가 깨져 있고, 쓸 수 있는 것은 ${fmt(dol.OR_c)}개뿐입니다. 돌고래가 잃은 것이 겉으로 보이는 것보다 훨씬 많다는 뜻입니다. 줄 수만 세면 놓치는 이 차이가 이 탐구의 핵심입니다.`,
      how: ['가운데 시작하기 버튼을 누릅니다.', `흰 점 ${fmt(dol.OR)}개가 목록에 적힌 냄새 유전자 ${fmt(dol.OR)}개입니다.`, '마우스를 점 위로 지나가게 합니다. 돋보기가 꼬리표를 확인해서, 꼬리표가 달린 점은 붉은 고리로 바뀝니다.', `위의 큰 숫자는 쓸 수 있는 유전자 수입니다. ${fmt(dol.OR)}에서 ${fmt(dol.OR_c)}까지 줄어드는 것을 확인합니다.`],
      made: { data: `${NCBI}가 종마다 공개하는 유전자 상세 표 ${fmt(S.length)}개를 받았습니다.`, method: '단백질 이름이 LOW QUALITY PROTEIN으로 시작하는 유전자를 셌습니다.', result: `큰돌고래 냄새 유전자 ${fmt(dol.OR)}개 가운데 ${fmt(dol.OR_lq)}개에 꼬리표가 있었습니다. 깨끗한 것은 ${fmt(dol.OR_c)}개입니다.`, limit: '꼬리표는 글자가 망가졌다는 뜻입니다. 그 유전자가 정말 일을 못 하는지는 실험을 해야 압니다. 화면에서 어느 점이 붉게 바뀌는지는 임의로 정했습니다.' } },
    seq: { acc: '#FFD23F',
      what: ['앞에서 깨진 유전자를 세어 보았습니다. 이번에는 깨졌다는 것이 실제로 어떤 모습인지 글자 단위로 봅니다.', '세포는 DNA를 mRNA라는 쪽지에 베낍니다. 그러면 리보솜이라는 기계가 쪽지를 세 글자씩 읽으면서 아미노산이라는 구슬을 하나씩 이어 붙입니다. 이 구슬 사슬이 몸의 부품인 단백질입니다. 리보솜은 정지를 뜻하는 세 글자를 만나면 멈춥니다. 정지는 문장의 마침표와 같아서 맨 끝에 하나만 있어야 합니다.', `큰돌고래의 닮은 유전자 두 개를 읽습니다. 하나는 ${fmt(cl.aa || 0)}칸을 끝까지 읽고 멈춥니다. 다른 하나는 ${fmt(FQ.stopCodon)}번째 자리에 마침표가 잘못 찍혀 있습니다.`],
      why: `마침표가 문장 한가운데 찍히면 뒤쪽은 읽히지 않습니다. ${fmt(Math.floor((FQ.seq || '').length / 3) - 1)}칸이어야 할 부품이 ${fmt((FQ.stopCodon || 1) - 1)}칸에서 끊기면 냄새를 붙잡는 모양을 갖추지 못합니다. 글자 하나가 바뀐 것만으로 유전자 하나가 통째로 못 쓰게 되는 과정을 직접 따라가 봅니다.`,
      how: ['위쪽 꼬인 사다리가 DNA입니다. 아래 한 줄은 그것을 베낀 mRNA입니다.', '노란 덩어리와 붉은 덩어리가 리보솜입니다. 마우스를 따라 움직입니다. 마우스를 오른쪽으로 옮기면 mRNA를 세 글자씩 읽고, 구슬이 하나씩 이어집니다.', '마우스를 화면 오른쪽 끝에 두면 계속 읽어 나갑니다.', '붉은 정지 칸에 닿으면 리보솜이 두 조각으로 갈라집니다. 오른쪽 위 멀쩡한 유전자 버튼을 눌러 끝까지 읽히는 경우와 비교합니다.'],
      made: { data: `${NCBI}에서 큰돌고래의 꼬리표 붙은 냄새 유전자 ${fmt(Q.n)}개와, 꼬리표가 없는 같은 계열 유전자 1개의 서열 기록을 받았습니다.`, method: 'NCBI는 망가진 곳을 고쳐서 목록에 올리고, 어디를 고쳤는지 기록에 적어 둡니다. 그 고친 자리를 읽었습니다.', result: `${fmt(Q.n)}개 가운데 ${fmt(Q.nStopGenes)}개에 중간 정지가 있었고, ${fmt(Q.nIndelGenes)}개에 글자가 빠지거나 끼어든 자리가 있었습니다. 화면의 깨진 유전자는 ${fmt(FQ.stopCodon)}번째가 정지 ${FQ.stopBases}입니다.`, limit: '두 유전자는 같은 계열이지만 같은 유전자는 아닙니다. 또 서열에 적힌 사실일 뿐, 세포 안에서 정말 여기서 멈추는지는 실험하지 않았습니다.' } },
    taste: { acc: '#C2261B',
      what: ['혀에는 맛을 느끼는 부품이 있습니다. 단맛 부품과 감칠맛 부품이 따로 있습니다. 감칠맛은 고기나 육수에서 나는 맛입니다.', '두 부품은 각각 유전자 두 개가 짝을 이뤄 만듭니다. 둘 중 하나라도 깨지면 그 맛을 느끼기 어렵습니다.', '이 화면에서는 여섯 무리의 동물에게 사탕과 고기를 가져가서, 그 맛 유전자가 멀쩡한 종이 몇이나 되는지 봅니다.'],
      why: '냄새 말고 다른 감각도 사라졌는지 확인하려는 것입니다. 고래와 물범은 물고기를 씹지 않고 통째로 삼킵니다. 맛을 볼 틈이 없는 동물에게서 맛 유전자가 깨져 있다면, 쓰지 않는 유전자는 사라진다는 생각을 뒷받침합니다. 고기만 먹는 고양이가 단맛만 잃은 것도 같은 이야기입니다.',
      how: ['가운데 시작하기를 누릅니다.', '윗줄은 단맛, 아랫줄은 감칠맛입니다. 마우스가 윗줄에서는 사탕, 아랫줄에서는 고기로 바뀝니다.', '먹이를 동물 이름 아래로 가져가면 물음표가 열립니다.', '동그라미 1개가 동물 1종입니다. 꽉 찬 동그라미는 유전자가 멀쩡한 종, 빗금 친 동그라미는 깨진 종입니다.'],
      made: { data: `${NCBI}의 유전자 목록과 꼬리표입니다. 꼬리표 정보가 있는 ${fmt(nFlag)}종만 썼습니다.`, method: '단맛은 TAS1R2와 TAS1R3, 감칠맛은 TAS1R1과 TAS1R3라는 유전자가 둘 다 깨끗한 종을 셌습니다.', result: `고래 ${fmt(nCetF)}종은 단맛도 감칠맛도 멀쩡한 종이 없었습니다. 고양이과는 단맛만 없었고, 매너티는 둘 다 멀쩡했습니다.`, limit: '유전자가 깨졌다는 것까지만 확인했습니다. 실제로 맛을 못 느끼는지는 행동 실험이 필요합니다. 매너티는 한 종뿐입니다.' } },
    repeat: { acc: '#FFD23F',
      what: ['유전체를 읽는 기계는 완벽하지 않습니다. 실제로는 있는 유전자가 읽다가 빠져서 목록에 없는 것으로 나올 수 있습니다.', '그래서 고래 한 종의 목록에 없다고 해서 그 유전자를 잃었다고 말하면 틀릴 수 있습니다. 기계가 놓친 것인지 정말 없는 것인지 구별이 안 되기 때문입니다.', '다행히 기계가 놓치는 자리는 종마다 다릅니다. 여러 종의 목록을 겹쳐서 모두에게 똑같이 없는 유전자만 남기면 놓친 것은 걸러집니다.'],
      why: '이 화면은 이 탐구의 결론을 얼마나 믿을 수 있는지 보여 줍니다. 한 번 잰 값은 실수일 수 있지만 여러 번 재서 똑같이 나오면 믿을 수 있습니다. 고래를 한 종씩 늘려 가면 가짜가 떨어져 나가고 진짜 잃어버린 유전자만 남는 것을 볼 수 있습니다.',
      how: ['가운데 흰 네모 1개가 목록에 없는 유전자 1개입니다.', '둘레에 고래 29마리가 원을 그리고 있습니다.', '마우스를 원을 따라 시계 방향으로 돌립니다. 바늘이 지나간 고래까지 함께 비교합니다.', '고래가 늘수록 네모가 떨어집니다. 끝까지 남은 네모가 여러 고래에게 똑같이 없는 유전자입니다.'],
      made: { data: `사람 유전자 약 2만 개가 종마다 있는지 적어 둔 ${NCBI}의 대응표입니다.`, method: '고래를 무작위로 몇 종 뽑아서, 뽑힌 고래의 90% 이상에게 없는 유전자를 셌습니다. 이것을 60번 되풀이해 평균을 냈습니다.', result: `1종만 보면 ${fmt(rc0[0].mean)}개, ${rc0[rc0.length - 1].k}종을 함께 보면 ${fmt(rc0[rc0.length - 1].mean)}개입니다.`, limit: '어느 고래를 뽑느냐에 따라 값이 달라서 평균을 썼습니다. 그래서 중간에 숫자가 조금 오르내립니다.' } },
    unseen: { acc: '#FFE066',
      what: ['스무고개와 비슷한 놀이입니다. 컴퓨터에게 어떤 동물의 냄새 유전자와 맛 유전자가 몇 개인지만 알려 주고, 이 동물이 물에 사는지 땅에 사는지 맞혀 보라고 합니다.', '먼저 연습을 시킵니다. 여러 동물의 유전자 개수와 정답을 함께 보여 주면 컴퓨터가 스스로 요령을 익힙니다. 이렇게 정답을 알려 주면서 익히게 하는 방법을 지도 학습이라고 합니다. 이때 고래는 연습 문제에서 전부 뺐습니다.', '그다음 시험을 봅니다. 한 번도 본 적 없는 고래를 내밀고, 물에 사는 동물이라고 답하는지 봅니다.'],
      why: '처음 보는 고래를 맞힌다면, 바다로 간 동물에게는 무리가 달라도 공통된 흔적이 유전자에 남아 있다는 뜻입니다. 또 유전자를 세는 방법을 두 가지로 해 봅니다. 하나는 목록의 줄 수를 그대로 센 것이고, 다른 하나는 03번에서 본 깨진 유전자를 빼고 쓸 수 있는 것만 센 것입니다. 깨진 것을 뺐을 때 더 잘 맞힌다면 꼬리표를 확인한 보람이 있는 것입니다.',
      how: ['점 1개가 동물 1종입니다. 고래는 고래 모양입니다. 오른쪽에 있을수록 컴퓨터가 물에 산다고 답한 것입니다.', '왼쪽 위에 버튼이 두 개 있습니다. 목록 그대로 세기는 깨진 유전자까지 포함해서 센 결과입니다.', '깨진 것은 빼고 세기 버튼을 누릅니다. 쓸 수 있는 유전자만 센 결과로 바뀝니다.', '고래들이 오른쪽 끝으로 더 모이는지 봅니다. 점 위에 마우스를 올리면 어떤 동물인지 나옵니다.'],
      made: { data: `꼬리표 정보가 있는 ${fmt(nFlag)}종에서 감각 유전자 일곱 종류의 개수를 썼습니다.`, method: '지도 학습의 한 가지인 랜덤 포레스트를 썼습니다. 시험할 무리를 통째로 빼고 학습시킨 뒤 그 무리로 시험했습니다.', result: `고래를 육지 동물보다 물 쪽에 놓을 확률이 ${f3(lo.annotation.Cetacea.auc_vs_land)}에서 ${f3(lo.clean.Cetacea.auc_vs_land)}으로 올랐습니다. 1이면 한 번도 틀리지 않았다는 뜻입니다.`, limit: '고래는 냄새 유전자 수 하나만으로도 구별됩니다. 그러니 어려운 문제를 풀었다는 뜻이 아니라, 다른 동물에게서 찾은 규칙이 고래에도 통한다는 뜻입니다.' } },
    map: { acc: '#E4572E',
      what: ['마지막은 지금까지의 결과를 한 장에 모은 표입니다.', `고래 ${fmt(nCetF)}종이 공통으로 잃었고, 땅에 남은 친척인 소와 사슴은 멀쩡하게 갖고 있는 유전자를 모두 찾았더니 ${fmt(gridAll)}개였습니다.`, `그중 무슨 일을 하는지 잘 알려진 ${fmt(gridNamed)}개를 세 묶음으로 놓았습니다. 냄새와 맛, 털과 피부, 그리고 다른 과학자들이 먼저 찾아낸 것입니다.`],
      why: '잃어버린 유전자가 아무렇게나 흩어져 있지 않다는 것을 보여 줍니다. 냄새, 맛, 털처럼 물속에서 쓸모가 줄어든 기능에 몰려 있습니다. 또 앞선 논문이 보고한 유전자가 우리 방법으로도 잡혔다는 것은 이 방법을 믿어도 된다는 근거입니다.',
      how: ['세로 한 줄이 유전자 1개, 가로 한 줄이 고래 1종입니다.', '칸 색은 세 가지입니다. 검정은 없음, 주황은 깨짐, 흰색은 멀쩡함입니다.', '세로 줄 위에 마우스를 올립니다.', '위쪽에 그 유전자의 이름과 고래 몇 종에게 없는지가 나옵니다.'],
      made: { data: `${NCBI}의 유전자 대응표와 꼬리표입니다.`, method: '고래의 90% 이상에서 없거나 깨졌고, 소와 사슴 무리의 90% 이상에서는 멀쩡한 유전자를 골랐습니다.', result: `${fmt(gridAll)}개가 나왔습니다. 앞선 논문들이 고래에서 사라졌다고 보고한 유전자 ${rcl.n + rcc.n}개 가운데 ${rcl.detected_clean + rcc.detected_clean}개가 여기에 들어 있습니다.`, limit: `나머지 ${fmt(gridAll - gridNamed)}개는 기능이 제각각이라 그리지 않았습니다. 필요 없어서 버린 것인지, 쓰지 않아 망가진 것인지는 이 자료로 알 수 없습니다.` } },
  };
  const mem = {}, store = { get(k) { return mem[k] || null; }, set(k, v) { mem[k] = v; } };   // 지금은 새로고침하면 처음부터. 나중에 sessionStorage로 바꾼다.
  const GEST = {"smell": "gh", "dive": "gd", "hidden": "gr", "seq": "gl", "taste": "gp", "repeat": "gc", "unseen": "gt", "map": "gp"}, GTXT = { gh: '좌우로 움직이기', gd: '아래로 내리기', gr: '문지르기', gl: '잡고 왼쪽으로 끌기', gp: '하나씩 올려 보기', gc: '원을 따라 돌리기', gt: '버튼 누르기' };

  /* ---------- 작품 ---------- */
  const go = i => { location.hash = '#/' + (i + 1); };
  const goHome = () => { if (location.hash && location.hash !== '#/') location.hash = '#/'; else render(); };

  function build(p, i) {
    const root = document.createElement('div');
    root.className = 'piece'; root.dataset.layout = p.layout || 'side'; root.dataset.id = p.id;
    root.style.setProperty('--bg', p.color); root.style.setProperty('--ink', p.ink || '#fff'); root.style.setProperty('--acc', (INTRO[p.id] || {}).acc || p.ink || '#fff');
    const last = i === P.length - 1;
    root.innerHTML =
      `<header class="p-head"><button class="p-home" aria-label="목록으로">←</button><span class="p-no">${p.no}</span>` +
      `<h1 class="p-title">${esc(p.title.join(' '))}</h1><button class="p-help">설명 다시 보기</button></header>` +
      `<div class="p-body"><div class="p-rail"><h2 class="p-claim"></h2><div class="p-relief" aria-hidden="true"></div><ul class="p-facts"></ul></div><div class="p-art"></div></div>` +
      `<footer class="p-foot"><button class="p-factbtn" aria-expanded="false">사실 보기</button><span class="p-sp"></span>` +
      `<button class="p-prev" aria-label="이전 작품"${i ? '' : ' disabled style="visibility:hidden"'}>←</button>` +
      `<span class="p-count">${i + 1} / ${P.length}</span>` +
      `<button class="p-next">${last ? '결과 분석 →' : '다음 →'}</button></footer>`;
    if (APP.phone?.matches) {
      const help = $('.p-help', root);
      help.textContent = '설명';
      help.setAttribute('aria-label', '설명 다시 보기');
    }
    $('.p-home', root).addEventListener('click', goHome);
    $('.p-prev', root).addEventListener('click', () => go(i - 1));
    $('.p-next', root).addEventListener('click', () => last ? (APP.openWrap ? APP.openWrap() : goHome()) : go(i + 1));
    const fb = $('.p-factbtn', root);
    fb.addEventListener('click', () => { const on = root.classList.toggle('show-facts'); fb.textContent = on ? '닫기' : '사실 보기'; fb.setAttribute('aria-expanded', on); });
    return root;
  }
  /* 설명 2쪽: 실제 작품을 그대로 띄우고, 가짜 커서가 조작한다. 각 함수는 시간(초)과 그림 크기를 받아 커서 자리를 돌려준다. */
  const PI2 = Math.PI * 2, pp = (T, d) => { const q = (T % (2 * d)) / d; return q < 1 ? q : 2 - q; }, sm = q => q * q * (3 - 2 * q);
  const DEMO = {
    smell: (T, w, h) => ({ x: w * (.08 + .84 * sm(pp(T, 3.4))), y: h * .55 + Math.sin(T * 1.7) * 12 }),
    dive: (T, w, h) => { const k = Math.floor(T / 3.2) % 3, q = (T % 3.2) / 3.2; return { x: w * (k + .5) / 3, y: h * (.2 + .66 * sm(Math.min(1, q / .6))) }; },
    hidden: (T, w, h) => ({ x: w * (.5 + .44 * Math.sin(T * 3)), y: h * (.3 + .62 * ((T / 8) % 1)) }),
    seq: (T, w, h) => ({ x: w * (.2 + .72 * sm(Math.min(1, (T % 9) / 4))), y: h * .62 }),
    taste: (T, w, h) => { const q = (T % 10) / 10, r = q < .5 ? 0 : 1; return { x: w * (.07 + .86 * sm(pp(q * 10, 5) )), y: h * (r ? .8 : .38) }; },
    repeat: (T, w, h) => { const a = -Math.PI / 2 + PI2 * ((T / 9) % 1), R = Math.min(w * .37, h * .5 - 22); return { x: w / 2 + Math.cos(a) * R, y: h / 2 + Math.sin(a) * R }; },
    unseen: (T, w, h, art) => {
      const bs = art.querySelectorAll('.chips .chip'); if (!bs.length) return { x: w / 2, y: h / 2 };
      const k = Math.floor(T / 3.2) % 2, b = bs[k ? 0 : bs.length - 1], o = bs[k ? bs.length - 1 : 0], q = (T % 3.2) / 3.2, ar = art.getBoundingClientRect();
      const c = e => { const r = e.getBoundingClientRect(); if (APP.phone?.matches) return [(r.left - ar.left + r.width / 2) * w / ar.width, (r.top - ar.top + r.height / 2) * h / ar.height]; return [r.left - ar.left + r.width / 2, r.top - ar.top + r.height / 2]; };
      const A = T < 3.2 ? [w * .6, h * .6] : c(o), B = c(b), e = sm(Math.min(1, q / .35));
      return { x: A[0] + (B[0] - A[0]) * e, y: A[1] + (B[1] - A[1]) * e, down: q > .38 && q < .5, tap: q > .38 && q < .5 ? b : null };
    },
    map: (T, w, h) => ({ x: w * (.04 + .92 * pp(T, 5)), y: h * .66 }),
  };
  function liveDemo(host, p) {
    const mini = document.createElement('div'); mini.className = 'piece pi-live'; mini.dataset.layout = p.layout || 'side';
    mini.style.setProperty('--bg', p.color); mini.style.setProperty('--ink', p.ink || '#fff'); mini.style.setProperty('--acc', (INTRO[p.id] || {}).acc || p.ink || '#fff');
    mini.innerHTML = '<div class="p-claim" hidden></div><ul class="p-facts" hidden></ul><div class="p-art"></div><div class="pi-shield"></div>' +
      '<svg class="pi-hand" viewBox="0 0 24 24"><path d="M4 2l15 11h-8l-3.5 8z" fill="#111214" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    host.appendChild(mini);
    const art = $('.p-art', mini), hand = $('.pi-hand', mini), ctx = APP.makeCtx(mini, p), fn = DEMO[p.id];
    // Keep the demo canvas and its simulated pointer in local coordinates.
    if (APP.phone?.matches) ctx.size = () => ({ w: art.clientWidth, h: art.clientHeight });
    ctx.restart = () => { };
    try { p.mount(ctx); } catch (e) { console.error(e); }
    const ev = (type, x, y, down) => { const r = art.getBoundingClientRect(); art.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', pointerId: 1, isPrimary: true, clientX: r.left + x, clientY: r.top + y, buttons: down ? 1 : 0 })); };
    let raf = 0, alive = true, t0 = 0, was = false, gated = false, tapped = null;
    const tick = t => {
      if (!alive) return; raf = requestAnimationFrame(tick);
      const r = art.getBoundingClientRect(); if (!r.width || !fn) return;
      if (!t0) t0 = t; const T = (t - t0) / 1000;
      if (!gated && T > .8) { gated = true; const b = art.querySelector('.gate button'); if (b) b.click(); }
      if (T < 1.3) return;
      const s = APP.phone?.matches ? fn(T - 1.3, art.clientWidth, art.clientHeight, art) : fn(T - 1.3, r.width, r.height, art), ox = art.offsetLeft, oy = art.offsetTop;
      hand.style.transform = `translate(${ox + s.x}px,${oy + s.y}px) scale(${s.down ? .82 : 1})`; hand.style.opacity = 1;
      if (s.down && !was) ev('pointerdown', s.x, s.y, true);
      ev('pointermove', s.x, s.y, !!s.down);
      if (!s.down && was) ev('pointerup', s.x, s.y, false);
      was = !!s.down;
      if (s.tap && s.tap !== tapped) { tapped = s.tap; s.tap.click(); } else if (!s.tap) tapped = null;
    };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); try { ctx.destroy(); } catch (e) { } mini.remove(); };
  }
  function teardown() { if (!cur) return; try { if (cur.ctx) cur.ctx.destroy(); } catch (e) { console.error(e); } cur = null; }
  function mount(i) {
    teardown();
    const p = P[i], root = build(p, i);
    stage.innerHTML = ''; stage.appendChild(root); stage.hidden = false;
    home.inert = true; home.style.visibility = 'hidden';
    if (store.get('glm-started')) home.classList.remove('fresh');
    cur = { i, ctx: null, root };
    const run = () => {
      if (!cur || cur.root !== root) return;
      if (cur.ctx) { try { cur.ctx.destroy(); } catch (e) { } $('.p-art', root).innerHTML = ''; }
      const ctx = APP.makeCtx(root, p); cur.ctx = ctx; ctx.restart = run;
      ctx.tickOn();
      try { p.mount(ctx); } catch (e) { console.error(e); ctx.art.innerHTML = '<p class="p-err">이 작품을 그리지 못했다.</p>'; }
    };
    const intro = () => {
      const t = INTRO[p.id]; if (!t) { run(); return; }
      const old = $('.p-intro', root); if (old) old.remove();
      const box = document.createElement('div'); box.className = 'p-intro';
      const ge = GEST[p.id] || 'gh', m = t.made;
      const fig = (name, demo) => `<div class="pi-fig" style="background:${p.color};color:${p.ink || '#fff'}"><img src="img/${name}_${p.id}.png" alt="" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='img/intro_${p.id}.png'}else this.remove()">` + (demo ? `<div class="pi-demo ${ge}"><span class="pi-cur"></span><b>${GTXT[ge]}</b></div>` : '') + `</div>`;
      const recHTML = (Q.record || []).map(l => esc(l).replace(/(LOW QUALITY PROTEIN|internal stop codons :: corrected 1 genomic stop codon|transl_except=\(pos:\d+\.\.\d+,aa:OTHER\)|substituted 1 base at 1)/g, '<mark>$1</mark>')).join('\n');
      const REC = recHTML ? { hidden: recHTML, seq: recHTML } : {};
      const EV = { hidden: [['ncbi_hidden'], 'NCBI 기록 화면 · XM_073809210.1'], seq: [['ncbi_seq', 'snap_seq'], 'NCBI 기록(붉은 테두리는 직접 표시)과 SnapGene Viewer로 연 같은 기록'] }[p.id] || [['ncbi_genome'], 'NCBI 유전체 페이지 · 큰돌고래 GCF_011762595.2'];
      const evi = `<figure class="pi-evi"><div>${EV[0].map(n => `<a href="img/${n}.jpg" target="_blank" rel="noopener"><img src="img/${n}.jpg" alt="" onerror="this.parentNode.remove()"></a>`).join('')}</div><figcaption>${EV[1]} · 누르면 크게 보여요</figcaption></figure>`;
      const CS = {
        smell: '파이썬으로 표를 읽어 문자열 검색과 종별 집계를 했습니다.',
        dive: '정규화(1만 개당 개수)와 중앙값 비교입니다.',
        hidden: '273개 파일을 프로그램으로 한꺼번에 내려받아 문자열 조건으로 걸렀습니다.',
        seq: '서열 기록을 프로그램으로 읽어 코돈 세 글자씩 아미노산으로 옮겼습니다.',
        taste: '두 유전자가 모두 멀쩡한지 보는 논리 조건(AND) 검색입니다.',
        repeat: '무작위 표본 추출을 60번 되풀이하는 모의실험입니다.',
        unseen: '기계학습(지도 학습, 랜덤 포레스트)입니다. 무리를 통째로 빼는 교차 검증을 했고, 성능은 AUC로 쟀습니다.',
        map: '90% 기준으로 거르는 조건 검색과, 논문 목록과 겹치는 비율(재현율) 계산입니다.',
      };
      const row = (k, v) => `<div><b>${k}</b>${esc(v)}</div>`;
      const side = h => `<div class="pi-side"><div class="pi-txt">${h}</div></div>`;
      const how = APP.phone?.matches ? t.how.map(line => line
        .replace('원 위에 마우스를 올리고 아래 파란 바다 쪽으로 내립니다. 누를 필요는 없습니다.', '원에 손가락을 대고 파란 바다 쪽으로 끌어내립니다.')
        .replace('위쪽 버튼를', '위쪽 버튼을')
        .replace('마우스를 점 위로 지나가게 합니다.', '손가락으로 점을 문지릅니다.')
        .replace('마우스가 윗줄에서는 사탕, 아랫줄에서는 고기로 바뀝니다.', '윗줄을 터치하면 사탕이, 아랫줄을 터치하면 고기가 나타납니다.')
        .replace('점 위에 마우스를 올리면', '점을 터치하면')
        .replace('세로 줄 위에 마우스를 올립니다.', '세로줄을 터치하거나 좌우로 천천히 밀어 봅니다.')
        .replaceAll('마우스를', '손가락을')) : t.how;
      const pages = [
        fig('intro', false) + side(`<h3>무엇을 보나요</h3>${t.what.map(x => `<p>${esc(x)}</p>`).join('')}<h3>왜 보나요</h3><p>${esc(t.why)}</p>`),
        `<div class="pi-fig pi-livebox" style="background:${p.color}"></div>` + side(`<h3>어떻게 하나요</h3><img class="pi-thumb" src="img/how_${p.id}.png" alt="" onerror="this.remove()"><ol>${how.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`),
        fig('made', false) + side(`<h3>어떻게 만들었나요</h3><div class="pi-rows">${row('자료', m.data)}${row('방법', m.method)}${row('정보과학', CS[p.id] || '')}${row('결과', m.result)}${row('한계', m.limit)}</div>${evi}`),
      ];
      box.innerHTML = `<div class="pi-card"><div class="pi-top"><span class="pi-step">${i + 1} / ${P.length}</span><h2>${esc(p.title.join(' '))}</h2><span class="pi-dots"></span></div><div class="pi-page"></div></div>`;
      const goEl = document.createElement('p'); goEl.className = 'pi-go';
      goEl.innerHTML = '<button class="pi-prev">← 이전</button><button class="pi-ok"></button><button class="pi-skip">이 설명 건너뛰기</button>';
      if (APP.phone?.matches) $('.pi-skip', goEl).textContent = '건너뛰기';
      root.appendChild(box);
      const card = $('.pi-card', box), page = $('.pi-page', box);
      let pg = 0, stopLive = null; const kill = () => { if (stopLive) { stopLive(); stopLive = null; } };
      const done = () => { kill(); box.classList.add('out'); setTimeout(() => box.remove(), 380); run(); };
      const put = k => { page.innerHTML = pages[k]; page.className = 'pi-page pg' + k; $('.pi-side', page).appendChild(goEl); };
      // 세 쪽 모두 넘치지 않는 가장 큰 글자 크기 하나를 고른다
      const fit = () => {
        const max = Math.min(27, Math.max(15, Math.min(innerWidth * .019, innerHeight * .034)));
        let fs = max; card.classList.add('measuring');
        for (; fs > 12; fs -= .5) { card.style.setProperty('--fs', fs + 'px'); let ok = true; for (let k = 0; k < pages.length && ok; k++) { put(k); const x = $('.pi-txt', page); ok = x.lastElementChild.getBoundingClientRect().bottom <= x.getBoundingClientRect().bottom - 2; } if (ok) break; }
        card.classList.remove('measuring');
      };
      const show = () => {
        kill(); put(pg);
        if (APP.phone?.matches) page.scrollTop = 0;
        $('.pi-dots', box).innerHTML = pages.map((_, k) => `<i class="${k === pg ? 'on' : ''}"></i>`).join('');
        const lb = $('.pi-livebox', box); if (lb) stopLive = liveDemo(lb, p);
        $('.pi-prev', goEl).style.visibility = pg ? '' : 'hidden'; $('.pi-ok', goEl).textContent = pg < pages.length - 1 ? '다음 →' : '해 보기 →';
      };
      $('.pi-ok', goEl).addEventListener('click', () => { if (pg < pages.length - 1) { pg++; show(); } else done(); });
      $('.pi-prev', goEl).addEventListener('click', () => { if (pg) { pg--; show(); } });
      $('.pi-skip', goEl).addEventListener('click', done);
      box.addEventListener('click', e => { if (e.target === box) done(); });
      card.addEventListener('pointermove', e => { const r = card.getBoundingClientRect(); card.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3)); card.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3)); });
      if (!APP.phone?.matches) fit();
      show(); $('.pi-ok', goEl).focus({ preventScroll: true });
    };
    $('.p-help', root).addEventListener('click', intro);
    intro();
    document.title = p.title.join(' ') + ' | 해양 포유류의 잃어버린 유전자 지도';
  }
  const outQ = t => 1 - (1 - t) * (1 - t);
  function dropCover() { if (cover) { cover.remove(); cover = null; } cards.forEach(c => { c.style.visibility = ''; }); }
  function open(i) {
    if (cur && cur.i === i) return;
    const my = ++token, p = P[i];
    home.inert = true;
    dropCover();
    if (APP.phone?.matches && cards[i]) {
      const el = cards[i];
      fan.scrollTo({left: el.offsetLeft - (fan.clientWidth - el.offsetWidth) / 2,
        behavior: cur || APP.reduced ? 'instant' : 'smooth'});
    }
    if (cur || APP.reduced || !cards[i]) { flood.classList.remove('on'); mount(i); return; }
    // 1. 색이 왼쪽에서 밀려오고, 고른 포스터가 가운데로 돈다.
    const el = cards[i]; home.classList.add('leaving'); el.classList.add('picked');
    flood.style.setProperty('--c', p.color); flood.classList.add('on');
    rotT = i; spin();
    const alive = () => my === token;
    setTimeout(() => {
      if (!alive()) return;
      // 2. 포스터가 네 꼭짓점을 차례로 옮기며 크게 펴진다.
      const r = el.getBoundingClientRect(), H = Math.min(innerHeight * .79, innerWidth * .8 * 1.414), W = H / 1.414;
      const x0 = (innerWidth - W) / 2, y0 = (innerHeight - H) / 2;
      const from = [r.left, r.top, r.right, r.top, r.left, r.bottom, r.right, r.bottom], to = [x0, y0, x0 + W, y0, x0, y0 + H, x0 + W, y0 + H];
      cover = el.cloneNode(true); cover.className = 'card cover'; cover.style.cssText = `--c:${p.color};--i:${p.ink || '#fff'};--w:${W}px;width:${W}px;height:${H}px`;
      cover.style.transform = quadCSS(W, H, from); document.body.appendChild(cover); el.style.visibility = 'hidden';
      const delay = [0, 200, 100, 300], t0 = performance.now(); let done = false;   // 왼위, 오위, 왼아래, 오아래
      const step = t => {
        if (!alive() || done || !cover) return;
        const q = []; let all = true;
        for (let c = 0; c < 4; c++) { const u = APP.clamp((t - t0 - delay[c]) / 400, 0, 1), e = outQ(u); if (u < 1) all = false; q.push(from[2 * c] + (to[2 * c] - from[2 * c]) * e, from[2 * c + 1] + (to[2 * c + 1] - from[2 * c + 1]) * e); }
        cover.style.transform = quadCSS(W, H, q); if (!all) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      setTimeout(() => {
        if (!alive() || !cover) return; done = true; cover.style.transform = quadCSS(W, H, to);
        // 3. 작품을 밑에 깔고 포스터가 왼쪽으로 빠진다.
        setTimeout(() => {
          if (!alive()) return;
          mount(i); flood.classList.remove('on'); home.classList.remove('leaving'); el.classList.remove('picked');
          const c = cover; if (!c) return;
          c.style.transition = 'transform .75s cubic-bezier(.87,0,.13,1)'; c.style.transform = `translateX(${-(x0 + W + 40)}px) ` + quadCSS(W, H, to);
          setTimeout(() => { if (cover === c) dropCover(); else c.remove(); }, 800);
        }, 420);
      }, 760);
    }, 900);
  }
  APP.goHome = () => goHome();
  function close() {
    token++; teardown(); dropCover();
    stage.hidden = true; stage.innerHTML = ''; flood.classList.remove('on'); home.classList.remove('leaving');
    cards.forEach(c => c.classList.remove('picked'));
    if (store.get('glm-started')) home.classList.remove('fresh');
    home.inert = false; home.style.visibility = ''; document.title = baseTitle;
    rotT = restRot(); spin();
  }
  function render() {
    const m = location.hash.match(/^#\/(\d+)$/), i = m ? +m[1] - 1 : -1;
    if (i >= 0 && P[i]) open(i); else close();
  }

  /* ---------- 방법과 한계 ---------- */
  function aboutHTML() {
    const rc = D.rigor.replication_curve, cf = D.convergence.confound, mo = D.convergence.mysticeti_vs_odontoceti;
    const lq = D.v2.rigor.lq_by_family['고래류'], hid = D.v2.hidden;
    const pcA = med(G.landArt.map(s => s.totalPc)), pcC = med(G.cet.map(s => s.totalPc));
    const orA = med(G.landArt.map(s => s.OR)), orC = med(G.cet.map(s => s.OR));
    const nFlag = hid.n_species_flag_capable, nOut = S.length - nFlag;
    const p = mo.p_value < 0.0001 ? 'p < 0.0001' : 'p = ' + mo.p_value.toFixed(4);
    const refs = D.refs.map(r => `<li>${esc(r.authors)} (${r.year}). ${esc(r.title)}. <i>${esc(r.journal)}</i>. doi:${esc(r.doi)}</li>`).join('');
    return `<div class="a-head"><h2>방법과 한계</h2><button class="a-close" aria-label="닫기">×</button></div>
<div class="a-grid">
<section><h3>질문</h3><p>바다로 돌아간 포유류의 유전체에서는 어떤 유전자가 사라졌을까. 서로 다른 조상에서 출발한 계통이 같은 것을 잃었을까.</p></section>
<section><h3>데이터</h3><p>전부 NCBI가 공개한 자료다. 포유류 유전자 주석, 종 사이 유전자 대응표, 유전체 조립 정보, 종별 단백질 기록 ${fmt(S.length)}개, 분류 정보를 썼다. 받은 날은 ${esc(D.meta.built)}이다.</p></section>
<section><h3>방법</h3><ol>
<li>${fmt(S.length)}종에서 감각 유전자 일곱 가족의 개수를 셌다. 종마다 주석된 유전자 총수가 달라서 단백질 유전자 1만 개당으로 맞췄다.</li>
<li>수생 계통은 같은 목의 육상 종과 비교했다.</li>
<li>NCBI가 LOW QUALITY PROTEIN으로 표시한 유전자를 따로 세어, 정상으로 적혀 있지만 서열이 깨진 유전자를 찾았다.</li>
<li>사람의 단백질 유전자 ${fmt(D.v2.rigor.published_rank.n_genes_total)}개마다 종별 상태를 표로 만들어 고래가 함께 잃은 유전자를 골랐다.</li></ol></section>
<section><h3>스스로 던진 반론</h3><ul>
<li><b>한 종의 주석 빈틈 아닌가.</b> 고래 한 종만 보면 ${fmt(rc[0].mean)}개, ${rc[rc.length - 1].k}종 공통은 ${fmt(rc[rc.length - 1].mean)}개다. 반복되는 것만 남겼다.</li>
<li><b>조각난 유전체 탓 아닌가.</b> 유전체 조각 수와 후각 유전자 수의 상관은 r = ${cf.r_OR_vs_log_contig.toFixed(2).replace('-', '−')}이다. 고래는 육상 우제류보다 전체 유전자가 ${((1 - pcC / pcA) * 100).toFixed(1)}% 적고 후각 유전자는 ${((1 - orC / orA) * 100).toFixed(1)}% 적다.</li>
<li><b>선행 연구와 맞는가.</b> 수염고래 ${fmt(mo.mysticeti_median_OR)}개, 이빨고래 ${fmt(mo.odontoceti_median_OR)}개(순열검정 ${p}). Kishida 등(2015)의 보고와 같은 방향이다.</li>
<li><b>품질 표시는 조립 오류일 뿐 아닌가.</b> 같은 고래 유전체 안에서 표시 비율은 전체 ${(lq.genome * 100).toFixed(1)}%, 후각수용체 ${(lq.OR * 100).toFixed(0)}%다. 오류라면 유전자 가족을 가리지 않았을 것이다.</li></ul></section>
<section><h3>한계</h3><ul>
<li>서열을 직접 정렬하지 않았다. 품질 표시는 서열이 깨졌다는 뜻이고, 기능이 없다는 실험 증거는 아니다.</li>
<li>독립된 수중 전이는 세 번뿐이다. 고래 ${G.cet.length}종은 한 번의 전이에서 나온 친척이다.</li>
<li>매너티는 한 종이고 비교 기준인 코끼리도 ${G.eleph.length}종이다.</li>
<li>${nOut}종은 주석 방식이 달라 품질 표시가 없다. 숨은 손실 분석은 나머지 ${nFlag}종으로 했다.</li>
<li>잃은 것이 유리해서였는지, 쓰지 않아 방치된 것인지는 이 데이터로 가를 수 없다.</li></ul></section>
<section><h3>다시 계산하기</h3><p>분석 코드는 scripts 폴더의 번호 붙은 파이썬 파일이다. 이 사이트의 숫자는 그 결과인 data.json에서 화면을 열 때 계산한다. 손으로 넣은 값은 종의 한국어 이름과 선행 연구의 유전자 목록뿐이다.</p></section>
<section style="grid-column:1/-1"><h3>문헌</h3><ul class="a-refs">${refs}<li>NCBI Eukaryotic Genome Annotation Pipeline 문서. ncbi.nlm.nih.gov/refseq/annotation_euk/process</li></ul></section>
</div>
<p class="a-credit">2026 BioInsight Challenge · 인천과학고등학교 2학년 이도혜</p>`;
  }
  function openAbout() {
    try { about.innerHTML = aboutHTML(); } catch (e) { console.error(e); about.innerHTML = '<div class="a-head"><h2>방법과 한계</h2><button class="a-close" aria-label="닫기">×</button></div>'; }
    about.hidden = false; $('.a-close', about).addEventListener('click', closeAbout); $('.a-close', about).focus();
  }
  function closeAbout() { about.hidden = true; about.innerHTML = ''; }

  /* ---------- 키보드 ---------- */
  window.addEventListener('keydown', e => {
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
    if (e.key === 'Escape') { if (!about.hidden) closeAbout(); else if (cur) goHome(); return; }
    if (!about.hidden || (home.inert && !cur)) return;
    if (e.key === 'ArrowRight') { if (!cur) go(0); else if (cur.i < P.length - 1) go(cur.i + 1); }
    if (e.key === 'ArrowLeft' && cur && cur.i > 0) go(cur.i - 1);
  });
  window.addEventListener('hashchange', render);

  buildHome(); render();
  /* 심해 오프닝: 아래에서 올라온 뒤 심해가 밝아진다 */
  const sp = $('#splash');
  if (sp) {
    if (cur || APP.reduced || location.hash.length > 2) sp.remove();
    else { let closed = false; const off = () => { if (closed) return; closed = true; sp.classList.add('out'); setTimeout(() => sp.remove(), 1000); }; sp.classList.add('go'); if (!new URLSearchParams(location.search).has('intro')) setTimeout(off, 4900); sp.addEventListener('click', off);
      sp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); off(); } }); }
  }
})();

