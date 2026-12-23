"""
07_ml.py
--------
06번의 머신러닝은 네 계통 모두 0%로 실패했다. 실패를 덮지 않고 원인을 짚은 뒤 고친다.

무엇이 잘못됐나
  고래류 29종을 학습에서 빼면 남는 수생 표본이 12종뿐이고, 그 12종은 전부 반수생이다.
  반수생만 보고 배운 모델에게 '감각 유전자가 10분의 1로 줄어든 고래'는 학습 범위 밖이다.
  게다가 수생 41종 대 육상 232종이라 0.5를 기준으로 자르면 모두 육상으로 밀린다.

어떻게 고치나
  (1) 정확도 대신 순위 성능(AUC)을 본다. "처음 보는 고래를 육상 동물보다 위에 두는가"
  (2) 자르는 기준값을 학습 자료 안에서 정한다. 시험 자료는 건드리지 않는다.
  (3) 반수생 종들을 따로 모아 모델이 중간값을 주는지 확인한다.

출력: results/ml_results.json (덮어씀)
"""
import csv
import json
import os
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "results")

rows = list(csv.DictReader(open(os.path.join(OUT, "sensory_repertoire.tsv"), encoding="utf-8"), delimiter="\t"))
tax = {r["tax_id"]: r for r in csv.DictReader(open(os.path.join(OUT, "taxonomy.tsv"), encoding="utf-8"), delimiter="\t")}
FAMS = ["OR", "TAS2R", "TAS1R", "V1R", "V2R", "TAAR", "KRTAP"]

def fnum(r, k, d=0.0):
    try:
        return float(r[k])
    except (ValueError, KeyError, TypeError):
        return d

for r in rows:
    pc = fnum(r, "total_pc_genes") or 1.0
    for fam in FAMS:
        r[f"_{fam}"] = 10000.0 * fnum(r, f"{fam}_intact") / pc

# ---------------------------------------------------------------- 분류 라벨
# 완전수생: 평생 물속. 반수생: 물에서 먹이를 잡지만 땅으로 올라옴.
SEMI_GENERA = {"Enhydra", "Lutra", "Lontra", "Pteronura", "Castor", "Ondatra",
               "Hippopotamus", "Choeropsis", "Ornithorhynchus", "Condylura", "Neogale"}

def label_of(r):
    t = tax[r["tax_id"]]
    ln, od, gn = t["lineage"], t["order"], t["genus"]
    if "Cetacea" in ln:
        return "fully_aquatic", "Cetacea"
    if od == "Sirenia":
        return "fully_aquatic", "Sirenia"
    if "Pinnipedia" in ln:
        return "semi_aquatic", "Pinnipedia"
    if gn in SEMI_GENERA:
        return "semi_aquatic", "SemiOther"
    return "terrestrial", od

for r in rows:
    r["_label"], r["_grp"] = label_of(r)

X = np.array([[r[f"_{fam}"] for fam in FAMS] for r in rows])
lab = np.array([r["_label"] for r in rows])
grp = np.array([r["_grp"] for r in rows])
names = [r["species"] for r in rows]

print("=== 표본 구성 ===")
for L in ("fully_aquatic", "semi_aquatic", "terrestrial"):
    print(f"  {L:<15} {(lab == L).sum():>3}종")

# 과제: 완전수생 vs 육상 (반수생은 학습에서 빼고 따로 본다)
core = lab != "semi_aquatic"
y = (lab == "fully_aquatic").astype(int)

res = {"sample": {L: int((lab == L).sum()) for L in ("fully_aquatic", "semi_aquatic", "terrestrial")}}

