"""
06_convergence.py
-----------------
감각·털 유전자 레퍼토리로 수렴 진화를 검정한다.

(A) 교란 통제
    레퍼토리가 작은 게 '주석이 얕아서'는 아닌지, 조립 품질 때문은 아닌지 확인한다.
(B) 두 번의 독립적인 육상 -> 바다 전이
    우제류 안(육상 vs 고래류)과 식육목 안(육상 vs 해달 vs 기각류)에서 각각 비교한다.
    두 계통은 각자 따로 바다로 갔으므로, 같은 방향의 변화가 나오면 수렴이다.
(C) 선행 연구의 예측 검정
    Kishida et al. 2015: 이빨고래는 후각이 없고 수염고래는 남아 있다.
    우리 데이터로 독립 검정한다.
(D) 계통을 통째로 빼고 학습하는 머신러닝
    "바다표범과 매너티만 보고 배운 규칙이, 한 번도 본 적 없는 고래를 알아보는가"
    이것이 수렴 가설의 가장 직접적인 검정이다.

출력: results/convergence.json, results/ml_results.json
"""
import csv
import json
import os
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "results")
rng = np.random.default_rng(20261224)

rows = list(csv.DictReader(open(os.path.join(OUT, "sensory_repertoire.tsv"),
                                encoding="utf-8"), delimiter="\t"))
tax = {r["tax_id"]: r for r in csv.DictReader(
    open(os.path.join(OUT, "taxonomy.tsv"), encoding="utf-8"), delimiter="\t")}

FAMS = ["OR", "TAS2R", "TAS1R", "V1R", "V2R", "TAAR", "KRTAP"]

def f(r, k, default=0.0):
    try:
        return float(r[k])
    except (ValueError, KeyError, TypeError):
        return default

for r in rows:
    r["_total_pc"] = f(r, "total_pc_genes")
    r["_contig"] = f(r, "contig_count", 1.0)
    r["_lineage"] = tax[r["tax_id"]]["lineage"]
    for fam in FAMS:
        n = f(r, f"{fam}_intact")
        r[f"_{fam}"] = n
        # 전체 단백질코딩 유전자 1만 개당 개수 - 주석 깊이를 통제한 값
        r[f"_{fam}_per10k"] = 10000.0 * n / r["_total_pc"] if r["_total_pc"] else 0.0

res = {}

# ================================================================ (A) 교란 통제
print("=== (A) 교란 통제 ===")
ok = [r for r in rows if r["_total_pc"] > 0 and r["_contig"] > 0]
orv = np.array([r["_OR"] for r in ok])
pcv = np.array([r["_total_pc"] for r in ok])
cgv = np.log10(np.array([r["_contig"] for r in ok]))
r_pc = float(np.corrcoef(orv, pcv)[0, 1])
r_cg = float(np.corrcoef(orv, cgv)[0, 1])
print(f"  정상 OR 개수 vs 전체 단백질코딩 유전자 수   r = {r_pc:+.3f}")
print(f"  정상 OR 개수 vs log10(contig 수)           r = {r_cg:+.3f}")
cet = [r for r in ok if "Cetacea" in r["_lineage"]]
art = [r for r in ok if tax[r["tax_id"]]["order"] == "Artiodactyla" and "Cetacea" not in r["_lineage"]]
print(f"  고래류 전체 단백질코딩 중앙값 {np.median([r['_total_pc'] for r in cet]):,.0f}"
      f"  vs 육상 우제류 {np.median([r['_total_pc'] for r in art]):,.0f}"
      f"   (차이 {100*(1-np.median([r['_total_pc'] for r in cet])/np.median([r['_total_pc'] for r in art])):.1f}%)")
print(f"  고래류 정상 OR 중앙값        {np.median([r['_OR'] for r in cet]):,.0f}"
      f"  vs 육상 우제류 {np.median([r['_OR'] for r in art]):,.0f}"
      f"   (차이 {100*(1-np.median([r['_OR'] for r in cet])/np.median([r['_OR'] for r in art])):.1f}%)")
res["confound"] = {"r_OR_vs_total_pc": r_pc, "r_OR_vs_log_contig": r_cg,
                   "cetacea_median_pc": float(np.median([r['_total_pc'] for r in cet])),
                   "artio_land_median_pc": float(np.median([r['_total_pc'] for r in art])),
                   "cetacea_median_OR": float(np.median([r['_OR'] for r in cet])),
                   "artio_land_median_OR": float(np.median([r['_OR'] for r in art]))}

# ================================================================ (B) 두 번의 독립 전이
print("\n=== (B) 독립적인 두 번의 육상→바다 전이 ===")
def sel(pred):
    return [r for r in rows if pred(r)]

