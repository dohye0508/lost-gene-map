"""
11_hidden_losses.py
-------------------
'정상'으로 주석된 유전자 속에 숨은 손실을 꺼낸다.

유전자 상태를 네 단계로 나눈다.
  3 = CLEAN   단백질코딩이고 LOW QUALITY 표시 없음            (멀쩡함)
  2 = LQ      단백질코딩으로 분류됐지만 LOW QUALITY PROTEIN   (서열이 깨져 있어 보정해서 모델을 만듦)
  1 = PSEUDO  위유전자로 주석됨
  0 = ABSENT  오솔로그 없음

주의: LQ 표시는 진짜 유전자 손실일 수도 있고, 그 유전체의 시퀀싱/조립 오류일 수도 있다.
한 종만 보면 구분할 수 없다. 그래서 여기서도 '독립적으로 해독된 여러 종에서 반복되는가'를
기준으로 삼는다. 고래의 유전체는 서로 다른 연구진이 따로 해독한 것이므로,
같은 유전자가 90% 이상의 종에서 깨져 있다면 조립 오류로 설명할 수 없다.

(A) 교란 확인: 종별 LQ 비율이 조립 품질과 얼마나 엮여 있는가
(B) 고래류 손실 재집계: CLEAN 비율 기준, 선행 연구 재현율
(C) 다른 계통에 같은 절차를 적용한 대조
(D) 감각 유전자 가족 재집계: CLEAN / LQ / PSEUDO
(E) 보유율 기울기·수염고래 대 이빨고래·계통 제외 ML 을 CLEAN 기준으로 다시

출력: results/hidden.json, results/sensory_v2.tsv, results/lost_cetacea_v2.tsv
"""
import csv
import gzip
import json
import os
import re
import statistics as st
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(HERE, "data")
OUT = os.path.join(HERE, "results")
rng = np.random.default_rng(20261224)

LOST_MAX, KEPT_MIN = 0.10, 0.90
ABSENT, PSEUDO, LQ, CLEAN = 0, 1, 2, 3

def load(name):
    return list(csv.DictReader(open(os.path.join(OUT, name), encoding="utf-8"), delimiter="\t"))

species_rows = load("species.tsv")
species = [r["tax_id"] for r in species_rows]
sp_idx = {t: i for i, t in enumerate(species)}
qual = {r["tax_id"]: r for r in species_rows}
tax = {r["tax_id"]: r for r in load("taxonomy.tsv")}
hg = load("human_genes.tsv")
genes = [r["GeneID"] for r in hg]
gcol = {g: i for i, g in enumerate(genes)}
ginfo = {r["GeneID"]: (r["Symbol"], r["description"]) for r in hg}
sym2gid = {}
for r in hg:
    sym2gid.setdefault(r["Symbol"], r["GeneID"])
target = set(species)

# ---------------------------------------------------------------- LQ 집합
print("[1/6] LOW QUALITY 유전자 목록 읽는 중 ...", flush=True)
lq_set = set()
cds_genes = {}            # tax_id -> CDS 있는 유전자 수
lq_count = {}
with gzip.open(os.path.join(OUT, "lowquality_genes.tsv.gz"), "rt", encoding="utf-8") as f:
    f.readline()
    for line in f:
        t, g, a, b = line.rstrip("\n").split("\t")
        cds_genes[t] = cds_genes.get(t, 0) + 1
        if int(b) > 0:
            lq_set.add(g)
            lq_count[t] = lq_count.get(t, 0) + 1
# 주석 제공자 확인. 'NCBI RefSeq' 파이프라인(Gnomon)만 LOW QUALITY 표시와 위유전자 주석을 단다.
# 다른 기관이 주석한 유전체에는 이 표시가 아예 없으므로, 그런 종을 '깨끗함'으로 세면 안 된다.
provider = {}
with open(os.path.join(DATA, "assembly_summary_mammal.txt"), encoding="utf-8") as f:
    hdr = None
    for line in f:
        if line.startswith("##"):
            continue
        if line.startswith("#"):
            hdr = line[1:].rstrip("\n").split("\t"); continue
        row = dict(zip(hdr, line.rstrip("\n").split("\t")))
        provider[row["assembly_accession"]] = row.get("annotation_provider", "")
