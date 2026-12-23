"""
12_hidden_rigor.py
------------------
11번에서 나온 '숨은 손실' 결과가 믿을 만한지 따진다.

(1) 선행 연구 대조를 임계값 없이 다시 한다.
    유전자마다 점수 = (육상 우제류 CLEAN 비율) - (고래류 CLEAN 비율).
    선행 연구가 서열 정렬로 찾아낸 유전자들이 2만 개 유전자 가운데 몇 번째 순위에 오는지 본다.
    임계값을 결과에 맞춰 고르는 일을 피하려는 것이다.
(2) LOW QUALITY 표시가 조립 품질 탓인지 따진다.
    a. 육상 종만으로 LQ 비율 ~ log10(contig) 회귀를 맞추고 고래가 그 선에서 얼마나 벗어나는지
    b. 같은 유전체 안에서 후각수용체의 LQ 비율과 대조 가족(아연집게 단백질, 용질운반체)의 LQ 비율
    c. 조립이 좋은 유전체(contig 1,000개 미만)만 남겨 다시 비교
(3) 단맛·감칠맛 수용체 TAS1R1/2/3 의 종별 상태. 식성과 맞는지.
(4) 계통을 통째로 뺀 교차검증 점수를 273종 전부에 대해 구한다(주석 기준 / CLEAN 기준).
(5) 웹용 자료: 종별 가족 구성, 고래 29종 x 손실 유전자 격자.

출력: results/hidden_rigor.json, results/species_v2.tsv, results/absence_grid.json
"""
import csv
import gzip
import json
import os
import re
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(HERE, "data")
OUT = os.path.join(HERE, "results")
rng = np.random.default_rng(20261225)
ABSENT, PSEUDO, LQ, CLEAN = 0, 1, 2, 3

def load(name):
    return list(csv.DictReader(open(os.path.join(OUT, name), encoding="utf-8"), delimiter="\t"))

Z = np.load(os.path.join(OUT, "status_matrix_v2.npz"))
M, species, genes = Z["M"], [str(x) for x in Z["species"]], [str(x) for x in Z["genes"]]
sp_idx = {t: i for i, t in enumerate(species)}
gcol = {g: i for i, g in enumerate(genes)}
tax = {r["tax_id"]: r for r in load("taxonomy.tsv")}
qual = {r["tax_id"]: r for r in load("species.tsv")}
hg = load("human_genes.tsv")
gsym = {r["GeneID"]: r["Symbol"] for r in hg}
gdesc = {r["GeneID"]: r["description"] for r in hg}
sym2gid = {}
for r in hg:
    sym2gid.setdefault(r["Symbol"], r["GeneID"])
S2 = {r["tax_id"]: r for r in load("sensory_v2.tsv")}
LQS = {r["tax_id"]: r for r in load("lowquality_summary.tsv")}

clean = (M == CLEAN)
annot = (M >= LQ)

SEMI_GENERA = {"Enhydra", "Lutra", "Lontra", "Pteronura", "Castor", "Ondatra",
               "Hippopotamus", "Choeropsis", "Ornithorhynchus", "Condylura", "Neogale"}
MYST = {"Balaenopteridae", "Balaenidae", "Eschrichtiidae"}
def pick(pred):          # LOW QUALITY 표시를 다는 주석(NCBI RefSeq 파이프라인)만. 11번 참고
    return [t for t in species if t in S2 and pred(tax[t])]
CET_ALL = [t for t in species if "Cetacea" in tax[t]["lineage"]]
CET = pick(lambda r: "Cetacea" in r["lineage"])
ART = pick(lambda r: r["order"] == "Artiodactyla" and "Cetacea" not in r["lineage"])
PIN = pick(lambda r: "Pinnipedia" in r["lineage"])
SIR = pick(lambda r: r["order"] == "Sirenia")
MARINE = set(CET) | set(PIN) | set(SIR)
LAND = [t for t in species if t in S2 and t not in MARINE and tax[t]["genus"] not in SEMI_GENERA]
def frac(mat, taxa):
    return mat[[sp_idx[t] for t in taxa]].mean(axis=0)

