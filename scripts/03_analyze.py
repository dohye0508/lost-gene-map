"""
03_analyze.py
-------------
핵심 분석.

(A) 조립 품질 교란 확인 - '유전자 없음' 개수가 유전체 해독 품질과 얼마나 엮여 있는가
(B) 계통 맥락으로 교란 제거 - 한 계통 전체에서 사라지고 자매군에는 멀쩡히 있는 유전자만 '손실'로 인정
(C) 수렴적 손실 - 독립적으로 바다로 간 세 계통(고래류, 기각류, 바다소목)이 같은 유전자를 잃었는가
(D) 귀무 검정 - 무작위 육상 계통쌍에서 같은 크기의 '수렴'이 우연히 나오는 빈도
(E) 계통 하나를 통째로 빼고 학습하는 머신러닝 - 고래로 배운 규칙이 물범에게 통하는가

출력: results/*.json, results/*.tsv
"""
import csv
import json
import os
import random
import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "results")

INTACT, PSEUDO, ABSENT = 2, 1, 0
LOST_MAX = 0.10      # 계통 내 보유율이 이 값 이하 → 그 계통에서 잃음
KEPT_MIN = 0.90      # 자매군 보유율이 이 값 이상 → 자매군은 멀쩡히 가짐

# ---------------------------------------------------------------- 자료 적재
z = np.load(os.path.join(OUT, "status_matrix.npz"), allow_pickle=True)
M = z["M"]
species = [str(s) for s in z["species"]]
genes = [str(g) for g in z["genes"]]
sp_idx = {t: i for i, t in enumerate(species)}

tax = {r["tax_id"]: r for r in csv.DictReader(
    open(os.path.join(OUT, "taxonomy.tsv"), encoding="utf-8"), delimiter="\t")}
qual = {r["tax_id"]: r for r in csv.DictReader(
    open(os.path.join(OUT, "species.tsv"), encoding="utf-8"), delimiter="\t")}
ginfo = {}
for r in csv.DictReader(open(os.path.join(OUT, "human_genes.tsv"), encoding="utf-8"), delimiter="\t"):
    ginfo[r["GeneID"]] = (r["Symbol"], r["description"])
gene_col = {g: i for i, g in enumerate(genes)}

present = (M == INTACT)          # 종 x 유전자 bool

# ---------------------------------------------------------------- 집단 정의
def pick(pred):
    return [t for t in species if pred(tax[t])]

GROUPS = {
    "cetacea":      pick(lambda r: "Cetacea" in r["lineage"]),
    "pinnipedia":   pick(lambda r: "Pinnipedia" in r["lineage"]),
    "sirenia":      pick(lambda r: r["order"] == "Sirenia"),
    "sea_otter":    pick(lambda r: r["genus"] == "Enhydra"),
    # 자매군(육상)
    "artio_land":   pick(lambda r: r["order"] == "Artiodactyla" and "Cetacea" not in r["lineage"]),
    "canif_land":   pick(lambda r: "Caniformia" in r["lineage"]
                         and "Pinnipedia" not in r["lineage"] and r["genus"] != "Enhydra"),
    "afro_land":    pick(lambda r: r["order"] in ("Proboscidea", "Hyracoidea",
                                                  "Tubulidentata", "Afrosoricida", "Macroscelidea")),
    # 비교용 육상 집단
    "chiroptera":   pick(lambda r: r["order"] == "Chiroptera"),
    "primates":     pick(lambda r: r["order"] == "Primates"),
    "rodentia":     pick(lambda r: r["order"] == "Rodentia"),
    "feliformia":   pick(lambda r: "Feliformia" in r["lineage"]),
}
print("=== 집단 크기 ===")
for k, v in GROUPS.items():
    print(f"  {k:<13} {len(v):>3}종")

MARINE = [("cetacea", ["artio_land"]),
          ("pinnipedia", ["canif_land"]),
          ("sirenia", ["afro_land"])]

def frac_present(taxa, col=None):
    """집단 taxa 에서 유전자별 보유 비율"""
    rows = [sp_idx[t] for t in taxa]
    if not rows:
        return np.zeros(len(genes))
    sub = present[rows] if col is None else present[np.ix_(rows, col)]
    return sub.mean(axis=0)

# ================================================================ (A) 조립 품질 교란
print("\n=== (A) 조립 품질 교란 ===")
absent_n, contig_n, nseq = [], [], []
for t in species:
    q = qual[t]
    try:
        c = int(q["contig_count"])
    except ValueError:
        continue
    absent_n.append(int(q["n_absent"]))
    contig_n.append(c)
a = np.array(absent_n, float)
c = np.array(contig_n, float)
lc = np.log10(c + 1)
r_raw = float(np.corrcoef(a, c)[0, 1])
r_log = float(np.corrcoef(a, lc)[0, 1])
print(f"  종별 '유전자 없음' 수 vs contig 수      r = {r_raw:+.3f}")
print(f"  종별 '유전자 없음' 수 vs log10(contig)  r = {r_log:+.3f}   ({len(a)}종)")

