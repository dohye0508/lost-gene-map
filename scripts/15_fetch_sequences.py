"""
15_fetch_sequences.py
---------------------
큰돌고래(Tursiops truncatus)의 후각수용체 유전자 가운데 NCBI가 LOW QUALITY PROTEIN으로
표시한 것들의 전사체 기록(GenBank)을 E-utilities로 받아, NCBI가 유전체 서열의 어디를
어떻게 고쳐서 단백질 모델을 만들었는지 읽는다.

GenBank 기록의 COMMENT에는 "inserted 1 base in 1 codon; deleted 2 bases in 1 codon;
substituted 1 base at 1 genomic stop codon" 같은 문장이 있고, CDS에는 고친 자리의
좌표(transl_except)가 있다. 이 스크립트는 그 문장과 서열을 그대로 저장한다.

요청에는 이름, 이메일, API 키를 넣지 않는다. 초당 3회 이하로 보낸다.
입력: data/feature_tables/<큰돌고래>_feature_table.txt.gz, results/species.tsv
출력: data/genbank/tursiops_OR_lq.gb (원문), results/dolphin_or_broken.json
"""
import csv, gzip, json, os, re, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA, OUT = os.path.join(HERE, "data"), os.path.join(HERE, "results")
GB = os.path.join(DATA, "genbank"); os.makedirs(GB, exist_ok=True)

sp = [r for r in csv.DictReader(open(os.path.join(OUT, "species.tsv"), encoding="utf-8"), delimiter="\t")
      if r["organism_name"].startswith("Tursiops truncatus")][0]
ft = os.path.join(DATA, "feature_tables", sp["assembly_accession"] + "_feature_table.txt.gz")
rx = re.compile(r"\bolfactory receptor\b", re.I)
recs = {}
with gzip.open(ft, "rt", encoding="utf-8", errors="replace") as f:
    head = f.readline().lstrip("# ").rstrip("\n").split("\t")
    for line in f:
        c = dict(zip(head, line.rstrip("\n").split("\t")))
        if c.get("feature") == "CDS" and rx.search(c["name"]) and c["name"].startswith("LOW QUALITY PROTEIN"):
            recs.setdefault(c["GeneID"], c)          # 유전자마다 첫 전사체 하나
accs = [c["related_accession"] for c in recs.values()]
print("LOW QUALITY 후각수용체 유전자", len(recs), "개")

raw = os.path.join(GB, "tursiops_OR_lq.gb")
if not os.path.exists(raw):
    parts = []
    for i in range(0, len(accs), 40):
        q = urllib.parse.urlencode({"db": "nuccore", "id": ",".join(accs[i:i + 40]), "rettype": "gb", "retmode": "text"})
        with urllib.request.urlopen("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?" + q, timeout=120) as r:
            parts.append(r.read().decode("utf-8", "replace"))
        time.sleep(1.0)
    open(raw, "w", encoding="utf-8").write("".join(parts))
text = open(raw, encoding="utf-8").read()

CODE = {}
b = "TCAG"; aa = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG"
for i, x in enumerate(b):
    for j, y in enumerate(b):
        for k, z in enumerate(b):
            CODE[x + y + z] = aa[i * 16 + j * 4 + k]

out = []
for block in text.split("\n//"):
    m = re.search(r"^LOCUS\s+(\S+)", block, re.M)
    if not m: continue
    ver = re.search(r"^VERSION\s+(\S+)", block, re.M).group(1)
    defi = " ".join(re.search(r"^DEFINITION\s+(.*?)^ACCESSION", block, re.M | re.S).group(1).split())
    com = re.search(r"^COMMENT\s+(.*?)^(FEATURES|PRIMARY)", block, re.M | re.S)
    com = " ".join(com.group(1).split()) if com else ""
    flat = " ".join(block.split())
    mod = re.search(r"modified relative to (?:its|this) source genomic sequence to represent the inferred CDS: (.*?)(?:;|\")", flat)
    fix = mod.group(1) if mod else ""
    m1 = re.search(r"internal stop codons\s*:: corrected (\d+) genomic stop codon", flat)
    m2 = re.search(r"frameshifts\s*:: corrected (\d+) indel", flat)
    seq = "".join(re.findall(r"[acgtn]+", block.split("ORIGIN")[1])).upper() if "ORIGIN" in block else ""
    cds = re.search(r"^\s{5}CDS\s+(\S+)(.*?)(?=^\s{5}\S|^ORIGIN)", block, re.M | re.S)
    loc = re.search(r"(\d+)\.\.(\d+)", cds.group(1)); s, e = int(loc.group(1)), int(loc.group(2))
    body = cds.group(2)
    te = [(int(a), int(b_)) for a, b_ in re.findall(r"/transl_except=\(pos:(\d+)\.\.(\d+)", body)]
    gid = re.search(r'/db_xref="GeneID:(\d+)"', block).group(1)
    stops = [{"pos": a, "codon": seq[a - 1:b_]} for a, b_ in te]
    out.append({"acc": ver, "gene_id": gid, "name": defi, "fix": fix,
                "n_stop": int(m1.group(1)) if m1 else 0, "n_indel": int(m2.group(1)) if m2 else 0,
                "cds": [s, e], "stops": stops, "seq": seq})