CONTRASTS = {
    "우제류": [
        ("육상 우제류", sel(lambda r: tax[r["tax_id"]]["order"] == "Artiodactyla" and "Cetacea" not in r["_lineage"])),
        ("고래류(완전수생)", sel(lambda r: "Cetacea" in r["_lineage"])),
    ],
    "식육목": [
        ("육상 식육류", sel(lambda r: tax[r["tax_id"]]["order"] == "Carnivora"
                        and "Pinnipedia" not in r["_lineage"] and tax[r["tax_id"]]["genus"] != "Enhydra")),
        ("해달(반수생)", sel(lambda r: tax[r["tax_id"]]["genus"] == "Enhydra")),
        ("기각류(반수생)", sel(lambda r: "Pinnipedia" in r["_lineage"])),
    ],
    "아프로테리아": [
        ("코끼리(육상)", sel(lambda r: tax[r["tax_id"]]["order"] == "Proboscidea")),
        ("바다소목(완전수생)", sel(lambda r: tax[r["tax_id"]]["order"] == "Sirenia")),
    ],
}
contrast_out = {}
for order_name, grps in CONTRASTS.items():
    print(f"\n  [{order_name}]  (단위: 단백질코딩 유전자 1만 개당 정상 유전자 수)")
    hdr = "    " + f"{'집단':<20}{'n':>4}" + "".join(f"{fam:>9}" for fam in FAMS)
    print(hdr)
    rec = {}
    for label, g in grps:
        if not g:
            continue
        vals = {fam: float(np.median([r[f"_{fam}_per10k"] for r in g])) for fam in FAMS}
        rec[label] = {"n": len(g), **{k: round(v, 1) for k, v in vals.items()}}
        print("    " + f"{label:<20}{len(g):>4}" + "".join(f"{vals[fam]:>9.1f}" for fam in FAMS))
    contrast_out[order_name] = rec
res["contrasts"] = contrast_out

# 순열검정: 고래류 OR 감소가 우연인가
def perm_diff(a, b, key, n=20000):
    A = np.array([r[key] for r in a]); B = np.array([r[key] for r in b])
    obs = float(np.median(A) - np.median(B))
    pool = np.concatenate([A, B]); na = len(A)
    cnt = 0
    for _ in range(n):
        rng.shuffle(pool)
        if abs(np.median(pool[:na]) - np.median(pool[na:])) >= abs(obs):
            cnt += 1
    return obs, (cnt + 1) / (n + 1)

print("\n  순열검정 (중앙값 차이, 양측):")
perm = {}
for lab, a, b in [
    ("고래류 vs 육상우제류 OR", CONTRASTS["우제류"][1][1], CONTRASTS["우제류"][0][1]),
    ("기각류 vs 육상식육류 OR", CONTRASTS["식육목"][2][1], CONTRASTS["식육목"][0][1]),
    ("고래류 vs 육상우제류 KRTAP", CONTRASTS["우제류"][1][1], CONTRASTS["우제류"][0][1]),
    ("기각류 vs 육상식육류 KRTAP", CONTRASTS["식육목"][2][1], CONTRASTS["식육목"][0][1]),
]:
    key = "_OR_per10k" if lab.endswith("OR") else "_KRTAP_per10k"
    d, p = perm_diff(a, b, key)
    perm[lab] = {"median_diff_per10k": round(d, 2), "p_value": p}
    print(f"    {lab:<28} 차이 {d:>+8.1f}   p = {p:.5f}")
res["permutation"] = perm

# ================================================================ (C) 수염고래 vs 이빨고래
print("\n=== (C) 선행 연구 예측 검정: 이빨고래 vs 수염고래 ===")
MYSTICETI_FAM = {"Balaenopteridae", "Balaenidae", "Eschrichtiidae"}
mys = [r for r in rows if "Cetacea" in r["_lineage"] and tax[r["tax_id"]]["family"] in MYSTICETI_FAM]
odo = [r for r in rows if "Cetacea" in r["_lineage"] and tax[r["tax_id"]]["family"] not in MYSTICETI_FAM]
print(f"  수염고래 {len(mys)}종  정상 OR 중앙값 {np.median([r['_OR'] for r in mys]):.0f}")
print(f"  이빨고래 {len(odo)}종  정상 OR 중앙값 {np.median([r['_OR'] for r in odo]):.0f}")
d, p = perm_diff(mys, odo, "_OR_per10k")
print(f"  순열검정 p = {p:.5f}   (Kishida et al. 2015 의 예측: 수염고래 > 이빨고래)")
for r in sorted(mys, key=lambda r: -r["_OR"]):
    print(f"      {r['species'][:32]:<33} OR정상={r['_OR']:.0f}")
