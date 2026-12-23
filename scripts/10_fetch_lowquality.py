"""
10_fetch_lowquality.py
----------------------
NCBI 주석에서 'protein-coding'으로 분류된 유전자 가운데에도 사실은 망가진 것이 숨어 있다.

RefSeq 주석 파이프라인은 유전체 서열에 틀이동(frameshift)이나 조기 종결코돈이 있어도
그 부분을 보정해 단백질 모델을 만들 때가 있다. 이런 모델에는 제품명 앞에
"LOW QUALITY PROTEIN:" 이라는 표시가 붙는다. gene_info 파일에는 이 표시가 없어서
01~07번 분석에서는 이런 유전자가 전부 '정상'으로 세어졌다.

이 스크립트는 273종 각각의 RefSeq feature_table 을 받아 유전자별로 이 표시가 붙었는지 기록한다.

입력: data/assembly_summary_mammal.txt, results/species.tsv
받는 파일: <ftp_path>/<asm>_feature_table.txt.gz  (종당 약 4MB) → data/feature_tables/
출력: results/lowquality_genes.tsv.gz   (tax_id, GeneID, n_cds, n_lq_cds)  CDS가 있는 모든 유전자
      results/lowquality_summary.tsv    (종별 요약)
"""
import csv
import gzip
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(HERE, "data")
OUT = os.path.join(HERE, "results")
FT = os.path.join(DATA, "feature_tables")
os.makedirs(FT, exist_ok=True)

species = list(csv.DictReader(open(os.path.join(OUT, "species.tsv"), encoding="utf-8"), delimiter="\t"))

# assembly_accession -> ftp_path
ftp = {}
with open(os.path.join(DATA, "assembly_summary_mammal.txt"), encoding="utf-8") as f:
    header = None
    for line in f:
        if line.startswith("##"):
            continue
        if line.startswith("#"):
            header = line[1:].rstrip("\n").split("\t")
            continue
        row = dict(zip(header, line.rstrip("\n").split("\t")))
        ftp[row["assembly_accession"]] = row["ftp_path"]

def fetch(sp):
    acc = sp["assembly_accession"]
    base = (ftp.get(acc) or "").rstrip("/")
    if not base or base == "na":
        return sp["tax_id"], None, "ftp 경로 없음"
    dest = os.path.join(FT, f"{acc}_feature_table.txt.gz")
    if os.path.exists(dest) and os.path.getsize(dest) > 100000:
        return sp["tax_id"], dest, "cached"
    url = f"{base}/{os.path.basename(base)}_feature_table.txt.gz"
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=180) as r:
                blob = r.read()
            with open(dest, "wb") as out:
                out.write(blob)
            return sp["tax_id"], dest, "ok"
        except Exception as e:           # noqa: BLE001
            err = str(e)
            time.sleep(2 + attempt * 2)
    return sp["tax_id"], None, err

print(f"{len(species)}종의 feature_table 내려받는 중 (동시 6개) ...", flush=True)
paths = {}
fails = []
done = 0
with ThreadPoolExecutor(max_workers=6) as ex:
    for tid, path, msg in ex.map(fetch, species):
        done += 1
        if path:
            paths[tid] = path
        else:
            fails.append((tid, msg))
        if done % 25 == 0:
            print(f"  {done}/{len(species)}", flush=True)
print(f"완료 {len(paths)}종, 실패 {len(fails)}종", flush=True)
for tid, msg in fails:
    print("  실패:", tid, msg)

# ---------------------------------------------------------------- 파싱
print("파싱 중 ...", flush=True)
rows_out = gzip.open(os.path.join(OUT, "lowquality_genes.tsv.gz"), "wt", encoding="utf-8")
rows_out.write("tax_id\tGeneID\tn_cds\tn_lq_cds\n")
summary = []
for sp in species:
    tid = sp["tax_id"]
    p = paths.get(tid)
    if not p:
        continue
    per_gene = {}
    with gzip.open(p, "rt", encoding="utf-8", errors="replace") as f:
        head = f.readline().lstrip("# ").rstrip("\n").split("\t")
        i_feat, i_name, i_gid = head.index("feature"), head.index("name"), head.index("GeneID")
        for line in f:
            c = line.rstrip("\n").split("\t")
            if c[i_feat] != "CDS" or len(c) <= i_gid:
                continue
            g = per_gene.setdefault(c[i_gid], [0, 0])
            g[0] += 1
            if c[i_name].startswith("LOW QUALITY PROTEIN"):
                g[1] += 1
    n_gene = len(per_gene)
    n_lq_any = sum(1 for a, b in per_gene.values() if b > 0)
    n_lq_all = sum(1 for a, b in per_gene.values() if b == a and a > 0)
    for gid, (a, b) in per_gene.items():
        rows_out.write(f"{tid}\t{gid}\t{a}\t{b}\n")
    summary.append({"tax_id": tid, "organism_name": sp["organism_name"],
                    "n_genes_with_cds": n_gene, "n_lq_any": n_lq_any, "n_lq_all": n_lq_all,
                    "lq_frac": round(n_lq_any / n_gene, 5) if n_gene else "",
                    "contig_count": sp["contig_count"]})
rows_out.close()

with open(os.path.join(OUT, "lowquality_summary.tsv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(summary[0].keys()), delimiter="\t")
    w.writeheader()
    w.writerows(summary)

import statistics as st
fr = [s["lq_frac"] for s in summary if s["lq_frac"] != ""]
print(f"종별 LOW QUALITY 유전자 비율: 중앙값 {st.median(fr)*100:.2f}%  최소 {min(fr)*100:.2f}%  최대 {max(fr)*100:.2f}%")
print("저장: results/lowquality_genes.tsv.gz, results/lowquality_summary.tsv")