prov_of = {t: provider.get(qual[t]["assembly_accession"], "") for t in species}
no_flag = sorted(t for t in cds_genes if prov_of.get(t) != "NCBI RefSeq")
have_ft = set(t for t in cds_genes if prov_of.get(t) == "NCBI RefSeq")
print(f"      feature_table 확보 {len(cds_genes)}종, LQ 유전자 총 {len(lq_set):,}개", flush=True)
print(f"      NCBI RefSeq 파이프라인 주석 {len(have_ft)}종만 사용. 표시가 없는 다른 기관 주석 {len(no_flag)}종 제외:", flush=True)
print("        " + ", ".join(tax[t]["scientific_name"] for t in no_flag), flush=True)

# ---------------------------------------------------------------- gene_info: 위유전자 집합 + 감각 가족
print("[2/6] gene_info 재주사 (위유전자, 감각 가족) ...", flush=True)
FAMILIES = {
    "OR":    re.compile(r"\bolfactory receptor\b", re.I),
    "TAS2R": re.compile(r"\btaste receptor type 2\b|\btaste 2 receptor\b", re.I),
    "TAS1R": re.compile(r"\btaste receptor type 1\b|\btaste 1 receptor\b", re.I),
    "V1R":   re.compile(r"\bvomeronasal (?:type-?1|1) receptor\b|\bvomeronasal receptor type 1\b", re.I),
    "V2R":   re.compile(r"\bvomeronasal (?:type-?2|2) receptor\b|\bvomeronasal receptor type 2\b", re.I),
    "TAAR":  re.compile(r"\btrace amine[- ]associated receptor\b", re.I),
    "KRTAP": re.compile(r"\bkeratin[- ]associated protein\b", re.I),
}
FAMS = list(FAMILIES)
pseudo_set = set()
fam_cnt = {t: {f: [0, 0, 0] for f in FAMS} for t in species}     # [clean, lq, pseudo]
with gzip.open(os.path.join(DATA, "All_Mammalia.gene_info.gz"), "rt", encoding="utf-8", errors="replace") as f:
    head = f.readline().lstrip("#").rstrip("\n").split("\t")
    i_tax, i_gid, i_typ, i_dsc = (head.index("tax_id"), head.index("GeneID"),
                                  head.index("type_of_gene"), head.index("description"))
    for line in f:
        c = line.rstrip("\n").split("\t")
        t = c[i_tax]
        if t not in target:
            continue
        typ = c[i_typ]
        if typ == "pseudo":
            pseudo_set.add(c[i_gid])
        elif typ != "protein-coding":
            continue
        for fam, rx in FAMILIES.items():
            if rx.search(c[i_dsc]):
                k = 2 if typ == "pseudo" else (1 if c[i_gid] in lq_set else 0)
                fam_cnt[t][fam][k] += 1
                break

# ---------------------------------------------------------------- 상태 행렬 v2
print("[3/6] 상태 행렬 v2 구축 ...", flush=True)
M = np.zeros((len(species), len(genes)), dtype=np.int8)
with gzip.open(os.path.join(DATA, "gene_orthologs.gz"), "rt") as f:
    f.readline()
    for line in f:
        if not line.startswith("9606\t"):
            continue
        c = line.rstrip("\n").split("\t")
        ci = gcol.get(c[1])
        ri = sp_idx.get(c[3])
        if ci is None or ri is None:
            continue
        og = c[4]
        s = PSEUDO if og in pseudo_set else (LQ if og in lq_set else CLEAN)
        if s > M[ri, ci]:
            M[ri, ci] = s
np.savez_compressed(os.path.join(OUT, "status_matrix_v2.npz"), M=M,
                    species=np.array(species), genes=np.array(genes))
tot = M.size
print(f"      CLEAN {int((M==CLEAN).sum()):,}  LQ {int((M==LQ).sum()):,}  "
      f"PSEUDO {int((M==PSEUDO).sum()):,}  ABSENT {int((M==ABSENT).sum()):,}", flush=True)

clean = (M == CLEAN)
annot = (M >= LQ)            # 01번 분석의 'INTACT' 와 같은 기준

def pick(pred):
    return [t for t in species if t in have_ft and pred(tax[t])]

