"""
09_enrich_web.py
----------------
웹페이지 재설계에 필요한 파생 데이터를 web/data.json 에 덧붙인다.
새 수치를 만들어내지 않는다. 이미 계산된 결과를 다른 각도로 묶기만 한다.

덧붙이는 것:
  cetaceanFamilies  고래류 29종의 과(科)별 분포 — '복제의 두께'를 보이기 위한 자료
  familyCollapse    유전자 가족별 붕괴 비율 (계통 x 가족)
  descent           하강 장면용: 집단별 보유율 + 소속 종 목록
  publishedRecall   선행 연구 유전자 19개에 대한 이 방법의 검출 여부
  negControls       음성 대조 AUC
  extremes          레퍼토리 최대/최소 종
"""
import csv
import json
import os
import statistics as st

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "results")
WEB = os.path.join(HERE, "web")

data = json.load(open(os.path.join(WEB, "data.json"), encoding="utf-8"))
tax = {r["tax_id"]: r for r in csv.DictReader(
    open(os.path.join(OUT, "taxonomy.tsv"), encoding="utf-8"), delimiter="\t")}
sp = {s["taxid"]: s for s in data["species"]}
FAMS = ["OR", "TAS2R", "TAS1R", "V1R", "V2R", "TAAR", "KRTAP"]

SEMI_GENERA = {"Enhydra", "Lutra", "Lontra", "Pteronura", "Castor", "Ondatra",
               "Hippopotamus", "Choeropsis", "Ornithorhynchus", "Condylura", "Neogale"}
MYSTICETI = {"Balaenopteridae", "Balaenidae", "Eschrichtiidae"}

FAMILY_KR = {
    "Delphinidae": "참돌고래과", "Balaenopteridae": "수염고래과", "Phocoenidae": "쇠돌고래과",
    "Ziphiidae": "부리고래과", "Monodontidae": "일각고래과", "Physeteridae": "향고래과",
    "Balaenidae": "참고래과", "Eschrichtiidae": "귀신고래과", "Lipotidae": "양쯔강돌고래과",
    "Phocidae": "물범과", "Otariidae": "물개과", "Odobenidae": "바다코끼리과",
    "Trichechidae": "매너티과", "Elephantidae": "코끼리과",
}

def pick(pred):
    return [s for s in data["species"] if pred(s, tax[s["taxid"]])]

# ---------------------------------------------------------------- 고래 과별 분포
cet = pick(lambda s, t: "Cetacea" in t["lineage"])
famgrp = {}
for s in cet:
    f = tax[s["taxid"]]["family"]
    famgrp.setdefault(f, []).append(s)
cetacean_families = sorted(
    [{"family": f,
      "familyKr": FAMILY_KR.get(f, f),
      "suborder": "Mysticeti" if f in MYSTICETI else "Odontoceti",
      "suborderKr": "수염고래" if f in MYSTICETI else "이빨고래",
      "n": len(v),
      "medianOR": int(st.median([x["OR"] for x in v])),
      "species": sorted([{"kr": x["kr"] or x["sci"], "sci": x["sci"], "OR": x["OR"],
                          "contig": x["contig"]} for x in v], key=lambda x: -x["OR"])}
     for f, v in famgrp.items()],
    key=lambda x: -x["n"])

# ---------------------------------------------------------------- 가족별 붕괴 비율
GROUPS = {
    "artio_land": ("육상 우제류", pick(lambda s, t: t["order"] == "Artiodactyla"
                   and "Cetacea" not in t["lineage"] and t["genus"] not in SEMI_GENERA)),
    "cetacea":    ("고래류", cet),
    "carn_land":  ("육상 식육류", pick(lambda s, t: t["order"] == "Carnivora"
                   and "Pinnipedia" not in t["lineage"] and t["genus"] not in SEMI_GENERA)),
    "seaotter":   ("해달", pick(lambda s, t: t["genus"] == "Enhydra")),
    "pinniped":   ("기각류", pick(lambda s, t: "Pinnipedia" in t["lineage"])),
    "elephant":   ("코끼리", pick(lambda s, t: t["order"] == "Proboscidea")),
    "sirenia":    ("바다소목", pick(lambda s, t: t["order"] == "Sirenia")),
    "hippo":      ("하마", pick(lambda s, t: t["genus"] == "Hippopotamus")),
    "bats":       ("박쥐류", pick(lambda s, t: t["order"] == "Chiroptera")),
    "primates":   ("영장류", pick(lambda s, t: t["order"] == "Primates")),
}
group_medians = {}
for k, (kr, members) in GROUPS.items():
    if not members:
        continue
    group_medians[k] = {"kr": kr, "n": len(members),
                        **{f: round(st.median([m[f + "_p10k"] for m in members]), 1) for f in FAMS}}