res = {"n_used": len(S2), "n_cet": len(CET), "n_art": len(ART), "n_pin": len(PIN)}

# ================================================================ (1) 임계값 없는 선행 연구 대조
print("=== (1) 선행 연구 유전자의 순위 (임계값 없음) ===")
DIRECT = ["F12", "KLKB1", "POLM", "MAP3K19", "SLC6A18", "SEC14L3", "SLC4A9", "AANAT", "ASMT", "MTNR1A", "MTNR1B"]
CITED = ["MMP12", "HMGCS2", "UCP1", "KLK8", "GSDMA", "DSG4", "DSC1", "TGM5", "AMPD3"]
score_v1 = frac(annot, ART) - frac(annot, CET)
score_v2 = frac(clean, ART) - frac(clean, CET)
def rank_test(lst, score, n_perm=20000):
    idx = [gcol[sym2gid[s]] for s in lst if s in sym2gid]
    y = np.zeros(len(genes), dtype=int); y[idx] = 1
    auc = roc_auc_score(y, score)
    order = score.argsort().argsort() / (len(score) - 1) * 100      # 백분위
    pct = [float(order[i]) for i in idx]
    obs = float(np.mean(score[idx]))
    cnt = 0
    for _ in range(n_perm):
        if score[rng.choice(len(score), size=len(idx), replace=False)].mean() >= obs:
            cnt += 1
    return {"n": len(idx), "auc": float(auc), "median_percentile": float(np.median(pct)),
            "mean_score": obs, "background_mean_score": float(score.mean()),
            "p_perm": (cnt + 1) / (n_perm + 1),
            "n_top1pct": int(sum(p >= 99 for p in pct)), "n_top5pct": int(sum(p >= 95 for p in pct))}
rk = {}
for lab, lst in (("direct", DIRECT), ("cited", CITED), ("all20", DIRECT + CITED)):
    a, b = rank_test(lst, score_v1), rank_test(lst, score_v2)
    rk[lab] = {"annotation": a, "clean": b}
    print(f"  [{lab:<6} {a['n']}개]  주석 기준 AUC {a['auc']:.3f} · 백분위 중앙값 {a['median_percentile']:.1f} · 상위1% {a['n_top1pct']}개 · 상위5% {a['n_top5pct']}개"
          f"   →   CLEAN 기준 AUC {b['auc']:.3f} · 백분위 중앙값 {b['median_percentile']:.1f} · 상위1% {b['n_top1pct']}개 · 상위5% {b['n_top5pct']}개  (p={b['p_perm']:.5f})")
per_gene = []
ord1 = score_v1.argsort().argsort() / (len(genes) - 1) * 100
ord2 = score_v2.argsort().argsort() / (len(genes) - 1) * 100
fa_c, fc_c, fc_l = frac(annot, CET), frac(clean, CET), frac(clean, ART)
for s in DIRECT + CITED:
    c = gcol[sym2gid[s]]
    per_gene.append({"Symbol": s, "source": "direct" if s in DIRECT else "cited",
                     "cet_annot": round(float(fa_c[c]), 3), "cet_clean": round(float(fc_c[c]), 3),
                     "land_clean": round(float(fc_l[c]), 3),
                     "pct_annotation": round(float(ord1[c]), 1), "pct_clean": round(float(ord2[c]), 1)})
rk["per_gene"] = per_gene
rk["n_genes_total"] = len(genes)
res["published_rank"] = rk