SEMI_GENERA = {"Enhydra", "Lutra", "Lontra", "Pteronura", "Castor", "Ondatra",
               "Hippopotamus", "Choeropsis", "Ornithorhynchus", "Condylura", "Neogale"}
MYST = {"Balaenopteridae", "Balaenidae", "Eschrichtiidae"}
CET = pick(lambda r: "Cetacea" in r["lineage"])
ART = pick(lambda r: r["order"] == "Artiodactyla" and "Cetacea" not in r["lineage"])
PIN = pick(lambda r: "Pinnipedia" in r["lineage"])
CAN = pick(lambda r: "Caniformia" in r["lineage"] and "Pinnipedia" not in r["lineage"] and r["genus"] != "Enhydra")
SIR = pick(lambda r: r["order"] == "Sirenia")
AFR = pick(lambda r: r["order"] in ("Proboscidea", "Hyracoidea", "Tubulidentata", "Afrosoricida", "Macroscelidea"))

def frac(mat, taxa):
    return mat[[sp_idx[t] for t in taxa]].mean(axis=0)

res = {"n_species_with_feature_table": len(cds_genes), "n_species_flag_capable": len(have_ft),
       "excluded_no_flag": [{"tax_id": t, "sci": tax[t]["scientific_name"], "order": tax[t]["order"],
                             "provider": prov_of[t]} for t in no_flag],
       "n_cet_used": len(CET), "n_art_used": len(ART), "n_pin_used": len(PIN)}

# ================================================================ (A) 교란
print("\n=== (A) LQ 비율과 조립 품질 ===")
lqf, lc, names = [], [], []
for t in species:
    if t not in have_ft:
        continue
    try:
        cg = float(qual[t]["contig_count"])
    except ValueError:
        continue
    lqf.append(lq_count.get(t, 0) / cds_genes[t]); lc.append(np.log10(cg + 1)); names.append(t)
lqf, lc = np.array(lqf), np.array(lc)
r_lq = float(np.corrcoef(lqf, lc)[0, 1])
def medlq(taxa):
    return float(np.median([lq_count.get(t, 0) / cds_genes[t] for t in taxa]))
print(f"  종별 LQ 유전자 비율 vs log10(contig)   r = {r_lq:+.3f}  ({len(lqf)}종)")
print(f"  LQ 비율 중앙값: 전체 {np.median(lqf)*100:.2f}%  고래류 {medlq(CET)*100:.2f}%  육상 우제류 {medlq(ART)*100:.2f}%  "
      f"기각류 {medlq(PIN)*100:.2f}%  육상 개아목 {medlq(CAN)*100:.2f}%")
res["lq_confound"] = {"r_lqfrac_vs_log_contig": r_lq, "median_all": float(np.median(lqf)),
                      "median_cetacea": medlq(CET), "median_artio_land": medlq(ART),
                      "median_pinnipedia": medlq(PIN), "median_canif_land": medlq(CAN)}

# ================================================================ (B) 고래류 손실 재집계
print("\n=== (B) 고래류 손실: 주석 기준 vs CLEAN 기준 ===")
m_v1 = (frac(annot, CET) <= LOST_MAX) & (frac(annot, ART) >= KEPT_MIN)
m_v2 = (frac(clean, CET) <= LOST_MAX) & (frac(clean, ART) >= KEPT_MIN)
print(f"  주석 기준(없음/위유전자만 손실로 봄)         {int(m_v1.sum())}개")
print(f"  CLEAN 기준(LOW QUALITY 도 손실 후보로 봄)   {int(m_v2.sum())}개")
print(f"  두 기준 모두 {int((m_v1 & m_v2).sum())}개, CLEAN 기준에서 새로 드러난 것 {int((m_v2 & ~m_v1).sum())}개")
res["cetacea_loss"] = {"n_annotation_based": int(m_v1.sum()), "n_clean_based": int(m_v2.sum()),
                       "n_both": int((m_v1 & m_v2).sum()), "n_new_hidden": int((m_v2 & ~m_v1).sum())}

