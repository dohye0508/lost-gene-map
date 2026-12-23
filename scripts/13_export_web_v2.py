"""
13_export_web_v2.py
-------------------
08, 09 가 만든 web/data.json 에 '숨은 손실' 분석(11, 12번) 결과를 덧붙인다.
새 숫자를 만들지 않는다. results/ 의 값을 옮겨 담기만 한다.

덧붙이는 것
  species[*]   가족별 깨끗함/LQ 개수, 유전체 LQ 비율, 위유전자 주석 여부, TAS1R 세 유전자 상태,
               계통 제외 교차검증 점수
  v2.hidden    11_hidden_losses.py 결과
  v2.rigor     12_hidden_rigor.py 결과
  v2.grid      고래 29종 x 손실 유전자 격자
"""
import csv
import json
import os
import re

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "results")
WEB = os.path.join(HERE, "web")

def load(name):
    return list(csv.DictReader(open(os.path.join(OUT, name), encoding="utf-8"), delimiter="\t"))
def jload(name):
    return json.load(open(os.path.join(OUT, name), encoding="utf-8"))

data = json.load(open(os.path.join(WEB, "data.json"), encoding="utf-8"))
sv2 = {r["tax_id"]: r for r in load("species_v2.tsv")}
hidden = jload("hidden.json")
rigor = jload("hidden_rigor.json")
grid = jload("absence_grid.json")
FAMS = ["OR", "TAS2R", "TAS1R", "V1R", "V2R", "TAAR", "KRTAP"]

tas = {}
for r in rigor.get("tas1r_species", []):
    tas[r["tax_id"]] = r
# TAS1R 상태는 12번이 일부 집단만 내보냈으므로, 전 종의 상태를 species_v2 의 개수로 보완하지 않고
# 격자에 필요한 집단(고래·기각·바다소·수달)만 쓴다.

kr_of = {s["sci"]: s["kr"] for s in data["species"]}
for s in data["species"]:
    r = sv2.get(s["taxid"])
    if not r:
        continue
    s["flagOK"] = r.get("flag_ok") == "1"      # LOW QUALITY 표시를 다는 주석인가 (NCBI RefSeq 파이프라인)
    s["nPseudoGenome"] = int(r["n_pseudo_genome"])
    if not s["flagOK"]:
        continue
    for fam in FAMS:
        s[fam + "_c"] = int(r[f"{fam}_clean"])
        s[fam + "_lq"] = int(r[f"{fam}_lq"])
        s[fam + "_c10k"] = float(r[f"{fam}_clean_p10k"])
    s["lqFrac"] = float(r["lq_frac"]) if r["lq_frac"] != "" else None
    s["mlGroup"] = r["group"]
    s["aq"] = int(r["aquatic"])
    s["sA"] = float(r["score_annotation"])
    s["sC"] = float(r["score_clean"])
    if s["taxid"] in tas:
        t = tas[s["taxid"]]
        s["t1"] = [t["TAS1R1"], t["TAS1R2"], t["TAS1R3"]]

# 격자: 한국어 이름과 유전자 묶음
def category(sym, desc):
    d = desc.lower()
    if re.search(r"keratin|trichohyalin|cornified|kprp", d):
        return "케라틴 계열"
    if re.search(r"olfactory receptor|taste [12] receptor|trace amine", d):
        return "냄새·맛 수용체"
    return "그 밖"
for sp in grid["species"]:
    sp["kr"] = kr_of.get(sp["sci"], "")
for g in grid["genes"]:
    g["cat"] = category(g["Symbol"], g["description"])
    ls = g.pop("land_states")
    g["land_n"] = len(ls)
    g["land_clean_n"] = sum(1 for x in ls if x == 3)
for g in grid["genes"]:
    if g["cat"] == "그 밖" and g.get("published"):
        g["cat"] = "선행 연구가 보고한 유전자"
order = {"냄새·맛 수용체": 0, "케라틴 계열": 1, "선행 연구가 보고한 유전자": 2, "그 밖": 3}
grid["genes"].sort(key=lambda g: (order[g["cat"]], g["Symbol"]))

rigor_out = {k: v for k, v in rigor.items() if k != "tas1r_species"}
data["v2"] = {"hidden": hidden, "rigor": rigor_out, "grid": grid}

data["refs"] = [
    {"id": "huelsmann2019", "authors": "Huelsmann M, Hecker N, Springer MS, Gatesy J, Sharma V, Hiller M", "year": 2019,
     "title": "Genes lost during the transition from land to water in cetaceans highlight genomic changes associated with aquatic adaptations",
     "journal": "Science Advances 5(9): eaaw6671", "doi": "10.1126/sciadv.aaw6671"},
    {"id": "kishida2015", "authors": "Kishida T, Thewissen JGM, Hayakawa T, Imai H, Agata K", "year": 2015,
     "title": "Aquatic adaptation and the evolution of smell and taste in whales",
     "journal": "Zoological Letters 1: 9", "doi": "10.1186/s40851-014-0002-z"},
    {"id": "jiang2012", "authors": "Jiang P, Josue J, Li X, Glaser D, Li W, Brand JG, Margolskee RF, Reed DR, Beauchamp GK", "year": 2012,
     "title": "Major taste loss in carnivorous mammals",
     "journal": "Proc Natl Acad Sci USA 109(13): 4956-4961", "doi": "10.1073/pnas.1118360109"},
    {"id": "feng2014", "authors": "Feng P, Zheng J, Rossiter SJ, Wang D, Zhao H", "year": 2014,
     "title": "Massive losses of taste receptor genes in toothed and baleen whales",
     "journal": "Genome Biology and Evolution 6(6): 1254-1265", "doi": "10.1093/gbe/evu095"},
    {"id": "niimura2014", "authors": "Niimura Y, Matsui A, Touhara K", "year": 2014,
     "title": "Extreme expansion of the olfactory receptor gene repertoire in African elephants and evolutionary dynamics of orthologous gene groups in 13 placental mammals",
     "journal": "Genome Research 24(9): 1485-1496", "doi": "10.1101/gr.169532.113"},
    {"id": "mcgowen2008", "authors": "McGowen MR, Clark C, Gatesy J", "year": 2008,
     "title": "The vestigial olfactory receptor subgenome of odontocete whales: phylogenetic congruence between gene-tree reconciliation and supermatrix methods",
     "journal": "Systematic Biology 57(4): 574-590", "doi": "10.1080/10635150802304787"},
]

with open(os.path.join(WEB, "data.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(f"web/data.json 갱신 ({os.path.getsize(os.path.join(WEB, 'data.json'))/1024:.0f} KB)")
print("격자:", len(grid["species"]), "종 x", len(grid["genes"]), "유전자;",
      {c: sum(1 for g in grid["genes"] if g["cat"] == c) for c in order})
cat = next((s for s in data["species"] if s["sci"] == "Felis catus"), None)
if cat:
    print("고양이 TAS1R:", cat.get("TAS1R"), cat.get("TAS1R_ps"), cat.get("TAS1R_c"), cat.get("TAS1R_lq"))
