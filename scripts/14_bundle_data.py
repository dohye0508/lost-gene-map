"""web/data.json에 큰돌고래 후각 유전자 서열 요약(results/dolphin_or_broken.json, 15번이 만든다)을
seq 항목으로 붙이고, 같은 내용을 web/data.js로 한 번 더 내보낸다.

페이지가 <script src="data.js">로 읽으면 웹 서버 없이 index.html을 더블클릭해도 열린다.
13번을 다시 돌리면 seq 항목이 빠지므로 그 뒤에 이 파일을 다시 돌린다.
"""
import os, re, json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = ROOT / "web" / "data.json"
dst = ROOT / "web" / "data.js"
FEATURED = "XM_073809210.1"      # 틀이동 없이 정지 코돈 하나만 고쳐진, 처음부터 끝까지 CDS인 기록

data = json.loads(src.read_text(encoding="utf-8"))
b = json.loads((ROOT / "results" / "dolphin_or_broken.json").read_text(encoding="utf-8"))
genes = []
for g in b["genes"]:
    nm = re.sub(r"^PREDICTED: Tursiops truncatus ", "", g["name"])
    nm = re.sub(r"\s*\(LOC\d+\)|, mRNA\.?$|, transcript variant.*$", "", nm).strip()
    genes.append({"acc": g["acc"], "name": nm, "stop": g["n_stop"], "indel": g["n_indel"],
                  "codons": (g["cds"][1] - g["cds"][0] + 1) // 3,
                  "stopAt": [(s["pos"] - g["cds"][0]) // 3 + 1 for s in g["stops"]]})
f = [g for g in b["genes"] if g["acc"] == FEATURED][0]
assert f["cds"][0] == 1 and len(f["seq"]) == f["cds"][1] and f["n_indel"] == 0
data["seq"] = {
    "species": b["species"], "assembly": b["assembly"], "n": b["n"],
    "nStopGenes": sum(1 for g in genes if g["stop"]), "nIndelGenes": sum(1 for g in genes if g["indel"]),
    "nBoth": sum(1 for g in genes if g["stop"] and g["indel"]),
    "stops": sum(g["stop"] for g in genes), "indels": sum(g["indel"] for g in genes),
    "genes": genes,
    "featured": {"acc": f["acc"], "name": [g for g in genes if g["acc"] == FEATURED][0]["name"],
                 "seq": f["seq"], "stopCodon": (f["stops"][0]["pos"] - 1) // 3 + 1, "stopBases": f["stops"][0]["codon"]},
}
_c = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "results", "dolphin_or_clean.json"), encoding="utf-8"))
assert not _c["lq"] and not _c["has_except"] and _c["first_stop"] == _c["ncodon"]      # 표시도 고친 자리도 없고, 정지 코돈은 맨 끝 하나뿐
data["seq"]["clean"] = {"acc": _c["acc"], "name": re.sub(r"^PREDICTED: Tursiops truncatus |\s*\(LOC\d+\)|, mRNA\.?$", "", _c["name"]).strip(), "seq": _c["seq"], "aa": _c["aa"]}
_gb = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "genbank", "tursiops_OR_lq.gb"), encoding="utf-8").read()
_blk = [x for x in _gb.split("\n//") if FEATURED.split(".")[0] in x][0].split("\n")
_keep = lambda l: l.startswith(("LOCUS", "DEFINITION", "VERSION")) or "internal stop codons" in l
_cds = next(i for i, l in enumerate(_blk) if l.startswith("     CDS "))
_end = next(i for i in range(_cds, len(_blk)) if "/product=" in _blk[i]) + 2
data["seq"]["record"] = [l.rstrip() for i, l in enumerate(_blk) if _keep(l) or _cds <= i < _end]      # NCBI GenBank 기록에서 그대로 옮긴 줄
txt = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
src.write_text(txt, encoding="utf-8")
dst.write_text("window.DATA = " + txt + ";\n", encoding="utf-8")
print(f"{dst.name}: {dst.stat().st_size:,} bytes, species {len(data['species'])}")
s = data["seq"]; print({k: v for k, v in s.items() if k not in ("genes", "featured")}, s["featured"]["acc"], s["featured"]["name"], s["featured"]["stopCodon"], s["featured"]["stopBases"], len(s["featured"]["seq"]))
