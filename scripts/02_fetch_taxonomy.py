"""
02_fetch_taxonomy.py
--------------------
results/species.tsv 의 273종에 대해 NCBI Taxonomy 계통 정보를 받아온다.
E-utilities efetch(db=taxonomy) 를 100개씩 묶어 호출한다.

출력: results/taxonomy.tsv  (tax_id, 학명, 목, 과, 전체 계통)
"""
import csv
import os
import time
import urllib.request
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "results")

EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"

taxids = [r["tax_id"] for r in csv.DictReader(
    open(os.path.join(OUT, "species.tsv"), encoding="utf-8"), delimiter="\t")]
print(f"{len(taxids)}종 계통 정보 요청")

rows = []
for i in range(0, len(taxids), 100):
    chunk = taxids[i:i + 100]
    url = f"{EUTILS}?db=taxonomy&id={','.join(chunk)}&retmode=xml"
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                xml = r.read()
            break
        except Exception as e:
            print("  재시도", attempt + 1, e)
            time.sleep(3)
    else:
        raise SystemExit("efetch 실패")

    root = ET.fromstring(xml)
    for tax in root.findall("Taxon"):
        tid = tax.findtext("TaxId")
        name = tax.findtext("ScientificName")
        lineage = tax.findtext("Lineage") or ""
        ranks = {}
        ln = tax.find("LineageEx")
        if ln is not None:
            for t in ln.findall("Taxon"):
                ranks[t.findtext("Rank")] = t.findtext("ScientificName")
        rows.append({
            "tax_id": tid,
            "scientific_name": name,
            "order": ranks.get("order", ""),
            "suborder": ranks.get("suborder", ""),
            "family": ranks.get("family", ""),
            "genus": ranks.get("genus", ""),
            "lineage": lineage,
        })
    print(f"  {len(rows)}/{len(taxids)}")
    time.sleep(0.5)

with open(os.path.join(OUT, "taxonomy.tsv"), "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), delimiter="\t")
    w.writeheader()
    w.writerows(rows)
print("저장 완료: results/taxonomy.tsv")