# 귀무: 고래 27종 이상이 '우연히' LQ 일 확률은?  (유전자별 독립 가정 하의 상한)
p_lq = medlq(CET)
from math import comb
k_need = int(np.ceil(len(CET) * (1 - LOST_MAX)))
p_chance = sum(comb(len(CET), k) * p_lq**k * (1 - p_lq)**(len(CET) - k) for k in range(k_need, len(CET) + 1))
print(f"  참고: 한 유전자가 조립 오류만으로 고래 {k_need}/{len(CET)}종 이상에서 LQ 가 될 확률 ≈ {p_chance:.2e}")
res["cetacea_loss"]["chance_prob_same_gene_lq"] = p_chance
res["cetacea_loss"]["k_needed"] = k_need

# 복제수 곡선 (CLEAN 기준)
sis_ok = frac(clean, ART) >= KEPT_MIN
curve = []
for k in sorted(set([k for k in (1, 2, 3, 5, 8, 12, 16, 20, 24) if k < len(CET)] + [len(CET)])):
    cnts = []
    for _ in range(60 if k < len(CET) else 1):
        sub = list(rng.choice(CET, size=k, replace=False)) if k < len(CET) else CET
        cnts.append(int(((frac(clean, sub) <= LOST_MAX) & sis_ok).sum()))
    curve.append({"k": k, "mean": float(np.mean(cnts)), "min": int(min(cnts)), "max": int(max(cnts))})
print("  복제수 곡선(CLEAN 기준): " + "  ".join(f"{c['k']}종→{c['mean']:.0f}" for c in curve))
res["replication_curve_clean"] = curve

# 선행 연구 재현율 — Huelsmann et al. 2019 초록이 직접 보고한 것 / 본문이 선행 연구로 인용한 것
DIRECT = ["F12", "KLKB1", "POLM", "MAP3K19", "SLC6A18", "SEC14L3", "SLC4A9", "AANAT", "ASMT", "MTNR1A", "MTNR1B"]
CITED = ["MMP12", "HMGCS2", "UCP1", "KLK8", "GSDMA", "DSG4", "DSC1", "TGM5", "AMPD3"]
fc_cet, fc_art = frac(clean, CET), frac(clean, ART)
fa_cet = frac(annot, CET)
def recall(lst, label):
    rows, hit1, hit2 = [], 0, 0
    for s in lst:
        gid = sym2gid.get(s)
        if gid is None:
            rows.append({"Symbol": s, "in_matrix": False}); continue
        c = gcol[gid]
        d1, d2 = bool(m_v1[c]), bool(m_v2[c])
        hit1 += d1; hit2 += d2
        rows.append({"Symbol": s, "in_matrix": True,
                     "cet_annotated": round(float(fa_cet[c]), 3),
                     "cet_clean": round(float(fc_cet[c]), 3),
                     "land_clean": round(float(fc_art[c]), 3),
                     "detected_annotation": d1, "detected_clean": d2})
    print(f"  [{label}] {len(lst)}개 중  주석 기준 {hit1}개 → CLEAN 기준 {hit2}개 검출")
    for r in rows:
        if r["in_matrix"]:
            print(f"      {r['Symbol']:<9} 고래 주석상보유 {r['cet_annotated']:<5} 고래 CLEAN {r['cet_clean']:<5} "
                  f"육상 CLEAN {r['land_clean']:<5} {'← 새로 검출' if r['detected_clean'] and not r['detected_annotation'] else ('검출' if r['detected_clean'] else '')}")
    return {"genes": rows, "n": len(lst), "detected_annotation": hit1, "detected_clean": hit2}
print("\n  선행 연구 대조 (Huelsmann et al. 2019)")
res["recall_direct"] = recall(DIRECT, "논문이 직접 보고")
res["recall_cited"] = recall(CITED, "논문이 선행 보고로 인용")

# v2 목록 저장
rows = []
for c in np.where(m_v2)[0]:
    g = genes[c]
    rows.append({"GeneID": g, "Symbol": ginfo[g][0], "description": ginfo[g][1],
                 "cet_clean": round(float(fc_cet[c]), 3), "cet_annotated": round(float(fa_cet[c]), 3),
                 "land_clean": round(float(fc_art[c]), 3),
                 "tier": "주석에 이미 기록" if m_v1[c] else "숨은 손실(LQ)"})
