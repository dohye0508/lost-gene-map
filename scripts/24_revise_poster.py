"""
24_revise_poster.py
-------------------
연구 포스터(report/poster_src/poster_base.pdf)를 고쳐 report/poster.pdf와 web/img/poster.webp를 만든다.
바탕 PDF의 배치는 그대로 두고, 고칠 칸만 흰색으로 덮은 뒤 web/data.json의 값으로 다시 쓴다.
  - 칸 테두리 색을 머리띠와 같은 색으로 맞추고, 머리띠보다 테두리가 3pt 튀어나오던 것을 없앤다.
  - 오른쪽 위 칸: 품질 경고가 유전체 조립 품질 탓인지 확인한 표
  - 결과 1, 2: 표본이 적은 무리 밝히기, 기계학습에 육상 대조군 추가
  - 결론: 한계, 후속 연구
실행: python -X utf8 scripts/24_revise_poster.py
"""
import json, pathlib, pymupdf
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "report" / "poster_src"
d = json.loads((ROOT / "web" / "data.json").read_text(encoding="utf-8"))
H, R = d["v2"]["hidden"], d["v2"]["rigor"]

# ---- 글꼴: 윈도우의 Noto Sans KR 가변 글꼴에서 보통(400)과 굵게(700)를 뽑아 쓴다
for nm, wg in (("Regular", 400), ("Bold", 700)):
    p = SRC / f"NotoSansKR-{nm}.ttf"
    if not p.exists():
        f = instancer.instantiateVariableFont(TTFont(r"C:\Windows\Fonts\NotoSansKR-VF.ttf"), {"wght": wg}); f.save(str(p))
FR, FB = pymupdf.Font(fontfile=str(SRC / "NotoSansKR-Regular.ttf")), pymupdf.Font(fontfile=str(SRC / "NotoSansKR-Bold.ttf"))

doc = pymupdf.open(str(SRC / "poster_base.pdf")); pg = doc[0]
OPS = []          # 글자는 모아 두었다가, 쓴 글자만 남긴 글꼴을 만든 뒤 한꺼번에 넣는다
NAVY, INK, GRID, HEAD = (0x22 / 255, 0x24 / 255, 0x49 / 255), (0x11 / 255,) * 3, (0x77 / 255,) * 3, (0xe9 / 255, 0xea / 255, 0xf0 / 255)
ASC = 1.16   # 글줄 위에서 밑선까지

def text(x, y0, s, size, bold=False, color=INK, align="l", x1=None):
    f = FB if bold else FR; w = f.text_length(s, size)
    if align == "c": x = (x + x1) / 2 - w / 2
    elif align == "r": x = x1 - w
    OPS.append(((x, y0 + ASC * size), s, bold, size, color)); return w

def wrap(s, size, width, bold=False):
    f = FB if bold else FR; lines, cur = [], ""
    for wd in s.split(" "):
        t = (cur + " " + wd).strip()
        if f.text_length(t, size) <= width: cur = t
        else: lines.append(cur); cur = wd
    if cur: lines.append(cur)
    return lines

def para(x, y0, s, size, width, lead, maxlines=None, tag=""):
    ls = wrap(s, size, width)
    if maxlines and len(ls) > maxlines: raise SystemExit(f"{tag}: {len(ls)}줄, 허용 {maxlines}줄\n" + "\n".join(ls))
    for i, l in enumerate(ls): text(x, y0 + i * lead, l, size)
    return y0 + len(ls) * lead

def table(x0, x1, y0, cols, rows, rowh=47, size=30, first=.26):
    """바탕 포스터의 표와 같은 모양: 머리 줄은 옅은 회색, 위아래는 굵은 남색 줄"""
    n = len(cols); cw = [(x1 - x0) * first] + [(x1 - x0) * (1 - first) / (n - 1)] * (n - 1)
    xs = [x0]; [xs.append(xs[-1] + c) for c in cw]
    pg.draw_rect(pymupdf.Rect(x0, y0, x1, y0 + rowh), color=None, fill=HEAD)
    for yy, hh in ((y0, 2), (y0 + rowh, 2)): pg.draw_rect(pymupdf.Rect(x0, yy, x1, yy + hh), color=None, fill=NAVY)
    for j, c in enumerate(cols): text(xs[j], y0 + (rowh - size * 1.45) / 2, c, size, True, align="c", x1=xs[j + 1])
    for i, r in enumerate(rows):
        yy = y0 + rowh * (i + 1)
        for j, c in enumerate(r): text(xs[j], yy + (rowh - size * 1.45) / 2 + 1, c, size, align="c", x1=xs[j + 1])
        last = i == len(rows) - 1
        pg.draw_rect(pymupdf.Rect(x0, yy + rowh, x1, yy + rowh + (3 if last else 1)), color=None, fill=NAVY if last else GRID)
    return y0 + rowh * (len(rows) + 1) + 3