# 민감도: 임계값을 바꿔도 결론이 같은가
sens = []
for lost_max in (0.05, 0.10, 0.20, 0.30):
    for kept_min in (0.80, 0.90, 0.95):
        m = (fc_c <= lost_max) & (fc_l >= kept_min)
        hit = sum(1 for s in DIRECT + CITED if m[gcol[sym2gid[s]]])
        sens.append({"lost_max": lost_max, "kept_min": kept_min, "n_lost": int(m.sum()), "published_hit": hit})
res["threshold_sensitivity"] = sens
print("  임계값 민감도 (고래 CLEAN ≤ a, 육상 CLEAN ≥ b → 손실 유전자 수 / 선행 20개 중 검출):")
for s in sens:
    print(f"     a={s['lost_max']:.2f} b={s['kept_min']:.2f}  →  {s['n_lost']:>4}개 / {s['published_hit']}개")

# ================================================================ gene_info 재주사: 대조 가족, TAS1R, 위유전자 주석 여부
print("\n[gene_info 재주사 중 ...]", flush=True)
lq_set = set()
with gzip.open(os.path.join(OUT, "lowquality_genes.tsv.gz"), "rt", encoding="utf-8") as f:
    f.readline()
    for line in f:
        t, g, a, b = line.rstrip("\n").split("\t")
        if int(b) > 0:
            lq_set.add(g)
CTRL = {"ZNF": re.compile(r"\bzinc finger protein\b", re.I),
        "SLC": re.compile(r"\bsolute carrier family\b", re.I)}
OR_RX = re.compile(r"\bolfactory receptor\b", re.I)
target = set(species)
ctrl_cnt = {t: {k: [0, 0] for k in ("ZNF", "SLC", "OR")} for t in species}      # [pc, lq]
n_pseudo_total = {t: 0 for t in species}
tas1 = {t: {} for t in species}
with gzip.open(os.path.join(DATA, "All_Mammalia.gene_info.gz"), "rt", encoding="utf-8", errors="replace") as f:
    head = f.readline().lstrip("#").rstrip("\n").split("\t")
    i_tax, i_gid, i_sym, i_typ, i_dsc = (head.index("tax_id"), head.index("GeneID"), head.index("Symbol"),
                                         head.index("type_of_gene"), head.index("description"))
    for line in f:
        c = line.rstrip("\n").split("\t")
        t = c[i_tax]
        if t not in target:
            continue
        typ = c[i_typ]
        if typ == "pseudo":
            n_pseudo_total[t] += 1
        su = c[i_sym].upper()
        if su in ("TAS1R1", "TAS1R2", "TAS1R3"):
            st_ = "pseudo" if typ == "pseudo" else ("lq" if c[i_gid] in lq_set else ("clean" if typ == "protein-coding" else "other"))
            tas1[t][su] = st_
        if typ != "protein-coding":
            continue
        d = c[i_dsc]
        if OR_RX.search(d):
            k = "OR"
        elif CTRL["ZNF"].search(d):
            k = "ZNF"
        elif CTRL["SLC"].search(d):
            k = "SLC"
        else:
            continue
        ctrl_cnt[t][k][0] += 1
        if c[i_gid] in lq_set:
            ctrl_cnt[t][k][1] += 1

# ================================================================ (2) LQ 교란 통제
print("\n=== (2) LOW QUALITY 표시는 조립 품질 탓인가 ===")
def lqfrac(t):
    return float(LQS[t]["lq_frac"])
def logc(t):
    return np.log10(float(qual[t]["contig_count"]) + 1)
land_ok = [t for t in LAND if qual[t]["contig_count"] not in ("", "na")]
x = np.array([logc(t) for t in land_ok]); y = np.array([lqfrac(t) for t in land_ok])
slope, icpt = np.polyfit(x, y, 1)
resid_land = y - (slope * x + icpt)
resid_cet = np.array([lqfrac(t) - (slope * logc(t) + icpt) for t in CET])
print(f"  a. 육상 {len(land_ok)}종으로 맞춘 선: LQ비율 = {icpt*100:.2f}% + {slope*100:.2f}%p x log10(contig)")
print(f"     고래 {len(CET)}종의 잔차 중앙값 {np.median(resid_cet)*100:+.2f}%p (육상 잔차 중앙값 {np.median(resid_land)*100:+.2f}%p), "
      f"선 위에 있는 고래 {int((resid_cet > 0).sum())}/{len(CET)}종")