rows.sort(key=lambda r: (r["tier"], r["Symbol"]))
with open(os.path.join(OUT, "lost_cetacea_v2.tsv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), delimiter="\t")
    w.writeheader(); w.writerows(rows)
print(f"\n  CLEAN 기준 고래류 손실 {len(rows)}개 저장 → results/lost_cetacea_v2.tsv")
print("  새로 드러난 유전자:", ", ".join(r["Symbol"] for r in rows if r["tier"].startswith("숨은")))

# 다른 해양 계통
for lab, foc, sis in (("pinnipedia", PIN, CAN), ("sirenia", SIR, AFR)):
    a = int(((frac(annot, foc) <= LOST_MAX) & (frac(annot, sis) >= KEPT_MIN)).sum())
    b = int(((frac(clean, foc) <= LOST_MAX) & (frac(clean, sis) >= KEPT_MIN)).sum())
    print(f"  {lab}: 주석 기준 {a}개 → CLEAN 기준 {b}개  (초점 {len(foc)}종 / 자매 {len(sis)}종)")
    res[f"{lab}_loss"] = {"n_annotation_based": a, "n_clean_based": b, "n_focus": len(foc), "n_sister": len(sis)}

# 수렴: 기각류 손실(CLEAN 기준)이 고래에서는?
m_pin = (frac(clean, PIN) <= LOST_MAX) & (frac(clean, CAN) >= KEPT_MIN)
both = m_pin & m_v2
print(f"  고래 ∩ 기각 (CLEAN 기준, 각자 자매군에는 멀쩡): {int(both.sum())}개  "
      + ", ".join(ginfo[genes[c]][0] for c in np.where(both)[0]))
res["convergent_clean"] = {"n": int(both.sum()), "genes": [ginfo[genes[c]][0] for c in np.where(both)[0]],
                           "pinniped_lost": [ginfo[genes[c]][0] for c in np.where(m_pin)[0]]}

# ================================================================ (C) 다른 계통 대조
print("\n=== (C) 같은 절차를 육상 계통에 적용 ===")
ctrl = {}
LAND = [t for t in species if t in have_ft and t not in set(CET) | set(PIN) | set(SIR)]
for lab, pred in (("박쥐류", lambda r: r["order"] == "Chiroptera"),
                  ("영장류", lambda r: r["order"] == "Primates"),
                  ("설치류", lambda r: r["order"] == "Rodentia"),
                  ("육상 식육류", lambda r: r["order"] == "Carnivora" and "Pinnipedia" not in r["lineage"]),
                  ("육상 우제류", lambda r: r["order"] == "Artiodactyla" and "Cetacea" not in r["lineage"])):
    foc = pick(pred)
    rest = [t for t in LAND if t not in set(foc)]
    n = int(((frac(clean, foc) <= LOST_MAX) & (frac(clean, rest) >= KEPT_MIN)).sum())
    ctrl[lab] = {"n_focus": len(foc), "n_lost_clean": n}
    print(f"  {lab:<8} {len(foc):>3}종  계통 전체에서 깨지고 나머지 육상에는 멀쩡한 유전자 {n}개")
rest_c = [t for t in LAND]
n_c = int(((frac(clean, CET) <= LOST_MAX) & (frac(clean, rest_c) >= KEPT_MIN)).sum())
ctrl["고래류(같은 기준)"] = {"n_focus": len(CET), "n_lost_clean": n_c}
print(f"  고래류   {len(CET):>3}종  같은 기준(나머지 육상 전체 대비) {n_c}개")
res["lineage_controls"] = ctrl

# ================================================================ (D) 감각 가족 v2
print("\n=== (D) 감각 유전자 가족: CLEAN / LQ / PSEUDO ===")
srows = []
for t in species:
    if t not in have_ft:
        continue
    clean_pc = cds_genes[t] - lq_count.get(t, 0)
    r = {"tax_id": t, "species": tax[t]["scientific_name"], "order": tax[t]["order"],
         "family": tax[t]["family"], "clean_pc_genes": clean_pc,
         "lq_genes": lq_count.get(t, 0), "contig_count": qual[t]["contig_count"]}
    for fam in FAMS:
        c, l, p = fam_cnt[t][fam]
        r[f"{fam}_clean"], r[f"{fam}_lq"], r[f"{fam}_pseudo"] = c, l, p
        r[f"{fam}_clean_p10k"] = round(10000 * c / clean_pc, 2)
        r[f"{fam}_broken_frac"] = round((l + p) / (c + l + p), 4) if (c + l + p) else ""
    srows.append(r)
with open(os.path.join(OUT, "sensory_v2.tsv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(srows[0].keys()), delimiter="\t")
    w.writeheader(); w.writerows(srows)
S = {r["tax_id"]: r for r in srows}

def gmed(taxa, key):
    v = [S[t][key] for t in taxa if t in S and S[t][key] != ""]
    return float(np.median(v)) if v else float("nan")

GR = {
    "고래류": CET, "이빨고래": [t for t in CET if tax[t]["family"] not in MYST],
    "수염고래": [t for t in CET if tax[t]["family"] in MYST],
    "육상 우제류": [t for t in ART if tax[t]["genus"] not in SEMI_GENERA],
    "하마": pick(lambda r: r["genus"] == "Hippopotamus"),
    "기각류": PIN,
    "육상 식육류": pick(lambda r: r["order"] == "Carnivora" and "Pinnipedia" not in r["lineage"] and r["genus"] not in SEMI_GENERA),
    "해달": pick(lambda r: r["genus"] == "Enhydra"),
    "수달": pick(lambda r: r["genus"] in ("Lutra", "Lontra")),
    "비버": pick(lambda r: r["genus"] == "Castor"),
    "육상 설치류": pick(lambda r: r["order"] == "Rodentia" and r["genus"] not in SEMI_GENERA),
    "바다소목": SIR, "코끼리": pick(lambda r: r["order"] == "Proboscidea"),
    "박쥐류": pick(lambda r: r["order"] == "Chiroptera"), "영장류": pick(lambda r: r["order"] == "Primates"),
}
print(f"  {'집단':<10}{'n':>4} | " + " ".join(f"{f+'(깨끗/LQ/위)':>19}" for f in ("OR", "TAS2R", "TAS1R", "V1R")))
gsum = {}
for lab, taxa in GR.items():
    if not taxa:
        continue
    gsum[lab] = {"n": len(taxa)}
    cells = []
    for fam in FAMS:
        c, l, p = gmed(taxa, f"{fam}_clean"), gmed(taxa, f"{fam}_lq"), gmed(taxa, f"{fam}_pseudo")
        gsum[lab][fam] = {"clean": c, "lq": l, "pseudo": p,
                          "clean_p10k": gmed(taxa, f"{fam}_clean_p10k"),
                          "broken_frac": gmed(taxa, f"{fam}_broken_frac")}
        if fam in ("OR", "TAS2R", "TAS1R", "V1R"):
            cells.append(f"{c:>7.0f}/{l:>4.0f}/{p:>5.0f}")
    print(f"  {lab:<10}{len(taxa):>4} | " + " ".join(f"{x:>19}" for x in cells))
res["group_families_v2"] = gsum

# ================================================================ (E) 핵심 결과를 CLEAN 기준으로 다시
print("\n=== (E) CLEAN 기준 재검정 ===")
def ret(a, b):
    return 100 * gmed(GR[a], "OR_clean_p10k") / gmed(GR[b], "OR_clean_p10k")
grad = [("하마", "육상 우제류"), ("비버", "육상 설치류"), ("수달", "육상 식육류"), ("해달", "육상 식육류"),
        ("기각류", "육상 식육류"), ("바다소목", "코끼리"), ("수염고래", "육상 우제류"), ("이빨고래", "육상 우제류")]
g2 = []
for a, b in grad:
    v = ret(a, b)
    g2.append({"group": a, "sister": b, "retention_clean_pct": round(v, 1),
               "clean_p10k": round(gmed(GR[a], "OR_clean_p10k"), 1),
               "sister_clean_p10k": round(gmed(GR[b], "OR_clean_p10k"), 1)})
    print(f"  {a:<6} / {b:<7} 깨끗한 OR 보유율 = {v:>5.0f}%")
res["retention_gradient_clean"] = g2

def perm_p(a, b, n=20000):
    A, B = np.array(a, float), np.array(b, float)
    obs = abs(np.median(A) - np.median(B))
    pool = np.concatenate([A, B]); na = len(A); cnt = 0
    for _ in range(n):
        p = rng.permutation(pool)
        if abs(np.median(p[:na]) - np.median(p[na:])) >= obs:
            cnt += 1
    return (cnt + 1) / (n + 1)

my = [S[t]["OR_clean"] for t in GR["수염고래"]]
od = [S[t]["OR_clean"] for t in GR["이빨고래"]]
p_mo = perm_p(my, od)
print(f"  수염고래 깨끗한 OR 중앙값 {np.median(my):.0f} vs 이빨고래 {np.median(od):.0f}   순열검정 p = {p_mo:.5f}")
print(f"  TAS1R(단맛·감칠맛) 깨끗한 개수 중앙값: 고래류 {gmed(CET,'TAS1R_clean'):.0f}  육상 우제류 {gmed(GR['육상 우제류'],'TAS1R_clean'):.0f}")
tas1_zero = sum(1 for t in CET if S[t]["TAS1R_clean"] == 0)
print(f"  깨끗한 TAS1R 이 하나도 없는 고래: {tas1_zero}/{len(CET)}종")
res["clean_tests"] = {"mysticeti_median_clean_OR": float(np.median(my)), "odontoceti_median_clean_OR": float(np.median(od)),
                      "p_myst_vs_odont": p_mo,
                      "cet_TAS1R_clean_median": gmed(CET, "TAS1R_clean"),
                      "land_TAS1R_clean_median": gmed(GR["육상 우제류"], "TAS1R_clean"),
                      "cet_with_zero_clean_TAS1R": tas1_zero, "n_cet": len(CET)}

# 계통 제외 ML (CLEAN 기준 특징)
ids = [t for t in species if t in S]
X = np.array([[S[t][f"{fam}_clean_p10k"] for fam in FAMS] for t in ids])
def lab_of(t):
    r = tax[t]
    if "Cetacea" in r["lineage"]: return "Cetacea", 1
    if r["order"] == "Sirenia": return "Sirenia", 1
    if "Pinnipedia" in r["lineage"]: return "Pinnipedia", 1
    if r["genus"] in SEMI_GENERA: return "SemiOther", 1
    return r["order"], 0
grp = np.array([lab_of(t)[0] for t in ids]); y = np.array([lab_of(t)[1] for t in ids])
ml = {}
for held in ("Cetacea", "Pinnipedia"):
    te = grp == held; tr = ~te; land = y == 0
    aucs = []
    for seed in range(10):
        clf = RandomForestClassifier(n_estimators=500, random_state=seed, class_weight="balanced").fit(X[tr], y[tr])
        sh, sl = clf.predict_proba(X[te])[:, 1], clf.predict_proba(X[land])[:, 1]
        aucs.append(roc_auc_score(np.r_[np.ones(te.sum()), np.zeros(land.sum())], np.r_[sh, sl]))
    ml[held] = {"n_test": int(te.sum()), "n_train_pos": int(y[tr].sum()),
                "auc_mean": float(np.mean(aucs)), "auc_min": float(min(aucs)), "auc_max": float(max(aucs))}
    print(f"  [{held} 통째 제외] 학습 양성 {int(y[tr].sum())}종 → AUC {np.mean(aucs):.3f} (시드 10개 범위 {min(aucs):.3f}~{max(aucs):.3f})")
neg = {}
for held in ("Chiroptera", "Primates", "Rodentia", "Carnivora", "Artiodactyla"):
    te = (grp == held); tr = ~te; other = (y == 0) & ~te
    clf = RandomForestClassifier(n_estimators=500, random_state=0, class_weight="balanced").fit(X[tr], y[tr])
    a = roc_auc_score(np.r_[np.ones(te.sum()), np.zeros(other.sum())],
                      np.r_[clf.predict_proba(X[te])[:, 1], clf.predict_proba(X[other])[:, 1]])
    neg[held] = {"n": int(te.sum()), "auc": float(a)}
    print(f"  [음성대조 {held} 제외] AUC {a:.3f}")
ml["negative_controls"] = neg
res["ml_clean"] = ml

json.dump(res, open(os.path.join(OUT, "hidden.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("\n저장: results/hidden.json, sensory_v2.tsv, lost_cetacea_v2.tsv, status_matrix_v2.npz")
