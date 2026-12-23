"""
08_export_web.py
----------------
웹페이지가 쓸 데이터 한 덩어리(web/data.json)를 만든다.
모든 수치는 results/ 아래 분석 결과에서 그대로 가져온다. 손으로 적은 숫자는 없다.
한국어 이름만 아래 표에서 붙인다.
"""
import csv
import json
import os

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "results")
WEB = os.path.join(HERE, "web")
os.makedirs(WEB, exist_ok=True)

KR = {
    "Homo sapiens": "사람", "Pan troglodytes": "침팬지", "Pan paniscus": "보노보",
    "Gorilla gorilla gorilla": "고릴라", "Pongo abelii": "수마트라오랑우탄",
    "Macaca mulatta": "붉은털원숭이", "Callithrix jacchus": "마모셋",
    "Loxodonta africana": "아프리카코끼리", "Elephas maximus indicus": "인도코끼리",
    "Trichechus manatus latirostris": "플로리다매너티",
    "Tursiops truncatus": "큰돌고래", "Orcinus orca": "범고래",
    "Delphinus delphis": "참돌고래", "Globicephala melas": "참거두고래",
    "Stenella coeruleoalba": "줄무늬돌고래", "Grampus griseus": "큰코돌고래",
    "Pseudorca crassidens": "흑범고래", "Phocoena phocoena": "쇠돌고래",
    "Phocoena sinus": "바키타", "Neophocaena asiaeorientalis asiaeorientalis": "상괭이",
    "Delphinapterus leucas": "흰고래", "Monodon monoceros": "일각고래",
    "Physeter macrocephalus": "향고래", "Kogia breviceps": "꼬마향고래",
    "Balaenoptera musculus": "흰긴수염고래", "Balaenoptera physalus": "참고래",
    "Balaenoptera acutorostrata": "밍크고래", "Balaenoptera borealis": "보리고래",
    "Eschrichtius robustus": "귀신고래", "Eubalaena glacialis": "북대서양긴수염고래",
    "Lipotes vexillifer": "양쯔강돌고래", "Hyperoodon ampullatus": "병코부리고래",
    "Phoca vitulina": "잔점박이물범", "Neogale vison": "아메리카밍크", "Halichoerus grypus": "회색물범",
    "Mirounga leonina": "남방코끼리물범", "Mirounga angustirostris": "북방코끼리물범",
    "Odobenus rosmarus divergens": "바다코끼리", "Zalophus californianus": "캘리포니아바다사자",
    "Eumetopias jubatus": "큰바다사자", "Callorhinus ursinus": "북방물개",
    "Leptonychotes weddellii": "웨델물범", "Neomonachus schauinslandi": "하와이몽크물범",
    "Enhydra lutris kenyoni": "해달", "Lutra lutra": "수달", "Lontra canadensis": "캐나다수달",
    "Hippopotamus amphibius kiboko": "하마", "Castor canadensis": "캐나다비버",
    "Ornithorhynchus anatinus": "오리너구리", "Tachyglossus aculeatus": "바늘두더지",
    "Condylura cristata": "별코두더지",
    "Felis catus": "고양이", "Canis lupus familiaris": "개", "Ailuropoda melanoleuca": "자이언트판다",
    "Ursus maritimus": "북극곰", "Ursus arctos": "불곰", "Ursus americanus": "아메리카흑곰",
    "Panthera tigris": "호랑이", "Panthera leo": "사자", "Acinonyx jubatus": "치타",
    "Bos taurus": "소", "Sus scrofa": "멧돼지", "Ovis aries": "양", "Capra hircus": "염소",
    "Equus caballus": "말", "Equus asinus": "당나귀",
    "Mus musculus": "생쥐", "Rattus norvegicus": "시궁쥐",
    "Oryctolagus cuniculus": "집토끼", "Heterocephalus glaber": "벌거숭이두더지쥐",
    "Dasypus novemcinctus": "아홉띠아르마딜로", "Choloepus didactylus": "두발가락나무늘보",
    "Myotis lucifugus": "작은갈색박쥐", "Rousettus aegyptiacus": "이집트과일박쥐",
    "Sciurus carolinensis": "회색다람쥐", "Muntiacus reevesi": "문착",
    "Tenrec ecaudatus": "꼬리없는텐렉", "Macrotis lagotis": "큰빌비",
    "Vombatus ursinus": "웜뱃", "Sarcophilus harrisii": "태즈메이니아데블",
    "Monodelphis domestica": "회색짧은꼬리주머니쥐", "Phascolarctos cinereus": "코알라",
}