res["lq_regression"] = {"intercept": float(icpt), "slope": float(slope), "n_land": len(land_ok),
                        "cet_resid_median": float(np.median(resid_cet)), "cet_above_line": int((resid_cet > 0).sum())}

def med_rate(taxa, k):
    v = [ctrl_cnt[t][k][1] / ctrl_cnt[t][k][0] for t in taxa if ctrl_cnt[t][k][0] >= 5]
    return float(np.median(v)) if v else float("nan")
tab = {}
GRP = {"고래류": CET, "육상 우제류": [t for t in ART if tax[t]["genus"] not in SEMI_GENERA],
       "기각류": PIN, "육상 식육류": pick(lambda r: r["order"] == "Carnivora" and "Pinnipedia" not in r["lineage"] and r["genus"] not in SEMI_GENERA),
       "바다소목": SIR, "코끼리": pick(lambda r: r["order"] == "Proboscidea"),
       "박쥐류": pick(lambda r: r["order"] == "Chiroptera"), "영장류": pick(lambda r: r["order"] == "Primates"),
       "설치류": pick(lambda r: r["order"] == "Rodentia" and r["genus"] not in SEMI_GENERA)}
print("  b. 같은 유전체 안에서 가족별 LQ 비율(단백질코딩으로 주석된 것 중):")
print(f"     {'집단':<8}{'유전체 전체':>10}{'아연집게':>9}{'용질운반체':>10}{'후각수용체':>10}")
for lab, taxa in GRP.items():
    g = float(np.median([lqfrac(t) for t in taxa]))
    row = {"genome": g, "ZNF": med_rate(taxa, "ZNF"), "SLC": med_rate(taxa, "SLC"), "OR": med_rate(taxa, "OR"), "n": len(taxa)}
    tab[lab] = row
    print(f"     {lab:<8}{g*100:>9.1f}%{row['ZNF']*100:>8.1f}%{row['SLC']*100:>9.1f}%{row['OR']*100:>9.1f}%")
res["lq_by_family"] = tab

hq = lambda taxa: [t for t in taxa if qual[t]["contig_count"] not in ("", "na") and float(qual[t]["contig_count"]) < 1000]
hq_c, hq_a = hq(CET), hq(GRP["육상 우제류"])
def med(taxa, key):
    return float(np.median([float(S2[t][key]) for t in taxa]))
print(f"  c. 조립이 좋은 유전체만(contig<1000): 고래 {len(hq_c)}종, 육상 우제류 {len(hq_a)}종")
print(f"     유전체 LQ 비율 {np.median([lqfrac(t) for t in hq_c])*100:.2f}% vs {np.median([lqfrac(t) for t in hq_a])*100:.2f}%")
print(f"     깨끗한 OR 중앙값 {med(hq_c,'OR_clean'):.0f} vs {med(hq_a,'OR_clean'):.0f}   (전체: {med(CET,'OR_clean'):.0f} vs {med(GRP['육상 우제류'],'OR_clean'):.0f})")
r_or = float(np.corrcoef([float(S2[t]["OR_clean"]) for t in land_ok + CET], [logc(t) for t in land_ok + CET])[0, 1])
r_or_land = float(np.corrcoef([float(S2[t]["OR_clean"]) for t in land_ok], [logc(t) for t in land_ok])[0, 1])
print(f"     깨끗한 OR 개수 vs log10(contig): 육상만 r = {r_or_land:+.3f}")
res["hq_only"] = {"n_cet": len(hq_c), "n_art": len(hq_a),
                  "lq_cet": float(np.median([lqfrac(t) for t in hq_c])), "lq_art": float(np.median([lqfrac(t) for t in hq_a])),
                  "or_clean_cet": med(hq_c, "OR_clean"), "or_clean_art": med(hq_a, "OR_clean"),
                  "r_clean_or_vs_contig_land": r_or_land}