print("\n=== 계통 통째 제외 교차검증 (완전수생 vs 육상) ===")
print("  * 제외한 계통은 학습에 한 종도 들어가지 않는다")
folds = {}
for held in ["Cetacea", "Sirenia"]:
    te = (grp == held)
    tr = core & ~te
    if te.sum() == 0:
        continue
    clf = RandomForestClassifier(n_estimators=800, random_state=0, class_weight="balanced")
    clf.fit(X[tr], y[tr])

    # 기준값은 학습 자료 안에서만 정한다 (Youden J)
    ptr = clf.predict_proba(X[tr])[:, 1]
    best_t, best_j = 0.5, -1
    for t in np.unique(np.round(ptr, 3)):
        tp = ((ptr >= t) & (y[tr] == 1)).sum(); fn = ((ptr < t) & (y[tr] == 1)).sum()
        fp = ((ptr >= t) & (y[tr] == 0)).sum(); tn = ((ptr < t) & (y[tr] == 0)).sum()
        j = (tp / max(tp + fn, 1)) + (tn / max(tn + fp, 1)) - 1
        if j > best_j:
            best_j, best_t = j, float(t)

    land = (lab == "terrestrial")
    sc_held = clf.predict_proba(X[te])[:, 1]
    sc_land = clf.predict_proba(X[land])[:, 1]
    auc = roc_auc_score(np.r_[np.ones(te.sum()), np.zeros(land.sum())], np.r_[sc_held, sc_land])
    rec = float((sc_held >= best_t).mean())
    pct = float(np.mean([(sc_land < s).mean() for s in sc_held]))
    print(f"  [{held} 제외]  시험 {int(te.sum())}종")
    print(f"      AUC = {auc:.3f}   (처음 보는 {held}를 육상 {int(land.sum())}종보다 위에 두는 확률)")
    print(f"      육상 분포 내 평균 백분위 = {pct*100:.1f}%")
    print(f"      학습에서 정한 기준값 {best_t:.2f} 적용 시 재현율 = {rec*100:.1f}%")
    folds[held] = {"n_test": int(te.sum()), "auc": float(auc), "rank_percentile": pct,
                   "threshold_from_train": best_t, "recall_at_threshold": rec,
                   "mean_score": float(sc_held.mean()),
                   "importances": dict(zip(FAMS, [round(float(v), 3) for v in clf.feature_importances_]))}
res["leave_one_lineage_out"] = folds

# ---------------------------------------------------------------- 반수생도 양성으로 둔 변형
# 위 폴드에서 고래류를 빼면 학습에 남는 양성이 매너티 1종뿐이라 불안정하다.
# 반수생(기각류, 수달, 하마 등)도 '물에서 먹이를 잡는 동물'로 양성에 넣으면
# 양성 19종으로 학습할 수 있다. 고래류는 여전히 한 종도 안 본다.
print("\n=== 변형: 반수생도 양성으로 두고 고래류를 통째 제외 ===")
y2 = (lab != "terrestrial").astype(int)
te = (grp == "Cetacea")
tr = ~te
clf2 = RandomForestClassifier(n_estimators=800, random_state=0, class_weight="balanced").fit(X[tr], y2[tr])
sc_h = clf2.predict_proba(X[te])[:, 1]
land_m = (lab == "terrestrial")
sc_l = clf2.predict_proba(X[land_m])[:, 1]
auc2 = roc_auc_score(np.r_[np.ones(te.sum()), np.zeros(land_m.sum())], np.r_[sc_h, sc_l])
pct2 = float(np.mean([(sc_l < s).mean() for s in sc_h]))
print(f"  학습 양성 {int(y2[tr].sum())}종 (고래 0종), 시험 고래 {int(te.sum())}종")
print(f"  AUC = {auc2:.3f}   육상 분포 내 평균 백분위 = {pct2*100:.1f}%")
print(f"  고래 평균 점수 {sc_h.mean():.3f} vs 육상 평균 {sc_l.mean():.3f}")
res["cetacea_heldout_semi_as_positive"] = {
    "n_train_positive": int(y2[tr].sum()), "n_test": int(te.sum()),
    "auc": float(auc2), "rank_percentile": pct2,
    "mean_score_cetacea": float(sc_h.mean()), "mean_score_land": float(sc_l.mean()),
    "importances": dict(zip(FAMS, [round(float(v), 3) for v in clf2.feature_importances_]))}

# ---------------------------------------------------------------- 음성 대조
print("\n=== 음성 대조: 육상 계통을 빼고 학습하면 그 계통을 수생이라 부르는가 ===")
neg = {}
for held in ["Chiroptera", "Primates", "Rodentia", "Carnivora", "Artiodactyla"]:
    te = (grp == held)
    tr = core & ~te
    if te.sum() == 0:
        continue
    clf = RandomForestClassifier(n_estimators=800, random_state=0, class_weight="balanced").fit(X[tr], y[tr])
    sc = clf.predict_proba(X[te])[:, 1]
    other_land = (lab == "terrestrial") & ~te
    sc_o = clf.predict_proba(X[other_land])[:, 1]
    auc = roc_auc_score(np.r_[np.ones(te.sum()), np.zeros(other_land.sum())], np.r_[sc, sc_o])
    print(f"  [{held} 제외] 평균 수생 점수 {sc.mean():.3f}   AUC {auc:.3f}  (0.5 근처여야 정상)")
    neg[held] = {"n_test": int(te.sum()), "mean_score": float(sc.mean()), "auc": float(auc)}
