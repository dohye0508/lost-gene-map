"""
04_rigor.py
-----------
03번에서 '수렴적 손실 교집합 = 0'이 나왔다. 교집합이 0이라고 수렴이 없는 건 아니다.
여기서는 세 가지를 한다.

(1) 복제수 곡선
    고래류를 1종만 보고 '손실'을 세면 몇 개가 나오고, 29종 전부를 요구하면 몇 개가 남는가.
    조립 잡음이 복제로 사라지는 과정을 수치로 보여준다.

(2) 수렴을 '정도'로 검정
    고래류가 잃은 유전자들이 기각류에서도 평균적으로 더 많이 무너져 있는가를
    순열검정으로 확인한다. 있다/없다 교집합보다 훨씬 민감하다.

(3) 한계의 정량화
    선행 연구가 보고한 고래류 손실 유전자가 NCBI 주석에서는 어떻게 보이는지 확인해,
    이 방법이 놓치는 범위를 솔직하게 센다.

출력: results/rigor.json, results/replication_curve.tsv
"""
import csv
import json
import os
import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "results")
rng = np.random.default_rng(20261224)

LOST_MAX, KEPT_MIN = 0.10, 0.90

z = np.load(os.path.join(OUT, "status_matrix.npz"), allow_pickle=True)
M, species, genes = z["M"], [str(s) for s in z["species"]], [str(g) for g in z["genes"]]
present = (M == 2)
sp_idx = {t: i for i, t in enumerate(species)}
gcol = {g: i for i, g in enumerate(genes)}

tax = {r["tax_id"]: r for r in csv.DictReader(open(os.path.join(OUT, "taxonomy.tsv"), encoding="utf-8"), delimiter="\t")}
ginfo = {r["GeneID"]: (r["Symbol"], r["description"])
         for r in csv.DictReader(open(os.path.join(OUT, "human_genes.tsv"), encoding="utf-8"), delimiter="\t")}
sym2gid = {}
for gid, (s, d) in ginfo.items():
    sym2gid.setdefault(s, gid)

def pick(pred):
    return [t for t in species if pred(tax[t])]

CET = pick(lambda r: "Cetacea" in r["lineage"])
PIN = pick(lambda r: "Pinnipedia" in r["lineage"])
SIR = pick(lambda r: r["order"] == "Sirenia")
ART = pick(lambda r: r["order"] == "Artiodactyla" and "Cetacea" not in r["lineage"])
CAN = pick(lambda r: "Caniformia" in r["lineage"] and "Pinnipedia" not in r["lineage"] and r["genus"] != "Enhydra")
AFR = pick(lambda r: r["order"] in ("Proboscidea", "Hyracoidea", "Tubulidentata", "Afrosoricida", "Macroscelidea"))

def pf(taxa):
    return present[[sp_idx[t] for t in taxa]].mean(axis=0)

def lost_mask(foc, sis):
    return (pf(foc) <= LOST_MAX) & (pf(sis) >= KEPT_MIN)

result = {}

# ================================================================ (1) 복제수 곡선
print("=== (1) 복제수 곡선: 고래류를 k종만 보고 손실을 세면? ===")
sis_f = pf(ART)
curve = []
for k in [1, 2, 3, 5, 8, 12, 16, 20, 24, 29]:
    counts = []
    for _ in range(60 if k < 29 else 1):
        sub = list(rng.choice(CET, size=k, replace=False)) if k < len(CET) else CET
        m = (pf(sub) <= LOST_MAX) & (sis_f >= KEPT_MIN)
        counts.append(int(m.sum()))
    curve.append({"k": k, "mean": float(np.mean(counts)), "min": int(np.min(counts)), "max": int(np.max(counts))})
    print(f"  {k:>2}종 사용 → 손실로 집계되는 유전자 평균 {np.mean(counts):7.1f}개 (범위 {np.min(counts)}~{np.max(counts)})")