# ================================================================ (3) TAS1R
print("\n=== (3) 단맛·감칠맛 수용체 TAS1R1/2/3 ===")
def tas_summary(taxa):
    out = {}
    for g in ("TAS1R1", "TAS1R2", "TAS1R3"):
        c = {"clean": 0, "lq": 0, "pseudo": 0, "absent": 0}
        for t in taxa:
            c[tas1[t].get(g, "absent") if tas1[t].get(g, "absent") in c else "absent"] += 1
        out[g] = c
    out["n"] = len(taxa)
    out["all_three_clean"] = sum(1 for t in taxa if all(tas1[t].get(g) == "clean" for g in ("TAS1R1", "TAS1R2", "TAS1R3")))
    out["none_clean"] = sum(1 for t in taxa if not any(tas1[t].get(g) == "clean" for g in ("TAS1R1", "TAS1R2", "TAS1R3")))
    return out
TG = {"고래류": CET, "기각류": PIN, "바다소목": SIR,
      "해달·수달": pick(lambda r: r["genus"] in ("Enhydra", "Lutra", "Lontra")),
      "고양이과": pick(lambda r: r["family"] == "Felidae"),
      "육상 우제류": GRP["육상 우제류"], "코끼리": GRP["코끼리"],
      "곰과": pick(lambda r: r["family"] == "Ursidae"),
      "개과": pick(lambda r: r["family"] == "Canidae"),
      "영장류": GRP["영장류"], "설치류": GRP["설치류"], "박쥐류": GRP["박쥐류"]}
tas_out = {}
for lab, taxa in TG.items():
    s = tas_summary(taxa); tas_out[lab] = s
    cell = "  ".join(f"{g[-2:]}: 깨끗{s[g]['clean']:>2}/LQ{s[g]['lq']:>2}/위{s[g]['pseudo']:>2}/없{s[g]['absent']:>2}" for g in ("TAS1R1", "TAS1R2", "TAS1R3"))
    print(f"  {lab:<7}{s['n']:>3}종 | {cell} | 셋 다 깨끗 {s['all_three_clean']}, 하나도 없음 {s['none_clean']}")
res["tas1r"] = tas_out
res["tas1r_species"] = [{"tax_id": t, **{g: tas1[t].get(g, "absent") for g in ("TAS1R1", "TAS1R2", "TAS1R3")}}
                        for t in species if t in S2]

# ================================================================ (4) 계통 제외 교차검증 점수 (273종 전부)
print("\n=== (4) 계통을 통째로 뺀 교차검증 ===")
FAMS = ["OR", "TAS2R", "TAS1R", "V1R", "V2R", "TAAR", "KRTAP"]
v1 = {r["tax_id"]: r for r in load("sensory_repertoire.tsv")}
ids = [t for t in species if t in S2 and t in v1]
def lab_of(t):
    r = tax[t]
    if "Cetacea" in r["lineage"]: return "Cetacea", 1
    if r["order"] == "Sirenia": return "Sirenia", 1
    if "Pinnipedia" in r["lineage"]: return "Pinnipedia", 1
    if r["genus"] in SEMI_GENERA: return "SemiOther", 1
    return r["order"], 0
grp = np.array([lab_of(t)[0] for t in ids]); yy = np.array([lab_of(t)[1] for t in ids])
v1cols = list(v1[ids[0]].keys())
def v1feat(t):
    pc = float(v1[t]["pc_genes"]) if "pc_genes" in v1[t] else float(qual[t]["protein_coding_gene_count"])
    out = []
    for fam in FAMS:
        k = f"{fam}_p10k" if f"{fam}_p10k" in v1[t] else None
        if k:
            out.append(float(v1[t][k]))
        else:
            cand = [c for c in v1cols if c.startswith(fam) and ("intact" in c or c.endswith("_pc"))]
            out.append(10000 * float(v1[t][cand[0]]) / pc)
    return out