res["mysticeti_vs_odontoceti"] = {
    "mysticeti_n": len(mys), "odontoceti_n": len(odo),
    "mysticeti_median_OR": float(np.median([r["_OR"] for r in mys])),
    "odontoceti_median_OR": float(np.median([r["_OR"] for r in odo])),
    "p_value": p,
    "mysticeti_species": [{"species": r["species"], "OR_intact": r["_OR"]} for r in sorted(mys, key=lambda x: -x["_OR"])],
}

# ================================================================ (D) 계통 제외 교차검증 ML
print("\n=== (D) 계통을 통째로 빼고 학습하는 머신러닝 ===")
AQUATIC = {}
for r in rows:
    ln, od, gn = r["_lineage"], tax[r["tax_id"]]["order"], tax[r["tax_id"]]["genus"]
    if "Cetacea" in ln:
        AQUATIC[r["tax_id"]] = ("aquatic", "Cetacea")
    elif "Pinnipedia" in ln:
        AQUATIC[r["tax_id"]] = ("aquatic", "Pinnipedia")
    elif od == "Sirenia":
        AQUATIC[r["tax_id"]] = ("aquatic", "Sirenia")
    elif gn == "Enhydra":
        AQUATIC[r["tax_id"]] = ("aquatic", "SeaOtter")
    else:
        AQUATIC[r["tax_id"]] = ("terrestrial", od)

X = np.array([[r[f"_{fam}_per10k"] for fam in FAMS] for r in rows])
y = np.array([1 if AQUATIC[r["tax_id"]][0] == "aquatic" else 0 for r in rows])
grp = np.array([AQUATIC[r["tax_id"]][1] for r in rows])
print(f"  표본 {len(y)}종 (수생 {int(y.sum())}, 육상 {int((1-y).sum())}), 특징 {len(FAMS)}개: {', '.join(FAMS)}")

ml = {}
for held in ["Cetacea", "Pinnipedia", "Sirenia", "SeaOtter"]:
    tr = grp != held
    te = grp == held
    if te.sum() == 0:
        continue
    clf = RandomForestClassifier(n_estimators=500, random_state=0, class_weight="balanced")
    clf.fit(X[tr], y[tr])
    pred = clf.predict(X[te])
    prob = clf.predict_proba(X[te])[:, 1]
    acc = float((pred == y[te]).mean())
    print(f"  [{held}] 학습에서 제외 → {int(te.sum())}종 예측, 수생으로 맞춘 비율 {acc*100:.1f}% "
          f"(평균 수생 확률 {prob.mean():.2f})")
    ml[held] = {"n_test": int(te.sum()), "recall": acc, "mean_prob": float(prob.mean()),
                "importances": dict(zip(FAMS, [round(float(v), 3) for v in clf.feature_importances_]))}

# 음성 대조: 육상 계통을 빼고 학습하면 그 계통을 수생이라 부르는가
print("\n  -- 음성 대조: 육상 계통을 빼고 학습 --")
neg = {}
for held in ["Chiroptera", "Primates", "Rodentia"]:
    tr = grp != held
    te = grp == held
    if te.sum() == 0:
        continue
    clf = RandomForestClassifier(n_estimators=500, random_state=0, class_weight="balanced")
    clf.fit(X[tr], y[tr])
    prob = clf.predict_proba(X[te])[:, 1]
    fp = float((clf.predict(X[te]) == 1).mean())
    print(f"  [{held}] 제외 → {int(te.sum())}종 중 수생으로 잘못 부른 비율 {fp*100:.1f}% "
          f"(평균 수생 확률 {prob.mean():.2f})")
    neg[held] = {"n_test": int(te.sum()), "false_positive_rate": fp, "mean_prob": float(prob.mean())}
ml["negative_controls"] = neg

# 특징 중요도 (전체 학습)
clf = RandomForestClassifier(n_estimators=1000, random_state=0, class_weight="balanced").fit(X, y)
imp = sorted(zip(FAMS, clf.feature_importances_), key=lambda x: -x[1])
print("\n  전체 학습 시 특징 중요도:")
for fam, v in imp:
    print(f"    {fam:<7} {v:.3f}")
ml["importances_all"] = {k: round(float(v), 4) for k, v in imp}

json.dump(res, open(os.path.join(OUT, "convergence.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
json.dump(ml, open(os.path.join(OUT, "ml_results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("\n저장: results/convergence.json, results/ml_results.json")
