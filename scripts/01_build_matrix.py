"""
01_build_matrix.py
-------------------
NCBI Gene 대량 파일에서 '포유류 종 x 사람 유전자' 상태 행렬을 만든다.

입력 (모두 NCBI 공식 배포 파일):
  data/gene_orthologs.gz              - 종간 오솔로그 쌍
  data/All_Mammalia.gene_info.gz      - 포유류 전체 유전자 주석 (type_of_gene 포함)
  data/assembly_summary_mammal.txt    - RefSeq 포유류 유전체 조립/주석 메타데이터

출력:
  results/species.tsv       - 분석에 쓴 종 목록과 유전체 품질 지표
  results/status_matrix.npz - 종 x 사람유전자 상태 행렬
  results/human_genes.tsv   - 열(사람 유전자) 정의

상태 코드:
  2 = INTACT  오솔로그가 있고 단백질 코딩으로 주석됨          (유전자 살아 있음)
  1 = PSEUDO  오솔로그가 있는데 위유전자로 주석됨              (유전자가 그 자리에서 망가짐 = 강한 손실 증거)
  0 = ABSENT  오솔로그가 아예 없음                            (약한 손실 증거, 조립 품질에 취약)
"""
import gzip
import os
import sys
import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(HERE, "data")
OUT = os.path.join(HERE, "results")
os.makedirs(OUT, exist_ok=True)

HUMAN = "9606"
MIN_ORTHOLOGS = 8000   # 주석이 너무 빈약한 유전체는 제외

# ---------------------------------------------------------------- 1. 조립 메타데이터
print("[1/5] assembly_summary 읽는 중 ...", flush=True)
asm = {}          # taxid -> dict
with open(os.path.join(DATA, "assembly_summary_mammal.txt"), encoding="utf-8") as f:
    header = None
    for line in f:
        if line.startswith("##"):
            continue
        if line.startswith("#"):
            header = line[1:].rstrip("\n").split("\t")
            continue
        c = line.rstrip("\n").split("\t")
        row = dict(zip(header, c))
        if row.get("version_status") != "latest":
            continue
        rec = {
            "organism_name": row.get("organism_name", ""),
            "assembly_level": row.get("assembly_level", ""),
            "contig_count": row.get("contig_count", ""),
            "scaffold_count": row.get("scaffold_count", ""),
            "genome_size": row.get("genome_size", ""),
            "annotation_date": row.get("annotation_date", ""),
            "total_gene_count": row.get("total_gene_count", ""),
            "protein_coding_gene_count": row.get("protein_coding_gene_count", ""),
            "refseq_category": row.get("refseq_category", ""),
            "assembly_accession": row.get("assembly_accession", ""),
        }
        # 같은 종에 여러 조립이 있으면 reference/representative 를 우선
        for key in (row.get("taxid"), row.get("species_taxid")):
            if not key:
                continue
            prev = asm.get(key)
            if prev is None:
                asm[key] = rec
            else:
                rank = {"reference genome": 0, "representative genome": 1, "na": 2}
                if rank.get(rec["refseq_category"], 2) < rank.get(prev["refseq_category"], 2):
                    asm[key] = rec
print(f"      조립 메타데이터 taxid {len(asm)}개", flush=True)

# ---------------------------------------------------------------- 2. 오솔로그 1차 통과: 종별 개수
print("[2/5] gene_orthologs 1차 통과 (종별 오솔로그 수) ...", flush=True)
counts = {}
with gzip.open(os.path.join(DATA, "gene_orthologs.gz"), "rt") as f:
    f.readline()
    for line in f:
        if not line.startswith("9606\t"):
            continue
        c = line.rstrip("\n").split("\t")
        counts[c[3]] = counts.get(c[3], 0) + 1

species_tax = sorted(
    t for t, n in counts.items()
    if n >= MIN_ORTHOLOGS and t in asm
)
print(f"      오솔로그 {MIN_ORTHOLOGS}개 이상 + RefSeq 조립 있음 → {len(species_tax)}종", flush=True)
species_set = set(species_tax)