X1 = np.array([v1feat(t) for t in ids])
X2 = np.array([[float(S2[t][f"{fam}_clean_p10k"]) for fam in FAMS] for t in ids])

def logo_scores(X, seeds=5):
    sc = np.zeros(len(ids))
    for g in sorted(set(grp)):
        te = grp == g
        tr = ~te
        if yy[tr].sum() == 0:
            continue
        p = np.zeros(te.sum())
        for s in range(seeds):
            clf = RandomForestClassifier(n_estimators=400, random_state=s, class_weight="balanced").fit(X[tr], yy[tr])
            p += clf.predict_proba(X[te])[:, 1]
        sc[te] = p / seeds
    return sc
ml = {}
scores = {}
for lab, X in (("annotation", X1), ("clean", X2)):
    sc = logo_scores(X); scores[lab] = sc
    land = yy == 0
    out = {"overall_auc": float(roc_auc_score(yy, sc))}
    for g in ("Cetacea", "Pinnipedia", "Sirenia", "SemiOther"):
        te = grp == g
        out[g] = {"n": int(te.sum()),
                  "auc_vs_land": float(roc_auc_score(np.r_[np.ones(te.sum()), np.zeros(land.sum())], np.r_[sc[te], sc[land]])),
                  "median_score": float(np.median(sc[te]))}
    for g in ("Chiroptera", "Primates", "Rodentia", "Carnivora", "Artiodactyla", "Eulipotyphla"):
        te = grp == g; oth = land & ~te
        if te.sum() < 3:
            continue
        out[g] = {"n": int(te.sum()),
                  "auc_vs_other_land": float(roc_auc_score(np.r_[np.ones(te.sum()), np.zeros(oth.sum())], np.r_[sc[te], sc[oth]])),
                  "median_score": float(np.median(sc[te]))}
    out["land_median_score"] = float(np.median(sc[land]))
    clf = RandomForestClassifier(n_estimators=600, random_state=0, class_weight="balanced").fit(X, yy)
    out["importances"] = {f: float(v) for f, v in zip(FAMS, clf.feature_importances_)}
    ml[lab] = out
    print(f"  [{lab}] 전체 AUC {out['overall_auc']:.3f} | 고래 {out['Cetacea']['auc_vs_land']:.3f} 기각 {out['Pinnipedia']['auc_vs_land']:.3f} "
          f"바다소 {out['Sirenia']['auc_vs_land']:.3f} 반수생 {out['SemiOther']['auc_vs_land']:.3f} | "
          f"음성대조 박쥐 {out['Chiroptera']['auc_vs_other_land']:.3f} 영장 {out['Primates']['auc_vs_other_land']:.3f} "
          f"설치 {out['Rodentia']['auc_vs_other_land']:.3f} 식육 {out['Carnivora']['auc_vs_other_land']:.3f} 우제 {out['Artiodactyla']['auc_vs_other_land']:.3f}")
    print("        중요도: " + "  ".join(f"{f} {v:.3f}" for f, v in sorted(out["importances"].items(), key=lambda kv: -kv[1])))
res["ml_logo"] = ml

# ================================================================ (5) 웹용 자료
rows = []
for t in species:
    if t in S2:
        continue
    rows.append({"tax_id": t, "sci": tax[t]["scientific_name"], "order": tax[t]["order"], "family": tax[t]["family"],
                 "group": lab_of(t)[0], "aquatic": lab_of(t)[1], "flag_ok": 0,
                 "lq_frac": "", "contig_count": qual[t]["contig_count"], "n_pseudo_genome": n_pseudo_total[t]})
