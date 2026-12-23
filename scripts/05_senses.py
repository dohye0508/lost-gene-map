"""
05_senses.py
------------
유전자 하나하나를 보는 대신, '감각 수용체 유전자 가족 전체'를 센다.

왜 이렇게 하는가:
  04번에서 유전자 하나 단위의 손실은 주석 품질에 민감하고, 수렴처럼 보이던 신호도
  '원래 잘 사라지는 유전자 가족'이라는 교란으로 설명됐다.
  반면 후각수용체는 한 종에 수백 개가 있어서, 그중 몇 개가 잘못 주석돼도
  전체 개수와 망가진 비율은 거의 흔들리지 않는다. 큰 수의 법칙을 쓰는 셈이다.

세는 것 (각 종의 NCBI 주석에서 직접):
  - 멀쩡한(protein-coding) 후각수용체 개수
  - 망가진(pseudo) 후각수용체 개수
  - 쓴맛 수용체 TAS2R, 서골비기관 수용체 V1R/V2R 도 같은 방식으로

통제:
  유전체 주석이 얕으면 모든 개수가 같이 줄어든다. 그래서 그 종의 전체 단백질코딩
  유전자 수로 나눈 비율과, '망가진 비율'(= pseudo / (정상+pseudo))을 함께 본다.
  망가진 비율은 주석 깊이에 거의 영향받지 않는다. 분자와 분모가 같이 줄기 때문이다.

출력: results/sensory_repertoire.tsv
"""
import csv
import gzip
import os
import re
import collections

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(HERE, "data")
OUT = os.path.join(HERE, "results")

species = {r["tax_id"]: r for r in csv.DictReader(
    open(os.path.join(OUT, "species.tsv"), encoding="utf-8"), delimiter="\t")}
tax = {r["tax_id"]: r for r in csv.DictReader(
    open(os.path.join(OUT, "taxonomy.tsv"), encoding="utf-8"), delimiter="\t")}
targets = set(species)

FAMILIES = {
    "OR":   re.compile(r"\bolfactory receptor\b", re.I),
    "TAS2R": re.compile(r"\btaste receptor type 2\b|\btaste 2 receptor\b", re.I),
    "TAS1R": re.compile(r"\btaste receptor type 1\b|\btaste 1 receptor\b", re.I),
    "V1R":  re.compile(r"\bvomeronasal (?:type-?1|1) receptor\b|\bvomeronasal receptor type 1\b", re.I),
    "V2R":  re.compile(r"\bvomeronasal (?:type-?2|2) receptor\b|\bvomeronasal receptor type 2\b", re.I),
    "TAAR": re.compile(r"\btrace amine[- ]associated receptor\b", re.I),
    "KRTAP": re.compile(r"\bkeratin[- ]associated protein\b", re.I),
}

cnt = collections.defaultdict(lambda: collections.Counter())
print("gene_info 전체를 훑으며 감각 수용체 유전자 세는 중 ...")
n = 0
with gzip.open(os.path.join(DATA, "All_Mammalia.gene_info.gz"), "rt",
               encoding="utf-8", errors="replace") as f:
    head = f.readline().lstrip("#").rstrip("\n").split("\t")
    i_tax, i_sym, i_typ, i_dsc = (head.index("tax_id"), head.index("Symbol"),
                                  head.index("type_of_gene"), head.index("description"))
    for line in f:
        n += 1
        c = line.rstrip("\n").split("\t")
        t = c[i_tax]
        if t not in targets:
            continue
        typ = c[i_typ]
        if typ not in ("protein-coding", "pseudo"):
            continue
        desc = c[i_dsc]
        for fam, rx in FAMILIES.items():
            if rx.search(desc):
                cnt[t][f"{fam}_{'pc' if typ == 'protein-coding' else 'ps'}"] += 1
                break
print(f"  {n:,}행 처리")