GROUP_KR = {
    "Cetacea": "고래류", "Pinnipedia": "기각류", "Sirenia": "바다소목", "SeaOtter": "해달",
    "Artiodactyla": "우제류", "Carnivora": "식육목", "Primates": "영장류",
    "Rodentia": "설치류", "Chiroptera": "박쥐류", "Proboscidea": "장비목",
    "Perissodactyla": "기제류", "Eulipotyphla": "진무맹장목", "Lagomorpha": "토끼목",
    "Monotremata": "단공목", "Diprotodontia": "캥거루목", "Didelphimorphia": "주머니쥐목",
    "Dasyuromorphia": "주머니고양이목", "Afrosoricida": "아프리카땃쥐목",
    "Pilosa": "유모목", "Cingulata": "피갑목", "Pholidota": "유린목",
    "Dermoptera": "날원숭이목", "Scandentia": "나무두더지목", "Tubulidentata": "관치목",
    "Macroscelidea": "코끼리땃쥐목", "Microbiotheria": "칠레주머니쥐목",
    "Peramelemorphia": "반디쿠트목",
}

FAMS = ["OR", "TAS2R", "TAS1R", "V1R", "V2R", "TAAR", "KRTAP"]
FAM_KR = {"OR": "후각수용체", "TAS2R": "쓴맛수용체", "TAS1R": "단맛·감칠맛수용체",
          "V1R": "서골비수용체1형", "V2R": "서골비수용체2형",
          "TAAR": "미량아민수용체", "KRTAP": "털케라틴결합단백질"}

SEMI_GENERA = {"Enhydra", "Lutra", "Lontra", "Pteronura", "Castor", "Ondatra",
               "Hippopotamus", "Choeropsis", "Ornithorhynchus", "Condylura", "Neogale"}

def load(name, delim="\t"):
    return list(csv.DictReader(open(os.path.join(OUT, name), encoding="utf-8"), delimiter=delim))

rep = load("sensory_repertoire.tsv")
tax = {r["tax_id"]: r for r in load("taxonomy.tsv")}
qual = {r["tax_id"]: r for r in load("species.tsv")}

def num(x, d=0.0):
    try:
        return float(x)
    except (TypeError, ValueError):
        return d

species_out = []
for r in rep:
    t = tax[r["tax_id"]]
    pc = num(r["total_pc_genes"]) or 1.0
    lineage_grp = r["lineage_group"]
    if t["genus"] in SEMI_GENERA and lineage_grp not in ("Pinnipedia", "SeaOtter"):
        habitat = "semi"
    elif lineage_grp in ("Cetacea", "Sirenia"):
        habitat = "full"
    elif lineage_grp in ("Pinnipedia", "SeaOtter"):
        habitat = "semi"
    else:
        habitat = "land"
    rec = {
        "taxid": r["tax_id"],
        "sci": r["species"],
        "kr": KR.get(r["species"], ""),
        "order": t["order"],
        "orderKr": GROUP_KR.get(t["order"], t["order"]),
        "family": t["family"],
        "group": lineage_grp,
        "groupKr": GROUP_KR.get(lineage_grp, lineage_grp),
        "habitat": habitat,
        "totalPc": int(pc),
        "contig": int(num(r["contig_count"])),
        "asmLevel": r["assembly_level"],
    }
    for fam in FAMS:
        rec[fam] = int(num(r[f"{fam}_intact"]))
        rec[fam + "_ps"] = int(num(r[f"{fam}_pseudo"]))
        rec[fam + "_p10k"] = round(10000.0 * num(r[f"{fam}_intact"]) / pc, 1)
    species_out.append(rec)

species_out.sort(key=lambda x: -x["OR_p10k"])

data = {
    "meta": {
        "built": "2026-12-23",
        "nSpecies": len(species_out),
        "source": "NCBI Gene (All_Mammalia.gene_info, gene_orthologs), NCBI RefSeq assembly_summary, NCBI Taxonomy",
        "families": [{"id": f, "kr": FAM_KR[f]} for f in FAMS],
    },
    "species": species_out,
    "summary": json.load(open(os.path.join(OUT, "summary.json"), encoding="utf-8")),
    "rigor": json.load(open(os.path.join(OUT, "rigor.json"), encoding="utf-8")),
    "convergence": json.load(open(os.path.join(OUT, "convergence.json"), encoding="utf-8")),
    "ml": json.load(open(os.path.join(OUT, "ml_results.json"), encoding="utf-8")),
    "lostCetacea": load("lost_cetacea.tsv"),
    "replication": load("replication_curve.tsv"),
}

with open(os.path.join(WEB, "data.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

size = os.path.getsize(os.path.join(WEB, "data.json"))
print(f"web/data.json 생성 완료 ({size/1024:.0f} KB, {len(species_out)}종)")
print(f"한국어 이름이 붙은 종: {sum(1 for s in species_out if s['kr'])}종")