res["negative_controls"] = neg

# ---------------------------------------------------------------- 반수생 종에 적용
print("\n=== 반수생 종: 모델은 중간값을 주는가 ===")
clf = RandomForestClassifier(n_estimators=1000, random_state=0, class_weight="balanced").fit(X[core], y[core])
semi = np.where(lab == "semi_aquatic")[0]
sc_semi = clf.predict_proba(X[semi])[:, 1]
sc_land = clf.predict_proba(X[lab == "terrestrial"])[:, 1]
sc_aqua = clf.predict_proba(X[lab == "fully_aquatic"])[:, 1]
print(f"  육상 {int((lab=='terrestrial').sum())}종 평균 점수      {sc_land.mean():.3f}")
print(f"  반수생 {len(semi)}종 평균 점수       {sc_semi.mean():.3f}")
print(f"  완전수생 {int((lab=='fully_aquatic').sum())}종 평균 점수     {sc_aqua.mean():.3f}")
print("  -- 반수생 개별 --")
semi_rows = []
for i in np.argsort(-sc_semi):
    j = semi[i]
    print(f"    {names[j][:34]:<35} 점수 {sc_semi[i]:.3f}   OR/만={X[j,0]:.0f}")
    semi_rows.append({"species": names[j], "score": float(sc_semi[i]), "OR_per10k": float(X[j, 0])})
res["semi_aquatic"] = {"mean_terrestrial": float(sc_land.mean()),
                       "mean_semi": float(sc_semi.mean()),
                       "mean_fully_aquatic": float(sc_aqua.mean()),
                       "species": semi_rows}

# ---------------------------------------------------------------- 자매군 대비 보유율
print("\n=== 자매군 대비 후각수용체 보유율 ===")
def med(pred, key="_OR"):
    v = [r[key] for r in rows if pred(r)]
    return float(np.median(v)) if v else float("nan")

land_artio = med(lambda r: tax[r["tax_id"]]["order"] == "Artiodactyla"
                 and "Cetacea" not in tax[r["tax_id"]]["lineage"]
                 and tax[r["tax_id"]]["genus"] not in SEMI_GENERA)
land_carn = med(lambda r: tax[r["tax_id"]]["order"] == "Carnivora"
                and "Pinnipedia" not in tax[r["tax_id"]]["lineage"]
                and tax[r["tax_id"]]["genus"] not in SEMI_GENERA)
elephant = med(lambda r: tax[r["tax_id"]]["order"] == "Proboscidea")

gradient = [
    ("하마 (반수생, 밤에 뭍으로 올라옴)", med(lambda r: tax[r["tax_id"]]["genus"] == "Hippopotamus"), land_artio),
    ("비버 (반수생)", med(lambda r: tax[r["tax_id"]]["genus"] == "Castor"),
     med(lambda r: tax[r["tax_id"]]["order"] == "Rodentia" and tax[r["tax_id"]]["genus"] not in SEMI_GENERA)),
    ("해달 (반수생, 수면에서 생활)", med(lambda r: tax[r["tax_id"]]["genus"] == "Enhydra"), land_carn),
    ("수달 (반수생)", med(lambda r: tax[r["tax_id"]]["genus"] in ("Lutra", "Lontra")), land_carn),
    ("기각류 (반수생, 뭍에서 번식)", med(lambda r: "Pinnipedia" in tax[r["tax_id"]]["lineage"]), land_carn),
    ("바다소목 (완전수생)", med(lambda r: tax[r["tax_id"]]["order"] == "Sirenia"), elephant),
    ("수염고래 (완전수생)", med(lambda r: tax[r["tax_id"]]["family"] in ("Balaenopteridae", "Balaenidae", "Eschrichtiidae")), land_artio),
    ("이빨고래 (완전수생)", med(lambda r: "Cetacea" in tax[r["tax_id"]]["lineage"]
                        and tax[r["tax_id"]]["family"] not in ("Balaenopteridae", "Balaenidae", "Eschrichtiidae")), land_artio),
]
grad_out = []
for label, v, base in gradient:
    pctv = 100.0 * v / base
    print(f"  {label:<30} {v:>7.1f} / 자매군 {base:>7.1f}  =  {pctv:>5.0f}%")
    grad_out.append({"group": label, "OR_per10k": round(v, 1), "sister_OR_per10k": round(base, 1),
                     "retention_pct": round(pctv, 1)})
res["retention_gradient"] = grad_out

json.dump(res, open(os.path.join(OUT, "ml_results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("\n저장: results/ml_results.json")