def replay(dr, fill=None):
    sh = pg.new_shape()
    for it in dr["items"]:
        if it[0] == "l": sh.draw_line(it[1], it[2])
        elif it[0] == "c": sh.draw_bezier(it[1], it[2], it[3], it[4])
        elif it[0] == "re": sh.draw_rect(it[1])
    sh.finish(color=NAVY, fill=fill, width=6, closePath=True); sh.commit()

# ---- 1. 테두리. 칸마다 색이 달랐고(보라, 남색, 파랑), 흰 칸의 테두리가 머리띠보다 3pt 밖으로 나와 있었다.
panels = [x for x in pg.get_drawings() if x["rect"].width > 900 and x["rect"].height > 250 and len(x["items"]) == 8]
key = lambda r: tuple(round(v) for v in r)
for x in panels:
    k = key(x["rect"])
    clear = k in ((1202, 778, 2324, 1186), (1202, 2896, 2324, 3340))      # 통째로 다시 쓰는 두 칸은 흰색으로 채운다
    replay(x, fill=(1, 1, 1) if clear else None)

L, Rr, W = 1228, 2296, 2296 - 1228
pc = lambda v: f"{v * 100:.1f}"
f3 = lambda v: f"{v:.3f}"

# ---- 2. 오른쪽 위 칸: 품질 경고는 조립 품질 탓인가
fam = R["lq_by_family"]; ce, ar = fam["고래류"], fam["육상 우제류"]
text(L, 790, "4. 품질 경고와 유전체 조립 품질의 구분", 40, True)
para(L, 861, f"고래류는 유전체 전체의 품질 경고 비율도 높아 조립 품질의 차이가 섞여 있다. "
     f"그러나 경고는 후각수용체에 몰려 있어 유전체 평균의 약 {ce['OR'] / ce['genome']:.0f}배였다.", 30.6, W, 40, 2, "칸4")
cap = "[Table 3. 유전자 계열별 품질 경고 비율의 중앙값(%)]"; text(L, 952, cap, 26, align="c", x1=Rr)
table(L, Rr, 996, ["구분", "유전체 전체", "ZNF 계열", "SLC 계열", "후각수용체"],
      [[f"고래류 {ce['n']}종", pc(ce["genome"]), pc(ce["ZNF"]), pc(ce["SLC"]), pc(ce["OR"])],
       [f"육상 우제류 {ar['n']}종", pc(ar["genome"]), pc(ar["ZNF"]), pc(ar["SLC"]), pc(ar["OR"])]], rowh=46, first=.28)

# ---- 3. 결과 1, 2
pg.draw_rect(pymupdf.Rect(1224, 1300, 2302, 1998), color=None, fill=(1, 1, 1))
gm = d["derived"]["groupMedians"]; g1 = lambda k: f"{gm[k]['OR']:g}"
text(L, 1304, "1. 해양 포유류와 육상 근연군의 후각수용체 비교", 40, True)
y = para(L, 1375, f"유전자 1만 개당 후각수용체 수의 중앙값은 육상 우제류 {g1('artio_land')}개, 고래류 {g1('cetacea')}개였다. "
         f"기각류와 매너티도 각각 육상 식육류, 코끼리류보다 적었다. 다만 매너티는 {gm['sirenia']['n']}종, 코끼리류는 {gm['elephant']['n']}종뿐이어서 참고로만 보았다.", 31, W, 42.4, 3, "결과1")
A, C = R["ml_logo"]["annotation"], R["ml_logo"]["clean"]; CT = ["Chiroptera", "Primates", "Rodentia", "Carnivora", "Artiodactyla"]
rng = lambda m: f"{min(m[k]['auc_vs_other_land'] for k in CT):.2f}~{max(m[k]['auc_vs_other_land'] for k in CT):.2f}"
assert max(C[k]["auc_vs_other_land"] for k in CT) < min(C["Cetacea"]["auc_vs_land"], C["Pinnipedia"]["auc_vs_land"])
y += 26; text(L, y, "2. 랜덤 포레스트를 이용한 서식 환경 분류", 40, True); y += 73
y = para(L, y, "유전자 7개 계열의 개수로 학습하고 한 무리를 통째로 제외한 뒤 그 무리가 육상종보다 수생 쪽 점수를 받는지 AUC로 보았다. "
         "경고가 붙은 유전자를 빼고 세자 고래류와 기각류의 AUC가 높아졌고, 같은 방식으로 제외한 육상 5무리보다 높았다. "
         "다만 고래류는 후각수용체 수만으로도 구분되어 새 발견으로 보지는 않았다.", 31, W, 42.4, 4, "결과2")
cap4 = "[Table 4. 제외한 무리의 분류 성능(AUC). 대조군은 박쥐류, 영장류, 설치류, 식육류, 우제류]"
if FR.text_length(cap4, 26) > W: cap4 = "[Table 4. 제외한 무리의 분류 성능(AUC)]"; print("대조군 이름은 표 제목에 못 넣음")
y += 8; text(L, y, cap4, 26, align="c", x1=Rr); y += 44
yb = table(L, Rr, y, ["유전자 개수", "고래류", "기각류", "육상 대조군 5무리"],
           [["경고 포함", f3(A["Cetacea"]["auc_vs_land"]), f3(A["Pinnipedia"]["auc_vs_land"]), rng(A)],
            ["경고 제외", f3(C["Cetacea"]["auc_vs_land"]), f3(C["Pinnipedia"]["auc_vs_land"]), rng(C)]], rowh=46, first=.24)