# ================================================================ (B)(C) 계통 손실과 수렴
print("\n=== (B) 계통별 손실 (자매군 대비) ===")
lost_sets = {}
for g, sisters in MARINE:
    foc = GROUPS[g]
    sis = [s for name in sisters for s in GROUPS[name]]
    pf = frac_present(foc)
    ps = frac_present(sis)
    mask = (pf <= LOST_MAX) & (ps >= KEPT_MIN)
    lost_sets[g] = set(np.array(genes)[mask])
    print(f"  {g:<11} 초점 {len(foc):>2}종 / 자매 {len(sis):>2}종  →  손실 유전자 {int(mask.sum()):>4}개")

print("\n=== (C) 수렴적 손실 ===")
ce, pi, si = lost_sets["cetacea"], lost_sets["pinnipedia"], lost_sets["sirenia"]
conv2 = (ce & pi) | (ce & si) | (pi & si)
conv3 = ce & pi & si
print(f"  고래 ∩ 기각        {len(ce & pi):>4}")
print(f"  고래 ∩ 바다소      {len(ce & si):>4}")
print(f"  기각 ∩ 바다소      {len(pi & si):>4}")
print(f"  2계통 이상 공통    {len(conv2):>4}")
print(f"  3계통 모두 공통    {len(conv3):>4}")

# ================================================================ (D) 귀무 검정
print("\n=== (D) 귀무 검정: 육상 계통쌍에서 우연히 나오는 공통 손실 ===")
rng = random.Random(20261223)
land_pool = [t for t in species
             if not any(t in GROUPS[k] for k in ("cetacea", "pinnipedia", "sirenia", "sea_otter"))]

def random_clade_loss(size, exclude):
    """육상 종 중 무작위 size 종을 뽑아 '초점군'으로, 나머지 육상에서 뽑아 '자매군'으로 두고 손실 계산"""
    pool = [t for t in land_pool if t not in exclude]
    foc = rng.sample(pool, size)
    rest = [t for t in pool if t not in foc]
    sis = rng.sample(rest, min(len(rest), 40))
    pf, ps = frac_present(foc), frac_present(sis)
    return set(np.array(genes)[(pf <= LOST_MAX) & (ps >= KEPT_MIN)])

null_overlap = []
for _ in range(200):
    A = random_clade_loss(len(GROUPS["cetacea"]), set())
    B = random_clade_loss(len(GROUPS["pinnipedia"]), set())
    null_overlap.append(len(A & B))
null_overlap = np.array(null_overlap)
obs = len(ce & pi)
p = float((null_overlap >= obs).mean())
print(f"  관측(고래∩기각) = {obs}")
print(f"  무작위 육상쌍 200회: 평균 {null_overlap.mean():.1f}  중앙값 {np.median(null_overlap):.0f}  최대 {null_overlap.max()}")
print(f"  p = {p:.4f}")

# ================================================================ 결과 표 저장
def gene_rows(gset):
    out = []
    for g in sorted(gset, key=lambda x: ginfo.get(x, ("ZZZ", ""))[0]):
        sym, desc = ginfo.get(g, ("?", ""))
        col = gene_col[g]
        row = {"GeneID": g, "Symbol": sym, "description": desc}
        for name in ("cetacea", "pinnipedia", "sirenia", "sea_otter",
                     "artio_land", "canif_land", "afro_land",
                     "chiroptera", "primates", "rodentia"):
            taxa = GROUPS[name]
            rows = [sp_idx[t] for t in taxa]
            row[name] = round(float(present[rows, col].mean()), 3) if rows else ""
        out.append(row)
    return out

conv_rows = gene_rows(conv2)
with open(os.path.join(OUT, "convergent_losses.tsv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(conv_rows[0].keys()), delimiter="\t")
    w.writeheader()
    w.writerows(conv_rows)

for g in ("cetacea", "pinnipedia", "sirenia"):
    rows = gene_rows(lost_sets[g])
    with open(os.path.join(OUT, f"lost_{g}.tsv"), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), delimiter="\t")
        w.writeheader()
        w.writerows(rows)

summary = {
    "n_species": len(species),
    "n_genes": len(genes),
    "groups": {k: len(v) for k, v in GROUPS.items()},
    "assembly_confound": {"r_absent_vs_contig": r_raw, "r_absent_vs_log10contig": r_log},
    "lost_counts": {k: len(v) for k, v in lost_sets.items()},
    "convergent": {
        "cetacea_pinnipedia": len(ce & pi),
        "cetacea_sirenia": len(ce & si),
        "pinnipedia_sirenia": len(pi & si),
        "two_or_more": len(conv2),
        "all_three": len(conv3),
    },
    "null_test": {
        "observed_cet_pin": obs,
        "null_mean": float(null_overlap.mean()),
        "null_max": int(null_overlap.max()),
        "p_value": p,
        "n_permutations": int(len(null_overlap)),
    },
    "thresholds": {"lost_max": LOST_MAX, "kept_min": KEPT_MIN},
}
json.dump(summary, open(os.path.join(OUT, "summary.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=2)
print("\n저장: results/convergent_losses.tsv, lost_*.tsv, summary.json")

print("\n=== 3계통 모두에서 사라진 유전자 ===")
for g in sorted(conv3, key=lambda x: ginfo.get(x, ("", ""))[0]):
    sym, desc = ginfo.get(g, ("?", ""))
    print(f"  {sym:<12} {desc[:70]}")