result["replication_curve"] = curve
with open(os.path.join(OUT, "replication_curve.tsv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=["k", "mean", "min", "max"], delimiter="\t")
    w.writeheader(); w.writerows(curve)

# 매너티(1종)와 비교
sir_lost = int(lost_mask(SIR, AFR).sum())
print(f"  참고: 바다소목은 1종뿐이라 {sir_lost}개가 '손실'로 잡힌다 (대부분 조립 잡음)")
result["sirenia_single_species_losses"] = sir_lost

# ================================================================ (2) 수렴을 '정도'로 검정
print("\n=== (2) 수렴 검정: 고래가 잃은 유전자는 기각류에서도 무너져 있는가 ===")
L_cet = np.where(lost_mask(CET, ART))[0]
L_pin = np.where(lost_mask(PIN, CAN))[0]
print(f"  고래류 손실 {len(L_cet)}개 / 기각류 손실 {len(L_pin)}개")

def permutation_test(target_idx, test_group, control_group, n=20000, label=""):
    """
    target_idx: 다른 계통에서 '잃은' 유전자들의 열 번호
    test_group: 검정 대상 계통 (예: 기각류)
    control_group: 그 계통의 육상 자매군 - 배경 유전자 추출 기준
    귀무분포: '자매군이 멀쩡히 가진 유전자' 중 같은 개수를 무작위로 뽑았을 때의 보유율
    """
    test_f = pf(test_group)
    ctrl_f = pf(control_group)
    background = np.where(ctrl_f >= KEPT_MIN)[0]          # 자매군이 가진 유전자만 배경으로
    target = np.array([i for i in target_idx if ctrl_f[i] >= KEPT_MIN])
    if len(target) == 0:
        return None
    obs = float(test_f[target].mean())
    draws = rng.choice(background, size=(n, len(target)), replace=True)
    null = test_f[draws].mean(axis=1)
    p = (int((null <= obs).sum()) + 1) / (len(null) + 1)   # 재표집 p값은 0이 될 수 없다
    print(f"  [{label}] 대상 {len(target)}개 유전자의 {label.split('->')[1].strip()} 평균 보유율 = {obs:.3f}")
    print(f"           무작위 배경 {len(background)}개에서 뽑은 귀무분포 평균 = {null.mean():.3f} (SD {null.std():.3f})")
    print(f"           p = {p:.5f}  ({'유의' if p < 0.05 else '유의하지 않음'})")
    return {"n_target": int(len(target)), "observed_retention": obs,
            "null_mean": float(null.mean()), "null_sd": float(null.std()),
            "p_value": p, "n_permutations": n, "n_background": int(len(background))}

conv = {}
conv["cet_to_pin"] = permutation_test(L_cet, PIN, CAN, label="고래 손실 -> 기각류")
conv["cet_to_sir"] = permutation_test(L_cet, SIR, AFR, label="고래 손실 -> 바다소목")
conv["pin_to_cet"] = permutation_test(L_pin, CET, ART, label="기각류 손실 -> 고래류")

# 음성 대조: 육상 계통에 같은 검정을 걸면?
print("\n  -- 음성 대조: 같은 검정을 육상 계통에 적용 --")
CHI = pick(lambda r: r["order"] == "Chiroptera")
PRI = pick(lambda r: r["order"] == "Primates")
ROD = pick(lambda r: r["order"] == "Rodentia")
conv["cet_to_bats"] = permutation_test(L_cet, CHI, ART, label="고래 손실 -> 박쥐류")
conv["cet_to_primates"] = permutation_test(L_cet, PRI, ART, label="고래 손실 -> 영장류")
conv["cet_to_rodents"] = permutation_test(L_cet, ROD, ART, label="고래 손실 -> 설치류")
result["convergence_tests"] = conv

# ================================================================ (3) 한계 정량화
print("\n=== (3) 한계: 선행 연구가 보고한 손실을 이 방법이 잡아내는가 ===")
# Huelsmann et al. 2019 (Sci Adv 5, doi:10.1126/sciadv.aaw6671) 본문에 이름이 나온 고래류 손실 유전자
published = ["F12", "KLKB1", "POLM", "MAP3K19", "SLC6A18", "SEC14L3", "SLC4A9",
             "AANAT", "ASMT", "MTNR1A", "MMP12", "HMGCS2", "UCP1", "KLK8",
             "GSDMA", "DSG4", "DSC1", "TGM5", "AMPD3"]
lost_set = set(L_cet.tolist())
rows = []
for s in published:
    gid = sym2gid.get(s)
    if gid is None or gid not in gcol:
        rows.append({"Symbol": s, "in_matrix": "no", "cetacea_retention": "", "detected": ""})
        continue
    c = gcol[gid]
    retention = float(present[[sp_idx[t] for t in CET], c].mean())
    rows.append({"Symbol": s, "in_matrix": "yes",
                 "cetacea_retention": round(retention, 3),
                 "detected": "yes" if c in lost_set else "no"})
hit = sum(1 for r in rows if r["detected"] == "yes")
inmat = sum(1 for r in rows if r["in_matrix"] == "yes")
print(f"  선행 연구 명시 유전자 {len(published)}개 중 행렬에 있는 것 {inmat}개, 이 방법이 손실로 잡은 것 {hit}개")
for r in rows:
    print(f"    {r['Symbol']:<9} 행렬포함={r['in_matrix']:<4} 고래보유율={str(r['cetacea_retention']):<6} 검출={r['detected']}")
result["published_recall"] = {"genes": rows, "n_published": len(published),
                              "n_in_matrix": inmat, "n_detected": hit}

# 고래류 손실 32개를 기능 범주로
print("\n=== 고래류 손실 유전자의 기능 묶음 ===")
cat = {"털·피부 각질화": ["KRT", "KRTAP", "KPRP", "KPLCE", "TCHHL", "SERPINB7"],
       "피지선·지질": ["AWAT", "MC5R"],
       "후각·미각": ["OR", "TAAR"],
       "면역·염증": ["IFIT", "CLEC", "NLRP", "MMP12", "CEACAM"],
       "생식·정자": ["TNP2", "ELSPBP", "TSBP"],
       "일주기·수면": ["MTNR"],
       "해독·대사": ["PON1", "AZGP1", "SLC6A18", "CYSLTR1", "TTLL2"]}
assigned = {}
for i in L_cet:
    s = ginfo[genes[i]][0]
    for k, pref in cat.items():
        if any(s.startswith(p) for p in pref):
            assigned.setdefault(k, []).append(s)
            break
    else:
        assigned.setdefault("기타", []).append(s)
for k, v in assigned.items():
    print(f"  {k:<14} {len(v):>2}개  {', '.join(sorted(v))}")
result["cetacea_categories"] = {k: sorted(v) for k, v in assigned.items()}

json.dump(result, open(os.path.join(OUT, "rigor.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=2)
print("\n저장: results/rigor.json, results/replication_curve.tsv")
