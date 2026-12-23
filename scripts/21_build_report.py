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
pairs = [("육상 우제류", gm["artio_land"]["OR"], "고래류", gm["cetacea"]["OR"]), ("육상 식육류", gm["carn_land"]["OR"], "기각류(물범 무리)", gm["pinniped"]["OR"]), ("코끼리", gm["elephant"]["OR"], "매너티", gm["sirenia"]["OR"])]
mx = max(p[1] for p in pairs)
fm = lambda v: ("%.1f" % v).rstrip("0").rstrip(".") if v < 1000 else format(round(v), ",")
bars = "".join(f'<div class="pair"><div class="row"><span>{a}</span><i style="width:{av / mx * 100:.1f}%"></i><b>{fm(av)}</b></div><div class="row sea"><span>{b}</span><i style="width:{bv / mx * 100:.1f}%"></i><b>{fm(bv)}</b></div></div>' for a, av, b, bv in pairs)
html = f"""<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><title>잃어버린 유전자 지도 결과 보고서</title>
<style>
@page{{size:1240px 1754px;margin:0}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{width:1240px;height:1754px;font-family:"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif;color:#14161c;background:#fff;font-size:18px;line-height:1.56;word-break:keep-all;overflow:hidden}}
header{{height:196px;background:linear-gradient(120deg,#07142e,#0b2a55 60%,#0e5a86);color:#fff;padding:26px 44px;display:flex;align-items:center;gap:30px;position:relative;overflow:hidden}}
header img{{height:150px;filter:drop-shadow(0 8px 18px rgba(0,0,0,.4))}}
header h1{{font-size:54px;line-height:1.1;font-weight:800}}
header p{{font-size:21px;margin-top:8px;opacity:.92}}
header small{{position:absolute;right:44px;top:30px;font-size:17px;font-weight:700;background:#FFD23F;color:#07142e;padding:5px 14px;border-radius:99px}}
header em{{position:absolute;right:44px;bottom:28px;font-style:normal;font-size:19px;font-weight:600}}
main{{height:1558px;padding:20px 30px 26px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto 1fr;gap:16px 18px}}
section{{border:2px solid #0b2a55;border-radius:14px;overflow:hidden;background:#fff}}
section>h2{{background:#0b2a55;color:#fff;font-size:21px;font-weight:700;padding:6px 16px}}
section>div{{padding:11px 16px 13px}}
.full{{grid-column:1/3}} .col{{display:flex;flex-direction:column;gap:16px;min-height:0}} .col section:last-child{{flex:1}}
h3{{font-size:18.5px;font-weight:800;margin:9px 0 4px}} h3:first-child{{margin-top:0}}
p+p{{margin-top:6px}} b{{font-weight:800}}
.figs{{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:9px}}
figure img{{width:100%;height:150px;object-fit:cover;object-position:top left;border:1px solid #c9ced8;border-radius:6px;display:block}}
figcaption,.cap{{font-size:14.5px;text-align:center;color:#333;margin-top:4px}}
table{{width:100%;border-collapse:collapse;font-size:16px;margin-top:4px}}
th{{background:#e8ecf3;border-top:2px solid #0b2a55;border-bottom:1px solid #0b2a55;padding:4px 6px;font-weight:800}}
td{{border-bottom:1px solid #c9ced8;padding:4px 6px;text-align:center}} td:nth-child(2){{text-align:left}}
tr:last-child td{{border-bottom:2px solid #0b2a55}}
.flow{{display:flex;gap:6px;margin-top:10px}} .flow span{{flex:1;text-align:center;background:#e8ecf3;border-radius:8px;padding:5px 2px;font-weight:700;font-size:15.5px}} .flow span.on{{background:#FFD23F}}
.pair{{margin-top:7px}} .row{{display:grid;grid-template-columns:150px 1fr 62px;align-items:center;gap:8px;font-size:15.5px;height:21px}} .row span{{text-align:right}}
.row i{{display:block;height:15px;background:#b9bec9}} .row.sea i{{background:#1560BD}} .row b{{font-variant-numeric:tabular-nums}}
.tiles{{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px}}
.tile{{background:#f1f4f9;border-radius:10px;padding:8px 12px;text-align:center}} .tile strong{{display:block;font-size:35px;line-height:1.15;color:#E8457A;font-weight:800}} .tile strong s{{text-decoration:none;color:#8a90a0;font-size:.7em}} .tile span{{font-size:15px}}
ul{{padding-left:1.1em}} li{{margin-top:4px}}
.ref{{font-size:13.5px;color:#333;margin-top:8px;border-top:1px solid #c9ced8;padding-top:6px}}
</style>
<header><img src="../web/img/b3d/whale_03.png" alt=""><div><h1>잃어버린 유전자 지도</h1><p>바다로 돌아간 포유류가 잃은 유전자를 NCBI 유전체 자료에서 찾다</p></div><small>2026 BioInsight Challenge</small><em>인천과학고등학교 2학년 이도혜</em></header>
<main>
<section class="full"><h2>Ⅰ. 탐구 질문과 가설</h2><div><p>고래, 물범, 매너티는 모두 바다에 살지만 조상이 서로 다르다. 세 무리는 서로 다른 때에 따로 바다로 들어갔다. 이 세 무리가 <b>같은 종류의 유전자를 잃었는지</b>를 누구나 내려받을 수 있는 NCBI 유전체 자료로 확인하고자 하였다. 물속에서는 공기 중의 냄새를 맡을 일이 줄어든다. 그래서 <b>세 무리 모두 냄새 유전자(후각수용체 유전자)가 육지 친척보다 적을 것</b>이라는 가설을 세웠다.</p></div></section>
<div class="col">
<section><h2>Ⅱ. 자료 수집</h2><div><p>NCBI Gene과 RefSeq에서 <b>포유류 {nS}종</b>의 유전자 목록과 유전자 상세 표를 직접 내려받았다. NCBI는 서열이 깨져 있어 고쳐서 올린 유전자의 이름 앞에 LOW QUALITY PROTEIN이라는 꼬리표를 붙인다. 이 꼬리표를 쓰는 <b>{nFlag}종</b>을 꼬리표 분석에 썼다. 큰돌고래의 꼬리표 붙은 냄새 유전자 {q['n']}개는 서열 기록을 따로 받아 읽었다.</p>
<div class="figs"><figure><img src="../web/img/ncbi_genome.jpg"><figcaption>그림 1. NCBI 유전체 페이지(큰돌고래)</figcaption></figure><figure><img src="../web/img/ncbi_seq.jpg" style="object-position:center"><figcaption>그림 2. 서열 기록 {ft['acc']}</figcaption></figure></div></div></section>
<section><h2>Ⅲ. 탐구 방법</h2><div>
<table><tr><th>단계</th><th>한 일</th><th>정보과학 방법</th></tr>
<tr><td>전처리</td><td>이름에 후각수용체가 들어간 유전자를 종마다 셈</td><td>문자열 검색, 집계</td></tr>
<tr><td>정규화</td><td>유전자 1만 개당 개수로 맞춰 무리끼리 비교</td><td>정규화, 중앙값</td></tr>
<tr><td>정제</td><td>꼬리표가 붙은 깨진 유전자를 가려냄</td><td>조건 검색</td></tr>
<tr><td>반복</td><td>고래를 무작위로 뽑아 함께 잃은 유전자를 셈</td><td>무작위 표본 추출 60회</td></tr>
<tr><td>AI 분석</td><td>감각 유전자 일곱 종류의 개수로 물에 사는 종을 예측</td><td>기계학습(랜덤 포레스트)</td></tr>
<tr><td>평가</td><td>시험할 무리를 학습에서 통째로 빼고 시험</td><td>교차 검증, AUC</td></tr></table>
<p class="cap">표 1. 단계별로 한 일과 쓴 방법</p>
<div class="flow"><span>질문</span><span>수집</span><span>정제</span><span>AI 분석</span><span class="on">검증</span><span>새 가설</span></div>
<p style="margin-top:8px">AI가 낸 결과는 그대로 받아들이지 않고, 앞선 논문의 유전자 목록과 실제 서열 기록으로 다시 확인하였다.</p></div></section>
<section><h2>Ⅵ. 한계와 후속 연구</h2><div><ul>
<li>꼬리표를 쓰지 않는 {nNo}종은 꼬리표 분석에서 뺐다. 이 종들은 서열을 직접 맞대어 확인해야 한다.</li>
<li>꼬리표는 서열 기록에 적힌 정보이다. 유전자가 실제로 일을 못 하는지는 실험으로 확인해야 한다.</li>
<li><b>새 가설</b>: 땅속이나 동굴처럼 사는 곳을 바꾼 다른 포유류에서도, 쓰지 않게 된 감각 유전자가 꼬리표로 남아 있을 것이다. 같은 방법을 이 동물들에게 적용해 확인할 수 있다.</li></ul></div></section>
</div>
<div class="col">
<section><h2>Ⅳ. 결과</h2><div>
<h3>1. 세 무리 모두 냄새 유전자가 육지 친척보다 적었다</h3>{bars}
<p class="cap">그림 3. 유전자 1만 개당 냄새 유전자 수(무리별 중앙값). 회색은 육지 친척, 파랑은 바다 무리</p>
<h3>2. 목록에는 보이지 않는 손실이 숨어 있었다</h3>
<p>큰돌고래의 목록에는 냄새 유전자가 {dol['OR']}개 있지만 그중 <b>{dol['OR_lq']}개는 깨져 있었고</b> 멀쩡한 것은 {dol['OR_c']}개였다.</p>
<div class="tiles"><div class="tile"><strong><s>{loss['n_annotation_based']} →</s> {loss['n_clean_based']}개</strong><span>고래 {h['n_cet_used']}종이 함께 잃은 유전자<br>(목록만 볼 때 → 꼬리표를 읽을 때)</span></div><div class="tile"><strong>{q['nStopGenes']} / {q['n']}개</strong><span>큰돌고래의 깨진 냄새 유전자 가운데<br>중간에 정지 코돈이 있는 것</span></div></div>
<h3>3. 기계학습 모델이 처음 보는 고래를 가려냈다</h3>
<table><tr><th>시험한 무리</th><th>목록 그대로 셀 때</th><th>깨진 것을 빼고 셀 때</th></tr>
<tr><td>고래류</td><td style="text-align:center">{auc('annotation','Cetacea')}</td><td><b>{auc('clean','Cetacea')}</b></td></tr>
<tr><td>기각류</td><td style="text-align:center">{auc('annotation','Pinnipedia')}</td><td><b>{auc('clean','Pinnipedia')}</b></td></tr></table>
<p class="cap">표 2. 육지 종보다 물 쪽으로 놓을 확률(AUC). 1에 가까울수록 잘 가려낸 것이다</p></div></section>
<section><h2>Ⅴ. 생물학적 검증</h2><div><ul>
<li><b>논문과 비교</b>: 앞선 연구들이 고래에서 사라졌다고 보고한 유전자 {nPub}개 가운데, 목록만 보면 {p0}개가 잡혔고 꼬리표를 읽으면 <b>{p1}개</b>가 잡혔다.</li>
<li><b>서열로 확인</b>: 큰돌고래의 {ft['acc']}는 {ft['stopCodon']}번째 코돈이 정지 코돈 {ft['stopBases']}이다. 단백질이 94번째 아미노산에서 끊긴다.</li>
<li><b>대조군</b>: 같은 기준을 육지 무리 다섯에 적용하면 {min(land)}~{max(land)}개였고 고래는 {cetc}개였다.</li>
<li><b>AI 결과의 해석</b>: 고래는 냄새 유전자 수만으로도 육지 종과 갈린다. 그래서 높은 AUC는 새 발견이 아니라, 깨진 유전자를 빼고 센 자료가 더 정확하다는 근거로만 해석하였다.</li></ul>
<p class="ref">참고 문헌: Huelsmann 외(2019) Science Advances · Feng 외(2014) Genome Biology and Evolution · Kishida 외(2015) Zoological Letters · Niimura 외(2014) Genome Research</p></div></section>
</div></main></html>"""
(ROOT / "report").mkdir(exist_ok=True); src = ROOT / "report/report.html"; src.write_text(html, encoding="utf-8")
chrome = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"; prof = str(pathlib.Path(os.environ.get("TEMP", ".")) / "report_profile"); tmp = pathlib.Path(os.environ.get("TEMP", ".")); url = src.as_uri()
subprocess.run([chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={prof}", "--no-first-run", "--no-pdf-header-footer", f"--print-to-pdf={tmp / 'report.pdf'}", url], check=True, capture_output=True, timeout=90)
subprocess.run([chrome, "--headless=new", "--disable-gpu", f"--user-data-dir={prof}", "--no-first-run", "--hide-scrollbars", "--window-size=1240,1754", "--force-device-scale-factor=1.5", f"--screenshot={tmp / 'report.png'}", url], check=True, capture_output=True, timeout=90)
shutil.copy(tmp / "report.pdf", ROOT / "결과보고서.pdf"); shutil.copy(tmp / "report.png", ROOT / "web/img/report.png")
print("ok", (ROOT / "web/img/report.png").stat().st_size // 1024, "KB")