if yb > 1998: raise SystemExit(f"결과 2가 칸을 넘는다: {yb}")
print("결과 2 표 아래", round(yb))

# ---- 4. 결과 3의 글: 한 종만 썼을 때와 견준다
cv = H["replication_curve_clean"]; cl = H["cetacea_loss"]
pg.draw_rect(pymupdf.Rect(1224, 2074, 2302, 2216), color=None, fill=(1, 1, 1))
para(L, 2079, f"고래류 {H['n_cet_used']}종의 90% 이상에서 없거나 품질 경고가 있고, 육상 우제류의 90% 이상에서 경고 없이 기록된 유전자는 {cl['n_clean_based']}개였다. "
     f"고래 한 종만 쓰면 같은 기준에서 평균 {cv[0]['mean']:.0f}개가 잡혔다. 이 중 37개의 종별 기록 상태를 나타내었다.", 31, W, 42.4, 3, "결과3")

# ---- 5. 결론: 한계, 후속 연구
rd, rc = H["recall_direct"], H["recall_cited"]; ts = {(t["lost_max"], t["kept_min"]): t["n_lost"] for t in R["threshold_sensitivity"]}
tas = R["tas1r"]["고래류"]; assert tas["all_three_clean"] == 0
def conclusion(CS, CL, draw):
    global OPS
    keep = list(OPS)
    y = para(L, 2909, f"세 해양 포유류 집단 모두 육상 근연군보다 후각수용체 유전자의 비율이 낮았다. 고래류 {tas['n']}종에는 단맛이나 감칠맛 수용체 쌍이 "
             f"경고 없이 기록된 종이 없었다.", CS, W, CL, None, "결론1")
    y = para(L, y + 14, f"품질 경고를 반영하자 선행 연구가 다룬 고래류 손실 유전자 {rd['n'] + rc['n']}개 중 찾은 수가 "
             f"{rd['detected_annotation'] + rc['detected_annotation']}개에서 {rd['detected_clean'] + rc['detected_clean']}개로 늘었다. "
             f"기준을 90%에서 95%로 높여도 후보 {ts[(0.05, 0.95)]}개가 남았다. 목록의 등재 여부만 보면 고래류의 유전자 손실을 적게 세게 된다.", CS, W, CL, None, "결론2")
    y = para(L, y + 14, f"다만 품질 경고에는 서열 예측 오류가 섞일 수 있고 경고를 쓰지 않는 {len(H['excluded_no_flag'])}종은 빠졌다. 기능 상실은 실험으로 확인해야 한다. "
             "후속 연구로 땅속이나 동굴로 옮겨 간 포유류에서도 감각 유전자에 경고가 몰리는지 확인하고자 한다.", CS, W, CL, None, "결론3")
    if not draw: OPS = keep
    return y
for CS, CL in ((32, 44), (31, 42.5), (30, 41), (29.5, 40)):
    if conclusion(CS, CL, False) <= 3322: break
y = conclusion(CS, CL, True); print("결론 글자", CS)
print("결론 아래", round(y)); 
if y > 3328: raise SystemExit("결론이 칸을 넘는다")

from fontTools import subset
for bold, nm in ((False, "Regular"), (True, "Bold")):
    chars = "".join(o[1] for o in OPS if o[2] == bold)
    opt = subset.Options(); opt.layout_features = []; opt.name_IDs = ["*"]; opt.notdef_outline = True
    ss = subset.Subsetter(opt); f = TTFont(str(SRC / f"NotoSansKR-{nm}.ttf")); ss.populate(text=chars + " "); ss.subset(f)
    sp = SRC / f"_subset-{nm}.ttf"; f.save(str(sp)); pg.insert_font(fontname="krb" if bold else "kr", fontfile=str(sp))
for pt, s_, bold, size, color in OPS: pg.insert_text(pt, s_, fontname="krb" if bold else "kr", fontsize=size, color=color)
out = ROOT / "report" / "poster.pdf"
doc.save(str(out), garbage=3, deflate=True); print("pdf", out.stat().st_size // 1024, "KB")
# 그림으로 옮기기: MuPDF는 바탕 PDF의 글꼴을 잘못 그려서 poppler(pdftoppm)를 쓴다
import subprocess, tempfile, os
tmp = os.path.join(tempfile.mkdtemp(), "p")
subprocess.run(["pdftoppm", "-png", "-singlefile", "-scale-to-y", "3000", "-scale-to-x", "-1", str(out), tmp], check=True)
from PIL import Image
im = Image.open(tmp + ".png").convert("RGB"); im.save(str(ROOT / "web" / "img" / "poster.webp"), quality=86, method=6); print("webp", im.size)