no_flag_rows = rows
rows = []
for i, t in enumerate(ids):
    r = {"tax_id": t, "sci": tax[t]["scientific_name"], "order": tax[t]["order"], "family": tax[t]["family"],
         "group": str(grp[i]), "aquatic": int(yy[i]), "flag_ok": 1,
         "score_annotation": round(float(scores["annotation"][i]), 4), "score_clean": round(float(scores["clean"][i]), 4),
         "lq_frac": LQS[t]["lq_frac"], "contig_count": qual[t]["contig_count"],
         "n_pseudo_genome": n_pseudo_total[t]}
    for fam in FAMS:
        for k in ("clean", "lq", "pseudo"):
            r[f"{fam}_{k}"] = S2[t][f"{fam}_{k}"]
        r[f"{fam}_clean_p10k"] = S2[t][f"{fam}_clean_p10k"]
    rows.append(r)
with open(os.path.join(OUT, "species_v2.tsv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), delimiter="\t", restval="")
    w.writeheader(); w.writerows(rows + no_flag_rows)
nz = sorted(n_pseudo_total[t] for t in CET_ALL)
print(f"\n  고래 {len(CET_ALL)}종의 유전체 전체 위유전자 주석 수: 최소 {nz[0]}, 중앙값 {nz[len(nz)//2]}, 최대 {nz[-1]}  "
      f"(100개 미만인 종 {sum(1 for v in nz if v < 100)}종)")
res["cet_pseudo_annotation"] = {"min": nz[0], "median": nz[len(nz)//2], "max": nz[-1],
                                "n_under_100": sum(1 for v in nz if v < 100)}

# 격자: 고래 29종 x 손실 유전자 (v1 32개 ∪ v2 33개)
v1_lost = {r["GeneID"] for r in load("lost_cetacea.tsv")}
v2_rows = load("lost_cetacea_v2.tsv")
v2_lost = {r["GeneID"] for r in v2_rows}
union = sorted(v1_lost | v2_lost, key=lambda g: gsym[g])
cet_sorted = sorted(CET_ALL, key=lambda t: (tax[t]["family"] not in MYST, tax[t]["family"], tax[t]["scientific_name"]))
grid = {"species": [{"tax_id": t, "sci": tax[t]["scientific_name"], "family": tax[t]["family"],
                     "suborder": "Mysticeti" if tax[t]["family"] in MYST else "Odontoceti",
                     "flag": t in S2} for t in cet_sorted],
        "genes": []}
for g in union:
    c = gcol[g]
    grid["genes"].append({"GeneID": g, "Symbol": gsym[g], "description": gdesc[g],
                          "in_v1": g in v1_lost, "in_v2": g in v2_lost,
                          "published": gsym[g] in set(DIRECT + CITED),
                          "land_clean": round(float(fc_l[c]), 3), "land_annot": round(float(frac(annot, ART)[c]), 3),
                          "cet_clean": round(float(fc_c[c]), 3),
                          "states": [int(M[sp_idx[t], c]) for t in cet_sorted],
                          "land_states": [int(M[sp_idx[t], c]) for t in ART]})
json.dump(grid, open(os.path.join(OUT, "absence_grid.json"), "w", encoding="utf-8"), ensure_ascii=False)
print(f"  격자: 고래 {len(cet_sorted)}종 x 유전자 {len(union)}개 (v1만 {len(v1_lost - v2_lost)}, 둘 다 {len(v1_lost & v2_lost)}, v2만 {len(v2_lost - v1_lost)})")
res["grid_counts"] = {"union": len(union), "v1_only": len(v1_lost - v2_lost), "both": len(v1_lost & v2_lost), "v2_only": len(v2_lost - v1_lost)}

json.dump(res, open(os.path.join(OUT, "hidden_rigor.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("\n저장: results/hidden_rigor.json, species_v2.tsv, absence_grid.json")