# 세 전이쌍의 가족별 잔존 비율
TRANSITIONS = [
    {"id": "artio", "kr": "우제류", "sisterKr": "육상 우제류", "focusKr": "고래류",
     "sister": "artio_land", "focus": "cetacea",
     "note": "고래는 소·돼지·하마와 같은 목이다"},
    {"id": "carn", "kr": "식육목", "sisterKr": "육상 식육류", "focusKr": "기각류",
     "sister": "carn_land", "focus": "pinniped",
     "note": "물범과 해달은 곰·족제비와 같은 목이다"},
    {"id": "afro", "kr": "아프로테리아", "sisterKr": "코끼리", "focusKr": "바다소목",
     "sister": "elephant", "focus": "sirenia",
     "note": "매너티의 가장 가까운 친척은 코끼리다"},
]
family_collapse = []
for t in TRANSITIONS:
    s, f = group_medians[t["sister"]], group_medians[t["focus"]]
    family_collapse.append({
        **{k: v for k, v in t.items() if k not in ("sister", "focus")},
        "sisterN": s["n"], "focusN": f["n"],
        "families": [{"fam": fam, "sister": s[fam], "focus": f[fam],
                      "retained": round(100 * f[fam] / s[fam], 1) if s[fam] else None}
                     for fam in FAMS],
    })

# ---------------------------------------------------------------- 하강 장면 자료
grad = data["ml"]["retention_gradient"]
DESCENT_MEMBERS = {
    "하마": "hippo", "비버": None, "해달": "seaotter", "수달": None,
    "기각류": "pinniped", "바다소목": "sirenia", "수염고래": None, "이빨고래": None,
}
def members_for(label):
    if label.startswith("하마"):
        return GROUPS["hippo"][1]
    if label.startswith("비버"):
        return pick(lambda s, t: t["genus"] == "Castor")
    if label.startswith("해달"):
        return GROUPS["seaotter"][1]
    if label.startswith("수달"):
        return pick(lambda s, t: t["genus"] in ("Lutra", "Lontra"))
    if label.startswith("기각류"):
        return GROUPS["pinniped"][1]
    if label.startswith("바다소목"):
        return GROUPS["sirenia"][1]
    if label.startswith("수염고래"):
        return [s for s in cet if tax[s["taxid"]]["family"] in MYSTICETI]
    if label.startswith("이빨고래"):
        return [s for s in cet if tax[s["taxid"]]["family"] not in MYSTICETI]
    return []

descent = []
for g in grad:
    label = g["group"]
    name = label.split(" (")[0]
    detail = label[len(name):].strip(" ()") if "(" in label else ""
    ms = members_for(name)
    descent.append({
        "name": name,
        "detail": detail,
        "retention": g["retention_pct"],
        "orPer10k": g["OR_per10k"],
        "sisterPer10k": g["sister_OR_per10k"],
        "n": len(ms),
        "medianOR": int(st.median([m["OR"] for m in ms])) if ms else None,
        "species": sorted([{"kr": m["kr"] or m["sci"], "sci": m["sci"], "OR": m["OR"]}
                           for m in ms], key=lambda x: -x["OR"])[:12],
    })

# ---------------------------------------------------------------- 그 외
rigor = data["rigor"]
extremes = {
    "top": sorted(data["species"], key=lambda s: -s["OR"])[:8],
    "bottom": sorted(data["species"], key=lambda s: s["OR"])[:8],
}
extremes = {k: [{"kr": s["kr"] or s["sci"], "sci": s["sci"], "OR": s["OR"],
                 "orderKr": s["orderKr"], "habitat": s["habitat"], "contig": s["contig"]}
                for s in v] for k, v in extremes.items()}

data["derived"] = {
    "cetaceanFamilies": cetacean_families,
    "groupMedians": group_medians,
    "familyCollapse": family_collapse,
    "descent": descent,
    "publishedRecall": rigor["published_recall"],
    "negControls": data["ml"]["negative_controls"],
    "extremes": extremes,
    "mysticetiVsOdontoceti": rigor.get("mysticeti_vs_odontoceti") or data["rigor"].get("mysticeti_vs_odontoceti"),
}

with open(os.path.join(WEB, "data.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

size = os.path.getsize(os.path.join(WEB, "data.json"))
print(f"web/data.json 갱신 ({size/1024:.0f} KB)")
print(f"  고래 과 {len(cetacean_families)}개: " +
      ", ".join(f"{c['familyKr']}({c['n']})" for c in cetacean_families))
print(f"  전이쌍 {len(family_collapse)}개, 하강 단계 {len(descent)}개")
print("  가족별 잔존율 (고래류/육상우제류):")
for e in family_collapse[0]["families"]:
    print(f"    {e['fam']:<7} {e['sister']:>7.1f} → {e['focus']:>6.1f}  = {e['retained']}%")