for o in out:                                   # 고친 자리의 코돈이 정말 종결코돈인지 확인
    o["stops_ok"] = all(CODE.get(x["codon"]) == "*" for x in o["stops"])
json.dump({"species": sp["organism_name"], "assembly": sp["assembly_accession"], "n": len(out), "genes": out},
          open(os.path.join(OUT, "dolphin_or_broken.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("기록", len(out), "개")
print("정지 코돈을 고친 유전자", sum(1 for o in out if o["n_stop"]), " 틀이동을 고친 유전자", sum(1 for o in out if o["n_indel"]),
      " 둘 다", sum(1 for o in out if o["n_stop"] and o["n_indel"]), " 어느 쪽도 적히지 않은 것", sum(1 for o in out if not o["n_stop"] and not o["n_indel"]))
print("고친 정지 코돈 합계", sum(o["n_stop"] for o in out), " 고친 틀이동 합계", sum(o["n_indel"] for o in out))
print("transl_except 개수와 정지 코돈 수가 같은 유전자", sum(1 for o in out if len(o["stops"]) == o["n_stop"]), "/", len(out))
print("transl_except 코돈이 전부 종결코돈인 유전자", sum(1 for o in out if o["stops"] and o["stops_ok"]), "/", sum(1 for o in out if o["stops"]))
for o in out[:4]: print(o["acc"], o["fix"], o["stops"], len(o["seq"]), o["cds"])

# ---- 비교용: 같은 10J 계열에서 표시가 붙지 않은 큰돌고래 후각수용체 하나 (멀쩡한 유전자)
CLEAN = "XM_004317907.4"                         # putative olfactory receptor 10J6
raw2 = os.path.join(GB, "tursiops_OR_clean.gb")
if not os.path.exists(raw2):
    q = urllib.parse.urlencode({"db": "nuccore", "id": CLEAN, "rettype": "gb", "retmode": "text"})
    with urllib.request.urlopen("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?" + q, timeout=120) as r:
        open(raw2, "w", encoding="utf-8").write(r.read().decode("utf-8", "replace"))
blk = open(raw2, encoding="utf-8").read()
seq2 = "".join(re.findall(r"[acgtn]+", blk.split("ORIGIN")[1])).upper()
cds2 = re.search(r"^\s{5}CDS\s+(\S+)(.*?)(?=^\s{5}\S|^ORIGIN)", blk, re.M | re.S)
l2 = re.search(r"(\d+)\.\.(\d+)", cds2.group(1)); s2, e2 = int(l2.group(1)), int(l2.group(2))
cd = seq2[s2 - 1:e2]; prot = "".join(CODE.get(cd[i:i + 3], "?") for i in range(0, len(cd) - 2, 3))
clean = {"acc": re.search(r"^VERSION\s+(\S+)", blk, re.M).group(1),
         "name": " ".join(re.search(r"^DEFINITION\s+(.*?)^ACCESSION", blk, re.M | re.S).group(1).split()),
         "cds": [s2, e2], "seq": cd, "aa": len(prot) - 1,
         "lq": "LOW QUALITY" in blk, "has_except": "transl_except" in cds2.group(2),
         "first_stop": prot.index("*") + 1, "ncodon": len(prot)}
json.dump(clean, open(os.path.join(OUT, "dolphin_or_clean.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("비교용", {k: v for k, v in clean.items() if k != "seq"})
