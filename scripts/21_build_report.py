"""
21_build_report.py
------------------
A4 한 장짜리 결과 보고서를 만든다. 숫자는 모두 web/data.json 에서 읽는다.
report/report.html 을 쓰고, 크롬으로 결과보고서.pdf 와 web/img/report.png 를 뽑는다.
실행: python scripts/21_build_report.py
"""
import json, os, subprocess, shutil, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
d = json.load(open(ROOT / "web/data.json", encoding="utf-8"))
h = d["v2"]["hidden"]; ml = d["v2"]["rigor"]["ml_logo"]; gm = d["derived"]["groupMedians"]; q = d["seq"]; ft = q["featured"]
loss = h["cetacea_loss"]; rd, rc = h["recall_direct"], h["recall_cited"]
nS, nFlag, nNo = d["meta"]["nSpecies"], h["n_species_flag_capable"], len(h["excluded_no_flag"])
nPub, p0, p1 = rd["n"] + rc["n"], rd["detected_annotation"] + rc["detected_annotation"], rd["detected_clean"] + rc["detected_clean"]
dol = next(s for s in d["species"] if s.get("sci") == "Tursiops truncatus")
lc = h["lineage_controls"]; land = [v["n_lost_clean"] for k, v in lc.items() if "고래" not in k]; cetc = next(v["n_lost_clean"] for k, v in lc.items() if "고래" in k)
auc = lambda k, g: "%.3f" % ml[k][g]["auc_vs_land"]
pairs = [("육상 우제류", gm["artio_land"]["OR"], "고래류", gm["cetacea"]["OR"]), ("육상 식육류", gm["carn_land"]["OR"], "기각류", gm["pinniped"]["OR"]), ("코끼리", gm["elephant"]["OR"], "매너티", gm["sirenia"]["OR"])]
mx = max(p[1] for p in pairs)
fm = lambda v: ("%.1f" % v).rstrip("0").rstrip(".") if v < 1000 else format(round(v), ",")
bars = "".join(f'<div><div class="row"><span>{a}</span><i style="width:{av / mx * 100:.1f}%"></i><b>{fm(av)}</b></div><div class="row sea"><span>{b}</span><i style="width:{bv / mx * 100:.1f}%"></i><b>{fm(bv)}</b></div></div>' for a, av, b, bv in pairs)
S = d["species"]; top = max(S, key=lambda x: x["OR"]); srt = sorted(S, key=lambda x: x["OR"]); nLow = 0
while srt[nLow].get("group") == "Cetacea": nLow += 1
rc = d["rigor"]["replication_curve"]; grid = d["v2"]["grid"]["genes"]; gAll = sum(1 for x in grid if x["in_v2"]); gNamed = sum(1 for x in grid if x["in_v2"] and x["cat"] != "그 밖")
hip = next(x for x in d["derived"]["descent"] if x["name"] == "하마"); naa = len(ft["seq"]) // 3 - 1
c = lambda v: format(round(v), ",")
f1 = lambda v: ("%.1f" % v).rstrip("0").rstrip(".")
tiles = [
 ("01", "코끼리와 돌고래", "#B5541C", f"{c(top['OR'])} → {dol['OR']}", f"냄새 유전자가 가장 많은 {top['kr']}는 {c(top['OR'])}개, 큰돌고래는 {dol['OR']}개였다. {nS}종을 줄 세우면 <b>가장 적은 {nLow}종이 모두 고래</b>였다."),
 ("02", "세 번의 입수", "#0B5CAD", f"{f1(gm['artio_land']['OR'])} → {f1(gm['cetacea']['OR'])}", f"유전자 1만 개당 개수로 맞추면 고래 {f1(gm['artio_land']['OR'])}→{f1(gm['cetacea']['OR'])}, 물범 무리 {f1(gm['carn_land']['OR'])}→{f1(gm['pinniped']['OR'])}, 매너티 {c(gm['elephant']['OR'])}→{f1(gm['sirenia']['OR'])}이다. <b>세 무리 모두 육지 친척보다 적었다.</b> 물과 뭍을 오가는 하마({f1(hip['orPer10k'])})는 줄지 않았다."),
 ("03", "멀쩡해 보이는 것", "#15161A", f"{dol['OR']} → {dol['OR_c']}", f"큰돌고래 목록의 냄새 유전자 {dol['OR']}개 가운데 <b>{dol['OR_lq']}개에 깨졌다는 꼬리표</b>가 있었다. 멀쩡한 것은 {dol['OR_c']}개뿐이다. 목록의 줄 수만 세면 손실을 놓친다."),
 ("04", "깨진 자리", "#17604A", f"{ft['stopBases']} · {ft['stopCodon']}번째", f"꼬리표 붙은 {q['n']}개의 서열을 읽으니 {q['nStopGenes']}개에 중간 정지 코돈이, {q['nIndelGenes']}개에 염기가 빠지거나 끼어든 자리가 있었다. {ft['acc']}는 {naa}칸짜리 단백질이 <b>94칸에서 끊긴다.</b>"),
 ("05", "단맛을 모른다", "#C98A00", f"0 / {h['n_cet_used']}", f"단맛과 감칠맛을 느끼는 TAS1R 유전자가 모두 멀쩡한 고래는 {h['n_cet_used']}종 가운데 <b>한 종도 없었다.</b> 고양이과는 단맛만 없었고 매너티는 둘 다 멀쩡했다. 먹이를 통째로 삼키는 습성과 맞는다."),
 ("06", "한 종으론 모른다", "#5A3FC0", f"{c(rc[0]['mean'])} → {c(rc[-1]['mean'])}", f"고래 1종만 보면 평균 {c(rc[0]['mean'])}개가 없어 보인다. {rc[-1]['k']}종을 함께 보면 <b>{c(rc[-1]['mean'])}개만 남는다.</b> 한 종의 빈칸은 자료의 빈틈일 수 있어서 여러 종을 겹쳐 보아야 한다."),
 ("07", "처음 보는 고래", "#0F8F8F", f"AUC {auc('annotation','Cetacea')} → {auc('clean','Cetacea')}", f"고래를 학습에서 통째로 빼고 시험해도 랜덤 포레스트가 고래를 물 쪽으로 놓았다. 깨진 유전자를 빼고 세면 <b>더 정확했다.</b> 물범 무리도 {auc('annotation','Pinnipedia')}→{auc('clean','Pinnipedia')}로 올랐다."),
 ("08", "유전자 지도", "#6B665C", f"{h['n_cet_used']}종 × {gAll}개", f"고래의 90% 이상에서 없거나 깨졌고 육지 우제류에서는 멀쩡한 유전자가 <b>{gAll}개</b>였다. 목록만 보면 {loss['n_annotation_based']}개이다. 기능이 알려진 {gNamed}개를 종별 지도로 그렸다."),
]
tilehtml = "".join(f'<div class="tile" style="--c:{col}"><h3><span>{n}</span>{t}</h3><strong>{k}</strong><p>{b}</p></div>' for n, t, col, k, b in tiles)
html = f"""<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><title>잃어버린 유전자 지도 결과 보고서</title>
<style>
@page{{size:1240px 1754px;margin:0}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{width:1240px;height:1754px;font-family:"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif;color:#14161c;background:#fff;font-size:17px;line-height:1.52;word-break:keep-all;overflow:hidden}}
header{{height:150px;background:linear-gradient(120deg,#07142e,#0b2a55 60%,#0e5a86);color:#fff;padding:18px 40px;display:flex;align-items:center;gap:26px;position:relative;overflow:hidden}}
header img{{height:120px;filter:drop-shadow(0 8px 18px rgba(0,0,0,.4))}}
header h1{{font-size:48px;line-height:1.1;font-weight:800}}
header p{{font-size:19px;margin-top:6px;opacity:.92}}
header small{{position:absolute;right:40px;top:22px;font-size:16px;font-weight:700;background:#FFD23F;color:#07142e;padding:4px 14px;border-radius:99px}}
header em{{position:absolute;right:40px;bottom:20px;font-style:normal;font-size:18px;font-weight:600}}
main{{height:1604px;padding:14px 26px 20px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto auto auto 1fr;gap:12px 14px}}
section{{border:2px solid #0b2a55;border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column}}
section>h2{{background:#0b2a55;color:#fff;font-size:19px;font-weight:700;padding:4px 14px}}
section>div{{padding:9px 14px 10px;flex:1}}
.full{{grid-column:1/3}}
p+p{{margin-top:5px}} b{{font-weight:800}}
.figs{{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}}
figure img{{width:100%;height:128px;object-fit:cover;object-position:top left;border:1px solid #c9ced8;border-radius:6px;display:block}}
figcaption,.cap{{font-size:13px;text-align:center;color:#333;margin-top:3px}}
table{{width:100%;border-collapse:collapse;font-size:15.2px}}
th{{background:#e8ecf3;border-top:2px solid #0b2a55;border-bottom:1px solid #0b2a55;padding:3px 6px;font-weight:800}}
td{{border-bottom:1px solid #c9ced8;padding:3px 6px;text-align:center}} td:nth-child(2){{text-align:left}}
tr:last-child td{{border-bottom:2px solid #0b2a55}}
.flow{{display:flex;gap:6px;margin-top:8px}} .flow span{{flex:1;text-align:center;background:#e8ecf3;border-radius:8px;padding:3px 2px;font-weight:700;font-size:14px}} .flow span.on{{background:#FFD23F}}
.grid8{{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}}
.tile{{border-radius:10px;background:#f3f5f9;border-top:7px solid var(--c);padding:7px 11px 9px}}
.tile h3{{font-size:16.5px;font-weight:800;display:flex;align-items:center;gap:7px}} .tile h3 span{{background:var(--c);color:#fff;border-radius:6px;padding:0 6px;font-size:14px}}
.tile strong{{display:block;font-size:29px;line-height:1.25;font-weight:800;color:var(--c);margin:2px 0 3px;white-space:nowrap;letter-spacing:-.02em}}
.tile p{{font-size:15.6px;line-height:1.48}}
.bars{{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px 18px;margin-top:10px}}
.row{{display:grid;grid-template-columns:92px 1fr 54px;align-items:center;gap:6px;font-size:14.5px;height:21px;white-space:nowrap}} .row span{{text-align:right}}
.row i{{display:block;height:12px;background:#b9bec9}} .row.sea i{{background:#1560BD}} .row b{{font-variant-numeric:tabular-nums}}
ul{{padding-left:1.1em}} li{{margin-top:4px}} li:first-child{{margin-top:0}}
.ref{{font-size:12.6px;color:#333;margin-top:7px;border-top:1px solid #c9ced8;padding-top:5px}}
</style>
<header><img src="../web/img/b3d/whale_03.png" alt=""><div><h1>잃어버린 유전자 지도</h1><p>바다로 돌아간 포유류가 잃은 유전자를 NCBI 유전체 자료에서 찾다</p></div><small>2026 BioInsight Challenge</small><em>인천과학고등학교 2학년 이도혜 · dohye0508.github.io/lost-gene-map</em></header>
<main>
<section class="full"><h2>Ⅰ. 탐구 질문과 가설</h2><div><p>고래, 물범, 매너티는 모두 바다에 살지만 조상이 서로 다르다. 세 무리는 서로 다른 때에 따로 바다로 들어갔다. 이 세 무리가 <b>같은 종류의 유전자를 잃었는지</b>를 누구나 내려받을 수 있는 NCBI 유전체 자료로 확인하고자 하였다. 물속에서는 공기 중의 냄새를 맡을 일이 줄어든다. 그래서 <b>세 무리 모두 냄새 유전자(후각수용체 유전자)가 육지 친척보다 적을 것</b>이라는 가설을 세웠다. 탐구 과정은 웹페이지의 여덟 문항으로 만들어 누구나 마우스로 직접 확인할 수 있게 하였다.</p></div></section>
<section><h2>Ⅱ. 자료 수집</h2><div><p>NCBI Gene과 RefSeq에서 <b>포유류 {nS}종</b>의 유전자 목록과 유전자 상세 표를 직접 내려받았다. NCBI는 서열이 깨져 있어 고쳐서 올린 유전자의 이름 앞에 LOW QUALITY PROTEIN이라는 꼬리표를 붙인다. 이 꼬리표를 쓰는 <b>{nFlag}종</b>을 꼬리표 분석에 썼다. 큰돌고래의 꼬리표 붙은 냄새 유전자 {q['n']}개는 서열 기록을 따로 받아 읽었다.</p>
<div class="figs"><figure><img src="../web/img/ncbi_genome.jpg"><figcaption>그림 1. NCBI 유전체 페이지(큰돌고래)</figcaption></figure><figure><img src="../web/img/ncbi_seq.jpg" style="object-position:center"><figcaption>그림 2. 서열 기록 {ft['acc']}</figcaption></figure></div></div></section>
<section><h2>Ⅲ. 탐구 방법</h2><div>
<table><tr><th>단계</th><th>한 일</th><th>정보과학 방법</th></tr>
<tr><td>전처리</td><td>이름에 후각수용체가 들어간 유전자를 종마다 셈</td><td>문자열 검색, 집계</td></tr>
<tr><td>정규화</td><td>유전자 1만 개당 개수로 맞춰 무리끼리 비교</td><td>정규화, 중앙값</td></tr>
<tr><td>정제</td><td>꼬리표가 붙은 깨진 유전자를 가려냄</td><td>조건 검색</td></tr>
<tr><td>서열 읽기</td><td>서열 기록에서 코돈을 세 글자씩 아미노산으로 옮김</td><td>기록 읽기, 번역</td></tr>
<tr><td>반복</td><td>고래를 무작위로 뽑아 함께 잃은 유전자를 셈</td><td>무작위 표본 추출 60회</td></tr>
<tr><td>AI 분석</td><td>감각 유전자 일곱 종류의 개수로 물에 사는 종을 예측</td><td>기계학습(랜덤 포레스트)</td></tr>
<tr><td>평가</td><td>시험할 무리를 학습에서 통째로 빼고 시험</td><td>교차 검증, AUC</td></tr></table>
<div class="flow"><span>질문</span><span>수집</span><span>정제</span><span>AI 분석</span><span class="on">검증</span><span>새 가설</span></div></div></section>
<section class="full"><h2>Ⅳ. 결과: 여덟 문항에서 확인한 것</h2><div><div class="grid8">{tilehtml}</div>
<div class="bars">{bars}</div><p class="cap">그림 3. 유전자 1만 개당 냄새 유전자 수(무리별 중앙값). 회색은 육지 친척, 파랑은 바다 무리</p></div></section>
<section><h2>Ⅴ. 생물학적 검증</h2><div><ul>
<li><b>논문과 비교</b>: 앞선 연구들이 고래에서 사라졌다고 보고한 유전자 {nPub}개 가운데, 목록만 보면 {p0}개가 잡혔고 꼬리표를 읽으면 <b>{p1}개</b>가 잡혔다.</li>
<li><b>서열로 확인</b>: 꼬리표가 붙은 유전자를 실제 서열 기록에서 읽어 정지 코돈의 자리를 확인하였다. 꼬리표가 없는 같은 계열 유전자는 끝까지 읽혔다.</li>
<li><b>대조군</b>: 같은 기준을 육지 무리 다섯에 적용하면 {min(land)}~{max(land)}개였고 고래는 {cetc}개였다.</li>
<li><b>AI 결과의 해석</b>: 고래는 냄새 유전자 수만으로도 육지 종과 갈린다. 그래서 높은 AUC는 새 발견이 아니라, 깨진 유전자를 빼고 센 자료가 더 정확하다는 근거로만 해석하였다.</li></ul></div></section>
<section><h2>Ⅵ. 결론, 한계와 후속 연구</h2><div><ul>
<li><b>결론</b>: 따로 바다로 들어간 세 무리 모두 냄새 유전자가 줄어 가설과 맞았다. 고래는 맛 유전자도 잃었다. 손실의 상당수는 목록이 아니라 꼬리표와 서열을 읽어야 보였다.</li>
<li><b>한계</b>: 꼬리표를 쓰지 않는 {nNo}종은 뺐다. 매너티는 한 종뿐이다. 꼬리표는 서열 기록의 정보이고, 유전자가 실제로 일을 못 하는지는 실험이 필요하다.</li>
<li><b>새 가설</b>: 땅속이나 동굴처럼 사는 곳을 바꾼 다른 포유류에서도, 쓰지 않게 된 감각 유전자가 꼬리표로 남아 있을 것이다. 같은 방법을 적용해 확인할 수 있다.</li></ul>
<p class="ref">참고 문헌: Huelsmann 외(2019) Sci. Adv. · Feng 외(2014) Genome Biol. Evol. · Kishida 외(2015) Zool. Lett. · Niimura 외(2014) Genome Res.</p></div></section>
</main></html>"""
(ROOT / "report").mkdir(exist_ok=True); src = ROOT / "report/report.html"; src.write_text(html, encoding="utf-8")
chrome = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"; prof = str(pathlib.Path(os.environ.get("TEMP", ".")) / "report_profile"); tmp = pathlib.Path(os.environ.get("TEMP", ".")); url = src.as_uri()
subprocess.run([chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={prof}", "--no-first-run", "--no-pdf-header-footer", f"--print-to-pdf={tmp / 'report.pdf'}", url], check=True, capture_output=True, timeout=90)
subprocess.run([chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={prof}", "--no-first-run", "--hide-scrollbars", "--window-size=1240,1754", "--force-device-scale-factor=1.5", f"--screenshot={tmp / 'report.png'}", url], check=True, capture_output=True, timeout=90)
shutil.copy(tmp / "report.pdf", ROOT / "결과보고서.pdf"); shutil.copy(tmp / "report.png", ROOT / "web/img/report.png")
print("ok", (ROOT / "web/img/report.png").stat().st_size // 1024, "KB")