rows = []
for t, sp in species.items():
    c = cnt[t]
    row = {
        "tax_id": t,
        "species": tax[t]["scientific_name"],
        "order": tax[t]["order"],
        "family": tax[t]["family"],
        "lineage_group": ("Cetacea" if "Cetacea" in tax[t]["lineage"]
                          else "Pinnipedia" if "Pinnipedia" in tax[t]["lineage"]
                          else "Sirenia" if tax[t]["order"] == "Sirenia"
                          else "SeaOtter" if tax[t]["genus"] == "Enhydra"
                          else tax[t]["order"]),
        "total_pc_genes": sp["protein_coding_gene_count"],
        "contig_count": sp["contig_count"],
        "assembly_level": sp["assembly_level"],
    }
    for fam in FAMILIES:
        pc = c.get(f"{fam}_pc", 0)
        ps = c.get(f"{fam}_ps", 0)
        row[f"{fam}_intact"] = pc
        row[f"{fam}_pseudo"] = ps
        row[f"{fam}_total"] = pc + ps
        row[f"{fam}_broken_frac"] = round(ps / (pc + ps), 4) if (pc + ps) else ""
    rows.append(row)

rows.sort(key=lambda r: (-(r["OR_intact"] or 0)))
with open(os.path.join(OUT, "sensory_repertoire.tsv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), delimiter="\t")
    w.writeheader(); w.writerows(rows)

# ---------------------------------------------------------------- 요약 출력
def summarize(group_pred, label):
    g = [r for r in rows if group_pred(r)]
    if not g:
        return
    import statistics as st
    oi = [r["OR_intact"] for r in g]
    bf = [r["OR_broken_frac"] for r in g if r["OR_broken_frac"] != ""]
    print(f"  {label:<18} n={len(g):>3}  정상 OR 중앙값 {st.median(oi):>6.0f}   "
          f"망가진 비율 중앙값 {st.median(bf)*100 if bf else float('nan'):>5.1f}%")

print("\n=== 계통별 후각수용체 레퍼토리 ===")
for lab, pred in [
    ("고래류", lambda r: r["lineage_group"] == "Cetacea"),
    ("기각류", lambda r: r["lineage_group"] == "Pinnipedia"),
    ("바다소목", lambda r: r["lineage_group"] == "Sirenia"),
    ("해달", lambda r: r["lineage_group"] == "SeaOtter"),
    ("육상 우제류", lambda r: r["order"] == "Artiodactyla" and r["lineage_group"] != "Cetacea"),
    ("육상 식육류", lambda r: r["order"] == "Carnivora" and r["lineage_group"] not in ("Pinnipedia", "SeaOtter")),
    ("박쥐류", lambda r: r["order"] == "Chiroptera"),
    ("영장류", lambda r: r["order"] == "Primates"),
    ("설치류", lambda r: r["order"] == "Rodentia"),
    ("코끼리", lambda r: r["order"] == "Proboscidea"),
]:
    summarize(pred, lab)

print("\n=== 정상 후각수용체가 가장 적은 15종 ===")
for r in sorted(rows, key=lambda r: r["OR_intact"])[:15]:
    print(f"  {r['species'][:34]:<35} {r['lineage_group'][:12]:<13} "
          f"OR정상={r['OR_intact']:>4} 망가짐={r['OR_pseudo']:>4} "
          f"({(r['OR_broken_frac'] or 0)*100:>4.1f}%) contig={r['contig_count']:>7}")

print("\n=== 정상 후각수용체가 가장 많은 10종 ===")
for r in sorted(rows, key=lambda r: -r["OR_intact"])[:10]:
    print(f"  {r['species'][:34]:<35} {r['lineage_group'][:12]:<13} "
          f"OR정상={r['OR_intact']:>4} 망가짐={r['OR_pseudo']:>4} "
          f"({(r['OR_broken_frac'] or 0)*100:>4.1f}%)")

print("\n저장: results/sensory_repertoire.tsv")