# ---------------------------------------------------------------- 3. gene_info: 필요한 종만
print("[3/5] All_Mammalia.gene_info 읽는 중 (대상 종만) ...", flush=True)
need = species_set | {HUMAN}
gene_type = {}     # GeneID -> type_of_gene
human_sym = {}     # GeneID -> symbol (사람만)
human_desc = {}
n_lines = 0
with gzip.open(os.path.join(DATA, "All_Mammalia.gene_info.gz"), "rt", encoding="utf-8", errors="replace") as f:
    head = f.readline().lstrip("#").rstrip("\n").split("\t")
    i_tax = head.index("tax_id")
    i_gid = head.index("GeneID")
    i_sym = head.index("Symbol")
    i_typ = head.index("type_of_gene")
    i_dsc = head.index("description")
    for line in f:
        n_lines += 1
        c = line.rstrip("\n").split("\t")
        if c[i_tax] not in need:
            continue
        gene_type[c[i_gid]] = c[i_typ]
        if c[i_tax] == HUMAN:
            human_sym[c[i_gid]] = c[i_sym]
            human_desc[c[i_gid]] = c[i_dsc]
print(f"      전체 {n_lines:,}행 중 대상 유전자 {len(gene_type):,}개 (사람 {len(human_sym):,}개)", flush=True)

# 열(column) = 사람 단백질 코딩 유전자
human_pc = sorted(g for g, t in gene_type.items()
                  if g in human_sym and t == "protein-coding")
col_index = {g: i for i, g in enumerate(human_pc)}
row_index = {t: i for i, t in enumerate(species_tax)}
print(f"      사람 단백질코딩 유전자 {len(human_pc):,}개를 열로 사용", flush=True)

# ---------------------------------------------------------------- 4. 오솔로그 2차 통과: 행렬 채우기
print("[4/5] gene_orthologs 2차 통과 (행렬 채우기) ...", flush=True)
M = np.zeros((len(species_tax), len(human_pc)), dtype=np.int8)   # 0 = ABSENT
with gzip.open(os.path.join(DATA, "gene_orthologs.gz"), "rt") as f:
    f.readline()
    for line in f:
        if not line.startswith("9606\t"):
            continue
        c = line.rstrip("\n").split("\t")
        ci = col_index.get(c[1])
        if ci is None:
            continue
        ri = row_index.get(c[3])
        if ri is None:
            continue
        t = gene_type.get(c[4], "")
        if t == "pseudo":
            M[ri, ci] = 1          # PSEUDO
        elif M[ri, ci] != 1:
            M[ri, ci] = 2          # INTACT (pseudo 가 우선)

# ---------------------------------------------------------------- 5. 저장
print("[5/5] 저장 중 ...", flush=True)
with open(os.path.join(OUT, "species.tsv"), "w", encoding="utf-8") as f:
    f.write("\t".join([
        "tax_id", "organism_name", "n_ortholog_pairs", "n_intact", "n_pseudo", "n_absent",
        "assembly_level", "contig_count", "scaffold_count", "genome_size",
        "annotation_date", "total_gene_count", "protein_coding_gene_count",
        "refseq_category", "assembly_accession"]) + "\n")
    for t in species_tax:
        r = row_index[t]
        a = asm[t]
        f.write("\t".join(map(str, [
            t, a["organism_name"], counts[t],
            int((M[r] == 2).sum()), int((M[r] == 1).sum()), int((M[r] == 0).sum()),
            a["assembly_level"], a["contig_count"], a["scaffold_count"], a["genome_size"],
            a["annotation_date"], a["total_gene_count"], a["protein_coding_gene_count"],
            a["refseq_category"], a["assembly_accession"]])) + "\n")

with open(os.path.join(OUT, "human_genes.tsv"), "w", encoding="utf-8") as f:
    f.write("col\tGeneID\tSymbol\tdescription\n")
    for g in human_pc:
        f.write(f"{col_index[g]}\t{g}\t{human_sym[g]}\t{human_desc.get(g,'')}\n")

np.savez_compressed(os.path.join(OUT, "status_matrix.npz"),
                    M=M,
                    species=np.array(species_tax),
                    genes=np.array(human_pc))

print(f"완료: {M.shape[0]}종 x {M.shape[1]}유전자")
print(f"  INTACT {int((M==2).sum()):,}  PSEUDO {int((M==1).sum()):,}  ABSENT {int((M==0).sum()):,}")
